#!/usr/bin/env python3
"""
Fetch royalty-free background music tracks from the Openverse Audio API into public/music pack/.
Normalizes non-MP3 downloads to MP3 (256k), verifies playability with ffprobe, measures
duration / RMS / peak dB for Remotion gain targeting, and writes OPENVERSE_CREDITS.md.

Usage:
    python scripts/fetch-openverse-music.py [--count 20]
"""
import argparse
import json
import os
import re
import subprocess
import sys
import tempfile
import urllib.parse
import urllib.request
import wave
from pathlib import Path
import numpy as np

QUERIES = [
    "lofi beat",
    "hip hop instrumental",
    "ambient electronic",
    "cinematic documentary",
    "indie acoustic",
    "chill synth",
]

SAFE_LICENSES = "cc0,pdm,by,by-sa"
OUT_DIR = Path("public/music pack")


def slugify(text: str, max_len: int = 44) -> str:
    s = re.sub(r"[^a-zA-Z0-9\s\-_]", "", text or "").strip()
    s = re.sub(r"\s+", " ", s)
    return (s[:max_len].strip() or "track")


def measure_mp3(path: Path):
    with tempfile.TemporaryDirectory() as td:
        wav_path = Path(td) / "probe.wav"
        subprocess.run(
            ["ffmpeg", "-v", "error", "-y", "-i", str(path), "-ac", "1", "-ar", "48000", "-c:a", "pcm_s16le", str(wav_path)],
            check=True,
        )
        with wave.open(str(wav_path)) as wf:
            sr = wf.getframerate()
            a = np.frombuffer(wf.readframes(wf.getnframes()), dtype=np.int16).astype(float) / 32768.0
    if len(a) == 0:
        return None
    dur = len(a) / sr
    pk = float(np.max(np.abs(a)))
    rms = float(np.sqrt(np.mean(a ** 2)))
    return {
        "dur_s": round(dur, 1),
        "peak_db": round(float(20 * np.log10(pk + 1e-12)), 1),
        "rms_db": round(float(20 * np.log10(rms + 1e-12)), 1),
    }


def query_openverse(q: str, page: int = 1):
    params = urllib.parse.urlencode(
        {
            "q": q,
            "category": "music",
            "license": SAFE_LICENSES,
            "length": "medium,long",
            "page_size": 20,
            "page": page,
        }
    )
    url = f"https://api.openverse.org/v1/audio/?{params}"
    req = urllib.request.Request(url, headers={"User-Agent": "reel-studio-v2/1.0 (+https://github.com/WordPress/openverse)"})
    with urllib.request.urlopen(req, timeout=20) as r:
        return json.loads(r.read().decode("utf-8"))


def download_to_mp3(url: str, dest_mp3: Path) -> bool:
    with tempfile.TemporaryDirectory() as td:
        raw_path = Path(td) / "raw_audio"
        req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0 (compatible; reel-studio-v2/1.0)"})
        with urllib.request.urlopen(req, timeout=30) as resp:
            ctype = (resp.headers.get("Content-Type") or "").lower()
            data = resp.read()
        if len(data) < 40_000:
            return False
        if "text/html" in ctype or data[:15].lstrip().lower().startswith(b"<!doctype"):
            return False
        raw_path.write_bytes(data)

        is_mp3 = url.lower().split("?")[0].endswith(".mp3") or "mpeg" in ctype
        if is_mp3:
            res = subprocess.run(
                ["ffprobe", "-v", "error", "-select_streams", "a:0", "-show_entries", "stream=codec_name", "-of", "csv=p=0", str(raw_path)],
                capture_output=True,
                text=True,
            )
            if res.returncode == 0 and "mp3" in res.stdout.lower():
                dest_mp3.write_bytes(data)
                return True

        res = subprocess.run(
            ["ffmpeg", "-v", "error", "-y", "-i", str(raw_path), "-vn", "-c:a", "libmp3lame", "-b:a", "256k", str(dest_mp3)],
            capture_output=True,
            text=True,
        )
        return res.returncode == 0 and dest_mp3.exists() and dest_mp3.stat().st_size > 40_000


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--count", type=int, default=20)
    args = ap.parse_args()

    OUT_DIR.mkdir(parents=True, exist_ok=True)
    seen_ids = set()
    candidates = []

    for q in QUERIES:
        try:
            data = query_openverse(q)
        except Exception as e:
            print(f"[warn] query '{q}' failed: {e}", file=sys.stderr)
            continue
        for item in data.get("results", []):
            tid = item.get("id")
            au = item.get("url")
            dur = (item.get("duration") or 0) / 1000.0
            if not tid or tid in seen_ids or not au:
                continue
            if dur < 28 or dur > 360:
                continue
            seen_ids.add(tid)
            candidates.append((q, item))

    print(f"Found {len(candidates)} candidate tracks across {len(QUERIES)} queries.")

    saved = []
    used_names = set()
    for q, item in candidates:
        if len(saved) >= args.count:
            break
        title = slugify(item.get("title") or "Untitled")
        creator = slugify(item.get("creator") or "Unknown", 26)
        idx = len(saved) + 1
        fname = f"{idx:02d} - {title} ({creator}).mp3"
        while fname in used_names:
            fname = f"{idx:02d} - {title} ({creator}) {len(used_names)}.mp3"
        dest = OUT_DIR / fname

        try:
            ok = download_to_mp3(item["url"], dest)
        except Exception:
            ok = False
        if not ok:
            if dest.exists():
                dest.unlink()
            continue

        stats = measure_mp3(dest)
        if not stats or stats["dur_s"] < 25 or stats["rms_db"] < -45:
            dest.unlink()
            continue

        used_names.add(fname)
        saved.append({
            "num": f"{idx:02d}",
            "file": fname,
            "query": q,
            "title": item.get("title") or title,
            "creator": item.get("creator") or "Unknown",
            "license": f"{(item.get('license') or '').upper()} {item.get('license_version') or ''}".strip(),
            "source_url": item.get("foreign_landing_url") or item.get("url"),
            **stats,
        })
        print(f"[{idx:02d}/{args.count}] {fname} | {stats['dur_s']}s | rms={stats['rms_db']}dB | {item.get('license')}")

    credits_lines = [
        "# Openverse Music Pack — Track List & Attribution",
        "",
        "Downloaded via Openverse Audio API (`category=music`). Keep original files untouched and trim in Remotion with `<Audio trimBefore={...} />`.",
        "",
        "| # | File | Mood / Query | Duration | RMS / Peak | License | Creator & Source |",
        "| --- | --- | --- | --- | --- | --- | --- |",
    ]
    for s in saved:
        credits_lines.append(
            f"| {s['num']} | `{s['file']}` | {s['query']} | {s['dur_s']}s | {s['rms_db']} dB / {s['peak_db']} dB | {s['license']} | {s['creator']} ([link]({s['source_url']})) |"
        )
    (OUT_DIR / "OPENVERSE_CREDITS.md").write_text("\n".join(credits_lines) + "\n", encoding="utf-8")
    print(f"Done: saved {len(saved)} tracks + OPENVERSE_CREDITS.md")


if __name__ == "__main__":
    main()
