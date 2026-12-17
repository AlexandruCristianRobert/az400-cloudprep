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
    'contosodata': 'contoso data, all lower case',
    'ContosoData': 'contoso data, capital C and capital D',
    'contoso-data': 'contoso dash data, lower case',
    'CONTOSODATA': 'contoso data, all capitals',
    '[Rollback](#Rollback Steps)': 'rollback link to hash, capital Rollback, space, capital Steps',
    '---': 'three dashes', '==>>': 'double equals double right arrow',
    '-->>': 'double dash double right arrow', '->>': 'dash double right arrow',
    '-.->': 'dash dot dash right arrow', '==': 'equals', '#': 'hash',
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


if __name__ == '__main__':
    AUDIO.mkdir(exist_ok=True, parents=True)
    voice = np.load(WORK / 'voices-v1.0.bin')[VOICE]
    voice.astype('<f4').tofile(AUDIO / 'heart-v1.bin')
    questions = json.loads((ROOT / 'public/data/bank.json').read_text(encoding='utf-8'))['questions']
    for theme in sorted(set(q['th'] for q in questions)):
        data = {}
        for q in questions:
            if q['th'] != theme:
                continue
            text = q['q'] + (' See the code on screen.' if q.get('code') else '')
            options = [chunks(s) for s in q['o']]
            if len(set(map(tuple, options))) < len(options):
                options = [chunks(describe_code(s)) for s in q['o']]
            assert len(set(map(tuple, options))) == len(options), q['id']
            data[q['id']] = dict(q=chunks(text), o=options, e=chunks(q['e']))
        (AUDIO / f'{theme}.json').write_text(json.dumps(data, separators=(',', ':'))+'\n', encoding='utf-8')
        print(theme, len(data), flush=True)
    if '--tokens-only' in sys.argv:
        sys.exit(0)
    for letter in 'ABCDEF':
        render('option-'+letter, ['Option '+letter+'.'])
    for n, line in enumerate(('Choose one answer.', 'Choose two answers.', 'Choose three answers.'), 1):
        render('choose-'+str(n), [line])
