#!/usr/bin/env python3
"""
Local Windows thin controller for reel-studio-heavy cloud GPU sessions.

Default Provider: Modal.com (`active_provider: "modal"` in cloud_config.yaml)
  - Heavy jobs: RTX PRO 6000 (96 GB VRAM), then L40S (48 GB); labs: L4 (24 GB)
  - Persistent `modal.Volume("reel-studio-weights")` + pre-baked `modal.Image`
  - `modal.forward()` tunnels for :4173, :4174, :4175, :8188 with CLOUD_STUDIO_TOKEN
  - Strict `timeout=5400` (90-minute hard cutoff)

On-Hold Provider: Google Cloud Platform (`--provider gcp`)
  - Uses `gcloud compute instances`, `gcloud compute scp`, `gcloud compute ssh`
"""

from __future__ import annotations

import argparse
import json
import os
import secrets
import shutil
import signal
import subprocess
import sys
import time
from pathlib import Path
from typing import Any

# Windows PowerShell defaults to cp1252; the rupee symbol and other UI glyphs
# otherwise crash rich when output is piped or redirected.
for _stream in (sys.stdout, sys.stderr):
    if hasattr(_stream, "reconfigure"):
        try:
            _stream.reconfigure(encoding="utf-8", errors="replace")
        except Exception:
            pass

# Optional lightweight imports (must never fail `doctor` if not yet installed)
try:
    import yaml  # type: ignore
except ImportError:  # pragma: no cover
    yaml = None

try:
    from dotenv import dotenv_values  # type: ignore
except ImportError:  # pragma: no cover
    dotenv_values = None

try:
    from rich.console import Console  # type: ignore
    _CONSOLE = Console()
except ImportError:  # pragma: no cover
    _CONSOLE = None


SCRIPT_DIR = Path(__file__).resolve().parent
CLOUD_ROOT = SCRIPT_DIR.parent
REPO_ROOT = CLOUD_ROOT.parent
CONFIG_PATH = CLOUD_ROOT / "cloud_config.yaml"
ENV_PATH = REPO_ROOT / ".env"
STAGING_DIR = CLOUD_ROOT / "staging"
STATE_FILE = STAGING_DIR / "active_vm.json"
MODAL_APP_PATH = CLOUD_ROOT / "cloud" / "modal_app.py"
MODAL_ENTRYPOINT = f"{MODAL_APP_PATH}::main"
STACK_MODAL_PATH = SCRIPT_DIR / "modal_session.py"
STORYTELLER_MODAL_PATH = SCRIPT_DIR / "modal_storyteller.py"
STUDIO_RIGS_MODAL_PATH = SCRIPT_DIR / "modal_studio_rigs.py"
PHASE2_HOST_PATH = SCRIPT_DIR / "modal_phase2_host.py"


def log_info(msg: str) -> None:
    if _CONSOLE:
        _CONSOLE.print(msg)
    else:
        print(msg)


def log_err(msg: str) -> None:
    if _CONSOLE:
        _CONSOLE.print(f"[bold red]{msg}[/bold red]")
    else:
        print(f"ERROR: {msg}", file=sys.stderr)


def parse_env_fallback(path: Path) -> dict[str, str]:
    values: dict[str, str] = {}
    if not path.exists():
        return values
    for raw in path.read_text(encoding="utf-8", errors="replace").splitlines():
        line = raw.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, val = line.split("=", 1)
        values[key.strip()] = val.strip().strip('"').strip("'")
    return values


def load_env_map() -> dict[str, str]:
    merged: dict[str, str] = {}
    if ENV_PATH.exists():
        if dotenv_values is not None:
            raw = dotenv_values(ENV_PATH)
            merged.update({k: v for k, v in raw.items() if k and v is not None})
        else:
            merged.update(parse_env_fallback(ENV_PATH))
    for k, v in os.environ.items():
        if v:
            merged[k] = v
    return merged


def load_config() -> dict[str, Any]:
    if not CONFIG_PATH.exists():
        raise FileNotFoundError(f"Missing config file: {CONFIG_PATH}")
    text = CONFIG_PATH.read_text(encoding="utf-8")
    if yaml is not None:
        data = yaml.safe_load(text)
        if not isinstance(data, dict):
            raise ValueError("cloud_config.yaml did not parse into a mapping")
        return data
    raise RuntimeError(
        "PyYAML is required to parse cloud_config.yaml. Run: "
        ".venv\\Scripts\\python.exe -m pip install -r heavy-stack-cloud-only/requirements-local.txt"
    )


def ensure_session_token(env_map: dict[str, str]) -> str:
    token = env_map.get("CLOUD_STUDIO_TOKEN", "").strip()
    if token:
        return token
    token = secrets.token_urlsafe(24)
    if ENV_PATH.exists():
        existing = ENV_PATH.read_text(encoding="utf-8")
        if not any(line.strip().startswith("CLOUD_STUDIO_TOKEN=") for line in existing.splitlines()):
            sep = "" if existing.endswith("\n") or existing == "" else "\n"
            ENV_PATH.write_text(f"{existing}{sep}CLOUD_STUDIO_TOKEN={token}\n", encoding="utf-8")
    return token


def resolve_provider(args: argparse.Namespace) -> str:
    if getattr(args, "provider", None):
        return str(args.provider)
    try:
        cfg = load_config()
        return str(cfg.get("active_provider", "modal"))
    except Exception:
        return "modal"


# ==============================================================================
# MODAL PROVIDER (PRIMARY)
# ==============================================================================


def modal_env(env_map: dict[str, str]) -> dict[str, str]:
    env = os.environ.copy()
    for k in ("MODAL_TOKEN_ID", "MODAL_TOKEN_SECRET", "HF_TOKEN", "GROQ_API_KEY", "CLOUD_STUDIO_TOKEN"):
        if env_map.get(k):
            env[k] = env_map[k]
    # Modal's CLI prints Unicode glyphs (e.g. ✓). Windows otherwise decodes
    # the child's output as cp1252 and crashes before showing the real error.
    env.setdefault("PYTHONIOENCODING", "utf-8")
    env.setdefault("PYTHONUTF8", "1")
    return env


def has_modal_auth(env_map: dict[str, str]) -> bool:
    if env_map.get("MODAL_TOKEN_ID") and env_map.get("MODAL_TOKEN_SECRET"):
        return True
    toml_path = Path.home() / ".modal.toml"
    return toml_path.exists() and toml_path.stat().st_size > 0


def modal_cli(args: list[str], env_map: dict[str, str], check: bool = True) -> subprocess.CompletedProcess[str]:
    cmd = [sys.executable, "-m", "modal", *args]
    try:
        return subprocess.run(
            cmd,
            env=modal_env(env_map),
            text=True,
            encoding="utf-8",
            errors="replace",
            check=check,
        )
    except subprocess.CalledProcessError:
        if "--gpu" in args:
            log_err("Modal GPU run failed.")
            log_err("If the error mentions a payment method, add one at https://modal.com/settings/billing")
        raise


def modal_doctor(cfg: dict[str, Any] | None, env_map: dict[str, str]) -> bool:
    all_ok = True
    log_info("=== heavy-stack-cloud-only :: Modal Thin-Client Doctor (₹0 spend) ===")

    if cfg and "modal" in cfg:
        m = cfg["modal"]
        log_info(
            f"[OK] cloud_config.yaml valid (active_provider={cfg.get('active_provider')}, "
            f"gpu={m.get('default_gpu')}, volume={m.get('volume_name')}, timeout={m.get('timeout_sec')}s)"
        )
    else:
        log_err("[FAIL] cloud_config.yaml missing `modal` section")
        all_ok = False

    try:
        import modal  # type: ignore  # noqa: F401
        log_info("[OK] Python `modal` SDK installed")
    except ImportError:
        log_info(
            f"[WARN] Python `modal` SDK not installed in {sys.executable} "
            "(install via: .venv\\Scripts\\python.exe -m pip install -r heavy-stack-cloud-only/requirements-local.txt)"
        )

    auth_ok = has_modal_auth(env_map)
    log_info(
        f"[{'OK' if auth_ok else 'WARN'}] Modal auth: "
        f"{'configured (~/.modal.toml or env)' if auth_ok else 'NOT SET — run `.venv\\Scripts\\python.exe -m modal setup`'}"
    )

    has_tok = bool(env_map.get("CLOUD_STUDIO_TOKEN", "").strip())
    has_hf = bool(env_map.get("HF_TOKEN", "").strip())
    has_groq = bool(env_map.get("GROQ_API_KEY", "").strip())
    log_info(f"[{'OK' if ENV_PATH.exists() else 'WARN'}] .env file: {'found' if ENV_PATH.exists() else 'missing at repo root'}")
    log_info(f"[{'OK' if has_tok else 'INFO'}] CLOUD_STUDIO_TOKEN: {'configured' if has_tok else 'auto-generated on `labs`'}")
    log_info(f"[{'OK' if has_hf else 'INFO'}] HF_TOKEN: {'configured (SAM 3.1 enabled)' if has_hf else 'unset (SAM 2.1 + BEN v2 fallback)'}")
    log_info(f"[{'OK' if has_groq else 'WARN'}] GROQ_API_KEY: {'configured (hidden)' if has_groq else 'missing'}")

    for mod, pkg in [("httpx", "httpx"), ("yaml", "pyyaml"), ("rich", "rich"), ("dotenv", "python-dotenv")]:
        try:
            __import__(mod)
            log_info(f"[OK] Python thin dep `{pkg}` installed")
        except ImportError:
            log_info(f"[WARN] Python thin dep `{pkg}` not installed in {sys.executable}")

    ffmpeg_path = shutil.which("ffmpeg")
    log_info(f"[{'OK' if ffmpeg_path else 'FAIL'}] Local CLI `ffmpeg`: {ffmpeg_path or 'not found on PATH'}")
    if not ffmpeg_path:
        all_ok = False

    banned = ["whisperx", "deepfilternet", "demucs", "bpy", "sam2", "ben2"]
    found_banned = [m for m in banned if _can_import(m)]
    if found_banned:
        log_err(f"[FAIL] Heavy cloud-only packages detected locally: {found_banned}")
        all_ok = False
    else:
        log_info("[OK] Local Windows quarantine clean (0 heavy ML/3D packages installed)")

    log_info("[INFO] GCP provider (`--provider gcp`) is kept on hold and ready when needed.")
    return all_ok


def _can_import(mod: str) -> bool:
    try:
        __import__(mod)
        return True
    except ImportError:
        return False


def modal_gpu(args: argparse.Namespace, cfg: dict[str, Any], *, labs: bool = False) -> str:
    default = cfg["modal"].get("labs_gpu", "L4") if labs else cfg["modal"]["default_gpu"]
    gpu = (args.gpu or default).upper()
    choices = ["L4", "RTX-PRO-6000", "L40S"] if labs else ["AUTO", "RTX-PRO-6000", "L40S"]
    if gpu not in choices:
        raise SystemExit(f"Unsupported Modal --gpu '{gpu}'. Choose {', '.join(choices)}.")
    return gpu


def modal_check_gpu(args: argparse.Namespace, cfg: dict[str, Any], env_map: dict[str, str]) -> int:
    gpu = modal_gpu(args, cfg)
    log_info(f"Checking Modal GPU `{gpu}`...")
    return modal_cli(["run", MODAL_ENTRYPOINT, "--mode", "check-gpu", "--gpu", gpu], env_map, check=False).returncode


def modal_up(args: argparse.Namespace, cfg: dict[str, Any], env_map: dict[str, str]) -> int:
    gpu = modal_gpu(args, cfg)
    log_info(f"Pre-warming Modal image & persistent Volume `{cfg['modal']['volume_name']}` on GPU `{gpu}`...")
    try:
        modal_cli(
            ["run", MODAL_ENTRYPOINT, "--mode", "setup-cache", "--gpu", gpu],
            env_map,
        )
    except subprocess.CalledProcessError:
        return 1
    log_info("Cache provisioned! Run `cloud_session.py labs` to open tunnelled Studio Labs, or `cloud_session.py run ...`.")
    return 0


def modal_labs(args: argparse.Namespace, cfg: dict[str, Any], env_map: dict[str, str]) -> int:
    gpu = modal_gpu(args, cfg, labs=True)
    if args.storyteller_storyboard or args.storyteller_round2:
        round_dir = "round-2/" if args.storyteller_round2 else ""
        if gpu != "L4" or not (REPO_ROOT / f"out/audio-vs-video-storyteller/{round_dir}verification.json").is_file():
            raise SystemExit("The Storyteller Lab uses L4 and requires a verified preview.")
        return subprocess.run([sys.executable, "-m", "modal", "run", f"{STORYTELLER_MODAL_PATH}::serve"],
                              env={**modal_env(env_map), "REEL_STORYTELLER_HOST": "1", "REEL_STORYTELLER_ROUND":"2" if args.storyteller_round2 else "1"}, check=False).returncode
    if args.brand_phase2:
        if not (REPO_ROOT / "out/brand-phase2/manifest.json").is_file():
            raise SystemExit("Run labs --brand-phase2-build before opening the Phase 2 Brand Lab.")
        subprocess.run([sys.executable, "-m", "modal", "run", str(PHASE2_HOST_PATH)],
                       env=modal_env(env_map), check=True)
        return 0
    if args.brand_phase2_build:
        source = REPO_ROOT / "public/recordings/audio_vs_video.mp4"
        if not source.is_file():
            raise SystemExit(f"The measured Phase 2 take is missing: {source}")
        subprocess.run([sys.executable, "-m", "modal", "run", f"{STACK_MODAL_PATH}::build_brand_phase2"],
                       env={**modal_env(env_map), "REEL_HEAVY_REVIEW_PHASE": "brand-phase2-build",
                            "REEL_HEAVY_REVIEW_INPUT": str(source)}, check=True)
        return 0
    if args.stack_storyboard:
        if gpu != "L4":
            raise SystemExit("The scoped Storyboard Lab uses L4.")
        if not (REPO_ROOT / "out/audio-vs-video-60/storyboard.html").is_file():
            raise SystemExit("Build the Listening Seat board before starting its private preview.")
        subprocess.run([sys.executable, "-m", "modal", "run", f"{STACK_MODAL_PATH}::host_review"],
                       env={**modal_env(env_map), "REEL_HEAVY_REVIEW_PHASE": "host"}, check=True)
        return 0
    if args.color_video:
        source = (REPO_ROOT / args.color_video).resolve()
        if not source.is_file() or source.suffix.lower() != ".mp4":
            raise SystemExit(f"Expected one existing MP4: {source}")
        subprocess.run(
            [sys.executable, "-m", "modal", "run", MODAL_ENTRYPOINT, "--mode", "color-lab",
             "--gpu", gpu, "--color-output", args.color_output],
            env={**modal_env(env_map), "REEL_COLOR_LAB_SOURCE": str(source)}, check=True,
        )
        return 0
    token = ensure_session_token(env_map)
    log_info(f"Launching Modal Labs on GPU `{gpu}` (modal.forward :4173/:4174/:4175/:8188, timeout=5400s)...")
    try:
        modal_cli(
            ["run", MODAL_ENTRYPOINT, "--mode", "labs", "--gpu", gpu, "--token", token],
            env_map,
        )
    finally:
        modal_sync_down(cfg, env_map)
    return 0


def modal_sync_down(cfg: dict[str, Any], env_map: dict[str, str], *, plates_only: bool = False) -> None:
    vol_name = cfg["modal"]["volume_name"]
    log_info(f"Downloading deliverables from Modal Volume `{vol_name}`...")
    targets = [
        ("deliverables/brand", REPO_ROOT / "brand"),
        ("deliverables/out", REPO_ROOT / "out"),
        ("deliverables/scripts", REPO_ROOT / "scripts"),
        ("deliverables/public", REPO_ROOT / "public"),
    ]
    if plates_only:
        targets = [("deliverables/public/plates-3d", REPO_ROOT / "public" / "plates-3d")]
    for sub, local_target in targets:
        local_target.mkdir(parents=True, exist_ok=True)
        subprocess.run(
            [sys.executable, "-m", "modal", "volume", "get", "--force", vol_name, sub, str(local_target.parent)],
            env=modal_env(env_map),
            check=plates_only,
        )


def modal_run(args: argparse.Namespace, cfg: dict[str, Any], env_map: dict[str, str]) -> int:
    gpu = modal_gpu(args, cfg)
    vol_name = cfg["modal"]["volume_name"]

    scoped_task = args.tasks.strip()
    if scoped_task in {"blender", "blender-void"}:
        if args.input or args.lut or args.comfy_workflow or args.comp or args.frames or args.hf_comp:
            raise SystemExit("Standalone Blender renders studio rigs only; pass --blender-spec and optional --gpu, not reel or footage flags.")
        if scoped_task == "blender-void":
            if args.blender_spec:
                raise SystemExit("The void test runs the three stock rigs; do not pass --blender-spec.")
            return subprocess.run([sys.executable, "-m", "modal", "run", f"{STUDIO_RIGS_MODAL_PATH}::studio_rigs",
                                   "--void-test", "--gpu", gpu], env=modal_env(env_map), check=False).returncode
        spec = args.blender_spec or "heavy-stack-cloud-only/templates/rigs/qc.json"
        sys.path.insert(0, str(CLOUD_ROOT / "cloud"))
        from studio_rigs_v2.studio_rig_spec import parse_job, read_spec

        try:
            data = read_spec(spec, REPO_ROOT)
            parse_job(data)
        except (OSError, ValueError) as exc:
            raise SystemExit(f"Invalid Blender spec: {exc}") from exc
        return subprocess.run([sys.executable, "-m", "modal", "run", f"{STUDIO_RIGS_MODAL_PATH}::studio_rigs",
                               "--spec", json.dumps(data), "--gpu", gpu], env=modal_env(env_map), check=False).returncode
    if scoped_task in {"groq", "measure-reel", "storyteller-review", "storyteller-spatial", "storyteller-round2"}:
        source = (REPO_ROOT / args.input).resolve()
        if not source.is_relative_to(REPO_ROOT) or not source.is_file() or source.suffix.lower() != ".mp4":
            raise SystemExit("Choose an existing MP4 inside the Heavy workspace for this scoped task.")
        if scoped_task in {"storyteller-review", "storyteller-spatial", "storyteller-round2"}:
            if gpu != "AUTO":
                raise SystemExit("Storyteller review uses AUTO (RTX-PRO-6000 / L40S).")
            if scoped_task == "storyteller-spatial":
                return subprocess.run([sys.executable, "-m", "modal", "run", f"{STACK_MODAL_PATH}::prepare_storyteller"],
                                      env={**modal_env(env_map), "REEL_HEAVY_REVIEW_PHASE":"storyteller-spatial", "REEL_HEAVY_REVIEW_INPUT":str(source)}, check=False).returncode
            return subprocess.run([sys.executable, "-m", "modal", "run", f"{STORYTELLER_MODAL_PATH}::build"],
                                  env={**modal_env(env_map), "REEL_STORYTELLER_INPUT": str(source), "REEL_STORYTELLER_ROUND":"2" if scoped_task == "storyteller-round2" else "1"}, check=False).returncode
        return subprocess.run(
            [sys.executable, "-m", "modal", "run", MODAL_ENTRYPOINT, "--mode", scoped_task, "--gpu", gpu],
            env={**modal_env(env_map), "REEL_GROQ_SOURCE": str(source)}, check=False,
        ).returncode

    rel_in = ""
    if args.input:
        local_in = (REPO_ROOT / args.input).resolve()
        if not local_in.is_file() or not local_in.is_relative_to(REPO_ROOT):
            raise SystemExit("Choose an existing input video inside the Heavy workspace.")
        rel_in = local_in.relative_to(REPO_ROOT).as_posix()
        log_info(f"Uploading {rel_in} -> Modal Volume `{vol_name}`...")
        modal_cli(["volume", "put", "--force", vol_name, str(local_in), f"uploads/{rel_in}"], env_map)

    run_args = [
        "run", MODAL_ENTRYPOINT,
        "--mode", "run",
        "--gpu", gpu,
        "--tasks", args.tasks,
        "--brand", args.brand,
    ]
    if rel_in:
        run_args.extend(["--input-path", rel_in])
    if args.lut:
        run_args.extend(["--lut", args.lut])
    if args.blender_spec:
        run_args.extend(["--blender-spec", args.blender_spec])
    if args.comfy_workflow:
        run_args.extend(["--comfy-workflow", args.comfy_workflow])
    if args.comp:
        run_args.extend(["--comp", args.comp])
    if getattr(args, "frames", ""):
        run_args.extend(["--frames", args.frames])
    if getattr(args, "hf_comp", ""):
        run_args.extend(["--hf-comp", args.hf_comp])

    try:
        modal_cli(run_args, env_map)
    except subprocess.CalledProcessError:
        return 1
    modal_sync_down(cfg, env_map)
    return 0


def modal_status(env_map: dict[str, str]) -> int:
    modal_cli(["app", "list"], env_map, check=False)
    modal_cli(["volume", "list"], env_map, check=False)
    return 0


def modal_destroy(cfg: dict[str, Any], env_map: dict[str, str]) -> int:
    app_name = cfg["modal"]["app_name"]
    log_info(f"Stopping Modal app `{app_name}` (persistent Volume `{cfg['modal']['volume_name']}` preserved; ₹0 GPU burn)...")
    modal_cli(["app", "stop", "--yes", app_name], env_map, check=False)
    return 0


# ==============================================================================
# GCP PROVIDER (ON HOLD — READY WHEN NEEDED via --provider gcp)
# ==============================================================================


def gcloud_bin() -> str:
    found = shutil.which("gcloud")
    if not found:
        raise SystemExit(
            "Google Cloud CLI (`gcloud`) not found on PATH. "
            "Install it from https://cloud.google.com/sdk/docs/install and run `gcloud auth login`."
        )
    return found


def require_gcp_project(env_map: dict[str, str]) -> str:
    proj = env_map.get("GCP_PROJECT_ID", "").strip()
    if not proj:
        log_err("GCP_PROJECT_ID is missing in .env.")
        raise SystemExit(2)
    return proj


def save_state(state: dict[str, Any]) -> None:
    STAGING_DIR.mkdir(parents=True, exist_ok=True)
    STATE_FILE.write_text(json.dumps(state, indent=2), encoding="utf-8")


def load_state() -> dict[str, Any] | None:
    if not STATE_FILE.exists():
        return None
    try:
        return json.loads(STATE_FILE.read_text(encoding="utf-8"))
    except Exception:
        return None


def clear_state() -> None:
    if STATE_FILE.exists():
        STATE_FILE.unlink()


def run_gcloud(args: list[str], capture: bool = False, check: bool = True) -> subprocess.CompletedProcess[str]:
    return subprocess.run([gcloud_bin(), *args], text=True, capture_output=capture, check=check)


def gcloud_ssh_cmd(instance: str, zone: str, project: str, remote_cmd: str, check: bool = True) -> int:
    proc = subprocess.run(
        [gcloud_bin(), "compute", "ssh", instance, f"--zone={zone}", f"--project={project}", f"--command={remote_cmd}"],
        check=False,
    )
    if check and proc.returncode != 0:
        raise RuntimeError(f"Remote SSH command failed ({proc.returncode}): {remote_cmd}")
    return proc.returncode


def gcloud_scp(src: str, dst: str, zone: str, project: str, recurse: bool = False) -> None:
    cmd = [gcloud_bin(), "compute", "scp"]
    if recurse:
        cmd.append("--recurse")
    cmd.extend([src, dst, f"--zone={zone}", f"--project={project}"])
    subprocess.run(cmd, check=True)


def list_instances(project: str) -> list[dict[str, Any]]:
    proc = run_gcloud(["compute", "instances", "list", f"--project={project}", "--format=json"], capture=True, check=True)
    return json.loads(proc.stdout or "[]")


def delete_instance(instance: str, zone: str, project: str) -> None:
    run_gcloud(["compute", "instances", "delete", instance, f"--zone={zone}", f"--project={project}", "--quiet"], check=True)


def wait_for_ssh(instance: str, zone: str, project: str, timeout_sec: int = 300) -> None:
    deadline = time.time() + timeout_sec
    while time.time() < deadline:
        proc = subprocess.run(
            [gcloud_bin(), "compute", "ssh", instance, f"--zone={zone}", f"--project={project}", "--command=echo ready", "--quiet"],
            capture_output=True, text=True, check=False,
        )
        if proc.returncode == 0:
            return
        time.sleep(5)
    raise TimeoutError(f"Timed out waiting for SSH readiness on {instance} ({zone})")


def sync_up_to_vm(instance: str, zone: str, project: str, workspace_dir: str, cfg: dict[str, Any]) -> None:
    excludes = cfg.get("sync", {}).get("exclude_up", [])
    gcloud_ssh_cmd(instance, zone, project, f"sudo mkdir -p {workspace_dir} && sudo chown -R $USER:$USER {workspace_dir}")
    tar_bin = shutil.which("tar")
    if tar_bin:
        exclude_flags = []
        for pat in excludes:
            exclude_flags.extend(["--exclude", pat.rstrip("/")])
        tar_cmd = [tar_bin, "-cf", "-", *exclude_flags, "-C", str(REPO_ROOT), "."]
        ssh_cmd = [gcloud_bin(), "compute", "ssh", instance, f"--zone={zone}", f"--project={project}", f"--command=tar -xf - -C {workspace_dir}"]
        p1 = subprocess.Popen(tar_cmd, stdout=subprocess.PIPE)
        p2 = subprocess.Popen(ssh_cmd, stdin=p1.stdout)
        assert p1.stdout is not None
        p1.stdout.close()
        if p2.wait() != 0 or p1.wait() != 0:
            raise RuntimeError("Workspace tar+ssh sync failed")
        return
    for rel in ["package.json", "package-lock.json", "AGENTS.md", "GEMINI.md", "brand", "src", "scripts", "heavy-stack-cloud-only"]:
        lp = REPO_ROOT / rel
        if lp.exists():
            gcloud_scp(str(lp), f"{instance}:{workspace_dir}/", zone, project, recurse=lp.is_dir())


def sync_down_from_vm(instance: str, zone: str, project: str, workspace_dir: str) -> None:
    for rel_dir in ("brand", "out"):
        (REPO_ROOT / rel_dir).mkdir(parents=True, exist_ok=True)
        try:
            gcloud_scp(f"{instance}:{workspace_dir}/{rel_dir}", str(REPO_ROOT), zone, project, recurse=True)
        except subprocess.CalledProcessError:
            pass
    try:
        (REPO_ROOT / "scripts").mkdir(parents=True, exist_ok=True)
        gcloud_scp(f"{instance}:{workspace_dir}/scripts/*.words.json", str(REPO_ROOT / "scripts") + "/", zone, project, recurse=False)
    except subprocess.CalledProcessError:
        pass


def require_active_vm(env_map: dict[str, str]) -> tuple[str, dict[str, Any]]:
    project = require_gcp_project(env_map)
    state = load_state()
    if not state or not state.get("instance"):
        raise SystemExit("No active GCP VM recorded. Run `up --provider gcp` first.")
    return project, state


def gcp_up(args: argparse.Namespace, cfg: dict[str, Any], env_map: dict[str, str]) -> int:
    project = require_gcp_project(env_map)
    gcp_cfg = cfg["gcp"]
    tiers = gcp_cfg["gpu_tiers"]
    gpu_key = (args.gpu or gcp_cfg.get("default_gpu", "l4")).lower()
    if gpu_key not in tiers:
        raise SystemExit(f"Unknown GCP --gpu tier '{gpu_key}'. Choices: {list(tiers.keys())}")
    tier = tiers[gpu_key]
    zone = args.zone or env_map.get("GCP_ZONE", "").strip() or gcp_cfg.get("default_zone", "asia-south1-a")
    max_minutes = int(args.max_minutes or cfg["budget"].get("default_max_pod_minutes", 90))
    workspace_dir = gcp_cfg["workspace_dir"]
    provisioning = "STANDARD" if args.on_demand else gcp_cfg.get("default_provisioning_model", "SPOT")
    instance_name = f"{gcp_cfg.get('instance_prefix', 'reel-studio-v2')}-{gpu_key}-{int(time.time()) % 100000}"

    create_args = [
        "compute", "instances", "create", instance_name,
        f"--project={project}", f"--zone={zone}",
        f"--machine-type={tier['machine_type']}",
        f"--image-family={gcp_cfg['image_family']}", f"--image-project={gcp_cfg['image_project']}",
        f"--boot-disk-size={gcp_cfg.get('boot_disk_size_gb', 100)}GB",
        f"--boot-disk-type={gcp_cfg.get('boot_disk_type', 'pd-ssd')}",
        "--boot-disk-auto-delete", "--maintenance-policy=TERMINATE",
        f"--max-run-duration={max_minutes}m", "--instance-termination-action=DELETE",
        "--metadata=install-nvidia-driver=True", "--scopes=https://www.googleapis.com/auth/cloud-platform",
    ]
    if provisioning == "SPOT":
        create_args.append("--provisioning-model=SPOT")

    run_gcloud(create_args, check=True)
    save_state({"instance": instance_name, "project": project, "zone": zone, "workspace_dir": workspace_dir})
    wait_for_ssh(instance_name, zone, project)
    sync_up_to_vm(instance_name, zone, project, workspace_dir, cfg)
    gcloud_ssh_cmd(
        instance_name, zone, project,
        f"chmod +x {workspace_dir}/heavy-stack-cloud-only/cloud/*.sh && "
        f"nohup env GCP_ZONE='{zone}' GCP_PROJECT_ID='{project}' MAX_POD_MINUTES='{max_minutes}' "
        f"{workspace_dir}/heavy-stack-cloud-only/cloud/suicide_watchdog.sh > /tmp/suicide_watchdog.log 2>&1 &",
    )
    if not args.skip_provision:
        gcloud_ssh_cmd(instance_name, zone, project, f"cd {workspace_dir} && WORKSPACE_DIR='{workspace_dir}' HF_TOKEN='{env_map.get('HF_TOKEN', '')}' bash heavy-stack-cloud-only/cloud/provision_pod.sh")
    if not args.no_labs:
        gcloud_ssh_cmd(instance_name, zone, project, f"cd {workspace_dir} && nohup env WORKSPACE_DIR='{workspace_dir}' python3 heavy-stack-cloud-only/cloud/cloud_labs_server.py > /tmp/cloud_labs.log 2>&1 &")
    return 0


# ==============================================================================
# UNIFIED DISPATCHER
# ==============================================================================


def cmd_doctor(args: argparse.Namespace) -> int:
    env_map = load_env_map()
    cfg = load_config() if yaml is not None else None
    provider = resolve_provider(args)
    if provider == "modal":
        return 0 if modal_doctor(cfg, env_map) else 1
    log_info("=== heavy-stack-cloud-only :: GCP Doctor (on hold) ===")
    log_info(f"[{'OK' if shutil.which('gcloud') else 'WARN'}] gcloud: {shutil.which('gcloud') or 'not found'}")
    log_info(f"[{'OK' if env_map.get('GCP_PROJECT_ID') else 'WARN'}] GCP_PROJECT_ID")
    return 0


def cmd_up(args: argparse.Namespace) -> int:
    cfg = load_config()
    env_map = load_env_map()
    if resolve_provider(args) == "modal":
        return modal_up(args, cfg, env_map)
    return gcp_up(args, cfg, env_map)


def cmd_labs(args: argparse.Namespace) -> int:
    cfg = load_config()
    env_map = load_env_map()
    if resolve_provider(args) == "modal":
        return modal_labs(args, cfg, env_map)
    if args.brand_phase2_build or args.brand_phase2:
        raise SystemExit("Heavy Stack Brand Lab Phase 2 is scoped to Modal.")
    project, state = require_active_vm(env_map)
    ports = cfg["gcp"]["ports"]
    forwards = [
        f"-L {ports['brand_lab']}:127.0.0.1:{ports['brand_lab']}",
        f"-L {ports['storyboard']}:127.0.0.1:{ports['storyboard']}",
        f"-L {ports['color_lab']}:127.0.0.1:{ports['color_lab']}",
        f"-L {ports['comfyui']}:127.0.0.1:{ports['comfyui']}",
    ]
    return int(subprocess.run([gcloud_bin(), "compute", "ssh", state["instance"], f"--zone={state['zone']}", f"--project={project}", "--", "-N", *forwards], check=False).returncode)


def cmd_run(args: argparse.Namespace) -> int:
    cfg = load_config()
    env_map = load_env_map()
    if resolve_provider(args) == "modal":
        return modal_run(args, cfg, env_map)
    if args.tasks.strip() == "blender-void":
        raise SystemExit("The Blender void test is available only on Modal.")
    project, state = require_active_vm(env_map)
    ws = state["workspace_dir"]
    if args.input:
        local_in = Path(args.input) if Path(args.input).is_absolute() else (REPO_ROOT / args.input)
        if local_in.exists():
            rel_in = local_in.relative_to(REPO_ROOT).as_posix()
            gcloud_ssh_cmd(state["instance"], state["zone"], project, f"mkdir -p {ws}/{Path(rel_in).parent.as_posix()}")
            gcloud_scp(str(local_in), f"{state['instance']}:{ws}/{rel_in}", state["zone"], project)
    parts = [f"cd {ws} && HF_TOKEN='{env_map.get('HF_TOKEN', '')}' GROQ_API_KEY='{env_map.get('GROQ_API_KEY', '')}' python3 heavy-stack-cloud-only/cloud/remote_pipeline.py --repo-dir '{ws}' --tasks '{args.tasks}' --brand '{args.brand}'"]
    if args.input:
        parts.append(f"--input '{args.input}'")
    if args.lut:
        parts.append(f"--lut '{args.lut}'")
    if args.blender_spec:
        parts.append(f"--blender-spec '{args.blender_spec}'")
    if args.comfy_workflow:
        parts.append(f"--comfy-workflow '{args.comfy_workflow}'")
    if args.comp:
        parts.append(f"--comp '{args.comp}'")
    gcloud_ssh_cmd(state["instance"], state["zone"], project, " ".join(parts))
    sync_down_from_vm(state["instance"], state["zone"], project, ws)
    return 0


def cmd_sync_up(args: argparse.Namespace) -> int:
    cfg = load_config()
    env_map = load_env_map()
    if resolve_provider(args) == "modal":
        log_info("Modal syncs workspace automatically via `modal_app.py` Image + Volume.")
        return 0
    project, state = require_active_vm(env_map)
    sync_up_to_vm(state["instance"], state["zone"], project, state["workspace_dir"], cfg)
    return 0


def cmd_sync_down(args: argparse.Namespace) -> int:
    cfg = load_config()
    env_map = load_env_map()
    if resolve_provider(args) == "modal":
        modal_sync_down(cfg, env_map)
        return 0
    project, state = require_active_vm(env_map)
    sync_down_from_vm(state["instance"], state["zone"], project, state["workspace_dir"])
    return 0


def cmd_status(args: argparse.Namespace) -> int:
    env_map = load_env_map()
    if resolve_provider(args) == "modal":
        return modal_status(env_map)
    project = require_gcp_project(env_map)
    for inst in list_instances(project):
        log_info(f"  - name={inst.get('name')} status={inst.get('status')}")
    return 0


def cmd_destroy(args: argparse.Namespace) -> int:
    cfg = load_config()
    env_map = load_env_map()
    if resolve_provider(args) == "modal":
        return modal_destroy(cfg, env_map)
    project, state = require_active_vm(env_map)
    if not args.skip_sync:
        sync_down_from_vm(state["instance"], state["zone"], project, state["workspace_dir"])
    delete_instance(state["instance"], state["zone"], project)
    clear_state()
    return 0


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(description="Thin Windows controller for reel-studio-heavy cloud GPU sessions (Modal primary, GCP on hold).")
    parser.add_argument("--provider", choices=["modal", "gcp"], default=None, help="Override active_provider in cloud_config.yaml")
    sub = parser.add_subparsers(dest="command", required=True)

    p_doc = sub.add_parser("doctor", help="Verify local thin setup (₹0 spend)")
    p_doc.set_defaults(func=cmd_doctor)

    p_gpu = sub.add_parser("check-gpu", help="Verify live Modal GPU, CUDA, Node, FFmpeg, and Chrome")
    p_gpu.add_argument("--gpu", default=None, help="Modal: AUTO (default) | RTX-PRO-6000 | L40S")
    p_gpu.set_defaults(func=lambda a: modal_check_gpu(a, load_config(), load_env_map()))

    p_up = sub.add_parser("up", help="Provision Modal cache Volume (or launch GCP VM with --provider gcp)")
    p_up.add_argument("--gpu", default=None, help="Modal: AUTO | RTX-PRO-6000 | L40S; GCP: l4 | l4-highmem")
    p_up.add_argument("--zone", default=None)
    p_up.add_argument("--max-minutes", type=int, default=None)
    p_up.add_argument("--on-demand", action="store_true")
    p_up.add_argument("--keep-alive-for-labs", action="store_true")
    p_up.add_argument("--skip-provision", action="store_true")
    p_up.add_argument("--no-labs", action="store_true")
    p_up.set_defaults(func=cmd_up)

    p_labs = sub.add_parser("labs", help="Open token-guarded modal.forward() tunnels (or GCP SSH tunnel)")
    p_labs.add_argument("--gpu", default=None, help="Modal: L4 (default) | RTX-PRO-6000 | L40S")
    p_labs.add_argument("--restart", action="store_true")
    lab_mode = p_labs.add_mutually_exclusive_group()
    lab_mode.add_argument("--stack-storyboard", action="store_true", help="Modal: publish only the Listening Seat storyboard")
    lab_mode.add_argument("--storyteller-storyboard", action="store_true", help="Modal: publish only the Storyteller storyboard")
    lab_mode.add_argument("--storyteller-round2", action="store_true", help="Modal: publish the in-context Storyteller Round 2 storyboard")
    lab_mode.add_argument("--color-video", default="", help="Modal only: open scoped Color Lab for this MP4")
    lab_mode.add_argument("--brand-phase2-build", action="store_true", help="Modal: render and download the new Phase 2 Brand Lab samples")
    lab_mode.add_argument("--brand-phase2", action="store_true", help="Modal: open only the independent Phase 2 Brand Lab (CPU playback)")
    p_labs.add_argument("--color-output", default="out/color-lab", help="Local grade destination for --color-video")
    p_labs.set_defaults(func=cmd_labs)

    p_run = sub.add_parser("run", help="Run unified cloud remote_pipeline.py and sync outputs back")
    p_run.add_argument("--gpu", default=None, help="Modal: AUTO (default) | RTX-PRO-6000 | L40S")
    p_run.add_argument("--input", default="")
    p_run.add_argument("--tasks", default="audio,transcribe,color,remotion",
                        help="Comma-separated pipeline tasks, or standalone `groq`, `blender`, or `blender-void` on Modal")
    p_run.add_argument("--brand", default="brand/BRAND.md")
    p_run.add_argument("--lut", default="")
    p_run.add_argument("--blender-spec", default="")
    p_run.add_argument("--comfy-workflow", default="")
    p_run.add_argument("--comp", default="")
    p_run.add_argument("--frames", default="")
    p_run.add_argument("--hf-comp", default="")
    p_run.set_defaults(func=cmd_run)

    p_su = sub.add_parser("sync-up", help="Sync local repo to cloud")
    p_su.set_defaults(func=cmd_sync_up)

    p_sd = sub.add_parser("sync-down", help="Download outputs back to local disk")
    p_sd.set_defaults(func=cmd_sync_down)

    p_st = sub.add_parser("status", help="Show active cloud apps/volumes/instances")
    p_st.set_defaults(func=cmd_status)

    p_des = sub.add_parser("destroy", help="Stop Modal app (preserving cache Volume) or delete GCP VM")
    p_des.add_argument("--skip-sync", action="store_true")
    p_des.set_defaults(func=cmd_destroy)

    return parser


def main() -> int:
    parser = build_parser()
    args = parser.parse_args()
    return int(args.func(args))


if __name__ == "__main__":
    raise SystemExit(main())
