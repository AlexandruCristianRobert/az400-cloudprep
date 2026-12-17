"""Generate timed spoken tracks, WebVTT subtitles and the app's lesson index."""
import hashlib
import json
import subprocess
import sys
import wave
from functools import cache
from pathlib import Path

from lessons import LESSONS

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "public/media"
WORK = ROOT / ".tmp/media"
sys.path.insert(0, str(WORK / "packages"))
import imageio_ffmpeg
import numpy as np

FFMPEG = imageio_ffmpeg.get_ffmpeg_exe()
VOICE, SPEED, SR = "af_heart", 0.94, 24000


@cache
def speaker():
    import onnxruntime as rt
    from kokoro_onnx import Kokoro
    opts = rt.SessionOptions()
    opts.intra_op_num_threads = 5
    session = rt.InferenceSession(str(WORK / "kokoro-v1.0.onnx"), opts, providers=["CPUExecutionProvider"])
    return Kokoro.from_session(session, str(WORK / "voices-v1.0.bin"))


def pronounce(line):
    replacements = {
        "OpenID": "Open I D", "OIDC": "O I D C", "IDs": "I D's", "ID ": "I D ",
        "GitHub": "Git Hub", "dependsOn": "depends on", "AppRequests": "App Requests",
        "TimeGenerated": "Time Generated", "ItemCount": "Item Count", " AND.": " and.",
        " lead time": " leed time", "Lead time": "Leed time",
        "npm ci": "N P M C I", "npm": "N P M", "CLI": "C L I", "RBAC": "ar back",
    }
    for key, value in replacements.items():
        line = line.replace(key, value)
    return line


def voice_line(line):
    line = pronounce(line)
    sample_id = hashlib.sha256(f"{VOICE}-{SPEED}-{line}".encode()).hexdigest()[:16]
    saved = WORK / f"{sample_id}.npy"
    if saved.is_file():
        return np.load(saved)
    samples, sr = speaker().create(line, voice=VOICE, speed=SPEED)
    assert sr == SR and np.max(np.abs(samples)) > 0.03 and np.isfinite(samples).all()
    np.save(saved, samples)
    return samples


def timestamp(seconds):
    mins, ms = divmod(round(seconds * 1000), 60000)
    return f"00:{mins:02}:{ms // 1000:02}.{ms % 1000:03}"


def caption(line):
    if len(line) <= 43:
        return line
    places = [i for i, char in enumerate(line) if char == " " and max(i, len(line)-i-1) <= 43]
    split = min(places, key=lambda i: abs(len(line)/2-i) - 6*(line[i-1] in ",.?"))
    return line[:split] + "\n" + line[split+1:]


def record(lesson):
    name = lesson["id"]
    transcript = []
    events = []
    track = []
    subtitles = ["WEBVTT\n"]
    frame = 0
    for scene, (title, lines) in enumerate(lesson["scenes"]):
        transcript.append(" ".join(lines))
        for cue, line in enumerate(lines):
            events.append((frame / SR, scene, cue))
            pad = np.zeros(int(SR * (0.32 if cue == 0 else 0.1)))
            sound = voice_line(line)
            gap = 2 if line.endswith("?") and scene >= 4 else 0.3
            start = (frame + len(pad)) / SR
            end = start + len(sound) / SR
            track.extend([pad, sound, np.zeros(int(SR * gap))])
            frame = sum(map(len, track))
            words = caption(line)
            assert words.count("\n") < 2, line
            subtitles.append(f"{timestamp(start)} --> {timestamp(end+0.2)}\n{words}\n")
        print(f"{name}: {title}, {frame / SR:.2f} s", flush=True)

    samples = np.concatenate(track + [np.zeros(SR)])
    samples *= 0.93 / np.max(np.abs(samples))
    with wave.open(str(WORK / f"{name}.wav"), "wb") as wav:
        wav.setparams((1, 2, SR, 0, "NONE", "NONE"))
        wav.writeframes((samples * 32767).astype("<i2").tobytes())
    subprocess.run([FFMPEG, "-hide_banner", "-loglevel", "error", "-y", "-i", WORK / f"{name}.wav",
                    "-c:a", "libmp3lame", "-b:a", "72k", OUT / f"{name}.mp3"], check=True)
    (OUT / f"{name}.vtt").write_text("\n".join(subtitles), encoding="utf-8")
    (WORK / f"{name}.json").write_text(json.dumps(events), encoding="utf-8")
    return {**{k: v for k, v in lesson.items() if k != "scenes"},
            "domain": lesson["theme"].split(".")[0], "duration": round(len(samples)/SR),
            "transcript": "\n\n".join(transcript)}


if __name__ == "__main__":
    OUT.mkdir(parents=True, exist_ok=True)
    index = [record(l) for l in LESSONS]
    (OUT / "clips.json").write_text(json.dumps(index, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
