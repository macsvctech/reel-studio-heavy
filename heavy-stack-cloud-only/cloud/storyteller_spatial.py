"""Isolated, source-aligned foreground layers for Storyteller's picture gate."""
from __future__ import annotations

import json
import subprocess
from pathlib import Path

from remote_pipeline import task_color


def prepare(root: Path, source: Path, grade: Path, plan: dict, destination: Path, assets: dict) -> dict:
    import cv2
    import numpy as np
    import torch
    from PIL import Image
    from vfx_beat import build_mattes

    if not torch.cuda.is_available():
        raise RuntimeError("Storyteller mattes require CUDA")
    cv2.setNumThreads(4)
    destination.mkdir(parents=True, exist_ok=True)
    report = {"workflow": assets["workflow"], "gpu": torch.cuda.get_device_name(), "windows": {}}
    for window in plan["spatial"]:
        name = window["id"]
        beat = next(b for b in plan["beats"] if b["id"] == window["beat"])
        frame = beat["sourceFrame"] + window["from"]
        count = window["to"] - window["from"]
        take = destination / f"{name}-grade.mp4"
        task_color(source, root, str(grade), destination=take, start_sec=frame / 30, duration_sec=count / 30)
        c = window["crop"]
        vf = f"crop={c['width']}:1080:{c['x']}:0,scale=540:960:flags=lanczos,setsar=1"
        ff = ["ffmpeg", "-hide_banner", "-loglevel", "error", "-y", "-i", str(take), "-an", "-vf", vf]
        raw = subprocess.check_output(ff + ["-pix_fmt", "rgb24", "-f", "rawvideo", "-"])
        if len(raw) != count * 540 * 960 * 3:
            raise RuntimeError(f"{name}: wrong frame count in the cloud plate")
        rgb = np.frombuffer(raw, dtype=np.uint8).reshape(count, 960, 540, 3)
        mattes = build_mattes(rgb, assets)
        folder = destination / name
        folder.mkdir(exist_ok=True)
        for i in range(count):
            rgba = np.dstack((rgb[i], mattes[i]))
            Image.fromarray(rgba).save(folder / f"fg-{i:03}.png", compress_level=2)
        plate = destination / f"{name}.mp4"
        subprocess.run(ff + ["-c:v", "libx264", "-crf", "15", "-pix_fmt", "yuv420p", str(plate)], check=True)
        probe = json.loads(subprocess.check_output(["ffprobe", "-v", "error", "-select_streams", "v:0", "-show_streams", "-of", "json", str(plate)]))["streams"][0]
        if (int(probe["width"]), int(probe["height"]), int(probe["nb_frames"]), probe["avg_frame_rate"]) != (540, 960, count, "30/1"):
            raise RuntimeError(f"{name}: encoded plate does not match the foreground sequence")
        take.unlink()
        report["windows"][name] = {"fromSourceFrame":frame, "frames":count, "crop":c, "maskCoverage":round(float((mattes > 128).mean()),4)}
        print(f"[storyteller] Verified {name}: {count} paired plate and foreground frames", flush=True)
    # These wider samples are for tracking the real mic gesture, not the edit.
    for reel_frame in (1347, 1367, 1382, 1395, 1420, 1435, 1440):
        beat = next(b for b in plan["beats"] if b["id"] == "06")
        stamp = (beat["sourceFrame"] + reel_frame - beat["from"]) / 30
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-ss", f"{stamp:.9f}", "-i", str(source),
                        "-frames:v", "1", "-vf", "scale=640:-2", str(destination / f"mic-{reel_frame}.jpg")], check=True)
    (destination / "spatial.json").write_text(json.dumps(report, indent=2) + "\n")
    return report
