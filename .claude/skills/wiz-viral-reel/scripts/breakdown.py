#!/usr/bin/env python3
"""
breakdown.py - measure a reel from a video file (a screen recording or a saved
copy the person made on their own phone). It measures what can be measured and
leaves the judgement calls to whoever reads the frames.

Measured:
  length, resolution
  cuts and shot lengths (ffmpeg scene scores)
  motion in the first second (is the first frame already moving?)
  speech vs silence (ffmpeg silencedetect), pauses longer than 0.4 s
  loudness spikes (likely sound-effect hits), in 0.1 s steps
  words per minute and the hook (words before 3.0 s), if a transcript exists:
    --transcript words.txt  (plain text of what is said), or
    faster-whisper, if installed and its model can be downloaded
Written:
  <out>/frames/*.png      first frame, 1 s, 2 s, 3 s, then the middle of each shot
  <out>/contact.png       all of them on one sheet, to look at in one read
  <out>/measure.json      the numbers
  <out>/card.md           the component card with measured fields filled in

Usage
  python3 breakdown.py reel.mp4 --out ~/.claude/instagram/breakdowns/acct_reel
  python3 breakdown.py reel.mp4 --out DIR --transcript words.txt --crop-ui

--crop-ui trims the top 8% and bottom 14% of a phone screen recording, where
Instagram draws its own buttons and caption, so they don't count as cuts.
"""

import argparse
import json
import os
import re
import statistics
import subprocess
import sys


def run(cmd):
    return subprocess.run(cmd, capture_output=True, text=True)


def probe(path):
    r = run(["ffprobe", "-v", "error", "-show_entries",
             "format=duration:stream=codec_type,width,height,r_frame_rate",
             "-of", "json", path])
    d = json.loads(r.stdout or "{}")
    dur = float(d.get("format", {}).get("duration", 0))
    v = next((s for s in d.get("streams", []) if s.get("codec_type") == "video"), {})
    has_audio = any(s.get("codec_type") == "audio" for s in d.get("streams", []))
    return dur, v.get("width"), v.get("height"), has_audio


def scene_scores(path, crop):
    vf = (crop + "," if crop else "") + "select='gte(scene,0)',metadata=print:file=-"
    r = run(["ffmpeg", "-hide_banner", "-nostats", "-i", path, "-vf", vf,
             "-an", "-f", "null", "-"])
    t, out = None, []
    for line in r.stdout.splitlines() + r.stderr.splitlines():
        m = re.search(r"pts_time:([\d.]+)", line)
        if m:
            t = float(m.group(1))
        m = re.search(r"lavfi\.scene_score=([\d.]+)", line)
        if m and t is not None:
            out.append((t, float(m.group(1))))
    return out


def cuts_from(path, scores, crop, cand=0.10, confirm=12.0, min_gap=0.25):
    """Scene score finds candidates; a blurred before/after frame check confirms them.

    On flat illustrated backgrounds a real cut can score as low as ~0.18, while a
    zoom or pan on one image can score ~0.14-0.18, so no single scene threshold
    separates them. At 16x28 a zoom barely changes the picture (<8/255 on Wiz's
    E01) and a new image changes it a lot (>16/255).
    """
    peaks = []
    for t, s in scores:
        if s < cand or t <= 0.05:
            continue
        if peaks and t - peaks[-1][0] < min_gap:
            if s > peaks[-1][1]:
                peaks[-1] = (t, s)
            continue
        peaks.append((t, s))
    cuts = []
    for t, s in peaks:
        a, b = gray(path, max(t - 0.2, 0), crop, "16:28"), gray(path, t + 0.2, crop, "16:28")
        if a and len(a) == len(b):
            if sum(abs(x - y) for x, y in zip(a, b)) / len(a) >= confirm:
                cuts.append(round(t, 2))
    return cuts


def silences(path):
    r = run(["ffmpeg", "-hide_banner", "-nostats", "-i", path, "-af",
             "silencedetect=noise=-35dB:d=0.4", "-vn", "-f", "null", "-"])
    starts = [float(x) for x in re.findall(r"silence_start: ([\d.]+)", r.stderr)]
    ends = [float(x) for x in re.findall(r"silence_end: ([\d.]+)", r.stderr)]
    return list(zip(starts, ends + [None] * (len(starts) - len(ends))))


def loudness(path):
    r = run(["ffmpeg", "-hide_banner", "-nostats", "-i", path, "-af",
             "ebur128=metadata=1,ametadata=print:key=lavfi.r128.M:file=-",
             "-vn", "-f", "null", "-"])
    t, out = None, []
    for line in r.stdout.splitlines():
        m = re.search(r"pts_time:([\d.]+)", line)
        if m:
            t = float(m.group(1))
        m = re.search(r"lavfi\.r128\.M=(-?[\d.]+|-inf)", line)
        if m and t is not None and m.group(1) != "-inf":
            out.append((round(t, 1), float(m.group(1))))
    return out


def spikes(series, jump=6.0, window=10):
    hits = []
    for i in range(window, len(series)):
        base = statistics.median(v for _, v in series[i - window:i])
        t, v = series[i]
        if v - base >= jump and (not hits or t - hits[-1] >= 0.5):
            hits.append(t)
    return hits


def gray(path, t, crop, size="64:114"):
    vf = (crop + "," if crop else "") + f"scale={size},format=gray"
    r = subprocess.run(["ffmpeg", "-hide_banner", "-loglevel", "error", "-ss", f"{t:.2f}",
                        "-i", path, "-frames:v", "1", "-vf", vf, "-f", "rawvideo", "-"],
                       capture_output=True)
    return r.stdout


def early_motion(path, cuts, crop):
    """Mean absolute pixel change (0-255) between 0.0 s and 0.5 s of shot 1."""
    t2 = min(0.5, (cuts[0] - 0.05) if cuts else 0.5)
    a, b = gray(path, 0.0, crop), gray(path, t2, crop)
    if not a or len(a) != len(b):
        return None
    return round(sum(abs(x - y) for x, y in zip(a, b)) / len(a), 2)


def transcribe(path):
    try:
        from faster_whisper import WhisperModel
    except ImportError:
        return None
    try:
        model = WhisperModel("base.en", device="cpu", compute_type="int8")
        segs, _ = model.transcribe(path, word_timestamps=True)
        return [(w.start, w.end, w.word.strip()) for s in segs for w in s.words]
    except Exception as e:  # model download blocked, etc.
        print(f"note: transcription unavailable ({str(e)[:80]})", file=sys.stderr)
        return None


def grab(path, t, dest, crop):
    vf = (crop + "," if crop else "") + "scale=270:-2"
    run(["ffmpeg", "-y", "-hide_banner", "-loglevel", "error", "-ss", f"{t:.2f}",
         "-i", path, "-frames:v", "1", "-vf", vf, dest])


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("video")
    ap.add_argument("--out", required=True)
    ap.add_argument("--transcript", help="plain-text file of what is said")
    ap.add_argument("--cand", type=float, default=0.10, help="scene score that makes a cut candidate")
    ap.add_argument("--confirm", type=float, default=12.0,
                    help="blurred before/after difference (0-255) that confirms a cut")
    ap.add_argument("--crop-ui", action="store_true",
                    help="trim Instagram's own overlay from a screen recording")
    a = ap.parse_args()

    os.makedirs(os.path.join(a.out, "frames"), exist_ok=True)
    dur, w, h, has_audio = probe(a.video)
    if not dur:
        sys.exit("could not read the video")
    crop = "crop=iw:ih*0.78:0:ih*0.08" if a.crop_ui else ""

    scores = scene_scores(a.video, crop)
    cuts = cuts_from(a.video, scores, crop, a.cand, a.confirm)
    bounds = [0.0] + cuts + [round(dur, 2)]
    shots = [round(b - a_, 2) for a_, b in zip(bounds, bounds[1:]) if b - a_ > 0.05]
    motion_first = early_motion(a.video, cuts, crop)

    m = {"file": os.path.basename(a.video), "length_s": round(dur, 2),
         "resolution": f"{w}x{h}", "cuts_at_s": cuts, "shots": len(shots),
         "shot_len_s": {"mean": round(statistics.mean(shots), 2),
                        "median": round(statistics.median(shots), 2),
                        "min": min(shots), "max": max(shots)},
         "cuts_in_first_3s": sum(1 for c in cuts if c <= 3.0),
         "first_second_motion": motion_first,
         "first_frame_moving": (motion_first or 0) >= 1.0}

    words = None
    if has_audio:
        sil = silences(a.video)
        silent = sum(((e if e is not None else dur) - s) for s, e in sil)
        m["speech_or_sound_s"] = round(dur - silent, 2)
        m["pauses_over_0_4s"] = [[round(s, 2), round(e, 2) if e else None] for s, e in sil]
        m["first_sound_at_s"] = round(sil[0][1], 2) if sil and sil[0][0] < 0.05 and sil[0][1] else 0.0
        ends = [e for _, e in sil if e is not None]
        m["loudness_spikes_s"] = [t for t in spikes(loudness(a.video))
                                  if not any(0 <= t - e <= 0.4 for e in ends)]
        if a.transcript:
            text = open(a.transcript, encoding="utf-8").read().split()
            m["words"] = len(text)
            words = None
        else:
            words = transcribe(a.video)
            if words:
                m["words"] = len(words)
                m["hook_words_before_3s"] = " ".join(x for s, _, x in words if s < 3.0)
        if m.get("words"):
            talk = m["speech_or_sound_s"] or dur
            m["wpm_over_speech"] = round(m["words"] / talk * 60)
            m["wpm_over_length"] = round(m["words"] / dur * 60)

    stamps = [0.0, 1.0, 2.0, 3.0] + [round((x + y) / 2, 2) for x, y in zip(bounds, bounds[1:])]
    stamps = sorted({t for t in stamps if t < dur})
    for i, t in enumerate(stamps):
        grab(a.video, t, os.path.join(a.out, "frames", f"{i:03d}_{t:05.2f}s.png"), crop)
    cols = 4
    rows = -(-len(stamps) // cols)
    run(["ffmpeg", "-y", "-hide_banner", "-loglevel", "error", "-pattern_type", "glob",
         "-i", os.path.join(a.out, "frames", "*.png"),
         "-vf", f"tile={cols}x{rows}:padding=4:color=white", "-frames:v", "1",
         os.path.join(a.out, "contact.png")])
    m["frames"] = stamps

    json.dump(m, open(os.path.join(a.out, "measure.json"), "w"), indent=2)
    card = open(os.path.join(os.path.dirname(__file__), "..", "references",
                             "component-card.md")).read()
    filled = (card.replace("{{length}}", f"{m['length_s']} s")
                  .replace("{{shots}}", f"{m['shots']} shots, median {m['shot_len_s']['median']} s, "
                                        f"mean {m['shot_len_s']['mean']} s, range {m['shot_len_s']['min']}-{m['shot_len_s']['max']} s; "
                                        f"{m['cuts_in_first_3s']} cut(s) in the first 3 s")
                  .replace("{{first_frame}}", ("moving" if m["first_frame_moving"] else "still")
                           + f" (pixel change in first 0.5 s: {m['first_second_motion']}/255)")
                  .replace("{{wpm}}", f"{m.get('wpm_over_speech', '?')} wpm while talking, "
                                      f"{m.get('wpm_over_length', '?')} over the whole reel")
                  .replace("{{sfx}}", ", ".join(f"{t}s" for t in m.get("loudness_spikes_s", [])) or "none detected")
                  .replace("{{pauses}}", ", ".join(f"{s}-{e}s" for s, e in m.get("pauses_over_0_4s", [])) or "none")
                  .replace("{{hook_auto}}", m.get("hook_words_before_3s", "(no transcript: take it from the paste)")))
    open(os.path.join(a.out, "card.md"), "w").write(filled)
    print(json.dumps({k: v for k, v in m.items() if k not in ("pauses_over_0_4s",)}, indent=1))


if __name__ == "__main__":
    main()
