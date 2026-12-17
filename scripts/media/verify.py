"""Verify that the checked-in assets decode and that every cue matches the transcript."""
import json
import re
import subprocess
from narrate import OUT, FFMPEG, LESSONS
from PIL import Image


def seconds(timecode):
    hours, minutes, seconds = timecode.split(":")
    return int(hours) * 3600 + int(minutes) * 60 + float(seconds)


def decode(path):
    result = subprocess.run(
        [FFMPEG, "-hide_banner", "-nostats", "-xerror", "-i", path, "-af", "volumedetect", "-f", "null", "-"],
        check=True, stderr=subprocess.PIPE, text=True,
    ).stderr
    codecs = ["Video: h264", "1280x720", "yuv420p", "Audio: aac"] if path.suffix == ".mp4" else ["Audio: mp3"]
    assert all(codec in result for codec in codecs), result
    assert float(re.search(r"mean_volume: ([-.\d]+) dB", result)[1]) > -36, result
    return seconds(re.search(r"Duration: ([0-9:.]+),", result)[1])


def verify(clip):
    name = clip["id"]
    with Image.open(OUT / f"{name}.jpg") as poster:
        assert poster.size == (1280, 720)
        poster.verify()
    video = decode(OUT / f"{name}.mp4")
    audio = decode(OUT / f"{name}.mp3")
    assert abs(video - audio) < 0.15 and abs(video - clip["duration"]) < 0.6
    assert 60 < video < 180
    captions = (OUT / f"{name}.vtt").read_text(encoding="utf-8").strip().split("\n\n")
    assert captions.pop(0) == "WEBVTT"
    text = []
    end = 0
    for cue in captions:
        span, *lines = cue.splitlines()
        start, stop = map(seconds, span.split(" --> "))
        assert end <= start < stop < video, cue
        assert 1 <= len(lines) <= 2 and max(map(len, lines)) <= 43
        end = stop
        text.extend(lines)
    assert " ".join(text) == clip["transcript"].replace("\n\n", " ")
    print(f"{name}  {video:.2f} s  {len(captions)} captions")
    return video


if __name__ == "__main__":
    index = json.loads((OUT / "clips.json").read_text(encoding="utf-8"))
    assert [l["id"] for l in index] == [l["id"] for l in LESSONS]
    print(f"Verified {len(index)} clips, {sum(map(verify, index)):.2f} s")
