"""Measure reference clips and remove only sources with recorded evidence."""

import argparse
from fractions import Fraction
import hashlib
import json
from pathlib import Path
import re
import shutil
import stat
import subprocess
import sys
import tempfile
import time


ROOT = Path(__file__).resolve().parents[1]
INBOX = ROOT / "reference-inbox"
VAULT = ROOT / "taste-vault"
SCRATCH = VAULT / "frames-temp"
PLAYBOOKS = VAULT / "playbooks"
BOOKS = VAULT / "books"
FFMPEG = ["ffmpeg", "-hide_banner", "-loglevel", "error", "-nostats", "-nostdin"]


def plain(path):
    if not path.is_relative_to(ROOT):
        raise ValueError("Path outside the reference vault")
    for part in (path, *path.parents):
        if part == ROOT:
            break
        try:
            info = part.lstat()
        except FileNotFoundError:
            continue
        if stat.S_ISLNK(info.st_mode) or getattr(info, "st_file_attributes", 0) & 0x400:
            raise ValueError(f"Refusing linked path: {part.relative_to(ROOT)}")
    return path


def sha(path):
    with plain(path).open("rb") as f:
        return hashlib.file_digest(f, "sha256").hexdigest()


def run(cmd):
    result = subprocess.run(cmd, capture_output=True, text=True, encoding="utf-8", errors="replace")
    if result.returncode:
        raise RuntimeError(result.stderr.strip() or f"{cmd[0]} failed")
    return result.stdout


def series(text):
    rows = []
    for line in text.splitlines():
        if match := re.search(r"\bpts_time:([\d.eE+-]+)", line):
            rows.append({"time_s": round(float(match[1]), 4)})
        elif rows and "=" in line:
            key, value = line.split("=", 1)
            rows[-1][key] = None if value in {"-inf", "inf", "nan"} else float(value)
    return rows


def evidence_rows(text, source):
    evidence = re.split(r"^## Evidence Log[ \t]*\r?$", text, maxsplit=1, flags=re.M)
    evidence = re.split(r"^#{1,2} ", evidence[1], maxsplit=1, flags=re.M)[0] if len(evidence) > 1 else ""
    marker = rf"^\s*-\s+`{re.escape(source)}`\s+@\s+(?:(\d+):)?(\d+):(\d{{2}}(?:\.\d+)?)\b"
    return [(line.strip(), int(h or 0) * 3600 + int(m) * 60 + float(s))
            for line in evidence.splitlines() for h, m, s in re.findall(marker, line)]


def book_evidence(source):
    index = plain(BOOKS / "INDEX.md").read_text(encoding="utf-8")
    names = sorted(set(re.findall(r"\]\(([a-z0-9_-]+\.tastebook\.md)\)", index)))
    if not names:
        raise ValueError("Register taste books in taste-vault/books/INDEX.md")
    for name in names:
        path = plain(BOOKS / name)
        content = path.read_bytes()
        yield path, hashlib.sha256(content).hexdigest(), evidence_rows(content.decode("utf-8"), source)


def inspect(src, dest, threshold):
    source_hash, started = sha(src), time.time_ns()
    books = list(book_evidence(src.name))
    hashes = {path.name: digest for path, digest, _ in books}
    before = sorted({line for _, _, rows in books for line, _ in rows})
    manifest = plain(dest / "metrics.json")
    if manifest.is_file():
        old = json.loads(manifest.read_text(encoding="utf-8"))
        if old.get("sha256") == source_hash and old.get("source") == src.name and "books_before" in old:
            hashes, started = old["books_before"], old["inspected_ns"]
            before = old["evidence_before"]
    probe = json.loads(run(["ffprobe", "-v", "error", "-show_streams", "-show_format", "-of", "json", str(src)]))
    video = next((s for s in probe["streams"] if s["codec_type"] == "video"
                  and not s.get("disposition", {}).get("attached_pic")), None)
    if video is None:
        raise ValueError("No video stream")
    rate = Fraction(video["avg_frame_rate"] if video["avg_frame_rate"] != "0/0" else video["r_frame_rate"])
    cuts = series(run([*FFMPEG, "-i", str(src), "-map", f"0:{video['index']}", "-an",
                       "-vf", f"setpts=PTS-STARTPTS,scale=320:-2,select='gt(scene,{threshold})',metadata=print:key=lavfi.scene_score:file=-",
                       "-f", "null", "-"]))
    audio = []
    if any(s["codec_type"] == "audio" for s in probe["streams"]):
        audio = series(run([*FFMPEG, "-i", str(src), "-map", "0:a:0", "-vn", "-af",
                            "asetpts=PTS-STARTPTS,aresample=48000,asetnsamples=n=24000:p=0,"
                            "astats=metadata=1:reset=1:measure_perchannel=none:measure_overall=Peak_level+RMS_level,"
                            "ametadata=print:file=-",
                            "-f", "null", "-"]))
        # One row per half-second: RMS is a loudness proxy, not LUFS.
        audio = [{"time_s": row["time_s"], "peak_dbfs": row.get("lavfi.astats.Overall.Peak_level"),
                  "rms_dbfs": row.get("lavfi.astats.Overall.RMS_level")} for row in audio]
    result = {"source": src.name, "slug": dest.name, "sha256": source_hash, "books_before": hashes,
              "evidence_before": before,
              "inspected_ns": started, "fps": float(rate), "fps_ratio": str(rate),
              "duration_s": float(probe["format"]["duration"]), "scene_threshold": threshold,
              "scene_cuts": cuts, "audio_windows_s": 0.5, "audio_levels": audio,
              "contact_strip": "strip-*.jpg (1 fps, 24 frames per page, left to right)"}
    with tempfile.TemporaryDirectory(prefix="scan-", dir=plain(SCRATCH)) as folder:
        staging = Path(folder)
        scale = "scale=144:144:force_original_aspect_ratio=decrease,pad=144:144:(ow-iw)/2:(oh-ih)/2"
        run([*FFMPEG, "-i", str(src), "-map", f"0:{video['index']}", "-an", "-vf",
             f"setpts=PTS-STARTPTS,fps=1:round=up,{scale},tile=6x4:padding=2:margin=2",
             "-fps_mode", "vfr", "-q:v", "4", str(staging / "strip-%03d.jpg")])
        if not list(staging.glob("strip-*.jpg")) or sha(src) != source_hash:
            raise ValueError("No strip produced, or source changed during inspection")
        dest.mkdir(exist_ok=True)
        for page in dest.glob("strip-*.jpg"):
            plain(page).unlink()
        for page in staging.glob("strip-*.jpg"):
            page.replace(plain(dest / page.name))
        staged_manifest = staging / "metrics.json"
        staged_manifest.write_text(json.dumps(result, indent=2), encoding="utf-8")
        staged_manifest.replace(manifest)
    return result


def clean(src, dest):
    data = json.loads(plain(dest / "metrics.json").read_text(encoding="utf-8"))
    recipe = plain(PLAYBOOKS / f"{dest.name}.md")
    if data["source"] != src.name or sha(src) != data["sha256"]:
        raise ValueError("Source changed since inspect")
    if not recipe.is_file() or recipe.stat().st_size <= 400:
        raise ValueError(f"Write {recipe.relative_to(ROOT)} (>400 bytes)")
    if "books_before" not in data:
        raise ValueError("Run inspect again to record the modular Taste Library baseline")
    book = next((path for path, digest, rows in book_evidence(src.name)
                 if path.stat().st_mtime_ns > data["inspected_ns"]
                 and digest != data["books_before"].get(path.name)
                 and any(line not in data["evidence_before"] and 0 <= t <= data["duration_s"]
                         for line, t in rows)), None)
    if book is None:
        raise ValueError(f"After inspect, add new evidence to a registered book: - `{src.name}` @ 00:00.000 — observation")
    # Don't delete unrelated scratch or follow links. A changed/unknown batch is retained.
    files = list(dest.iterdir())
    if any(not plain(p).is_file() or not (p.name == "metrics.json" or re.fullmatch(r"strip-\d+\.jpg", p.name))
           for p in files):
        raise ValueError("Scratch contains unexpected entries; inspect it manually")
    plain(src).unlink()
    for file in files:
        plain(file).unlink()
    dest.rmdir()
    return {"cleaned": src.name, "playbook": str(recipe.relative_to(ROOT)), "book": str(book.relative_to(ROOT))}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("action", choices=["inspect", "clean"])
    parser.add_argument("--scene-threshold", type=float, default=0.35)
    args = parser.parse_args()
    if not 0 < args.scene_threshold < 1:
        parser.error("--scene-threshold must be between 0 and 1")
    results = []
    try:
        plain(SCRATCH).mkdir(parents=True, exist_ok=True)
        sources = sorted(p for p in plain(INBOX).iterdir() if p.suffix.lower() in {".mp4", ".mov"})
        for src in sources:
            try:
                if not plain(src).is_file():
                    raise ValueError("Not a regular file")
                name = re.sub(r"[^a-z0-9]+", "-", src.stem.lower()).strip("-")[:70] or "reference"
                slug = f"{name}-{hashlib.sha256(src.name.encode()).hexdigest()[:10]}"
                dest = plain(SCRATCH / slug)
                results.append(inspect(src, dest, args.scene_threshold) if args.action == "inspect" else clean(src, dest))
            except (OSError, ValueError, RuntimeError, KeyError, ZeroDivisionError) as exc:
                results.append({"source": src.name, "error": str(exc)})
    except (OSError, ValueError) as exc:
        results.append({"error": str(exc)})
    print(json.dumps(results, indent=2))
    return int(any("error" in r for r in results))


if __name__ == "__main__":
    sys.exit(main())
