#!/usr/bin/env python3
"""
LEGACY / PROHIBITED in reel-studio-v2: this script uses local faster-whisper.
Project rule requires the Groq API only. Use `scripts/transcribe.mjs` on dense
windows and follow `.agents/skills/remotion-reel/references/captions.md`.

Windows-compatible dense-window caption re-timer using .venv faster-whisper.
Preserves the exact word list and index positions from words.json while replacing
startMs / endMs with median votes from overlapping 6-second windows.

Usage:
  .venv\\Scripts\\python.exe scripts/retime-captions.py <media.mp4> <words.json> [out.words.json]
"""
import argparse
import difflib
import json
import os
import re
import statistics
import subprocess
import sys
import tempfile

from faster_whisper import WhisperModel

norm = lambda s: re.sub(r"[^a-z0-9]", "", s.lower())


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("media")
    ap.add_argument("words")
    ap.add_argument("out", nargs="?")
    ap.add_argument("--model", default="small")
    ap.add_argument("--step", type=float, default=2.5)
    ap.add_argument("--window", type=float, default=6.0)
    args = ap.parse_args()

    out_path = args.out or args.words
    with open(args.words, "r", encoding="utf-8") as fh:
        ref = json.load(fh)
    ra = [norm(w["text"]) for w in ref]

    tmp = tempfile.mkdtemp(prefix="retime_")
    full_wav = os.path.join(tmp, "full.wav")
    subprocess.run(
        ["ffmpeg", "-v", "error", "-y", "-i", args.media, "-ar", "16000", "-ac", "1", "-c:a", "pcm_s16le", full_wav],
        check=True,
    )
    dur = float(
        subprocess.run(
            ["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "default=nk=1:nw=1", full_wav],
            capture_output=True,
            text=True,
            check=True,
        ).stdout.strip()
    )

    model = WhisperModel(args.model, device="cpu", compute_type="int8")

    starts = []
    s = 0.0
    while s < dur:
        starts.append(round(s, 3))
        s += args.step

    votes = {i: [] for i in range(len(ref))}
    for n, ss in enumerate(starts):
        wav = os.path.join(tmp, f"w{n}.wav")
        subprocess.run(
            ["ffmpeg", "-v", "error", "-y", "-ss", str(ss), "-i", full_wav, "-t", str(args.window), "-ar", "16000", "-ac", "1", "-c:a", "pcm_s16le", wav],
            check=True,
        )
        segs, _ = model.transcribe(wav, word_timestamps=True)
        off = ss * 1000.0
        ws = []
        for seg in segs:
            for w in seg.words or []:
                t = norm(w.word)
                if not t:
                    continue
                ws.append((t, w.start * 1000.0 + off, w.end * 1000.0 + off))
        if not ws:
            continue

        lo = 0 if n == 0 else off + 1100.0
        hi = 1e9 if ss + args.window >= dur else off + 3600.0
        sm = difflib.SequenceMatcher(None, ra, [w[0] for w in ws], autojunk=False)
        for tag, i1, i2, j1, j2 in sm.get_opcodes():
            if tag != "equal":
                continue
            for k in range(i2 - i1):
                st, en = ws[j1 + k][1], ws[j1 + k][2]
                if lo <= st < hi:
                    votes[i1 + k].append((st, en))
        print(f"  window {n + 1}/{len(starts)} @ {ss:.2f}s", file=sys.stderr)

    out = [dict(w) for w in ref]
    have = [False] * len(ref)
    for i, v in votes.items():
        if not v:
            continue
        out[i]["startMs"] = int(round(statistics.median(x[0] for x in v)))
        out[i]["endMs"] = int(round(statistics.median(x[1] for x in v)))
        have[i] = True

    i = 0
    while i < len(out):
        if have[i]:
            i += 1
            continue
        j = i
        while j < len(out) and not have[j]:
            j += 1
        lo_ms = out[i - 1]["endMs"] if i > 0 else 0
        hi_ms = out[j]["startMs"] if j < len(out) else lo_ms + 400 * (j - i)
        span = max(hi_ms - lo_ms, 60 * (j - i))
        for k in range(j - i):
            out[i + k]["startMs"] = int(round(lo_ms + span * k / (j - i)))
            out[i + k]["endMs"] = int(round(lo_ms + span * (k + 1) / (j - i)))
        i = j

    for i in range(1, len(out)):
        if out[i]["startMs"] < out[i - 1]["startMs"]:
            out[i]["startMs"] = out[i - 1]["startMs"]
        if out[i]["endMs"] < out[i]["startMs"] + 40:
            out[i]["endMs"] = out[i]["startMs"] + 40

    with open(out_path, "w", encoding="utf-8") as fh:
        json.dump(out, fh, indent=2, ensure_ascii=False)

    voted = sum(have)
    print(f"voted {voted}/{len(ref)} words; {len(ref) - voted} interpolated -> {out_path}")


if __name__ == "__main__":
    main()
