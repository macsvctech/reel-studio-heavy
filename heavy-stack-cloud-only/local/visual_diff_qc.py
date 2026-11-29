#!/usr/bin/env python3
"""
Local Visual-Diff QC helper for Blender 3D RGBA plates (max 3 passes).

Fetches a 64-sample hero preview PNG (`qc_pass_<N>.png`) from the active GCP VM
via `gcloud compute scp` (or reads a local preview PNG), overlays the Instagram
4:5 safe band (`y285–y1635`) and center hairline guide using Pillow or FFmpeg,
and saves the annotated check image under `heavy-stack-cloud-only/staging/qc/`
for Antigravity vision inspection.
"""

from __future__ import annotations

import argparse
import shutil
import subprocess
import sys
from pathlib import Path

SCRIPT_DIR = Path(__file__).resolve().parent
CLOUD_ROOT = SCRIPT_DIR.parent
STAGING_QC = CLOUD_ROOT / "staging" / "qc"

# Import helpers from sibling module
sys.path.insert(0, str(SCRIPT_DIR))
from cloud_session import gcloud_scp, load_env_map, require_active_vm  # noqa: E402


SAFE_Y_MIN = 285
SAFE_Y_MAX = 1635
WIDTH = 1080
HEIGHT = 1920


def annotate_safe_zone(src_png: Path, dst_png: Path, plate: str, pass_num: int) -> None:
    dst_png.parent.mkdir(parents=True, exist_ok=True)
    try:
        from PIL import Image, ImageDraw  # type: ignore

        img = Image.open(src_png).convert("RGBA")
        if img.size != (WIDTH, HEIGHT):
            img = img.resize((WIDTH, HEIGHT))
        overlay = Image.new("RGBA", (WIDTH, HEIGHT), (0, 0, 0, 0))
        draw = ImageDraw.Draw(overlay)

        draw.rectangle([0, 0, WIDTH, SAFE_Y_MIN], fill=(220, 40, 40, 55))
        draw.rectangle([0, SAFE_Y_MAX, WIDTH, HEIGHT], fill=(220, 40, 40, 55))
        draw.line([(0, SAFE_Y_MIN), (WIDTH, SAFE_Y_MIN)], fill=(211, 178, 119, 230), width=4)
        draw.line([(0, SAFE_Y_MAX), (WIDTH, SAFE_Y_MAX)], fill=(211, 178, 119, 230), width=4)
        draw.line([(0, HEIGHT // 2), (WIDTH, HEIGHT // 2)], fill=(122, 150, 132, 180), width=2)
        draw.line([(WIDTH // 2, 0), (WIDTH // 2, HEIGHT)], fill=(122, 150, 132, 140), width=2)
        draw.text((28, SAFE_Y_MIN + 12), f"{plate} | QC PASS {pass_num}/3 | IG 4:5 SAFE BAND (y285-y1635)", fill=(244, 241, 225, 255))

        composed = Image.alpha_composite(img, overlay)
        composed.save(dst_png)
        return
    except ImportError:
        pass

    ffmpeg = shutil.which("ffmpeg")
    if not ffmpeg:
        shutil.copy2(src_png, dst_png)
        return

    vf = (
        f"scale={WIDTH}:{HEIGHT},"
        f"drawbox=x=0:y=0:w={WIDTH}:h={SAFE_Y_MIN}:color=red@0.22:t=fill,"
        f"drawbox=x=0:y={SAFE_Y_MAX}:w={WIDTH}:h={HEIGHT - SAFE_Y_MAX}:color=red@0.22:t=fill,"
        f"drawbox=x=0:y={SAFE_Y_MIN}:w={WIDTH}:h=4:color=0xd3b277@0.9:t=fill,"
        f"drawbox=x=0:y={SAFE_Y_MAX}:w={WIDTH}:h=4:color=0xd3b277@0.9:t=fill"
    )
    subprocess.run([ffmpeg, "-v", "error", "-y", "-i", str(src_png), "-vf", vf, str(dst_png)], check=True)


def main() -> int:
    parser = argparse.ArgumentParser(description="Fetch & annotate 3D Blender QC preview frame (max 3 passes).")
    parser.add_argument("--plate", required=True, help="Plate name (e.g. glass_stat_card)")
    parser.add_argument("--pass-num", type=int, default=1, choices=[1, 2, 3], help="QC pass number (1..3 max)")
    parser.add_argument("--local-png", default="", help="Optional local PNG instead of fetching from VM")
    args = parser.parse_args()

    STAGING_QC.mkdir(parents=True, exist_ok=True)
    raw_png = STAGING_QC / f"{args.plate}_qc_pass_{args.pass_num}.png"
    safe_png = STAGING_QC / f"{args.plate}_qc_pass_{args.pass_num}_safezone.png"

    if args.local_png:
        src = Path(args.local_png)
        if not src.exists():
            raise SystemExit(f"Local preview PNG not found: {src}")
        shutil.copy2(src, raw_png)
    else:
        env_map = load_env_map()
        project, state = require_active_vm(env_map)
        ws = state["workspace_dir"]
        remote_png = f"{state['instance']}:{ws}/public/plates-3d/{args.plate}/qc_pass_{args.pass_num}.png"
        gcloud_scp(remote_png, str(raw_png), state["zone"], project, recurse=False)

    annotate_safe_zone(raw_png, safe_png, args.plate, args.pass_num)
    print(f"QC pass {args.pass_num}/3 saved for vision inspection: {safe_png}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
