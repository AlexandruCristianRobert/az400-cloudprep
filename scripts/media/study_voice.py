"""Render the study path and voice coach with exactly the video narrator."""
import json
import re
import subprocess
from narrate import ROOT, SR, FFMPEG, voice_line, np

AUDIO = ROOT / 'public/voice'
LESSONS = json.loads((ROOT / 'public/data/lessons.json').read_text(encoding='utf-8'))


def spoken(text):
    text = text.replace(chr(96), '').replace('AZ-400', 'A Z four hundred')
    for word, pronunciation in {
        'YAML': 'yammel', 'KQL': 'K Q L', 'IaC': 'I A C', 'PRs': "P R's",
        'PR': 'P R', 'CI/CD': 'C I and C D', 'CI': 'C I', 'CD': 'C D',
        'URL': 'U R L', 'HTTP': 'H T T P', 'API': 'A P I',
        'LFS': 'L F S', 'PAT': 'P A T', 'VM': 'V M', 'DevOps': 'Dev Ops',
        'SemVer': 'Sem Ver', 'CalVer': 'Cal Ver', 'NuGet': 'New Get',
        'CODEOWNERS': 'code owners'
    }.items():
        text = re.sub(r'\b' + re.escape(word) + r'\b', pronunciation, text)
    return text


def render(name, lines):
    target = AUDIO / (name + '.mp3')
    pieces = []
    for line in lines:
        sound = voice_line(spoken(line))
        pieces.extend((sound, np.zeros(int(SR * .32))))
    samples = np.concatenate(pieces)
    samples *= .93 / np.max(np.abs(samples))
    subprocess.run([FFMPEG, '-loglevel', 'error', '-y', '-f', 'f32le', '-ar', str(SR),
                    '-ac', '1', '-i', '-', '-c:a', 'libmp3lame', '-b:a', '72k', str(target)],
                   check=True, input=samples.astype('<f4').tobytes())
    print(name, round(len(samples)/SR, 2), flush=True)


if __name__ == '__main__':
    AUDIO.mkdir(exist_ok=True, parents=True)
    for name, line in {
        'matched': 'I heard a key idea.',
        'compare': 'Check your reasoning against the model answer.',
        'reveal': 'Here’s one way to answer.',
        'correct': 'Correct.',
        'incorrect': 'Incorrect.',
    }.items():
        render(name, [line])
    for lesson in LESSONS:
        theme = lesson['theme']
        for index, card in enumerate(lesson['recall']):
            for field in ('prompt', 'answer'):
                render(f'{theme}-{index}-{field}', [card[field]])
    for lesson in LESSONS:
        lines = [lesson['title'], lesson['intro']]
        for step in lesson['steps']:
            lines.extend([step['title'], step['body']])
        lines.extend([lesson['example']['title'], lesson['example']['explanation'],
                      'Watch out.', lesson['trap']])
        render(lesson['theme'], lines)
