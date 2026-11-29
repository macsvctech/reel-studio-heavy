"""Scoped GPU review and L4 Storyboard Lab for the long audio-vs-video source."""
from __future__ import annotations

import json
import os
import secrets
import shutil
import sys
import tempfile
import threading
import time
from pathlib import Path

import modal

PROJECT = "audio-vs-video-storyteller"
SOURCE = "/opt/storyteller-source.mp4"
RENDER = "/opt/reel-preview"
WORKER = "/opt/storyteller-worker"
HOST = "/opt/storyteller-host"
ROOT = Path(__file__).resolve().parents[2] if modal.is_local() else None
SOURCE_LOCAL = os.environ.get("REEL_STORYTELLER_INPUT", "")
HOST_LOCAL = os.environ.get("REEL_STORYTELLER_HOST") == "1"
ROUND_LOCAL = int(os.environ.get("REEL_STORYTELLER_ROUND", "1"))
app = modal.App("reel-studio-heavy-storyteller")
cache = modal.Volume.from_name("reel-studio-cache", create_if_missing=True)
weights = modal.Volume.from_name("reel-studio-weights")
base = modal.Image.debian_slim(python_version="3.11")
renderer = host = base
if ROOT is not None and SOURCE_LOCAL:
    renderer = base.apt_install("ffmpeg", "nodejs", "npm", "chromium", "fonts-dejavu-core").pip_install(
        "numpy==1.26.4", "Pillow==11.3.0",
    )
    for manifest in ("package.json", "package-lock.json", "remotion.config.ts", "tsconfig.json"):
        renderer = renderer.add_local_file(ROOT / manifest, f"{RENDER}/{manifest}", copy=True)
    renderer = renderer.run_commands(f"cd {RENDER} && npm ci --no-audit --no-fund --loglevel=error")
    for directory in (f"src/{PROJECT}", "src/shared", "src/templates/rve", "brand"):
        renderer = renderer.add_local_dir(ROOT / directory, f"{RENDER}/{directory}", copy=False, ignore=["refs", "clients", "luts"])
    for file in ("grade.json", "grade.cube"):
        relative = f"out/{PROJECT}/color-lab/{file}"
        renderer = renderer.add_local_file(ROOT / relative, f"{RENDER}/{relative}", copy=False)
    for file in ("remote_pipeline.py", "storyteller_board.py"):
        renderer = renderer.add_local_file(ROOT / "heavy-stack-cloud-only/cloud" / file, f"{WORKER}/{file}", copy=False)
    for source, name in (("music pack/20 - The darkest hour (zero-project).mp3", "bed.mp3"),
                         ("sound pack/tick-soft.mp3", "tick.mp3")):
        renderer = renderer.add_local_file(ROOT / "public" / source, f"{RENDER}/public/storyteller-review/{name}", copy=False)
    renderer = renderer.add_local_file(SOURCE_LOCAL, SOURCE, copy=False)
if ROOT is not None and HOST_LOCAL:
    out = ROOT / "out" / PROJECT
    if ROUND_LOCAL == 2:
        out /= "round-2"
    for file in (("storyboard.html",) if ROUND_LOCAL == 2 else ("storyboard.html", "hyperframes-callout.html")):
        host = host.add_local_file(out / file, f"{HOST}/{file}", copy=False)
    host = host.add_local_file(ROOT / "heavy-stack-cloud-only/cloud/stack_storyboard.py", f"{HOST}/stack_storyboard.py", copy=False)
    host = host.add_local_file(ROOT / "src" / PROJECT / ("round-2-plan.json" if ROUND_LOCAL == 2 else "plan.json"), f"{HOST}/plan.json", copy=False)


def board_for(round_number: int) -> Path:
    if round_number not in (1, 2):
        raise ValueError("Unsupported Storyteller round")
    return Path(f"/cache/storyboard/{PROJECT}/round-{round_number}")


@app.function(image=renderer, gpu=["RTX-PRO-6000", "L40S"], cpu=8, memory=16384,
              volumes={"/cache": cache, "/weights": weights}, timeout=5400, scaledown_window=2)
def build_on_modal(round_number: int) -> dict[str, bytes]:
    sys.path.insert(0, WORKER)
    from storyteller_board import render

    cache.reload()
    board = board_for(round_number)
    with tempfile.TemporaryDirectory(prefix="storyteller-") as job:
        target = Path(job)
        render(Path(RENDER), PROJECT, Path(SOURCE), target, round_number=round_number)
        artifacts = {}
        for file in target.rglob("*"):
            if not file.is_file():
                continue
            relative = file.relative_to(target)
            if file.suffix == ".mp4" or file.name == "verification.json":
                persisted = board / relative
                persisted.parent.mkdir(parents=True, exist_ok=True)
                shutil.copyfile(file, persisted)
            if relative.parts[0] == "stills" or file.name == "verification.json":
                artifacts[relative.as_posix()] = file.read_bytes()
        cache.commit()
        return artifacts


@app.local_entrypoint()
def build() -> None:
    if ROOT is None or not SOURCE_LOCAL:
        raise SystemExit("Choose a scoped source with cloud_session.py run --tasks storyteller-review.")
    out = ROOT / "out" / PROJECT
    if ROUND_LOCAL == 2:
        out /= "round-2"
    for rel, content in build_on_modal.remote(ROUND_LOCAL).items():
        target = out / rel
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_bytes(content)
    if ROUND_LOCAL == 2:
        plan = json.loads((ROOT / "src" / PROJECT / "round-2-plan.json").read_text())
        for rel in ("preview.mp4", *(f"storyboard-clips/beat-{b['id']}.mp4" for b in plan["beats"])):
            target = out / rel
            target.parent.mkdir(parents=True, exist_ok=True)
            scratch = target.with_suffix(".mp4.part")
            with scratch.open("wb") as fp:
                for part in cache.read_file(f"/storyboard/{PROJECT}/round-2/{rel}"):
                    fp.write(part)
            scratch.replace(target)
    print(f"[storyteller] Review render and frame checks ready: {out}", flush=True)


@app.function(image=host, gpu="L4", cpu=1, memory=512, volumes={"/cache": cache}, timeout=1240, scaledown_window=2)
def host_on_modal(token: str, round_number: int) -> dict | None:
    sys.path.insert(0, HOST)
    from stack_storyboard import make_server

    cache.reload()
    home = Path(HOST)
    board = board_for(round_number)
    if not (board / "verification.json").is_file():
        raise RuntimeError("Render and check the storyboard before opening review")
    beats = json.loads((home / "plan.json").read_text())["beats"]
    study = home / "hyperframes-callout.html" if round_number == 1 else None
    server, done, result = make_server(board, home / "storyboard.html", study, token,
                                        project=PROJECT, beat_ids=tuple(b["id"] for b in beats), round_number=round_number)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    try:
        with modal.forward(4174) as tunnel:
            print(f"Storyboard: {tunnel.url}/?token={token}", flush=True)
            if not done.wait(1200):
                print("[storyteller] Review window expired; tunnel closed.", flush=True)
                return None
            time.sleep(2)
        return result
    finally:
        server.shutdown()
        server.server_close()


@app.local_entrypoint()
def serve() -> None:
    if ROOT is None or not HOST_LOCAL:
        raise SystemExit("Use cloud_session.py labs --gpu L4 --storyteller-storyboard.")
    result = host_on_modal.remote(secrets.token_urlsafe(24), ROUND_LOCAL)
    if result is not None:
        target = ROOT / "out" / PROJECT / f"review-round-{ROUND_LOCAL}.json"
        target.write_text(json.dumps(result, indent=2) + "\n", encoding="utf-8")
        print(f"[storyteller] Review saved; tunnel closed: {target}", flush=True)
