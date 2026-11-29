"""Modal v1 controller for the standalone clean-plate VFX/Blender path."""

from __future__ import annotations

import hashlib
import json
import os
import subprocess
import sys
import tempfile
from pathlib import Path
from time import perf_counter

import modal

app = modal.App("reel-studio-heavy")
weights_vol = modal.Volume.from_name("reel-studio-weights", create_if_missing=True)
review_vol = modal.Volume.from_name("reel-studio-cache", create_if_missing=True)
WEIGHTS = Path("/weights")
WORKER = "/opt/reel-studio/cloud"
STACK = Path(__file__).resolve().parents[1] if modal.is_local() else None
FALLBACK = "sam2_ben2_cutout_fallback"
PRIMARY = "sam3_ben2_cutout"
REVIEW_CACHE = Path("/cache/stack-review/listening-seat-r1")
PHASE2_CACHE = Path("/cache/brand-phase2")
STORYTELLER = "audio-vs-video-storyteller"
SPATIAL_ROOT = Path("/opt/storyteller-spatial")
SPATIAL_CACHE = Path(f"/cache/storyboard/{STORYTELLER}/round-2-spatial")
DEPTH_CODE = "4f5ae23172ba60fd7bc11ef671cca678842c7072"

# Immutable Hub revisions and SHA-256 values for the large artifacts.
MODELS = {
    FALLBACK: ("facebook/sam2.1-hiera-large", "665f8e2ad61cf5f53d65644ff27c8ee525124610", {
        "model.safetensors": "dc407dce21301fd94abb395c5099b4f2c455fdc8a8f261ac3d0ea6d4cd197230",
        "config.json": None, "preprocessor_config.json": None,
        "processor_config.json": None, "video_preprocessor_config.json": None,
    }),
    PRIMARY: ("facebook/sam3", "3c879f39826c281e95690f02c7821c4de09afae7", {
        "model.safetensors": "6d06f0a5f84e435071fe6603e61d0b4cc7b40e0d39d487cfd4d67d8cc11cc14a",
        "config.json": None, "processor_config.json": None, "merges.txt": None,
        "tokenizer.json": None, "tokenizer_config.json": None,
        "special_tokens_map.json": None, "vocab.json": None,
    }),
    "ben2": ("PramaLLC/BEN2", "e48a20765fb421d19dcdb0bf3cc61e802ca5ec8f", {
        "BEN2.py": None,
        "BEN2_Base.pth": "926144a876bda06f125555b4f5a239ece89dc6eb838a863700ca9bf192161a1c",
    }),
    "depth": ("depth-anything/Video-Depth-Anything-Small", "256875362cff76724b920335dfb4b29dd611f66e", {
        "video_depth_anything_vits.pth": "13379300b739e659f076a59d52e9801bd8d38c541a7e71f73bbca4dcfb013609",
    }),
}

base = modal.Image.debian_slim(python_version="3.11")
prefetch_image = base.pip_install("huggingface_hub==0.34.6", "hf_transfer==0.1.9").env({
    "HF_HUB_ENABLE_HF_TRANSFER": "1", "HF_HUB_DISABLE_XET": "1", "HF_HUB_DISABLE_PROGRESS_BARS": "1",
    "HF_HUB_DISABLE_IMPLICIT_TOKEN": "1", "HF_HUB_DISABLE_TELEMETRY": "1",
})
gpu_base = (
    base.apt_install("ffmpeg", "git", "xorg", "libxkbcommon0", "libgl1", "libxi6",
                     "libxxf86vm1", "libxfixes3", "libxrender1", "fonts-dejavu-core")
    .pip_install("torch==2.8.0+cu128", "torchvision==0.23.0+cu128", "torchaudio==2.8.0+cu128",
                 index_url="https://download.pytorch.org/whl/cu128")
    .pip_install("numpy==1.26.4", "bpy==4.5.3", "transformers==5.3.0", "Pillow==11.3.0",
                 "opencv-python-headless==4.11.0.86", "timm==1.0.20", "einops==0.8.1")
    .env({"HF_HUB_OFFLINE": "1", "HF_HUB_DISABLE_PROGRESS_BARS": "1", "PYTHONUNBUFFERED": "1",
          "OMP_NUM_THREADS": "4", "NVIDIA_DRIVER_CAPABILITIES": "all"})
)
gpu_image = gpu_base
if STACK is not None:
    gpu_image = gpu_image.add_local_dir(
        STACK / "cloud", remote_path=WORKER, copy=False, ignore=["__pycache__", "*.pyc"],
    )

REVIEW_SOURCE = "/opt/reel-studio/input/take.mp4"
review_input = os.environ.get("REEL_HEAVY_REVIEW_INPUT", "") if STACK is not None else ""
review_phase = os.environ.get("REEL_HEAVY_REVIEW_PHASE", "") if STACK is not None else ""
review_gpu_image = gpu_image.add_local_file(review_input, REVIEW_SOURCE, copy=False) if review_input else gpu_image
storyteller_image = review_gpu_image
if STACK is not None and review_input and review_phase == "storyteller-spatial":
    storyteller_image = storyteller_image.add_local_file(STACK.parent / "src" / STORYTELLER / "round-2-plan.json", (SPATIAL_ROOT / "plan.json").as_posix(), copy=False)
    for filename in ("grade.json", "grade.cube"):
        rel = Path("out") / STORYTELLER / "color-lab" / filename
        storyteller_image = storyteller_image.add_local_file(STACK.parent / rel, (SPATIAL_ROOT / rel).as_posix(), copy=False)
prepare_image = gpu_image
if STACK is not None and review_input and review_phase in {"prepare", "brand-phase2-build"}:
    prepare_image = (
        gpu_base.run_commands(
            "git init --quiet /opt/video-depth-anything",
            f"git -C /opt/video-depth-anything fetch --quiet --depth=1 https://github.com/DepthAnything/Video-Depth-Anything.git {DEPTH_CODE}",
            "git -C /opt/video-depth-anything checkout --quiet --detach FETCH_HEAD",
        )
        .pip_install("easydict==1.13")
        .add_local_dir(STACK / "cloud", remote_path=WORKER, copy=False, ignore=["__pycache__", "*.pyc"])
        .add_local_file(review_input, REVIEW_SOURCE, copy=False)
    )

RENDER_ROOT = "/opt/reel-preview"
HOST_ROOT = "/opt/reel-storyboard"
host_image = base
if STACK is not None and review_phase == "host":
    board = STACK.parent / "out/audio-vs-video-60"
    for filename in ("storyboard.html", "hyperframes-callout.html"):
        host_image = host_image.add_local_file(board / filename, f"{HOST_ROOT}/{filename}", copy=False)
    brand_lab = STACK.parent / "out/brand-lab"
    brand_page = brand_lab / "brand-lab.html"
    if brand_page.is_file():
        import re

        brand_clips = sorted(set(re.findall(r'src="clips/(sample-[\w-]+\.mp4)(?:\?[^\"]*)?"',
                                             brand_page.read_text(encoding="utf-8"))))
        if brand_clips and all((brand_lab / "clips" / name).is_file() for name in brand_clips):
            host_image = host_image.add_local_file(brand_page, f"{HOST_ROOT}/brand-lab/brand-lab.html", copy=False)
            for clip in brand_clips:
                host_image = host_image.add_local_file(brand_lab / "clips" / clip,
                                                       f"{HOST_ROOT}/brand-lab/clips/{clip}", copy=False)
            notes = brand_lab / "notes.json"
            if notes.is_file():
                host_image = host_image.add_local_file(notes, f"{HOST_ROOT}/brand-lab/notes.json", copy=False)
    host_image = host_image.add_local_file(STACK / "cloud/stack_storyboard.py", f"{HOST_ROOT}/stack_storyboard.py", copy=False)
render_image = gpu_image
if STACK is not None and review_input and review_phase == "render":
    root = STACK.parent
    render_image = base.apt_install("ffmpeg", "nodejs", "npm", "chromium", "fonts-dejavu-core").pip_install(
        "numpy==1.26.4", "Pillow==11.3.0",
    )
    for manifest in ("package.json", "package-lock.json", "remotion.config.ts", "tsconfig.json"):
        render_image = render_image.add_local_file(root / manifest, f"{RENDER_ROOT}/{manifest}", copy=True)
    render_image = (
        render_image.run_commands(f"cd {RENDER_ROOT} && npm ci --no-audit --no-fund --loglevel=error")
        .add_local_dir(root / "src", remote_path=f"{RENDER_ROOT}/src", copy=False)
        .add_local_dir(root / "brand", remote_path=f"{RENDER_ROOT}/brand", copy=False, ignore=["refs", "clients"])
        .add_local_file(STACK / "cloud/stack_review.py", f"{WORKER}/stack_review.py", copy=False)
        .add_local_file(review_input, REVIEW_SOURCE, copy=False)
    )


def _snapshot(key: str, token: str | bool) -> Path:
    from huggingface_hub import snapshot_download

    repo, revision, files = MODELS[key]
    path = Path(snapshot_download(repo, revision=revision, allow_patterns=list(files), token=token,
                                  cache_dir=WEIGHTS / "hub", max_workers=4))
    for name, expected in files.items():
        file = path / name
        if not file.is_file() or file.stat().st_size == 0:
            raise RuntimeError(f"Missing or empty weight asset: {repo}/{name}")
        if expected:
            with file.open("rb") as handle:
                if hashlib.file_digest(handle, "sha256").hexdigest() != expected:
                    raise RuntimeError(f"SHA-256 mismatch for {repo}/{name}")
    return path


@app.function(image=prefetch_image, cpu=4, memory=16384, volumes={"/weights": weights_vol}, timeout=1200)
def prefetch_weights(include_depth: bool = False) -> dict[str, str]:
    from huggingface_hub import get_hf_file_metadata, hf_hub_url
    from huggingface_hub.errors import GatedRepoError, HfHubHTTPError

    token = os.environ.get("HF_TOKEN", "").strip()
    weights_vol.reload()
    print("[weights] Verifying BEN2 and open SAM 2.1 snapshots", flush=True)
    ben = _snapshot("ben2", False)
    sam = _snapshot(FALLBACK, False)
    workflow = FALLBACK
    if token:
        repo, revision, _ = MODELS[PRIMARY]
        try:
            # Force a fresh auth check even if a previous caller cached gated assets.
            get_hf_file_metadata(hf_hub_url(repo, "model.safetensors", revision=revision), token=token)
            sam = _snapshot(PRIMARY, token)
            workflow = PRIMARY
        except HfHubHTTPError as exc:
            if not isinstance(exc, GatedRepoError) and getattr(exc.response, "status_code", None) not in (401, 403):
                raise
            print("[weights] SAM 3 access denied; using open SAM 2.1", flush=True)
    weights = {"workflow": workflow, "sam": str(sam), "ben": str(ben)}
    if include_depth:
        weights["depth"] = str(_snapshot("depth", False) / "video_depth_anything_vits.pth")
    weights_vol.commit()
    print(f"[weights] Ready: {workflow}", flush=True)
    return weights


@app.function(image=storyteller_image, gpu=["RTX-PRO-6000", "L40S"], cpu=8, memory=16384,
              volumes={"/weights": weights_vol, "/cache": review_vol}, timeout=5400, scaledown_window=2)
def prepare_storyteller_on_gpu(assets: dict[str, str]) -> dict[str, bytes]:
    import shutil

    weights_vol.reload()
    review_vol.reload()
    sys.path.insert(0, WORKER)
    from storyteller_spatial import prepare

    plan = json.loads((SPATIAL_ROOT / "plan.json").read_text())
    grade = SPATIAL_ROOT / "out" / STORYTELLER / "color-lab/grade.json"
    with tempfile.TemporaryDirectory(prefix="storyteller-spatial-") as work:
        stage = Path(work)
        report = prepare(SPATIAL_ROOT, Path(REVIEW_SOURCE), grade, plan, stage, assets)
        shutil.copytree(stage, SPATIAL_CACHE, dirs_exist_ok=True)
        review_vol.commit()
        files = {p.name:p.read_bytes() for p in stage.glob("mic-*.jpg")}
        files["spatial.json"] = (stage / "spatial.json").read_bytes()
        print(json.dumps(report), flush=True)
        return files


@app.local_entrypoint()
def prepare_storyteller() -> None:
    from dotenv import dotenv_values

    if STACK is None or not review_input or review_phase != "storyteller-spatial":
        raise SystemExit("Use cloud_session.py run --tasks storyteller-spatial.")
    token = str(dotenv_values(STACK.parent / ".env").get("HF_TOKEN") or "").strip()
    fetch = prefetch_weights.with_options(secrets=[modal.Secret.from_dict({"HF_TOKEN":token})]) if token else prefetch_weights
    files = prepare_storyteller_on_gpu.remote(fetch.remote())
    destination = STACK.parent / "out" / STORYTELLER / "round-2/measurements"
    destination.mkdir(parents=True, exist_ok=True)
    for name, payload in files.items():
        (destination / name).write_bytes(payload)
    print(f"[storyteller] Verified spatial plates and measurements: {destination}", flush=True)


@app.function(image=gpu_image, gpu=["RTX-PRO-6000", "L40S"], cpu=8, memory=16384,
              volumes={"/weights": weights_vol}, timeout=600, scaledown_window=2)
def render_smoke(clip: bytes, assets: dict[str, str]) -> tuple[bytes, dict]:
    started = perf_counter()
    weights_vol.reload()
    sys.path.insert(0, WORKER)
    from remote_pipeline import task_vfx_beat

    with tempfile.TemporaryDirectory(prefix="reel-vfx-") as scratch:
        work = Path(scratch)
        source, output = work / "input.mp4", work / "output.mp4"
        source.write_bytes(clip)
        report = task_vfx_beat(source, output, assets)
        payload = output.read_bytes()
    report["gpu_runtime_seconds"] = round(perf_counter() - started, 2)
    return payload, report


@app.function(image=review_gpu_image, gpu="L4", cpu=4, memory=4096, timeout=180, scaledown_window=2)
def measure_review_source() -> tuple[dict, bytes]:
    sys.path.insert(0, WORKER)
    from stack_review import measure

    return measure(Path(REVIEW_SOURCE))


@app.local_entrypoint()
def measure_review() -> None:
    if STACK is None or not review_input:
        raise SystemExit("Set REEL_HEAVY_REVIEW_INPUT to the finished take before measuring.")
    report, sheet = measure_review_source.remote()
    destination = STACK.parent / "out/audio-vs-video-60/measurements"
    destination.mkdir(parents=True, exist_ok=True)
    (destination / "source.json").write_text(json.dumps(report, indent=2) + "\n", encoding="utf-8")
    (destination / "source-contact.jpg").write_bytes(sheet)
    print(json.dumps(report), flush=True)


@app.function(image=prepare_image, gpu=["RTX-PRO-6000", "L40S"], cpu=8, memory=16384,
              volumes={"/weights": weights_vol, "/cache": review_vol}, timeout=1500, scaledown_window=2)
def prepare_review_on_gpu(plan: dict, weights: dict[str, str], force: bool) -> dict:
    import shutil

    weights_vol.reload()
    review_vol.reload()
    sys.path.insert(0, WORKER)
    from stack_review import prepare

    ready = REVIEW_CACHE / "media" / "prep.json"
    if ready.is_file() and not force:
        prior = json.loads(ready.read_text())
        if prior.get("plan") == plan:
            print("[stack] Reusing verified VFX media for this review revision", flush=True)
            return prior
    with tempfile.TemporaryDirectory(prefix="listening-seat-") as staged:
        out = Path(staged)
        report = prepare(Path(REVIEW_SOURCE), out, plan, weights)
        report["plan"] = plan
        ready.parent.mkdir(parents=True, exist_ok=True)
        for file in out.iterdir():
            if file.name != "prep.json":
                shutil.copyfile(file, ready.parent / file.name)
        ready.write_text(json.dumps(report, indent=2))
        review_vol.commit()
    return report


@app.local_entrypoint()
def prepare_review(force: bool = False) -> None:
    from dotenv import dotenv_values

    if STACK is None or not review_input or review_phase != "prepare":
        raise SystemExit("Set REEL_HEAVY_REVIEW_INPUT and REEL_HEAVY_REVIEW_PHASE=prepare.")
    root = STACK.parent
    plan = json.loads((root / "src/audio-vs-video-60/plan.json").read_text(encoding="utf-8"))
    token = str(dotenv_values(root / ".env").get("HF_TOKEN") or "").strip()
    fetch = prefetch_weights.with_options(secrets=[modal.Secret.from_dict({"HF_TOKEN": token})]) if token else prefetch_weights
    report = prepare_review_on_gpu.remote(plan, fetch.remote(include_depth=True), force)
    print(json.dumps({key: value for key, value in report.items() if key != "plan"}), flush=True)


@app.function(image=base, cpu=1, memory=512, volumes={"/cache": review_vol}, timeout=60, scaledown_window=2)
def review_media_ready() -> bool:
    review_vol.reload()
    return (REVIEW_CACHE / "media/prep.json").is_file()


@app.function(image=render_image, gpu="L4", cpu=8, memory=16384, volumes={"/cache": review_vol},
              timeout=1100, scaledown_window=2)
def render_review_on_gpu(final: bool) -> tuple[dict, dict[str, bytes]]:
    import shutil

    review_vol.reload()
    sys.path.insert(0, WORKER)
    from stack_review import render_board_media

    with tempfile.TemporaryDirectory(prefix="listening-seat-board-") as job:
        target = Path(job)
        summary = render_board_media(Path(RENDER_ROOT), Path(REVIEW_SOURCE), REVIEW_CACHE / "media", target, final)
        suffix = "master" if final else "board"
        artifacts = {}
        destination = REVIEW_CACHE / suffix
        for file in sorted(target.rglob("*")):
            if file.is_file():
                rel = file.relative_to(target)
                artifacts[rel.as_posix()] = file.read_bytes()
                persisted = destination / rel
                persisted.parent.mkdir(parents=True, exist_ok=True)
                shutil.copyfile(file, persisted)
        review_vol.commit()
        return summary, artifacts


@app.local_entrypoint()
def render_review(final: bool = False, warm_only: bool = False) -> None:
    if STACK is None or not review_input or review_phase != "render":
        raise SystemExit("Set REEL_HEAVY_REVIEW_INPUT and REEL_HEAVY_REVIEW_PHASE=render.")
    if warm_only:
        print("[preview] Scoped Remotion image is ready; no GPU render was started.", flush=True)
        return
    if not review_media_ready.remote():
        raise SystemExit("Run prepare_review and finish its CUDA passes first.")
    root = STACK.parent
    folder = root / "out/audio-vs-video-60" / ("master" if final else "")
    if final and (folder / "listening-seat-60.mp4").exists():
        raise FileExistsError(folder / "listening-seat-60.mp4")
    summary, assets = render_review_on_gpu.remote(final)
    for rel, payload in assets.items():
        path = folder / rel
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_bytes(payload)
    print(json.dumps(summary), flush=True)


@app.function(image=host_image, gpu="L4", cpu=1, memory=512, volumes={"/cache": review_vol}, timeout=1240,
              scaledown_window=2)
def host_review_on_modal(token: str) -> dict | None:
    import threading
    import time

    review_vol.reload()
    sys.path.insert(0, HOST_ROOT)
    from stack_storyboard import make_server

    home = Path(HOST_ROOT)
    board = REVIEW_CACHE / "board"
    if not (board / "verification.json").is_file():
        raise RuntimeError("No verified storyboard is ready for this project")
    brand_lab = home / "brand-lab"
    server, done, result = make_server(board, home / "storyboard.html", home / "hyperframes-callout.html", token,
                                       brand_lab=brand_lab)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    try:
        with modal.forward(4174) as tunnel:
            print(f"Storyboard: {tunnel.url}/?token={token}", flush=True)
            if (brand_lab / "brand-lab.html").is_file():
                print(f"Brand Lab (locked reference): {tunnel.url}/brand-lab/?token={token}", flush=True)
            if not done.wait(1200):
                print("[storyboard] Review window closed. Offline storyboard stays available.", flush=True)
                return None
            time.sleep(2)
        (board / "review-round-1.json").write_text(json.dumps(result, indent=2) + "\n")
        review_vol.commit()
        return result
    finally:
        server.shutdown()
        server.server_close()


@app.local_entrypoint()
def host_review() -> None:
    import secrets

    if STACK is None or review_phase != "host":
        raise SystemExit("Build the storyboard, then use cloud_session.py labs --gpu L4 --stack-storyboard.")
    result = host_review_on_modal.remote(secrets.token_urlsafe(24))
    if result is not None:
        destination = STACK.parent / "out/audio-vs-video-60/review-round-1.json"
        destination.write_text(json.dumps(result, indent=2) + "\n", encoding="utf-8")
        print(f"[storyboard] Saved {destination}; session closed.", flush=True)


@app.function(image=base, cpu=1, memory=512, volumes={"/cache": review_vol}, timeout=60, scaledown_window=2)
def find_brand_phase2(bundle: str) -> dict | None:
    review_vol.reload()
    ready = PHASE2_CACHE / bundle / "manifest.json"
    return json.loads(ready.read_text(encoding="utf-8")) if ready.is_file() else None


@app.function(image=prepare_image, gpu=["RTX-PRO-6000", "L40S"], cpu=8, memory=16384,
              volumes={"/weights": weights_vol, "/cache": review_vol}, timeout=1200, scaledown_window=2)
def build_brand_phase2_on_gpu(bundle: str, weights: dict[str, str]) -> dict:
    import shutil

    weights_vol.reload()
    review_vol.reload()
    sys.path.insert(0, WORKER)
    from brand_phase2 import render

    dest = PHASE2_CACHE / bundle
    with tempfile.TemporaryDirectory(prefix="brand-phase2-render-") as work:
        stage = Path(work)
        manifest = render(Path(REVIEW_SOURCE), stage, weights)
        manifest["bundle"] = bundle
        shutil.copytree(stage, dest, dirs_exist_ok=True, ignore=shutil.ignore_patterns("manifest.json"))
        (dest / "manifest.json").write_text(json.dumps(manifest, indent=2) + "\n", encoding="utf-8")
        review_vol.commit()
    print(f"[phase2] Committed and verified six proofs at {dest}", flush=True)
    return manifest


@app.local_entrypoint()
def build_brand_phase2() -> None:
    from dotenv import dotenv_values

    if STACK is None or not review_input or review_phase != "brand-phase2-build":
        raise SystemExit("Start the scoped build with cloud_session.py labs --brand-phase2-build.")
    # Invalidate only the sample media when a renderer, shared worker or source changes.
    source = Path(review_input)
    key = hashlib.sha256()
    with source.open("rb") as stream:
        for block in iter(lambda: stream.read(1024 * 1024), b""):
            key.update(block)
    for name in ("brand_phase2.py", "brand_phase2_rig.py", "stack_review.py", "vfx_beat.py"):
        key.update((STACK / "cloud" / name).read_bytes())
    token = str(dotenv_values(STACK.parent / ".env").get("HF_TOKEN") or "").strip()
    key.update(f"{DEPTH_CODE}:{MODELS}:{'hf' if token else 'open'}".encode())
    bundle = key.hexdigest()[:20]
    manifest = find_brand_phase2.remote(bundle)
    if manifest is None:
        fetch = prefetch_weights.with_options(secrets=[modal.Secret.from_dict({"HF_TOKEN": token})]) if token else prefetch_weights
        manifest = build_brand_phase2_on_gpu.remote(bundle, fetch.remote(include_depth=True))
    else:
        print(f"[phase2] Reusing verified cloud samples {bundle}; no GPU needed", flush=True)

    root = STACK.parent / "out/brand-phase2"
    paths = ["phase2-contact.jpg", "verification.json", *(f"media/{name}" for name in manifest["files"])]
    for rel in paths:
        path = root / rel
        path.parent.mkdir(parents=True, exist_ok=True)
        partial = path.with_name(f".{path.name}.part")
        with partial.open("wb") as output:
            for chunk in review_vol.read_file(f"/brand-phase2/{bundle}/{rel}"):
                output.write(chunk)
        partial.replace(path)
    (root / "manifest.json").write_text(json.dumps(manifest, indent=2) + "\n", encoding="utf-8")
    print(f"[phase2] Downloaded {len(paths)} verified files to {root}", flush=True)
    sys.path.insert(0, str(STACK / "cloud"))
    from brand_phase2_host import publish_local

    publish_local(root)
    print(f"[phase2] Offline Brand Lab ready: {root / 'index.html'}", flush=True)


@app.local_entrypoint()
def main(input: str = "", output: str = "", prefetch_only: bool = False, sam2_only: bool = False) -> None:
    from dotenv import dotenv_values

    assert STACK is not None
    root = STACK.parent
    source = Path(input) if input else STACK / "staging" / "vic_5s_test.mp4"
    destination = Path(output) if output else root / "out" / "vic_5s_smoke_test.mp4"
    if not prefetch_only:
        if destination.exists():
            raise FileExistsError(destination)
        if not source.is_file() or not 0 < source.stat().st_size <= 64 * 1024**2:
            raise ValueError(f"Expected a nonempty staged MP4 (max 64 MiB): {source}")
    token = "" if sam2_only else str((dotenv_values(root / ".env").get("HF_TOKEN") or "")).strip()
    # Limit the credential to the CPU invocation; the GPU never receives it.
    fetch = prefetch_weights.with_options(secrets=[modal.Secret.from_dict({"HF_TOKEN": token})]) if token else prefetch_weights
    assets = fetch.remote()
    if prefetch_only:
        return
    video, report = render_smoke.remote(source.read_bytes(), assets)
    destination.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.NamedTemporaryFile(dir=destination.parent, suffix=".mp4", delete=False) as temp:
        pending = Path(temp.name)
        temp.write(video)
    try:
        probe = subprocess.check_output([
            "ffprobe", "-v", "error", "-select_streams", "v:0", "-show_entries",
            "stream=width,height,avg_frame_rate,duration,nb_frames", "-of", "json", str(pending),
        ], text=True)
        stream, = json.loads(probe)["streams"]
        if ((stream["width"], stream["height"], stream["avg_frame_rate"], int(stream["nb_frames"]))
                != (1080, 1920, "30/1", 150) or abs(float(stream["duration"]) - 5) > 0.001):
            raise RuntimeError(f"Unexpected smoke render: {stream}")
        pending.rename(destination)
    finally:
        pending.unlink(missing_ok=True)
    print(json.dumps({**report, **stream, "output": str(destination), "bytes": len(video)}), flush=True)
