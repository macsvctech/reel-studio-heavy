"""Cloud-only measurements and media preparation for the 60-second stack review."""

from __future__ import annotations

import io
import json
import math
import re
import shutil
import subprocess
import sys
import tempfile
import time
from pathlib import Path

FF = ["ffmpeg", "-hide_banner", "-loglevel", "error", "-nostats", "-nostdin"]
FPS = 30
SOURCE_FRAMES = 1463


def check_plan(plan: dict) -> None:
    if (plan["fps"], plan["sourceFrames"], plan["totalFrames"]) != (FPS, SOURCE_FRAMES, 1800):
        raise ValueError("The Listening Seat review must be exactly 1,800 frames at 30 fps")
    beats = plan["beats"]
    marker = 0
    for i, beat in enumerate(beats, 1):
        if beat["id"] != f"{i:02d}" or beat["from"] != marker or beat["to"] <= marker:
            raise ValueError("Storyboard ranges must be contiguous and uniquely numbered")
        marker = beat["to"]
    if marker != 1800 or len(beats) != 7:
        raise ValueError("Expected seven preview beats covering the whole edit")
    demo = plan["demo"]
    if not 0 <= demo["excerptFrom"] < demo["excerptTo"] <= SOURCE_FRAMES or demo["framesPerPass"] != 117:
        raise ValueError("Invalid audio comparison frame range")
    for key in ("insert", "depth"):
        window = plan[key]
        if not 0 <= window["from"] < window["to"] <= SOURCE_FRAMES or not 60 <= window["to"] - window["from"] <= 180:
            raise ValueError(f"Invalid standalone VFX window: {key}")


def probe(path: Path) -> dict:
    return json.loads(subprocess.check_output([
        "ffprobe", "-v", "error", "-show_streams", "-show_format", "-of", "json", str(path),
    ]))


def check_source(path: Path) -> dict:
    info = probe(path)
    video, = [s for s in info["streams"] if s["codec_type"] == "video"]
    if (video["width"], video["height"], video["avg_frame_rate"], int(video["nb_frames"])) != (1080, 1920, "30/1", SOURCE_FRAMES):
        raise ValueError("Expected the measured 1080x1920/30, 1463-frame trimmed take")
    if not any(s["codec_type"] == "audio" for s in info["streams"]):
        raise ValueError("The take must contain its synchronized narration")
    return info


def measure(source: Path) -> tuple[dict, bytes]:
    from PIL import Image, ImageDraw

    info = check_source(source)
    # Keep actual source resolution for cut detection. Frames in the contact sheet
    # are reduced in the container; nothing decodes video on the thin client.
    cut_output = subprocess.check_output(FF + [
        "-i", str(source), "-an", "-vf", "select='gt(scene,0.05)',metadata=print:file=-",
        "-f", "null", "-",
    ], text=True)
    cuts = [round(float(t) * FPS) for t in re.findall(r"pts_time:([\d.]+)", cut_output)]
    frames = (72, 332, 801, 923, 1195, 1388)
    sheet = Image.new("RGB", (900, 1104), (13, 31, 23))
    draw = ImageDraw.Draw(sheet)
    for i, n in enumerate(frames):
        shot = subprocess.check_output(FF + [
            "-ss", f"{n / FPS:.7f}", "-i", str(source), "-an", "-vf", "scale=300:534",
            "-frames:v", "1", "-f", "image2pipe", "-vcodec", "png", "-",
        ])
        x, y = i % 3 * 300, i // 3 * 552
        with Image.open(io.BytesIO(shot)) as still:
            sheet.paste(still, (x, y))
        draw.text((x + 8, y + 535), f"f{n:04} / {n / FPS:.2f}s", fill=(244, 241, 225))
    payload = io.BytesIO()
    sheet.save(payload, "JPEG", quality=90)
    video = next(s for s in info["streams"] if s["codec_type"] == "video")
    return {"frames": SOURCE_FRAMES, "cuts": cuts, "samples": frames, "width": video["width"],
            "height": video["height"], "fps": FPS, "color_space": video.get("color_space"),
            "color_transfer": video.get("color_transfer"), "pixel_format": video["pix_fmt"]}, payload.getvalue()


def get_rgb(source: Path, path: Path, start: int, end: int):
    import numpy as np

    count = end - start
    subprocess.run(FF + ["-ss", f"{start / FPS:.8f}", "-i", str(source), "-map", "0:v:0",
                         "-an", "-pix_fmt", "rgb24", "-frames:v", str(count), "-f", "rawvideo", str(path)], check=True)
    if path.stat().st_size != count * 1080 * 1920 * 3:
        raise RuntimeError(f"Frame count mismatch for source window {start}–{end}")
    return np.memmap(path, dtype=np.uint8, mode="r", shape=(count, 1920, 1080, 3))


def encode_rgb(path: Path, frames, size=(1080, 1920), crf=16):
    w, h = size
    cmd = FF + ["-f", "rawvideo", "-pixel_format", "rgb24", "-video_size", f"{w}x{h}", "-framerate", "30",
                "-i", "pipe:0", "-an", "-vf", "scale=out_color_matrix=bt709,format=yuv420p",
                "-c:v", "libx264", "-preset", "veryfast", "-threads", "4", "-crf", str(crf),
                "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709",
                "-movflags", "+faststart", str(path)]
    with subprocess.Popen(cmd, stdin=subprocess.PIPE) as encoder:
        assert encoder.stdin is not None
        try:
            for frame in frames:
                encoder.stdin.write(frame.tobytes())
        finally:
            encoder.stdin.close()
        if encoder.wait():
            raise RuntimeError(f"Error encoding {path.name}")


def envelope(pos: int, length: int, attack: int, release: int) -> float:
    x = max(0., min(1., pos / attack, (length - 1 - pos) / release))
    return x * x * (3 - 2 * x)


def chair_insert(frames, mattes, plate_dir: Path):
    import cv2
    import numpy as np
    from PIL import Image, ImageFilter

    # The ink is on the plate, not the face. Pick a placement by measured
    # silhouette overlap rather than assuming centered vs right-sided framing.
    plate_h, plate_w = 580, 494
    plates = {}
    for path in sorted(plate_dir.glob("*.png")):
        with Image.open(path) as plate:
            if plate.mode != "RGBA" or plate.getchannel("A").getextrema() != (0, 255):
                raise RuntimeError("Expected real transparent Cycles RGBA frames")
            plates[int(path.stem)] = plate.resize((plate_w, plate_h), Image.Resampling.LANCZOS)
    if len(plates) != (len(frames) + 1) // 2:
        raise RuntimeError("Wrong number of CG insert frames")
    plate_alpha = np.asarray(plates[12].getchannel("A").resize((plate_w // 2, plate_h // 2))) > 120
    scores = []
    for x in (24, 60, 96, 132, 168):
        for y in (350, 404, 458, 512):
            mask = mattes[6:42:7, y // 2:y // 2 + plate_h // 2, x // 2:x // 2 + plate_w // 2]
            occ = (mask[:, plate_alpha] > 128).mean(axis=1)
            cost = abs(float(np.median(occ)) - 0.44) + max(0., float(np.max(occ)) - 0.72)
            scores.append((cost + (y - 350) / 8000, x, y, float(np.median(occ))))
    _, x, y, overlap = min(scores)

    def draw_frames():
        for i, frame in enumerate(frames):
            lo = plates[i // 2 * 2]
            hi = plates.get(i // 2 * 2 + 2)
            art = Image.blend(lo, hi, .5) if i % 2 and hi else lo.copy()
            # Smoothly reveals on the cut then gives the exact f888 recoil to
            # Blender geometry. Feather matte at the actual output resolution.
            amount = envelope(i, len(frames), 10, 18) * 0.94
            alpha = Image.fromarray(cv2.resize(mattes[i], (1080, 1920), interpolation=cv2.INTER_LINEAR))
            alpha = alpha.filter(ImageFilter.GaussianBlur(1.5)).crop((x, y, x + plate_w, y + plate_h))
            behind = np.asarray(art.getchannel("A"), dtype=np.float32) * (1 - np.asarray(alpha) / 255.) * amount
            art.putalpha(Image.fromarray(np.rint(behind).astype(np.uint8)))
            base = Image.fromarray(frame).convert("RGBA")
            base.alpha_composite(art, (x, y))
            yield np.asarray(base.convert("RGB"))

    return draw_frames(), {"xy": [x, y], "median_occlusion_pct": round(100 * overlap, 1), "plate_frames": len(plates)}


def infer_depth(frames, checkpoint: str):
    import cv2
    import numpy as np
    import torch

    sys.path.insert(0, "/opt/video-depth-anything")
    from video_depth_anything.video_depth import VideoDepthAnything

    model = VideoDepthAnything(encoder="vits", features=64, out_channels=[48, 96, 192, 384])
    model.load_state_dict(torch.load(checkpoint, map_location="cpu", weights_only=True), strict=True)
    model = model.to("cuda").eval()
    proxy = np.stack([cv2.resize(frame, (288, 512), interpolation=cv2.INTER_AREA) for frame in frames[::2]])
    with torch.inference_mode():
        disparity, _ = model.infer_video_depth(proxy, FPS // 2, input_size=392, device="cuda", fp32=False)
    disparity = np.asarray(disparity, dtype=np.float32)
    if disparity.shape != (len(proxy), 512, 288) or not np.isfinite(disparity).all():
        raise RuntimeError(f"Invalid shot-local relative depth: {disparity.shape}")
    del model
    torch.cuda.empty_cache()
    return disparity


def depth_room(frames, mattes, disparity):
    import cv2
    import numpy as np

    global_far = float(np.quantile(disparity, 0.05))
    global_near = float(np.quantile(disparity, 0.97))
    if global_near - global_far < 1e-6:
        raise RuntimeError("Depth pass is flat")
    points = np.random.default_rng(295).uniform(0, 1, size=(32, 5))
    row, col = np.ogrid[:512, :288]
    shaft = (np.exp(-((col - (70 + row * .22)) / 52) ** 2) * np.exp(-((row - 150) / 260) ** 2)).astype(np.float32)

    def result(i):
        frame, source_mask = frames[i], mattes[i]
        d = disparity[i // 2]
        if i % 2 and i // 2 + 1 < len(disparity):
            d = (d + disparity[i // 2 + 1]) * .5
        matte = cv2.resize(source_mask, (288, 512), interpolation=cv2.INTER_AREA)
        face_zone = d[72:210, 102:250][matte[72:210, 102:250] > 225]
        focus = float(np.median(face_zone)) if face_zone.size else global_near
        far = np.clip((focus - d) / max(focus - global_far, (global_near - global_far) * .26), 0, 1)
        # Shot-local hit f1150, softens gradually, then releases before the cut.
        power = envelope(i, len(frames), 34, 22)
        small = cv2.resize(frame, (288, 512), interpolation=cv2.INTER_AREA).astype(np.float32)
        # Mask-normalized convolution prevents skin from smearing across the matte edge.
        valid = (matte < 44).astype(np.float32)
        denom = cv2.GaussianBlur(valid, (0, 0), 4.3)
        blurred = cv2.GaussianBlur(small * valid[:, :, None], (0, 0), 4.3) / np.maximum(denom[:, :, None], 0.008)
        background = np.where(denom[:, :, None] > .008, blurred, small)
        background = background * (1 - .39 * far[:, :, None])
        background += (shaft * far * 17)[:, :, None] * np.array([1., .84, .60], np.float32)
        dust = np.zeros_like(far)
        for px, py, speed, brightness, radius in points:
            cx = round(px * 288 + 2.2 * math.sin(i / 34 + py * 25))
            cy = round((py * 512 - i * (.12 + .32 * speed)) % 512)
            cv2.circle(dust, (cx, cy), 1 + int(radius > .93), float(brightness * 22), -1, cv2.LINE_AA)
        background += (cv2.GaussianBlur(dust, (0, 0), .75) * far)[:, :, None] * np.array([1., .82, .56], np.float32)
        bg = cv2.resize(background, (1080, 1920), interpolation=cv2.INTER_LINEAR)
        protected = cv2.resize(matte.astype(np.float32) / 255., (1080, 1920), interpolation=cv2.INTER_LINEAR)
        mix = cv2.resize(far ** .7, (1080, 1920), interpolation=cv2.INTER_LINEAR) * np.clip(1 - protected, 0, 1) * (.91 * power)
        mixed = frame * (1 - mix[:, :, None]) + bg * mix[:, :, None]
        return np.clip(np.rint(mixed), 0, 255).astype(np.uint8)

    return result, {"relative_range_p05_p97": [global_far, global_near], "inferred_at_fps": 15,
                    "output_fps": FPS, "maps": len(disparity)}


def pcm_stats(path: Path) -> dict[str, float]:
    log = subprocess.run(["ffmpeg", "-hide_banner", "-loglevel", "info", "-nostats", "-nostdin", "-i", str(path),
                          "-vn", "-af", "loudnorm=print_format=json", "-f", "null", "-"],
                         text=True, capture_output=True, check=True).stderr
    match = re.search(r'\{\s*"input_i"[^}]+\}', log)
    if not match:
        raise RuntimeError(f"No loudness measurement for {path.name}")
    row = json.loads(match.group())
    return {"lufs": float(row["input_i"]), "dbtp": float(row["input_tp"])}


def build_audio_demo(source: Path, out: Path, demo: dict) -> dict:
    import wave

    import numpy as np

    rate = 48_000
    start = demo["excerptFrom"] * rate // FPS
    stop = demo["excerptTo"] * rate // FPS
    total = demo["framesPerPass"] * rate // FPS
    raw = subprocess.check_output(FF + ["-i", str(source), "-vn", "-af",
        f"aresample={rate},atrim=start_sample={start}:end_sample={stop}", "-ac", "1", "-f", "f32le", "-"])
    core = np.frombuffer(raw, dtype="<f4").astype(np.float64)
    if len(core) != stop - start:
        raise RuntimeError("A/B source excerpt does not match its timeline")
    ramp = np.linspace(0, 1, 288)
    core[:288] *= ramp
    core[-288:] *= ramp[::-1]
    delay = 1200  # 25 ms of headroom at the join; not a separate lead-in.
    dry = np.zeros(total, dtype=np.float64)
    dry[delay:delay + len(core)] = core
    wet = dry.copy()
    reflection = np.convolve(core, np.ones(9) / 9, mode="same")
    for seconds, gain in ((.071, .45), (.131, .35), (.217, .25), (.307, .17), (.431, .092)):
        i = delay + round(seconds * rate)
        length = min(len(core), total - i)
        wet[i:i + length] += reflection[:length] * gain

    def write(path, values):
        if np.max(np.abs(values)) >= 1:
            raise RuntimeError("Refusing to clip an A/B export")
        pcm24 = np.rint(values * 8388607).astype("<i4").view(np.uint8).reshape(-1, 4)[:, :3]
        with wave.open(str(path), "wb") as handle:
            handle.setparams((1, 3, rate, len(values), "NONE", "not compressed"))
            handle.writeframes(pcm24.tobytes())

    paths = (out / "demo-echo.wav", out / "demo-source.wav")
    signals = [wet, dry]
    values = []
    for path, signal in zip(paths, signals):
        write(path, signal * .25)
        values.append(pcm_stats(path))
    desired = min(-15.0, pcm_stats(source)["lufs"])
    desired = min(desired, *[row["lufs"] - 1.5 - row["dbtp"] for row in values])
    for path, signal, stats in zip(paths, signals, values):
        write(path, signal * (.25 * 10 ** ((desired - stats["lufs"]) / 20)))
        with wave.open(str(path), "rb") as audio:
            if audio.getnframes() != total:
                raise RuntimeError("An A/B pass does not fill exactly 117 frames")
    a, b = [pcm_stats(path) for path in paths]
    if abs(a["lufs"] - b["lufs"]) > .35 or max(a["dbtp"], b["dbtp"]) > -1.3:
        raise RuntimeError(f"A/B failed its audio tolerance: {a}, {b}")
    peaks = [float(np.max(np.abs(samples))) for samples in np.array_split(dry, 90)]
    scale = max(peaks) or 1.
    waveform = [round(p / scale, 4) for p in peaks]
    return {"echo": a, "source": b, "difference_lu": round(abs(a["lufs"] - b["lufs"]), 2),
            "peak_limit_dbTP": -1.3, "waveform": waveform}


def prepare(source: Path, out: Path, plan: dict, assets: dict) -> dict:
    import cv2
    import numpy as np
    import torch
    from PIL import Image
    from vfx_beat import build_mattes

    started = time.perf_counter()
    if not torch.cuda.is_available():
        raise RuntimeError("The VFX preparation must run on CUDA")
    cv2.setNumThreads(4)
    check_plan(plan)
    check_source(source)
    out.mkdir(parents=True, exist_ok=True)
    insert, depth = plan["insert"], plan["depth"]
    print(f"[stack] {torch.cuda.get_device_name()}: Cycles, cutout and depth", flush=True)
    audio = build_audio_demo(source, out, plan["demo"])
    with tempfile.TemporaryDirectory(prefix="listen-vfx-") as tmp:
        work = Path(tmp)
        depth_frames = get_rgb(source, work / "depth.rgb", depth["from"], depth["to"])
        disparity = infer_depth(depth_frames, assets["depth"])
        print(f"[stack] Depth pass: {len(disparity)} time-consistent maps", flush=True)
        log = work / "cycles.log"
        with log.open("wb") as output:
            job = subprocess.run([sys.executable, str(Path(__file__).with_name("listening_room_rig.py")),
                                  str(work), str(insert["to"] - insert["from"])], stdout=output, stderr=subprocess.STDOUT)
        if job.returncode:
            raise RuntimeError(log.read_text(errors="replace")[-4500:])
        if "OptiX:" not in log.read_text(errors="replace"):
            raise RuntimeError("Missing GPU-only OptiX confirmation")
        shutil.copyfile(work / "listening-seat.png", out / "listening-seat.png")

        frames = get_rgb(source, work / "insert.rgb", insert["from"], insert["to"])
        matte = build_mattes(frames, assets)
        composite, plate_info = chair_insert(frames, matte, work / "chair-plates")
        encode_rgb(out / "behind-shoulder.mp4", composite)
        encode_rgb(out / "matte-pass.mp4", (cv2.cvtColor(cv2.resize(m, (360, 640)), cv2.COLOR_GRAY2RGB) for m in matte), (360, 640), 22)
        torch.cuda.empty_cache()

        matte = build_mattes(depth_frames, assets)
        room, depth_info = depth_room(depth_frames, matte, disparity)
        encode_rgb(out / "room-depth.mp4", (room(i) for i in range(len(depth_frames))))
        lo, hi = depth_info["relative_range_p05_p97"]
        encode_rgb(out / "depth-pass.mp4", (
            cv2.applyColorMap(cv2.resize(np.clip((disparity[i // 2] - lo) * 255 / (hi - lo), 0, 255).astype(np.uint8),
                                         (360, 640)), cv2.COLORMAP_BONE)[:, :, ::-1].copy() for i in range(len(depth_frames))
        ), (360, 640), 23)
        for index, frame in enumerate((depth_frames[56], room(56))):
            Image.fromarray(frame).resize((540, 960), Image.Resampling.LANCZOS).save(out / f"room-{index}.jpg", quality=91)
    for name, count in (("behind-shoulder.mp4", insert["to"] - insert["from"]), ("room-depth.mp4", depth["to"] - depth["from"])):
        video = probe(out / name)["streams"][0]
        if int(video["nb_frames"]) != count or video["avg_frame_rate"] != "30/1":
            raise RuntimeError(f"{name} does not match its timeline frame range")
    report = {"gpu": torch.cuda.get_device_name(), "cuda": torch.version.cuda, "matte_workflow": assets["workflow"],
              "rig": "Listening Seat (OptiX RGBA, AgX; original face not graded)", "insert": plate_info,
              "depth": depth_info, "audio": audio, "runtime_seconds": round(time.perf_counter() - started, 1)}
    (out / "prep.json").write_text(json.dumps(report, indent=2), encoding="utf-8")
    return report


def verify_narration(source: Path, rendered: Path) -> dict:
    import numpy as np

    rate = 8000

    def pcm(path):
        samples = subprocess.check_output(FF + ["-i", str(path), "-vn", "-ac", "1", "-ar", str(rate), "-f", "f32le", "-"])
        return np.frombuffer(samples, dtype="<f4").astype(np.float64)

    x, y = pcm(source), pcm(rendered)
    segments = []
    maxlag = 240  # 30 ms
    for sec in (2, 11, 25, 39, 45):
        start, length = sec * rate, rate * 2
        expected = x[start:start + length]
        around = y[start - maxlag:start + length + maxlag]
        peak = int(np.argmax(np.correlate(around, expected, mode="valid")))
        found = around[peak:peak + length]
        energy = np.dot(expected, expected)
        gain = float(np.dot(expected, found) / energy)
        correlation = float(np.dot(expected, found) / np.sqrt(energy * np.dot(found, found)))
        lag_ms = 1000 * (peak - maxlag) / rate
        if abs(lag_ms) >= 29 or not (.94 < gain < 1.06) or correlation < .96:
            raise RuntimeError(f"Narration mismatch at {sec}s: lag={lag_ms:.1f}ms, gain={gain:.3f}, r={correlation:.3f}")
        segments.append({"source_s": sec, "gain": round(gain, 4), "offset_ms": round(lag_ms, 3),
                         "correlation": round(correlation, 4)})
    return {"windows": segments, "max_abs_offset_ms": max(abs(s["offset_ms"]) for s in segments),
            "min_correlation": min(s["correlation"] for s in segments)}


def rendered_demo_stats(movie: Path, work: Path, plan: dict) -> dict:
    rows = []
    for index, label in enumerate(("echo", "source")):
        first = plan["sourceFrames"] + index * plan["demo"]["framesPerPass"]
        file = work / f"qc-ab-{label}.wav"
        subprocess.run(FF + ["-ss", f"{first/FPS:.7f}", "-i", str(movie), "-t",
                             f"{plan['demo']['framesPerPass']/FPS:.7f}", "-vn", "-c:a", "pcm_s16le", str(file)], check=True)
        rows.append(pcm_stats(file))
    a, b = rows
    if abs(a["lufs"] - b["lufs"]) > .5 or max(a["dbtp"], b["dbtp"]) > -.8:
        raise RuntimeError(f"AAC render changed the A/B loudness match: {rows}")
    return {"echo": a, "source": b, "difference_lu": round(abs(a["lufs"] - b["lufs"]), 2)}


def grab(movie: Path, frame: int, width: int, height: int) -> bytes:
    return subprocess.check_output(FF + ["-ss", f"{frame/FPS:.7f}", "-i", str(movie), "-an", "-vf",
                                         f"scale={width}:{height}", "-frames:v", "1", "-f", "image2pipe", "-vcodec", "png", "-"])


def render_board_media(root: Path, source: Path, media: Path, out: Path, final: bool) -> dict:
    from PIL import Image, ImageDraw

    prep = json.loads((media / "prep.json").read_text())
    plan = json.loads((root / "src/audio-vs-video-60/plan.json").read_text())
    check_plan(plan)
    if prep["plan"] != plan:
        raise RuntimeError("Storyboard timeline changed; prepare its exact VFX revision first")
    width, height = (1080, 1920) if final else (540, 960)
    started = time.perf_counter()
    public = root / "public"
    (public / "recordings").mkdir(parents=True, exist_ok=True)
    plate_assets = public / "listening-seat"
    plate_assets.mkdir(exist_ok=True)
    shutil.copyfile(source, public / "recordings/audio_vs_video.mp4")
    for filename in ("behind-shoulder.mp4", "room-depth.mp4", "listening-seat.png", "demo-echo.wav", "demo-source.wav"):
        shutil.copyfile(media / filename, plate_assets / filename)
    out.mkdir(parents=True, exist_ok=True)
    name = "listening-seat-60.mp4" if final else "listening-seat-60-preview.mp4"
    movie = out / name
    with tempfile.TemporaryDirectory(prefix="listen-assembly-") as tmp:
        scratch = Path(tmp)
        props = scratch / "preview-props.json"
        props.write_text(json.dumps({"waveform": prep["audio"]["waveform"], "showWatermark": True, "showVfx": True}))
        print(f"[preview] Rendering {name} in a Modal GPU container", flush=True)
        cmd = [str(root / "node_modules/.bin/remotion"), "render", "src/audio-vs-video-60/review-entry.tsx",
               "ListeningSeat60", str(movie), f"--props={props}", f"--scale={1 if final else 0.5}", "--codec=h264",
               f"--crf={17 if final else 22}", "--concurrency=1", "--browser-executable=/usr/bin/chromium", "--log=warn"]
        subprocess.run(cmd, cwd=root, check=True)
        info = probe(movie)
        video, = [s for s in info["streams"] if s["codec_type"] == "video"]
        if ((video["width"], video["height"], video["avg_frame_rate"], int(video["nb_frames"]))
                != (width, height, "30/1", 1800) or abs(float(video["duration"]) - 60) > .001):
            raise RuntimeError(f"Preview dimensions, frame rate, or duration mismatch: {video}")
        narration = verify_narration(source, movie)
        comparison = rendered_demo_stats(movie, scratch, plan)
    summary = {"video": {k: video[k] for k in ("width", "height", "avg_frame_rate", "duration", "nb_frames")},
               "narration": narration, "demo": comparison,
               "master_audio": pcm_stats(movie), "render_seconds": round(time.perf_counter() - started, 1),
               "prep": {k: v for k, v in prep.items() if k not in ("plan", "audio")}}
    if not final:
        clips = out / "storyboard-clips"
        clips.mkdir(exist_ok=True)
        for item in plan["beats"]:
            dest = clips / f"beat-{item['id']}.mp4"
            subprocess.run(FF + ["-ss", f"{item['from']/FPS:.7f}", "-i", str(movie), "-t",
                                 f"{(item['to']-item['from'])/FPS:.7f}", "-vf", "scale=360:640",
                                 "-c:v", "libx264", "-crf", "23", "-preset", "veryfast", "-c:a", "aac", "-b:a", "128k",
                                 "-movflags", "+faststart", str(dest)], check=True)
        for file in ("matte-pass.mp4", "depth-pass.mp4", "room-0.jpg", "room-1.jpg"):
            shutil.copyfile(media / file, clips / file)
        frames = (72, 253, 577, 900, 1203, 1508, 1625, 1756)
        sheet = Image.new("RGB", (1080, 1000), (13, 31, 23))
        draw = ImageDraw.Draw(sheet)
        for index, frame in enumerate(frames):
            x, y = index % 4 * 270, index // 4 * 500
            with Image.open(io.BytesIO(grab(movie, frame, 270, 480))) as im:
                sheet.paste(im, (x, y))
            draw.text((x + 9, y + 481), f"f{frame:04}", fill=(244, 241, 225))
        sheet.save(out / "preview-contact.jpg", quality=90)
    (out / "verification.json").write_text(json.dumps(summary, indent=2) + "\n", encoding="utf-8")
    return summary
