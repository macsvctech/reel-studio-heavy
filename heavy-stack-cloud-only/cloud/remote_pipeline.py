#!/usr/bin/env python3
"""
Unified Cloud GPU Worker (`remote_pipeline.py`) — RunPod Linux GPU ONLY.

Accepts:
  --input <raw_clip.mp4>
  --tasks audio,transcribe,cutout,depth,upscale,blender,color,remotion
  --brand <path_to_BRAND.md>
  --lut <path_to_grade.cube>
  --blender-spec <json_or_path>
  --comfy-workflow <template_id>
  --comp <RemotionCompId>

CLEAN-PLATE COMPOSITING RULE:
  NEVER pass clean talking-head footage through a generative diffusion VAE.
  Generate only masked cutouts, depth maps, 3D RGBA plates, or isolated B-roll,
  and composite them over the untouched original video (graded via `grade.cube`).
"""

from __future__ import annotations

import argparse
import json
import os
import re
import subprocess
import time
import urllib.request
from pathlib import Path
from typing import Any


AUDIO_PY = Path("/workspace/venvs/audio/bin/python")
VFX_PY = Path("/workspace/venvs/vfx/bin/python")
COMFY_URL = os.environ.get("COMFY_URL", "http://127.0.0.1:8188")


def run_cmd(cmd: list[str], cwd: Path | None = None) -> None:
    print(f"[pipeline] $ {' '.join(cmd)}", flush=True)
    subprocess.run(cmd, cwd=str(cwd) if cwd else None, check=True)


def task_ingest(input_mp4: Path, repo_dir: Path) -> Path:
    """Normalize .mov/HEVC -> H.264 30fps mp4, detect scene cuts (0.05), and extract framing grid."""
    rec_dir = repo_dir / "public" / "recordings"
    rec_dir.mkdir(parents=True, exist_ok=True)
    target_mp4 = rec_dir / f"{input_mp4.stem}.mp4"
    if input_mp4.suffix.lower() != ".mp4" or input_mp4.resolve() != target_mp4.resolve():
        run_cmd([
            "ffmpeg", "-hide_banner", "-loglevel", "error", "-y",
            "-i", str(input_mp4),
            "-c:v", "libx264", "-preset", "medium", "-crf", "18", "-pix_fmt", "yuv420p",
            "-r", "30", "-c:a", "aac", "-b:a", "192k",
            str(target_mp4),
        ])
    else:
        target_mp4 = input_mp4

    out_dir = repo_dir / "out" / target_mp4.stem
    out_dir.mkdir(parents=True, exist_ok=True)

    # Detect cuts at low threshold 0.05
    cut_proc = subprocess.run(
        [
            "ffmpeg", "-v", "error", "-i", str(target_mp4),
            "-vf", "select='gt(scene,0.05)',metadata=print:file=-",
            "-f", "null", "-",
        ],
        capture_output=True,
        text=True,
        check=False,
    )
    cuts: list[dict[str, Any]] = []
    cur_t: float | None = None
    for line in (cut_proc.stdout + "\n" + cut_proc.stderr).splitlines():
        if "pts_time:" in line:
            try:
                cur_t = float(line.split("pts_time:")[1].split()[0])
            except Exception:
                cur_t = None
        elif "lavfi.scene_score=" in line and cur_t is not None:
            try:
                score = float(line.split("lavfi.scene_score=")[1].split()[0])
                cuts.append({"timeSec": round(cur_t, 3), "frame": round(cur_t * 30), "score": round(score, 4)})
            except Exception:
                pass
            cur_t = None
    (out_dir / "cuts.json").write_text(json.dumps(cuts, indent=2), encoding="utf-8")

    # Framing measurement grid
    grid_png = out_dir / "grid.png"
    subprocess.run(
        [
            "ffmpeg", "-v", "error", "-y", "-i", str(target_mp4),
            "-vf", "select=eq(n\\,150),drawgrid=w=108:h=96:t=2:c=red@0.5,drawgrid=w=540:h=480:t=4:c=yellow@0.9",
            "-vsync", "0", "-frames:v", "1", str(grid_png),
        ],
        check=False,
    )
    print(f"[ingest] Ready: {target_mp4} ({len(cuts)} cuts -> {out_dir / 'cuts.json'})")
    return target_mp4


def task_audio(input_mp4: Path, repo_dir: Path) -> Path:
    """Run DeepFilterNet3 (48 kHz voice cleanup) into public/audio-clean/."""
    out_dir = repo_dir / "public" / "audio-clean"
    out_dir.mkdir(parents=True, exist_ok=True)
    stem = input_mp4.stem
    raw_wav = out_dir / f"{stem}_48k_raw.wav"
    clean_wav = out_dir / f"{stem}_clean.wav"

    run_cmd([
        "ffmpeg", "-hide_banner", "-loglevel", "error", "-y",
        "-i", str(input_mp4),
        "-vn", "-acodec", "pcm_s16le", "-ar", "48000", "-ac", "1",
        str(raw_wav),
    ])

    py_bin = str(AUDIO_PY if AUDIO_PY.exists() else "python3")
    df_script = (
        "from df.enhance import enhance, init_df, load_audio, save_audio\n"
        f"model, df_state, _ = init_df()\n"
        f"audio, _ = load_audio('{raw_wav}', sr=df_state.sr())\n"
        "enhanced = enhance(model, df_state, audio)\n"
        f"save_audio('{clean_wav}', enhanced, df_state.sr())\n"
    )
    run_cmd([py_bin, "-c", df_script])
    if raw_wav.exists():
        raw_wav.unlink()
    print(f"[audio] Clean 48 kHz voice written: {clean_wav}")
    return clean_wav


def task_transcribe(input_mp4: Path, repo_dir: Path, clean_wav: Path | None = None) -> Path:
    """Run WhisperX (whisper-large-v3 + Wav2Vec2 forced alignment) -> [{text, startMs, endMs}]."""
    stem = input_mp4.stem
    audio_src = clean_wav if (clean_wav and clean_wav.exists()) else input_mp4
    scripts_out = repo_dir / "scripts" / f"{stem}.words.json"
    rec_out = repo_dir / "public" / "recordings" / f"{stem}.words.json"
    scripts_out.parent.mkdir(parents=True, exist_ok=True)
    rec_out.parent.mkdir(parents=True, exist_ok=True)

    py_bin = str(AUDIO_PY if AUDIO_PY.exists() else "python3")
    wx_script = f"""
import json, torch, whisperx
if not torch.cuda.is_available():
    raise RuntimeError("WhisperX requires CUDA on the cloud GPU worker.")
device = "cuda"
model = whisperx.load_model("large-v3", device, compute_type="float16")
audio = whisperx.load_audio({str(audio_src)!r})
result = model.transcribe(audio, batch_size=16)
lang = result.get("language", "en")
model_a, metadata = whisperx.load_align_model(language_code=lang, device=device)
aligned = whisperx.align(result["segments"], model_a, metadata, audio, device, return_char_alignments=False)
words = []
for seg in aligned.get("segments", []):
    for w in seg.get("words", []):
        txt = (w.get("word") or "").strip()
        if not txt or "start" not in w or "end" not in w:
            continue
        words.append({{
            "text": txt,
            "startMs": int(round(float(w["start"]) * 1000)),
            "endMs": int(round(float(w["end"]) * 1000)),
        }})
payload = json.dumps(words, indent=2)
open({str(scripts_out)!r}, "w", encoding="utf-8").write(payload)
open({str(rec_out)!r}, "w", encoding="utf-8").write(payload)
print(f"[transcribe] Aligned {{len(words)}} words -> {scripts_out}")
"""
    run_cmd([py_bin, "-c", wx_script])
    return scripts_out


def submit_comfy_workflow(workflow_path: Path, overrides: dict[str, Any] | None = None) -> dict[str, Any]:
    data = json.loads(workflow_path.read_text(encoding="utf-8"))
    prompt = data.get("prompt", data)
    if overrides:
        for node_id, patch in overrides.items():
            if node_id in prompt and isinstance(prompt[node_id], dict):
                prompt[node_id].setdefault("inputs", {}).update(patch)
    body = json.dumps({"prompt": prompt}).encode("utf-8")
    req = urllib.request.Request(
        f"{COMFY_URL}/prompt",
        data=body,
        headers={"Content-Type": "application/json"},
        method="POST",
    )
    with urllib.request.urlopen(req, timeout=30) as resp:
        queued = json.loads(resp.read().decode("utf-8"))
    prompt_id = queued.get("prompt_id")
    if not prompt_id:
        raise RuntimeError(f"ComfyUI did not return prompt_id: {queued}")

    # Poll /history/<prompt_id> until complete
    while True:
        time.sleep(2.0)
        with urllib.request.urlopen(f"{COMFY_URL}/history/{prompt_id}", timeout=30) as hresp:
            hist = json.loads(hresp.read().decode("utf-8"))
        if prompt_id in hist:
            result = hist[prompt_id]
            status = result.get("status", {})
            if status.get("status_str") != "success" or not status.get("completed"):
                raise RuntimeError(f"ComfyUI workflow {workflow_path.name} failed: {status}")
            return result


def resolve_workflow_stub(repo_dir: Path, name_or_id: str) -> Path:
    wf_dir = repo_dir / "heavy-stack-cloud-only" / "templates" / "workflows"
    direct = wf_dir / f"{name_or_id}.json"
    if direct.exists():
        return direct
    p = Path(name_or_id)
    if p.exists():
        return p
    raise FileNotFoundError(f"Workflow stub '{name_or_id}' not found in {wf_dir}")


def task_cutout(input_mp4: Path, repo_dir: Path, workflow_id: str) -> Path:
    """Clean-plate compliant subject matte extraction (SAM 3.1 or SAM 2.1 + BEN v2)."""
    out_dir = repo_dir / "public" / "mattes"
    out_dir.mkdir(parents=True, exist_ok=True)
    has_hf = bool(os.environ.get("HF_TOKEN", "").strip())
    chosen = workflow_id or ("sam3_ben2_cutout" if has_hf else "sam2_ben2_cutout_fallback")
    wf_path = resolve_workflow_stub(repo_dir, chosen)
    print(f"[cutout] Running ComfyUI matte workflow '{chosen}' (HF_TOKEN={'set' if has_hf else 'unset -> fallback'})")
    res = submit_comfy_workflow(
        wf_path,
        {"1": {"video": str(input_mp4)}, "9": {"filename_prefix": f"mattes/{input_mp4.stem}_matte"}},
    )
    manifest = out_dir / f"{input_mp4.stem}_cutout_manifest.json"
    manifest.write_text(json.dumps(res, indent=2), encoding="utf-8")
    return manifest


def task_vfx_beat(input_mp4: Path, output_mp4: Path, assets: dict[str, str]) -> dict:
    """Run the standalone cutout/Blender path without the illustrative ComfyUI graphs."""
    from vfx_beat import composite_beat

    return composite_beat(input_mp4, output_mp4, assets)


def task_depth(input_mp4: Path, repo_dir: Path, workflow_id: str) -> Path:
    """Generate temporal-consistent depth map pass via Video Depth Anything / DA3."""
    out_dir = repo_dir / "public" / "mattes"
    out_dir.mkdir(parents=True, exist_ok=True)
    wf_path = resolve_workflow_stub(repo_dir, workflow_id or "video_depth_anything")
    res = submit_comfy_workflow(
        wf_path,
        {"1": {"video": str(input_mp4)}, "9": {"filename_prefix": f"mattes/{input_mp4.stem}_depth"}},
    )
    manifest = out_dir / f"{input_mp4.stem}_depth_manifest.json"
    manifest.write_text(json.dumps(res, indent=2), encoding="utf-8")
    return manifest


def task_upscale(input_mp4: Path, repo_dir: Path, workflow_id: str) -> Path:
    """Run SeedVR2 upscaler ONLY on isolated B-roll / archival plates (Clean-Plate Rule)."""
    out_dir = repo_dir / "public" / "broll-ai"
    out_dir.mkdir(parents=True, exist_ok=True)
    wf_path = resolve_workflow_stub(repo_dir, workflow_id or "seedvr2_upscale")
    res = submit_comfy_workflow(
        wf_path,
        {"1": {"video": str(input_mp4)}, "9": {"filename_prefix": f"broll-ai/{input_mp4.stem}_seedvr2"}},
    )
    manifest = out_dir / f"{input_mp4.stem}_upscale_manifest.json"
    manifest.write_text(json.dumps(res, indent=2), encoding="utf-8")
    return manifest


def task_blender(repo_dir: Path, blender_spec: str) -> None:
    """Render alpha-capable 3D plate (.mov ProRes 4444 or .webm VP9 RGBA) via headless Blender."""
    spec_data: dict[str, Any] = {}
    if blender_spec:
        sp = Path(blender_spec)
        spec_data = json.loads(sp.read_text(encoding="utf-8")) if sp.exists() else json.loads(blender_spec)
    rig_name = spec_data.get("rig", "glass_stat_card")
    fmt = spec_data.get("format", "mov")
    qc_pass = int(spec_data.get("qc_pass", 0))

    cmd = [
        "blender", "--background", "--python-exit-code", "1",
        "--python", str(repo_dir / "heavy-stack-cloud-only" / "cloud" / "build_master_rigs.py"),
        "--",
        "--repo-dir", str(repo_dir),
        "--assets-dir", "/workspace/taste-assets",
        "--render-rig", rig_name,
        "--format", fmt,
    ]
    if qc_pass > 0:
        cmd.extend(["--qc-pass", str(qc_pass)])
    if blender_spec:
        cmd.extend(["--spec", blender_spec])
    run_cmd(cmd, cwd=repo_dir)
    plate_dir = repo_dir / "public" / "plates-3d" / rig_name
    plate = plate_dir / (f"qc_pass_{qc_pass}.png" if qc_pass > 0 else f"{rig_name}_rgba.{fmt}")
    run_cmd([
        "ffprobe", "-v", "error", "-select_streams", "v:0",
        "-show_entries", "stream=codec_name,width,height,pix_fmt,r_frame_rate",
        "-of", "json", str(plate),
    ], cwd=repo_dir)


def task_color(input_mp4: Path, repo_dir: Path, lut_arg: str, *, destination: Path | None = None,
               start_sec: float | None = None, duration_sec: float | None = None) -> Path:
    """Grade untouched original video identically with Color Lab / film-stock .cube via FFmpeg."""
    lut_path = Path(lut_arg) if lut_arg else (repo_dir / "out" / "color-lab" / "grade.cube")
    if not lut_path.is_absolute():
        lut_path = repo_dir / lut_path
    exact_filter = None
    if lut_path.suffix == ".json":
        grade = json.loads(lut_path.read_text(encoding="utf-8"))
        cube = Path(grade["cubePath"])
        if cube.is_absolute() or not (repo_dir / cube).resolve().is_relative_to(repo_dir.resolve()):
            raise ValueError("Color Lab cube must be relative to the project.")
        prefix = f"lut3d=file='{cube.as_posix()}':interp=tetrahedral"
        exact_filter = grade["ffmpegFilter"]
        if not re.fullmatch(re.escape(prefix) + r"(?:,unsharp=lx=5:ly=5:la=-?\d+(?:\.\d+)?)?(?:,vignette=angle=\d+(?:\.\d+)?)?", exact_filter):
            raise ValueError("Unexpected Color Lab filter; expected saved LUT, unsharp, and vignette only.")
        lut_path = repo_dir / cube
        if not lut_path.is_file():
            raise FileNotFoundError(lut_path)
    if not lut_path.exists():
        fallback = repo_dir / "brand" / "grade.cube"
        lut_path = fallback if fallback.exists() else lut_path
    if not lut_path.exists():
        raise FileNotFoundError(f"LUT .cube file not found: {lut_path}")

    graded_mp4 = destination or repo_dir / "out" / input_mp4.stem / "graded_source.mp4"
    graded_mp4.parent.mkdir(parents=True, exist_ok=True)
    escaped_lut = lut_path.as_posix().replace(":", "\\:")

    run_cmd([
        "ffmpeg", "-hide_banner", "-loglevel", "error", "-y",
        *(["-ss", f"{start_sec:.9f}"] if start_sec is not None else []),
        "-i", str(input_mp4),
        *(["-t", f"{duration_sec:.9f}"] if duration_sec is not None else []),
        "-vf", exact_filter or f"lut3d=file='{escaped_lut}':interp=tetrahedral",
        "-c:v", "libx264", "-preset", "medium", "-crf", "17", "-pix_fmt", "yuv420p",
        "-r", "30", "-c:a", "aac", "-b:a", "192k",
        str(graded_mp4),
    ], cwd=repo_dir)
    print(f"[color] Graded clean plate written: {graded_mp4}")
    return graded_mp4


def task_hyperframes(repo_dir: Path, hf_comp: str) -> None:
    """Render HyperFrames plates/compositions on cloud GPU container without local RAM limits."""
    cmd = ["npx", "hyperframes", "render"]
    if hf_comp:
        cmd.append(hf_comp)
    run_cmd(cmd, cwd=repo_dir)


def task_remotion(input_mp4: Path | None, repo_dir: Path, comp_id: str, frames: str = "") -> Path:
    """Render Remotion with one worker to limit memory pressure."""
    if not comp_id:
        raise ValueError("--comp <CompositionId> is required for the `remotion` task.")
    if frames:
        check_dir = repo_dir / "out" / f"{comp_id}-check"
        check_dir.mkdir(parents=True, exist_ok=True)
        run_cmd([
            "npx", "remotion", "render", "src/index.ts", comp_id, str(check_dir),
            "--sequence", f"--frames={frames}", "--concurrency=1", "--log=error",
        ], cwd=repo_dir)
        print(f"[remotion] Cloud range check complete: {check_dir}")
        return check_dir

    out_name = f"{input_mp4.stem}.mp4" if input_mp4 else f"{comp_id}.mp4"
    out_path = repo_dir / "out" / out_name
    out_path.parent.mkdir(parents=True, exist_ok=True)
    run_cmd([
        "npx", "remotion", "render", "src/index.ts", comp_id, str(out_path),
        "--codec=h264", "--crf=17", "--concurrency=1", "--log=error",
    ], cwd=repo_dir)
    print(f"[remotion] Cloud render complete: {out_path}")
    return out_path


def main() -> int:
    parser = argparse.ArgumentParser(description="Unified Cloud GPU pipeline worker for reel-studio-heavy.")
    parser.add_argument("--input", default="", help="Path to source clip (e.g. public/recordings/take.mp4)")
    parser.add_argument(
        "--tasks",
        default="ingest,audio,transcribe",
        help="Comma-separated tasks: ingest,audio,transcribe,cutout,depth,upscale,blender,color,hyperframes,remotion",
    )
    parser.add_argument("--brand", default="brand/BRAND.md", help="Active brand sheet path")
    parser.add_argument("--lut", default="", help="Optional .cube LUT path")
    parser.add_argument("--blender-spec", default="", help="Optional Blender rig spec JSON or file path")
    parser.add_argument("--comfy-workflow", default="", help="Optional ComfyUI workflow stub ID")
    parser.add_argument("--comp", default="", help="Remotion Composition ID when `remotion` task is enabled")
    parser.add_argument("--frames", default="", help="Optional frame range (e.g. 675-870) for Remotion sequence check")
    parser.add_argument("--hf-comp", default="", help="Optional HyperFrames composition/target")
    parser.add_argument("--repo-dir", default="/workspace/reel-studio-heavy")
    args = parser.parse_args()

    repo_dir = Path(args.repo_dir).resolve()
    tasks = [t.strip().lower() for t in args.tasks.split(",") if t.strip()]
    input_mp4 = Path(args.input) if args.input else None
    if input_mp4 and not input_mp4.is_absolute():
        input_mp4 = repo_dir / input_mp4

    print(f"[pipeline] Tasks={tasks} Brand={args.brand} Input={input_mp4}")

    if "ingest" in tasks:
        if not input_mp4:
            raise SystemExit("--input is required for `ingest` task.")
        input_mp4 = task_ingest(input_mp4, repo_dir)

    clean_wav: Path | None = None
    if "audio" in tasks:
        if not input_mp4:
            raise SystemExit("--input is required for `audio` task.")
        clean_wav = task_audio(input_mp4, repo_dir)

    if "transcribe" in tasks:
        if not input_mp4:
            raise SystemExit("--input is required for `transcribe` task.")
        task_transcribe(input_mp4, repo_dir, clean_wav)

    if "cutout" in tasks:
        if not input_mp4:
            raise SystemExit("--input is required for `cutout` task.")
        task_cutout(input_mp4, repo_dir, args.comfy_workflow)

    if "depth" in tasks:
        if not input_mp4:
            raise SystemExit("--input is required for `depth` task.")
        task_depth(input_mp4, repo_dir, args.comfy_workflow)

    if "upscale" in tasks:
        if not input_mp4:
            raise SystemExit("--input is required for `upscale` task.")
        task_upscale(input_mp4, repo_dir, args.comfy_workflow)

    if "blender" in tasks:
        task_blender(repo_dir, args.blender_spec)

    if "color" in tasks:
        if not input_mp4:
            raise SystemExit("--input is required for `color` task.")
        task_color(input_mp4, repo_dir, args.lut)

    if "hyperframes" in tasks:
        task_hyperframes(repo_dir, args.hf_comp)

    if "remotion" in tasks:
        task_remotion(input_mp4, repo_dir, args.comp, args.frames)

    print("[pipeline] All requested tasks finished cleanly.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
