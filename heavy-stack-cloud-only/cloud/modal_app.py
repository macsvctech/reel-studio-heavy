#!/usr/bin/env python3
"""
Modal.com Cloud VFX & Cinema Studio App (`reel-studio-heavy`).

Features:
  - Pre-baked `modal.Image` with Node 22+, Google Chrome, FFmpeg, uv, CUDA 12.8
  - Persistent `modal.Volume("reel-studio-weights")` mounted at `/reel-studio-storage` storing:
      Blender 5.x/4.2, ComfyUI, SAM 3.1/2.1, BEN v2, SeedVR2, Video Depth Anything,
      WhisperX, DeepFilterNet3, HuggingFace weights, and Poly Haven taste assets.
  - Heavy jobs request RTX PRO 6000 (96 GB) with L40S (48 GB) fallback.
  - Interactive labs default to L4 (24 GB).
  - Exposes Brand Lab (:4173), Storyboard (:4174), Color Lab (:4175), and
    ComfyUI (:8188) via `modal.forward()` tunnels with `CLOUD_STUDIO_TOKEN` guard.
  - Strict `timeout=5400` (90-minute hard cutoff) so GPUs shut down automatically
    and burn ₹0 when idle.
"""

from __future__ import annotations

import http.cookies
import http.server
import json
import os
import secrets
import shutil
import socketserver
import subprocess
import sys
import threading
import time
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path
from typing import Any

import modal


APP_NAME = "reel-studio-heavy"
VOLUME_NAME = "reel-studio-weights"
HEAVY_GPUS = ["RTX-PRO-6000", "L40S"]
CACHE_MOUNT = "/reel-studio-storage"
CACHE_DIR = Path(CACHE_MOUNT)
PROVISIONED_MARKER = CACHE_DIR / ".studio_provisioned_cu128_rigs_v2"
TIMEOUT_SEC = 5400  # 90-minute hard cutoff
WORKSPACE_DIR = "/workspace/reel-studio-heavy"

# Modal imports this module from a flat /root path in the container.
LOCAL_REPO_ROOT = Path(__file__).resolve().parents[2] if modal.is_local() else None
LOCAL_COLOR_SOURCE = os.environ.get("REEL_COLOR_LAB_SOURCE", "") if modal.is_local() else ""
LOCAL_GROQ_SOURCE = os.environ.get("REEL_GROQ_SOURCE", "") if modal.is_local() else ""

app = modal.App(APP_NAME)
cache_vol = modal.Volume.from_name(VOLUME_NAME, create_if_missing=True)

studio_base = (
    modal.Image.from_registry("nvidia/cuda:12.8.1-devel-ubuntu22.04", add_python="3.11")
    .apt_install(
        "curl", "wget", "git", "git-lfs", "unzip", "xz-utils", "tar",
        "ca-certificates", "gnupg", "ffmpeg", "libsndfile1", "libgl1",
        "libxi6", "libxrender1", "libxkbcommon0", "libsm6", "libxext6",
        "libxfixes3", "libnss3", "libatk1.0-0", "libatk-bridge2.0-0",
        "libcups2", "libdrm2", "libgbm1", "libasound2", "sudo",
    )
    .run_commands(
        "curl -fsSL https://deb.nodesource.com/setup_22.x | bash - && apt-get install -y nodejs",
        "wget -q -O /tmp/chrome.deb https://dl.google.com/linux/direct/google-chrome-stable_current_amd64.deb && (apt-get install -y /tmp/chrome.deb || apt-get -f install -y) && rm -f /tmp/chrome.deb",
        "curl -LsSf https://astral.sh/uv/install.sh | sh",
    )
    .pip_install("pyyaml", "httpx", "python-dotenv", "rich")
    .env({
        "PATH": "/root/.local/bin:/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin",
        "WORKSPACE_DIR": WORKSPACE_DIR,
    })
) if not (LOCAL_COLOR_SOURCE or LOCAL_GROQ_SOURCE) else modal.Image.debian_slim(python_version="3.11").apt_install("ffmpeg", "nodejs")

studio_image = (
    studio_base.add_local_dir(
        str(LOCAL_REPO_ROOT),
        remote_path=WORKSPACE_DIR,
        ignore=[
            "node_modules",
            ".git",
            ".venv",
            ".env",
            ".env.*",
            "build",
            # Local renders and reference reels are not needed inside the cloud image.
            # Keeping them out avoids re-uploading hundreds of MB on every code change.
            "out",
            "references",
            "staging",
            "heavy-stack-cloud-only/staging",
            "**/__pycache__",
            "**/*.pyc",
            "*.blend1",
            "*.exr",
            "*.hdr",
            "*.safetensors",
            "*.ckpt",
            "*.pth",
        ],
    )
) if LOCAL_REPO_ROOT is not None and not (LOCAL_COLOR_SOURCE or LOCAL_GROQ_SOURCE) else studio_base

color_image = studio_base
COLOR_SOURCE = "public/recordings/color-lab-input.mp4"
if LOCAL_REPO_ROOT is not None and LOCAL_COLOR_SOURCE:
    color_image = (
        studio_base
        .add_local_dir(LOCAL_REPO_ROOT / "scripts/color-lab", remote_path=f"{WORKSPACE_DIR}/scripts/color-lab", copy=False)
        .add_local_file(LOCAL_REPO_ROOT / "scripts/color-lab-server.mjs", remote_path=f"{WORKSPACE_DIR}/scripts/color-lab-server.mjs", copy=False)
        .add_local_file(LOCAL_COLOR_SOURCE, remote_path=f"{WORKSPACE_DIR}/{COLOR_SOURCE}", copy=False)
    )

GROQ_SOURCE = "/opt/reel-groq/source.mp4"
GROQ_SCRIPT = "/opt/reel-groq/transcribe.mjs"
groq_image = studio_base
if LOCAL_REPO_ROOT is not None and LOCAL_GROQ_SOURCE:
    groq_image = (
        studio_base.add_local_file(LOCAL_GROQ_SOURCE, GROQ_SOURCE, copy=False)
        .add_local_file(LOCAL_REPO_ROOT / "scripts/transcribe.mjs", GROQ_SCRIPT, copy=False)
    )


@app.function(image=groq_image, gpu=HEAVY_GPUS, volumes={CACHE_MOUNT: cache_vol},
              timeout=TIMEOUT_SEC, scaledown_window=2)
def run_groq(groq_api_key: str) -> bytes:
    import tempfile

    with tempfile.TemporaryDirectory(prefix="reel-groq-") as scratch:
        output = Path(scratch) / "source.words.json"
        subprocess.run(
            ["node", GROQ_SCRIPT, GROQ_SOURCE, str(output), "--model", "whisper-large-v3"],
            cwd=scratch, env={**os.environ, "GROQ_API_KEY": groq_api_key}, check=True,
        )
        return output.read_bytes()


@app.function(image=groq_image, gpu=HEAVY_GPUS, volumes={CACHE_MOUNT: cache_vol},
              timeout=TIMEOUT_SEC, scaledown_window=2)
def measure_reel() -> dict[str, bytes]:
    """Read-only source measurements for the audio-vs-video storyboard."""
    probe = subprocess.check_output([
        "ffprobe", "-v", "error", "-show_streams", "-show_format", "-of", "json", GROQ_SOURCE,
    ])
    windows = [(0, 24), (229, 237), (285, 303), (373, 387), (396, 405), (435, 444)]
    report = []
    for start, end in windows:
        scan = subprocess.run([
            "ffmpeg", "-hide_banner", "-nostats", "-ss", str(start), "-i", GROQ_SOURCE,
            "-t", str(end - start), "-vf", "select='gt(scene,0.05)',metadata=print:file=-",
            "-af", "silencedetect=n=-36dB:d=0.25", "-f", "null", "-",
        ], capture_output=True, text=True, check=True)
        report.append({"startSec": start, "endSec": end, "cuts": scan.stdout.splitlines(),
                       "silence": [line.split("] ", 1)[-1] for line in scan.stderr.splitlines()
                                   if "silence_" in line]})
    artifacts = {"probe.json": probe, "timing.json": json.dumps(report, indent=2).encode()}
    for label, seconds in {"hook": 22.2, "a": 6.8, "b": 10.3, "mix": 292,
                           "opinion": 234, "verdict": 377, "room": 400, "test": 439}.items():
        artifacts[f"{label}.jpg"] = subprocess.check_output([
            "ffmpeg", "-v", "error", "-ss", str(seconds), "-i", GROQ_SOURCE, "-frames:v", "1",
            "-an", "-vf", "scale=960:-2", "-f", "image2pipe", "-vcodec", "mjpeg", "pipe:1",
        ])
    return artifacts


def _link_persistent_cache() -> None:
    """Bind /workspace/{opt,venvs,taste-assets} to persistent storage."""
    for sub in ("opt", "studio-venvs-cu128", "taste-assets", "huggingface", "torch", "node_modules", "deliverables", "uploads"):
        (CACHE_DIR / sub).mkdir(parents=True, exist_ok=True)

    Path("/workspace").mkdir(parents=True, exist_ok=True)
    for name in ("opt", "venvs", "taste-assets"):
        link_path = Path(f"/workspace/{name}")
        target = CACHE_DIR / ("studio-venvs-cu128" if name == "venvs" else name)
        if link_path.is_symlink():
            continue
        if link_path.exists():
            shutil.rmtree(link_path)
        link_path.symlink_to(target)

    # Persist node_modules so npm ci runs only once.
    nm_link = Path(WORKSPACE_DIR) / "node_modules"
    nm_cache = CACHE_DIR / "node_modules"
    if not nm_link.is_symlink():
        if nm_link.exists():
            shutil.rmtree(nm_link)
        nm_link.symlink_to(nm_cache)

    # Generated rigs/LUTs/index live in the repo on GCP, but Modal containers are
    # ephemeral. Keep them on the volume so a later `labs` run can reuse them.
    for rel, cache_sub in (
        ("brand/luts", "brand-luts"),
        ("heavy-stack-cloud-only/templates/rigs", "rigs"),
    ):
        link_path = Path(WORKSPACE_DIR) / rel
        target = CACHE_DIR / cache_sub
        target.mkdir(parents=True, exist_ok=True)
        if link_path.is_symlink():
            continue
        if link_path.exists():
            for child in link_path.iterdir():
                dest = target / child.name
                if dest.exists():
                    continue
                if child.is_dir():
                    shutil.copytree(child, dest)
                else:
                    shutil.copy2(child, dest)
            shutil.rmtree(link_path)
        link_path.parent.mkdir(parents=True, exist_ok=True)
        link_path.symlink_to(target)

    index_link = Path(WORKSPACE_DIR) / "heavy-stack-cloud-only" / "templates" / "workflows" / "comfy_templates_index.json"
    index_target = CACHE_DIR / "comfy_templates_index.json"
    if not index_link.is_symlink():
        if index_link.exists():
            shutil.copy2(index_link, index_target)
            index_link.unlink()
        index_link.symlink_to(index_target)


def _ensure_node_deps() -> None:
    """Install Node deps into persistent storage without replacing the symlink.

    `npm ci` deletes `node_modules` before installing, so running it in the repo
    would replace the symlink with a container-local directory. Install in
    a scratch project on the volume, then move the result into place.
    """
    marker = CACHE_DIR / "node_modules" / ".package-lock.json"
    if marker.exists():
        return

    build_dir = CACHE_DIR / "npm-build"
    if build_dir.exists():
        shutil.rmtree(build_dir)
    build_dir.mkdir(parents=True, exist_ok=True)
    for name in ("package.json", "package-lock.json"):
        src = Path(WORKSPACE_DIR) / name
        if not src.exists():
            raise FileNotFoundError(f"Missing Node dependency manifest: {src}")
        shutil.copy2(src, build_dir / name)

    subprocess.run(["npm", "ci", "--no-audit", "--no-fund"], cwd=build_dir, check=True)
    target = CACHE_DIR / "node_modules"
    if target.exists():
        shutil.rmtree(target)
    shutil.move(str(build_dir / "node_modules"), str(target))
    shutil.rmtree(build_dir, ignore_errors=True)
    cache_vol.commit()


def _ensure_cache_provisioned(hf_token: str = "") -> None:
    # Set cache paths only after Modal has mounted the volume. The image
    # builder and runner must not populate the mount point before then.
    for key, subdir in {
        "HF_HOME": "huggingface", "TORCH_HOME": "torch",
        "PIP_CACHE_DIR": "pip-cache",
    }.items():
        os.environ[key] = str(CACHE_DIR / subdir)
    _link_persistent_cache()
    _ensure_node_deps()
    if not PROVISIONED_MARKER.exists():
        env = os.environ.copy()
        if hf_token:
            env["HF_TOKEN"] = hf_token
        env["WORKSPACE_DIR"] = WORKSPACE_DIR
        env["TORCH_CUDA_WHEELS"] = "cu128"
        # uv needs filesystem operations for its cache lock that the volume
        # does not support. Keep its scratch cache on the container disk.
        env["UV_CACHE_DIR"] = "/tmp/reel-studio-uv-cache"
        env["UV_LINK_MODE"] = "copy"
        env["START_COMFYUI"] = "0"  # The Modal job owns the server lifecycle.
        subprocess.run(
            ["bash", f"{WORKSPACE_DIR}/heavy-stack-cloud-only/cloud/provision_pod.sh"],
            cwd=WORKSPACE_DIR,
            env=env,
            check=True,
        )
        PROVISIONED_MARKER.write_text("ok\n", encoding="utf-8")
        cache_vol.commit()
    # System-level links are ephemeral even though the Blender binary persists.
    blender_link = Path("/usr/local/bin/blender")
    if not blender_link.exists():
        blender_link.unlink(missing_ok=True)
        blender_link.symlink_to("/workspace/opt/blender/blender")


def _make_token_proxy(service_name: str, upstream_port: int, studio_token: str) -> type[http.server.BaseHTTPRequestHandler]:
    class TokenProxy(http.server.BaseHTTPRequestHandler):
        protocol_version = "HTTP/1.1"

        def log_message(self, fmt: str, *args: Any) -> None:
            sys.stdout.write(f"[{service_name}] {fmt % args}\n")
            sys.stdout.flush()

        def _authorized(self) -> tuple[bool, bool]:
            parsed = urllib.parse.urlsplit(self.path)
            qs = urllib.parse.parse_qs(parsed.query)
            if "token" in qs and qs["token"] and secrets.compare_digest(qs["token"][0], studio_token):
                return True, True
            hdr = self.headers.get("X-Cloud-Studio-Token", "").strip()
            if hdr and secrets.compare_digest(hdr, studio_token):
                return True, False
            auth = self.headers.get("Authorization", "").strip()
            if auth.lower().startswith("bearer ") and secrets.compare_digest(auth[7:].strip(), studio_token):
                return True, False
            cookie_hdr = self.headers.get("Cookie", "")
            if cookie_hdr:
                c = http.cookies.SimpleCookie()
                c.load(cookie_hdr)
                if "cloud_studio_token" in c and secrets.compare_digest(c["cloud_studio_token"].value, studio_token):
                    return True, False
            return False, False

        def _handle(self, method: str) -> None:
            parsed = urllib.parse.urlsplit(self.path)
            if parsed.path == "/healthz":
                raw = json.dumps({"ok": True, "service": service_name}).encode("utf-8")
                self.send_response(200)
                self.send_header("Content-Type", "application/json")
                self.send_header("Content-Length", str(len(raw)))
                self.end_headers()
                self.wfile.write(raw)
                return

            ok, set_cookie = self._authorized()
            if not ok:
                raw = json.dumps({"error": "Unauthorized: pass ?token=<CLOUD_STUDIO_TOKEN>"}).encode("utf-8")
                self.send_response(401)
                self.send_header("Content-Type", "application/json")
                self.send_header("Content-Length", str(len(raw)))
                self.end_headers()
                self.wfile.write(raw)
                return

            qs = urllib.parse.parse_qs(parsed.query)
            clean_qs = {k: v for k, v in qs.items() if k != "token"}
            qstr = urllib.parse.urlencode(clean_qs, doseq=True)
            upstream_path = parsed.path + (f"?{qstr}" if qstr else "")

            content_len = int(self.headers.get("Content-Length", "0") or "0")
            body = self.rfile.read(content_len) if content_len > 0 else None
            fwd_headers = {
                k: v for k, v in self.headers.items()
                if k.lower() not in ("host", "connection", "content-length", "accept-encoding")
            }
            req = urllib.request.Request(
                f"http://127.0.0.1:{upstream_port}{upstream_path}",
                data=body,
                headers=fwd_headers,
                method=method,
            )
            try:
                with urllib.request.urlopen(req, timeout=90) as resp:
                    status, headers, payload = resp.status, dict(resp.headers.items()), resp.read()
            except urllib.error.HTTPError as err:
                status, headers, payload = err.code, dict(err.headers.items()), err.read()

            self.send_response(status)
            for k, v in headers.items():
                if k.lower() not in ("transfer-encoding", "connection", "content-length"):
                    self.send_header(k, v)
            self.send_header("Content-Length", str(len(payload)))
            if set_cookie:
                self.send_header(
                    "Set-Cookie",
                    f"cloud_studio_token={studio_token}; Path=/; HttpOnly; SameSite=Lax",
                )
            self.end_headers()
            self.wfile.write(payload)

        def do_GET(self) -> None:  # noqa: N802
            self._handle("GET")

        def do_POST(self) -> None:  # noqa: N802
            self._handle("POST")

    return TokenProxy


class _ThreadedHTTPServer(socketserver.ThreadingMixIn, http.server.HTTPServer):
    daemon_threads = True
    allow_reuse_address = True


@app.function(
    image=studio_base,
    gpu=HEAVY_GPUS,
    volumes={CACHE_MOUNT: cache_vol},
    timeout=600,
    scaledown_window=2,
)
def check_gpu() -> dict[str, Any]:
    """Quick GPU & environment health check on Modal (no heavy provisioning)."""
    gpu_info = subprocess.run(
        ["nvidia-smi", "--query-gpu=name,memory.total,memory.free,driver_version", "--format=csv,noheader"],
        capture_output=True,
        text=True,
        check=True,
    ).stdout.strip()
    node_v = subprocess.run(["node", "-v"], capture_output=True, text=True, check=False).stdout.strip()
    ffmpeg_v = subprocess.run(["ffmpeg", "-version"], capture_output=True, text=True, check=False).stdout.splitlines()[0]
    chrome_v = subprocess.run(["google-chrome", "--version"], capture_output=True, text=True, check=False).stdout.strip()
    df_cache = subprocess.run(["df", "-h", str(CACHE_DIR)], capture_output=True, text=True, check=False).stdout.strip()
    provisioned = PROVISIONED_MARKER.exists()
    info = {
        "ok": True,
        "gpu": gpu_info,
        "node": node_v,
        "ffmpeg": ffmpeg_v,
        "chrome": chrome_v,
        "cache_provisioned": provisioned,
        "cache_df": df_cache,
    }
    print(json.dumps(info, indent=2), flush=True)
    return info


@app.function(
    image=studio_image,
    gpu=HEAVY_GPUS,
    volumes={CACHE_MOUNT: cache_vol},
    timeout=TIMEOUT_SEC,
    scaledown_window=2,
)
def setup_cache(hf_token: str = "") -> dict[str, Any]:
    """One-time provisioning of Blender, ComfyUI, VFX/audio environments and weights."""
    _ensure_cache_provisioned(hf_token=hf_token)
    return {"ok": True, "volume": VOLUME_NAME, "cached": True}


@app.function(
    image=studio_image,
    gpu="L4",
    volumes={CACHE_MOUNT: cache_vol},
    timeout=TIMEOUT_SEC,
)
def run_labs(studio_token: str, hf_token: str = "") -> None:
    """
    Expose Brand Lab (4173), Storyboard (4174), Color Lab (4175), and ComfyUI (8188)
    via `modal.forward()` tunnels with CLOUD_STUDIO_TOKEN guard and strict 90m timeout=5400.
    """
    _ensure_cache_provisioned(hf_token=hf_token)

    procs: list[subprocess.Popen[bytes]] = []
    # Start Node Labs on internal loopback ports 14173/14174/14175
    for script, priv_port in [
        ("scripts/brand-lab-server.mjs", 14173),
        ("scripts/studio-server.mjs", 14174),
        ("scripts/color-lab-server.mjs", 14175),
    ]:
        procs.append(subprocess.Popen(["node", script, str(priv_port)], cwd=WORKSPACE_DIR))

    # Start ComfyUI on internal loopback 18188
    comfy_py = "/workspace/venvs/vfx/bin/python"
    comfy_main = CACHE_DIR / "opt/ComfyUI/main.py"
    if Path(comfy_py).exists() and Path(comfy_main).exists():
        procs.append(
            subprocess.Popen(
                [comfy_py, comfy_main, "--listen", "127.0.0.1", "--port", "18188", "--disable-auto-launch"],
                cwd=WORKSPACE_DIR,
            )
        )

    # Start token-guarded proxies on 0.0.0.0:{4173,4174,4175,8188}
    servers: list[_ThreadedHTTPServer] = []
    for name, pub_port, priv_port in [
        ("Brand Lab", 4173, 14173),
        ("Storyboard", 4174, 14174),
        ("Color Lab", 4175, 14175),
        ("ComfyUI", 8188, 18188),
    ]:
        srv = _ThreadedHTTPServer(("0.0.0.0", pub_port), _make_token_proxy(name, priv_port, studio_token))
        servers.append(srv)
        threading.Thread(target=srv.serve_forever, daemon=True).start()

    try:
        with (
            modal.forward(4173) as t_brand,
            modal.forward(4174) as t_story,
            modal.forward(4175) as t_color,
            modal.forward(8188) as t_comfy,
        ):
            print("\n=== Modal Studio Labs Ready (timeout=5400s / 90m hard cutoff) ===", flush=True)
            print(f"  Brand Lab  : {t_brand.url}/?token={studio_token}", flush=True)
            print(f"  Storyboard : {t_story.url}/?token={studio_token}", flush=True)
            print(f"  Color Lab  : {t_color.url}/?token={studio_token}", flush=True)
            print(f"  ComfyUI    : {t_comfy.url}/?token={studio_token}", flush=True)
            print("Press Ctrl+C locally to terminate container immediately.\n", flush=True)
            while True:
                time.sleep(5)
    finally:
        for s in servers:
            s.shutdown()
        for p in procs:
            p.terminate()
        deliv_root = CACHE_DIR / "deliverables"
        deliv_root.mkdir(parents=True, exist_ok=True)
        for rel in ("brand", "out"):
            src = Path(WORKSPACE_DIR) / rel
            if src.exists():
                dst = deliv_root / rel
                dst.parent.mkdir(parents=True, exist_ok=True)
                shutil.copytree(src, dst, dirs_exist_ok=True)
        cache_vol.commit()


@app.function(image=color_image, gpu="L4", timeout=1200, scaledown_window=2)
def run_color_lab(studio_token: str, output_rel: str) -> dict[str, bytes]:
    """Open only Color Lab for one source, then return the grade and close the tunnel."""
    work = Path(WORKSPACE_DIR)
    proc = subprocess.Popen([
        "node", "scripts/color-lab-server.mjs", "14175", "--video", COLOR_SOURCE, "--frames", "4",
    ], cwd=work, env={**os.environ, "REEL_COLOR_LAB_OUT": output_rel})
    server = _ThreadedHTTPServer(("0.0.0.0", 4175), _make_token_proxy("Color Lab", 14175, studio_token))
    threading.Thread(target=server.serve_forever, daemon=True).start()
    try:
        with modal.forward(4175) as tunnel:
            print(f"Color Lab: {tunnel.url}/?token={studio_token}", flush=True)
            out = work / output_rel
            grade = out / "grade.json"
            while not grade.is_file():
                if proc.poll() is not None:
                    raise RuntimeError(f"Color Lab exited with status {proc.returncode}")
                time.sleep(1)
            time.sleep(3)  # Let the UI receive the save response before closing the tunnel.
            return {name: (out / name).read_bytes() for name in ("grade.json", "grade.cube", "preview-sheet.png")
                    if (out / name).is_file()}
    finally:
        server.shutdown()
        server.server_close()
        proc.terminate()
        proc.wait(timeout=5)


def _start_comfyui_background() -> subprocess.Popen[bytes]:
    """Start headless ComfyUI on 127.0.0.1:8188 when needed by cutout/depth/upscale tasks."""
    comfy_py = "/workspace/venvs/vfx/bin/python"
    comfy_main = CACHE_DIR / "opt/ComfyUI/main.py"
    if not (Path(comfy_py).exists() and Path(comfy_main).exists()):
        raise RuntimeError("ComfyUI or its cloud Python environment is missing.")
    proc = subprocess.Popen(
        [comfy_py, comfy_main, "--listen", "127.0.0.1", "--port", "8188", "--disable-auto-launch",
         "--output-directory", f"{WORKSPACE_DIR}/public"],
        cwd=WORKSPACE_DIR,
    )
    deadline = time.time() + 90
    while time.time() < deadline:
        if proc.poll() is not None:
            raise RuntimeError(f"ComfyUI exited before it became ready (exit {proc.returncode}).")
        try:
            with urllib.request.urlopen("http://127.0.0.1:8188/system_stats", timeout=2) as resp:
                if resp.status == 200:
                    return proc
        except Exception:
            time.sleep(1.5)
    proc.terminate()
    raise RuntimeError("ComfyUI did not become ready within 90 seconds.")


@app.function(
    image=studio_image,
    gpu=HEAVY_GPUS,
    volumes={CACHE_MOUNT: cache_vol},
    timeout=TIMEOUT_SEC,
    scaledown_window=2,
)
def run_remote_pipeline(
    tasks: str = "ingest,audio,transcribe",
    input_rel: str = "",
    brand: str = "brand/BRAND.md",
    lut: str = "",
    blender_spec: str = "",
    comfy_workflow: str = "",
    comp: str = "",
    frames: str = "",
    hf_comp: str = "",
    hf_token: str = "",
    groq_api_key: str = "",
) -> dict[str, Any]:
    """Execute the heavy pipeline on Modal GPU and persist outputs to this workspace's volume."""
    _ensure_cache_provisioned(hf_token=hf_token)

    # Copy any uploaded input from the volume into the remote workspace.
    if input_rel:
        cached_in = CACHE_DIR / "uploads" / input_rel
        ws_in = Path(WORKSPACE_DIR) / input_rel
        if cached_in.exists():
            ws_in.parent.mkdir(parents=True, exist_ok=True)
            shutil.copy2(cached_in, ws_in)

    env = os.environ.copy()
    if hf_token:
        env["HF_TOKEN"] = hf_token
    if groq_api_key:
        env["GROQ_API_KEY"] = groq_api_key

    task_set = {t.strip().lower() for t in tasks.split(",") if t.strip()}
    comfy_proc = _start_comfyui_background() if task_set & {"cutout", "depth", "upscale"} else None

    cmd = [
        "python3",
        "heavy-stack-cloud-only/cloud/remote_pipeline.py",
        "--repo-dir",
        WORKSPACE_DIR,
        "--tasks",
        tasks,
        "--brand",
        brand,
    ]
    if input_rel:
        cmd.extend(["--input", input_rel])
    if lut:
        cmd.extend(["--lut", lut])
    if blender_spec:
        cmd.extend(["--blender-spec", blender_spec])
    if comfy_workflow:
        cmd.extend(["--comfy-workflow", comfy_workflow])
    if comp:
        cmd.extend(["--comp", comp])
    if frames:
        cmd.extend(["--frames", frames])
    if hf_comp:
        cmd.extend(["--hf-comp", hf_comp])

    try:
        subprocess.run(cmd, cwd=WORKSPACE_DIR, env=env, check=True)
    finally:
        if comfy_proc is not None:
            comfy_proc.terminate()

    # Stage deliverables on the volume for local download.
    deliv_root = CACHE_DIR / "deliverables"
    if deliv_root.exists():
        shutil.rmtree(deliv_root)
    deliv_root.mkdir(parents=True, exist_ok=True)

    copied: list[str] = []
    for rel in ("brand", "out", "public/audio-clean", "public/mattes", "public/plates-3d", "public/broll-ai"):
        src = Path(WORKSPACE_DIR) / rel
        if src.exists():
            dst = deliv_root / rel
            dst.parent.mkdir(parents=True, exist_ok=True)
            shutil.copytree(src, dst, dirs_exist_ok=True)
            copied.append(rel)

    for folder in ("scripts", "public/recordings"):
        for wf in (Path(WORKSPACE_DIR) / folder).glob("*.words.json"):
            dst = deliv_root / folder / wf.name
            dst.parent.mkdir(parents=True, exist_ok=True)
            shutil.copy2(wf, dst)
            copied.append(f"{folder}/{wf.name}")

    cache_vol.commit()
    return {"ok": True, "tasks": tasks, "deliverables": copied}


cpu_app = modal.App("reel-studio-cpu-preview")
CPU_VOLUME_MOUNT = "/mnt/reel-studio-volume"
CPU_PRESETS = {
    "showcase": ("src/studio/cpu-preview.tsx", "StudioCpuPreview", "StudioShowcase-CPU.mp4"),
}
CREATOR_PRESET = "creator-punch"
CREATOR_OUTPUT = "CreatorPunchKit-CPU.mp4"
cpu_image = studio_base
if LOCAL_REPO_ROOT is not None:
    for name in ("package.json", "package-lock.json", "remotion.config.ts", "tsconfig.json"):
        cpu_image = cpu_image.add_local_file(LOCAL_REPO_ROOT / name, f"{WORKSPACE_DIR}/{name}")
    for name in ("src", "public/sound pack"):
        cpu_image = cpu_image.add_local_dir(LOCAL_REPO_ROOT / name, f"{WORKSPACE_DIR}/{name}")
    for source in LOCAL_REPO_ROOT.joinpath("brand").glob("*.ts*"):
        cpu_image = cpu_image.add_local_file(source, f"{WORKSPACE_DIR}/brand/{source.name}")


@cpu_app.function(
    image=cpu_image,
    volumes={CPU_VOLUME_MOUNT: cache_vol},
    cpu=(16.0, 16.0),
    memory=(32768, 32768),
    timeout=1500,
    retries=0,
)
def run_cpu_render(preset: str = "showcase") -> dict[str, Any]:
    """Render a graphics-only studio preset without loading the GPU stack."""
    entry, composition, filename = CPU_PRESETS[preset]
    print("Installing locked Node dependencies", flush=True)
    subprocess.run(["npm", "ci", "--no-audit", "--no-fund"], cwd=WORKSPACE_DIR, check=True)
    out_path = Path(WORKSPACE_DIR) / "out" / filename
    out_path.parent.mkdir(parents=True, exist_ok=True)
    print(f"Rendering {composition} at 1080x1920", flush=True)
    subprocess.run(
        [
            "npx", "--no-install", "remotion", "render", entry, composition, str(out_path),
            "--codec=h264", "--crf=17", "--concurrency=1",
            "--browser-executable=/usr/bin/google-chrome",
        ],
        cwd=WORKSPACE_DIR,
        check=True,
    )
    probe = subprocess.check_output([
        "ffprobe", "-v", "error", "-show_entries",
        "stream=codec_type,width,height,r_frame_rate,nb_frames:format=duration,size",
        "-of", "json", str(out_path),
    ], text=True)
    deliverable = Path(CPU_VOLUME_MOUNT) / "cpu-previews"
    deliverable.mkdir(parents=True, exist_ok=True)
    shutil.copy2(out_path, deliverable / out_path.name)
    cache_vol.commit()
    return json.loads(probe)


def _video_shape(path: Path) -> tuple[int, int, str, int]:
    result = subprocess.check_output([
        "ffprobe", "-v", "error", "-select_streams", "v:0", "-show_entries",
        "stream=width,height,r_frame_rate,nb_frames", "-of", "json", str(path),
    ], text=True)
    video = json.loads(result)["streams"][0]
    return video["width"], video["height"], video["r_frame_rate"], int(video["nb_frames"])


@cpu_app.function(
    image=cpu_image, volumes={CPU_VOLUME_MOUNT: cache_vol},
    cpu=(16.0, 16.0), memory=(32768, 32768), timeout=900, retries=0, max_containers=4,
)
def render_creator_chunk(job: str, number: int, ids: list[str], frame_count: int) -> int:
    """Run six browser workers on one independently scheduled CPU container."""
    root = Path(CPU_VOLUME_MOUNT) / "creator-jobs" / job
    root.mkdir(parents=True, exist_ok=True)
    tmp = Path(WORKSPACE_DIR) / f"part-{number:02}.mp4"
    subprocess.run(["npm", "ci", "--no-audit", "--no-fund"], cwd=WORKSPACE_DIR, check=True)
    print(f"Rendering creator chunk {number + 1} ({frame_count} frames)", flush=True)
    subprocess.run([
        "npx", "--no-install", "remotion", "render", "src/creator-punch/entry.tsx", "CreatorPunchKit", str(tmp),
        f"--props={json.dumps({'ids': ids})}", "--codec=h264", "--crf=17", "--concurrency=1", "--enforce-audio-track",
        "--browser-executable=/usr/bin/google-chrome", "--log=warn",
    ], cwd=WORKSPACE_DIR, check=True)
    if _video_shape(tmp) != (1080, 1920, "30/1", frame_count):
        raise ValueError(f"Unexpected format or frame count in chunk {number + 1}")
    shutil.copy2(tmp, root / tmp.name)
    cache_vol.commit()
    return frame_count


@cpu_app.function(image=studio_base, volumes={CPU_VOLUME_MOUNT: cache_vol}, cpu=2, memory=2048, timeout=180, retries=0)
def join_creator_chunks(job: str, frame_counts: list[int]) -> dict[str, Any]:
    """Join video losslessly and decode audio at each boundary before re-encoding."""
    cache_vol.reload()
    root = Path(CPU_VOLUME_MOUNT) / "creator-jobs" / job
    parts = [root / f"part-{i:02}.mp4" for i in range(len(frame_counts))]
    concat = root / "video.ffconcat"
    concat.write_text("ffconcat version 1.0\n" + "".join(
        f"file '{part.name}'\nduration {count / 30:.9f}\n" for part, count in zip(parts, frame_counts)
    ), encoding="utf-8")
    audio = [f"[{i + 1}:a]atrim=duration={count / 30:.9f},asetpts=PTS-STARTPTS[a{i}]" for i, count in enumerate(frame_counts)]
    audio.append("".join(f"[a{i}]" for i in range(len(parts))) + f"concat=n={len(parts)}:v=0:a=1[a]")
    tmp = Path("/tmp") / CREATOR_OUTPUT
    args = ["ffmpeg", "-nostdin", "-hide_banner", "-loglevel", "error", "-y", "-f", "concat", "-i", str(concat)]
    for part in parts:
        args.extend(["-i", str(part)])
    args.extend(["-filter_complex", ";".join(audio), "-map", "0:v", "-map", "[a]", "-c:v", "copy", "-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart", str(tmp)])
    subprocess.run(args, check=True)
    width, height, fps, frames = _video_shape(tmp)
    if (width, height, fps, frames) != (1080, 1920, "30/1", sum(frame_counts)):
        raise ValueError(f"Joined video has unexpected metadata: {width}x{height} at {fps}, {frames} frames")
    dest = Path(CPU_VOLUME_MOUNT) / "cpu-previews" / job / CREATOR_OUTPUT
    dest.parent.mkdir(parents=True, exist_ok=True)
    shutil.copy2(tmp, dest)
    for part in [*parts, concat]:
        part.unlink()
    root.rmdir()
    cache_vol.commit()
    return {"file": f"cpu-previews/{job}/{CREATOR_OUTPUT}", "frames": frames, "duration": frames / 30, "bytes": dest.stat().st_size}


@cpu_app.local_entrypoint()
def cpu_preview(preset: str = "showcase", ids: str = "") -> None:
    if preset == CREATOR_PRESET:
        assert LOCAL_REPO_ROOT is not None
        beats = json.loads((LOCAL_REPO_ROOT / "src/creator-punch/beats.json").read_text(encoding="utf-8"))
        if ids.strip():
            requested = {name.strip() for name in ids.split(",") if name.strip()}
            beats = [beat for beat in beats if beat["id"] in requested]
            if len(beats) < 10 or len(beats) != len(requested):
                raise SystemExit("Choose at least 10 valid Creator Punch Kit beat IDs.")
        job = secrets.token_hex(8)
        batches = [beats[i * len(beats) // 4:(i + 1) * len(beats) // 4] for i in range(4)]
        work = [(job, i, [beat["id"] for beat in batch], sum(beat["frames"] for beat in batch)) for i, batch in enumerate(batches)]
        print("Scheduling four CPU containers in parallel (16 physical cores and 32 GiB each).", flush=True)
        frame_counts = list(render_creator_chunk.starmap(work))
        print(json.dumps(join_creator_chunks.remote(job, frame_counts), indent=2))
        return
    if ids:
        raise SystemExit("--ids is supported only for the creator-punch preset.")
    if preset not in CPU_PRESETS:
        raise SystemExit(f"Unknown CPU preset {preset!r}; choose showcase or {CREATOR_PRESET}.")
    print(json.dumps(run_cpu_render.remote(preset), indent=2))


@app.local_entrypoint()
def main(
    mode: str = "labs",
    gpu: str = "",
    tasks: str = "ingest,audio,transcribe",
    input_path: str = "",
    brand: str = "brand/BRAND.md",
    lut: str = "",
    blender_spec: str = "",
    comfy_workflow: str = "",
    comp: str = "",
    frames: str = "",
    hf_comp: str = "",
    token: str = "",
    color_output: str = "out/color-lab",
) -> None:
    is_lab = mode in ("labs", "color-lab")
    gpu = (gpu or ("L4" if is_lab else "AUTO")).upper()
    if gpu not in HEAVY_GPUS and gpu != ("L4" if is_lab else "AUTO"):
        raise SystemExit(f"Unsupported Modal GPU '{gpu}' for {mode}.")

    def select_gpu(function):
        # Ordered fallbacks are defined on the decorator. Modal's runtime
        # overrides accept only a single GPU and cannot take a fallback list.
        return function if gpu == "AUTO" else function.with_options(gpu=gpu)

    hf_token = os.environ.get("HF_TOKEN", "")
    groq_api_key = os.environ.get("GROQ_API_KEY", "")
    studio_token = token or os.environ.get("CLOUD_STUDIO_TOKEN", "") or secrets.token_urlsafe(24)

    if mode == "check-gpu":
        res = select_gpu(check_gpu).remote()
        print(json.dumps(res, indent=2))
    elif mode == "setup-cache":
        res = select_gpu(setup_cache).remote(hf_token=hf_token)
        print(res)
    elif mode == "labs":
        select_gpu(run_labs).remote(studio_token=studio_token, hf_token=hf_token)
    elif mode == "color-lab":
        path = Path(color_output)
        if not LOCAL_COLOR_SOURCE or LOCAL_REPO_ROOT is None or path.is_absolute() or ".." in path.parts or path.parts[:1] != ("out",):
            raise SystemExit("Color Lab requires a scoped source and an output folder under out/.")
        result = select_gpu(run_color_lab).remote(secrets.token_urlsafe(24), path.as_posix())
        target = LOCAL_REPO_ROOT / path
        target.mkdir(parents=True, exist_ok=True)
        for name, payload in result.items():
            (target / name).write_bytes(payload)
        print(f"Saved Color Lab grade: {target / 'grade.json'}", flush=True)
    elif mode == "groq":
        if not LOCAL_GROQ_SOURCE or not groq_api_key:
            raise SystemExit("Groq requires a scoped MP4 and a configured GROQ_API_KEY.")
        target = Path(LOCAL_GROQ_SOURCE).with_suffix(".words.json")
        if target.exists():
            print(f"Reusing {target}")
            return
        payload = select_gpu(run_groq).remote(groq_api_key)
        with target.open("xb") as handle:
            handle.write(payload)
        print(f"Saved Groq transcript: {target}", flush=True)
    elif mode == "measure-reel":
        if not LOCAL_GROQ_SOURCE or LOCAL_REPO_ROOT is None:
            raise SystemExit("Source measurement requires a scoped MP4.")
        artifacts = select_gpu(measure_reel).remote()
        target = LOCAL_REPO_ROOT / "out/audio-vs-video-storyteller/measurements"
        target.mkdir(parents=True, exist_ok=True)
        for name, payload in artifacts.items():
            (target / name).write_bytes(payload)
        print(f"Saved source measurements: {target}", flush=True)
    elif mode == "run":
        res = select_gpu(run_remote_pipeline).remote(
            tasks=tasks,
            input_rel=input_path,
            brand=brand,
            lut=lut,
            blender_spec=blender_spec,
            comfy_workflow=comfy_workflow,
            comp=comp,
            frames=frames,
            hf_comp=hf_comp,
            hf_token=hf_token,
            groq_api_key=groq_api_key,
        )
        print(json.dumps(res, indent=2))
    else:
        raise SystemExit(f"Unknown mode '{mode}'. Use check-gpu | setup-cache | labs | color-lab | groq | measure-reel | run.")
