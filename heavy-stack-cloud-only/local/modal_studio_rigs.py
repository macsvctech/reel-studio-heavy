"""Scoped V2 studio rig jobs. No source media or reel deliverables are staged."""

from __future__ import annotations

import json
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path, PurePosixPath
from time import perf_counter
from uuid import uuid4

import modal

app = modal.App("reel-studio-heavy-studio-rigs")
weights = modal.Volume.from_name("reel-studio-weights")
cache = modal.Volume.from_name("reel-studio-cache")
WEIGHTS = Path("/weights")
WORKER = PurePosixPath("/opt/reel-studio/studio-rigs-v2")
CACHE = Path("/cache/studio-rigs")
STACK = Path(__file__).resolve().parents[1] if modal.is_local() else None
SOURCE = STACK / "cloud/studio_rigs_v2" if STACK else None

base = modal.Image.debian_slim(python_version="3.11")
prefetch_image = base
gpu_image = (
    base.apt_install("ffmpeg", "xorg", "libxkbcommon0", "libgl1", "libxi6", "libxxf86vm1",
                     "libxfixes3", "libxrender1", "fonts-dejavu-core")
    .pip_install("numpy==1.26.4", "bpy==4.5.3", "Pillow==11.3.0")
    .env({"NVIDIA_DRIVER_CAPABILITIES": "all", "PYTHONUNBUFFERED": "1"})
)
if SOURCE:
    prefetch_image = prefetch_image.add_local_file(
        SOURCE / "bootstrap_taste_assets.py", str(WORKER / "bootstrap_taste_assets.py"), copy=False,
    )
    gpu_image = gpu_image.add_local_dir(SOURCE, str(WORKER), copy=False, ignore=["__pycache__", "*.pyc"])


def void_preview(plate: Path, output: Path) -> dict:
    subprocess.run([
        "ffmpeg", "-hide_banner", "-loglevel", "error", "-nostdin", "-i", str(plate),
        "-f", "lavfi", "-i", "color=c=black:s=1080x1920:r=30:d=3",
        "-filter_complex_threads", "2", "-filter_complex",
        "[1:v][0:v]overlay=shortest=1:format=yuv444:alpha=straight,format=yuv420p",
        "-an", "-c:v", "libx264", "-crf", "18", "-preset", "fast", "-threads", "4",
        "-color_range", "tv", "-colorspace", "bt709", "-color_primaries", "bt709",
        "-color_trc", "iec61966-2-1", "-movflags", "+faststart", str(output),
    ], check=True)
    stream, = json.loads(subprocess.check_output([
        "ffprobe", "-v", "error", "-count_frames", "-show_entries",
        "stream=codec_name,width,height,avg_frame_rate,nb_read_frames,duration", "-of", "json", str(output),
    ]))["streams"]
    if (stream["codec_name"], stream["width"], stream["height"], stream["avg_frame_rate"],
            int(stream["nb_read_frames"]), float(stream["duration"])) != ("h264", 1080, 1920, "30/1", 90, 3.0):
        raise RuntimeError(f"Invalid void preview: {stream}")
    hashes = subprocess.check_output([
        "ffmpeg", "-v", "error", "-i", str(output), "-vf", "scale=270:480", "-f", "framemd5", "-",
    ]).splitlines()
    stream["distinct_decoded_frames"] = len({row.rsplit(b",", 1)[-1] for row in hashes if not row.startswith(b"#")})
    if stream["distinct_decoded_frames"] < 20:
        raise RuntimeError(f"Void preview has too few distinct frames: {output.name}")
    return stream


def void_gallery(rigs: tuple[str, ...]) -> str:
    cards = "".join(
        f'<section><h2>{name.replace("_", " ").title()}</h2>'
        f'<video controls playsinline loop preload="metadata" src="{name}/void.mp4"></video>'
        f'<p><a href="{name}/void.mp4" download>MP4</a> · '
        f'<a href="{name}/{name}.blend" download>Editable Blender file</a> · '
        f'<a href="{name}/{name}_rgba.mov" download>Transparent master</a></p></section>'
        for name in rigs
    )
    return ('<!doctype html><html lang="en"><meta charset="utf-8">'
            '<meta name="viewport" content="width=device-width,initial-scale=1">'
            '<title>Three Blender void tests</title><style>'
            'body{background:#141617;color:#f3eedf;font:16px system-ui;margin:32px auto;padding:0 18px;max-width:1000px}'
            'main{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,240px),1fr));gap:20px}'
            'h2{font-size:17px}video{width:100%;aspect-ratio:9/16;max-height:68vh;background:#000;display:block}'
            'a{color:#e8c78f}p{line-height:1.5;font-size:14px}</style><h1>Three Blender void tests</h1>'
            '<p>Press play on any rig. Stock motion, 3 seconds each, silent on pure black. '
            'Text and numbers are template placeholders.</p><main>' + cards + '</main></html>')


@app.function(image=prefetch_image, cpu=1, memory=1024, volumes={"/weights": weights},
              timeout=420, scaledown_window=2)
def prefetch_hdris() -> list[dict]:
    sys.path.insert(0, str(WORKER))
    from bootstrap_taste_assets import download_studio_hdris

    weights.reload()
    pack = download_studio_hdris(WEIGHTS)
    weights.commit()
    return pack


@app.function(image=gpu_image, gpu=["RTX-PRO-6000", "L40S"], cpu=6, memory=12288,
              volumes={"/weights": weights, "/cache": cache}, timeout=5400, scaledown_window=2)
def render_rigs(job_id: str, spec: dict, pack: list[dict], void_test: bool = False) -> list[str]:
    from PIL import Image, ImageDraw

    sys.path.insert(0, str(WORKER))
    from studio_rig_spec import MASTER_RIGS, parse_job

    rigs, qc_pass, fmt = (tuple(MASTER_RIGS), 0, "mov") if void_test else parse_job(spec)
    weights.reload()
    cache.reload()
    started = perf_counter()
    destination = CACHE / job_id
    with tempfile.TemporaryDirectory(prefix="studio-rig-job-") as temp:
        work = Path(temp)
        for job_spec in ([{"rig": name} for name in rigs] if void_test else [spec]):
            command = [sys.executable, str(WORKER / "build_master_rigs.py"),
                       "--repo-dir", str(work), "--assets-dir", str(WEIGHTS), "--spec", json.dumps(job_spec)]
            if void_test:
                name = job_spec["rig"]
                print(f"[blender] Rendering {name}: 90 frames at 1080×1920", flush=True)
                with (work / f"{name}.log").open("w+", encoding="utf-8") as log:
                    result = subprocess.run(command, stdout=log, stderr=subprocess.STDOUT, check=False)
                    if result.returncode:
                        log.seek(0)
                        print("".join(log.readlines()[-24:]), flush=True)
                        result.check_returncode()
            else:
                subprocess.run(command, check=True)
        destination.mkdir(parents=True, exist_ok=False)
        reports, files = {}, []
        if qc_pass:
            tile_w, tile_h, label_h = 270, 480, 27
            sheet = Image.new("RGB", (tile_w * len(rigs), 2 * (tile_h + label_h)), "#161a1c")
            labels = ImageDraw.Draw(sheet)
        for column, name in enumerate(rigs):
            blend = work / "heavy-stack-cloud-only/templates/rigs" / f"{name}.blend"
            plate = work / "public/plates-3d" / name / (f"qc_pass_{qc_pass}.png" if qc_pass else f"{name}_rgba.{fmt}")
            report = plate.with_suffix(".json")
            reports[name] = json.loads(report.read_text(encoding="utf-8"))
            (destination / name).mkdir()
            for artifact in (blend, plate, report):
                rel = f"{name}/{artifact.name}"
                shutil.copyfile(artifact, destination / rel)
                files.append(rel)
            if void_test:
                rel = f"{name}/void.mp4"
                reports[name]["void_preview"] = void_preview(plate, destination / rel)
                files.append(rel)
                print(f"[blender] Verified playable void test: {name}", flush=True)
            if qc_pass:
                with Image.open(plate) as png:
                    tile = png.convert("RGBA").resize((tile_w, tile_h), Image.Resampling.LANCZOS)
                for row, color in enumerate(("#0d1f17", "#e5dcca")):
                    ground = Image.new("RGBA", (tile_w, tile_h), color)
                    ground.alpha_composite(tile)
                    x, y = tile_w * column, (tile_h + label_h) * row
                    sheet.paste(ground.convert("RGB"), (x, y))
                    labels.text((x + 8, y + tile_h + 7), name.replace("_", " ").title(), fill="#f4f1e1")
        if qc_pass:
            sheet.save(destination / "contact.jpg", quality=94)
            files.append("contact.jpg")
        if void_test:
            (destination / "index.html").write_text(void_gallery(rigs), encoding="utf-8")
            files.append("index.html")
        verification = {"job": job_id, "qc_pass": qc_pass, "void_test": void_test, "polyhaven": pack, "rigs": reports,
                        "worker_seconds": round(perf_counter() - started, 2)}
        (destination / "verification.json").write_text(json.dumps(verification, indent=2) + "\n", encoding="utf-8")
        files.append("verification.json")
        cache.commit()
    return files


@app.local_entrypoint()
def studio_rigs(spec: str = "", gpu: str = "AUTO", void_test: bool = False) -> None:
    assert STACK is not None and SOURCE is not None
    sys.path.insert(0, str(SOURCE))
    from studio_rig_spec import MASTER_RIGS, parse_job, read_spec

    if void_test and spec:
        raise ValueError("The void test only accepts stock rigs, not a custom spec.")
    data = read_spec(spec, STACK.parent)
    rigs = tuple(MASTER_RIGS) if void_test else parse_job(data)[0]
    if gpu not in {"AUTO", "RTX-PRO-6000", "L40S"}:
        raise ValueError("Choose AUTO, RTX-PRO-6000, or L40S for the OptiX studio worker.")
    job_id = ("void-" if void_test else "") + uuid4().hex[:12]
    pack = prefetch_hdris.remote()
    runner = render_rigs if gpu == "AUTO" else render_rigs.with_options(gpu=gpu)
    files = runner.remote(job_id, data, pack, void_test)
    out = STACK.parent / "out/studio-rigs"
    out.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(prefix=f".{job_id}-", dir=out) as temp:
        staged = Path(temp) / job_id
        for rel in files:
            target = staged / rel
            target.parent.mkdir(parents=True, exist_ok=True)
            with target.open("wb") as handle:
                for chunk in cache.read_file(f"/studio-rigs/{job_id}/{rel}"):
                    handle.write(chunk)
        staged.rename(out / job_id)
    print(f"[blender] Downloaded {len(rigs)} editable rig(s) and verified plates to {out / job_id}", flush=True)
