"""Precompute the video narrator's English phonemes for shuffled quiz playback."""
import base64
import json
import re
import sys
from narrate import ROOT, WORK, VOICE, np, pronounce
from study_voice import spoken, AUDIO, render
from kokoro_onnx.tokenizer import Tokenizer
from phonemizer.backend import EspeakBackend

tokenizer = Tokenizer()
english = EspeakBackend('en-us', preserve_punctuation=True, with_stress=True)


# Read syntax aloud when punctuation or capitalization distinguishes the choices.
SPECIAL = {
    '==': 'equals', '#': 'hash', '+': 'plus', '/': 'slash', '@': 'at',
    '|': 'pipe', ':': 'colon', '<': 'less than', '>': 'greater than',
    '_': 'underscore', '-': 'dash', '$': 'dollar', '(': 'open parenthesis',
    ')': 'close parenthesis', '[': 'open bracket', ']': 'close bracket',
    '{': 'open brace', '}': 'close brace', '.': 'dot'
}
symbols = re.compile('|'.join(map(re.escape, SPECIAL)))


def describe_code(option):
    return re.sub(r'\x60([^\x60]+)\x60', lambda m:
                  symbols.sub(lambda token: ' '+SPECIAL[token.group()]+' ', m.group(1)), option)


def chunks(text):
    text = pronounce(spoken(text))
    text = re.sub(r'\s+', ' ', text).strip()
    if not text.endswith(('.', '?', '!')):
        text += '.'
    sounds = english.phonemize([text], strip=True)[0]
    # Keep generated chunks short so the first can play while the next renders.
    sounds = ''.join(c for c in sounds if c in tokenizer.vocab).strip()
    if not any(c.isalpha() for c in sounds):
        sounds = english.phonemize(['See the option on screen.'], strip=True)[0]
    parts = []
    while len(sounds) > (100 if not parts else 155):
        size = min(95 if not parts else 150, len(sounds)-22)
        cut = max(sounds.rfind(c, 28, size) for c in ('.', '?', '!', ',', ';'))
        if cut < 0:
            cut = sounds.rfind(' ', 28, size)
        if cut < 0:
            cut = size
        parts.append(sounds[:cut+1].strip())
        sounds = sounds[cut+1:].strip()
    if sounds:
        parts.append(sounds)
    return [base64.b64encode(bytes(tokenizer.tokenize(s))).decode('ascii') for s in parts]


def read_question(question):
    parts = [question['q']]
    exhibit = question.get('exhibit')
    if exhibit:
        parts.append(exhibit['title'])
        if exhibit['type'] == 'table':
            parts.extend(', '.join(f'{key} {cell}' for key, cell in zip(exhibit['headings'], row))
                         for row in exhibit['rows'])
        elif exhibit['type'] == 'chart':
            parts.extend(f"{label}, {value} {exhibit['unit']}" for label, value in exhibit['values'])
        elif exhibit['type'] == 'flow':
            parts.append(', then '.join(exhibit['steps']))
        else:
            parts.append('See the code on screen')
    if question['kind'] == 'sequence':
        parts.append('Choose all steps in order')
    if question['kind'] == 'match':
        parts.append('Match each prompt to a different option')
        parts.extend(f'Prompt {i}. {label}' for i, label in enumerate(question['rows'], 1))
    return ' '.join(s if s.endswith(('?', '.', '!')) else s + '.' for s in parts)


if __name__ == '__main__':
    AUDIO.mkdir(exist_ok=True, parents=True)
    if '--tokens-only' not in sys.argv:
        voice = np.load(WORK / 'voices-v1.0.bin')[VOICE]
        voice.astype('<f4').tofile(AUDIO / 'heart-v1.bin')
    questions = json.loads((ROOT / 'public/data/bank.json').read_text(encoding='utf-8'))['questions']
    for theme in sorted(set(q['th'] for q in questions)):
        data = {}
        for q in questions:
            if q['th'] != theme:
                continue
            text = read_question(q)
            options = [chunks(s) for s in q['o']]
            if len(set(map(tuple, options))) < len(options):
                options = [chunks(describe_code(s)) for s in q['o']]
            assert len(set(map(tuple, options))) == len(options), q['id']
            data[q['id']] = dict(q=chunks(text), o=options, e=chunks(q['e']))
            if q.get('why'):
                data[q['id']]['why'] = [chunks(note) if note else None for note in q['why']]
        (AUDIO / f'{theme}.json').write_text(json.dumps(data, separators=(',', ':'))+'\n', encoding='utf-8', newline='\n')
        print(theme, len(data), flush=True)
    if '--tokens-only' in sys.argv:
        sys.exit(0)
    for letter in 'ABCDEF':
        render('option-'+letter, ['Option '+letter+'.'])
    for n, line in enumerate(('Choose one answer.', 'Choose two answers.', 'Choose three answers.'), 1):
        render('choose-'+str(n), [line])
