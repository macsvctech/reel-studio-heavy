"""Cloud-only SAM/BEN clean-plate compositing for the five-second smoke test."""

from __future__ import annotations

import importlib.util
import math
import subprocess
import sys
from pathlib import Path

import cv2
import numpy as np
import torch
from PIL import Image, ImageDraw, ImageFilter, ImageFont

WIDTH, HEIGHT, FPS, FRAMES = 1080, 1920, 30, 150
INFER_SIZE = (540, 960)
FFMPEG = ["ffmpeg", "-hide_banner", "-loglevel", "error", "-nostats", "-nostdin"]
FONT = "/usr/share/fonts/truetype/dejavu/DejaVuSansMono-Bold.ttf"


def load_ben(path: Path):
    spec = importlib.util.spec_from_file_location("pinned_ben2", path / "BEN2.py")
    if spec is None or spec.loader is None:
        raise RuntimeError("BEN2 source was not staged by the CPU prefetcher")
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    model = module.BEN_Base()
    model.loadcheckpoints(str(path / "BEN2_Base.pth"))
    return model.to("cuda").eval()


class Sam2Tracker:
    def __init__(self, path: str):
        from transformers import Sam2VideoModel, Sam2VideoProcessor

        self.model = Sam2VideoModel.from_pretrained(path, dtype=torch.bfloat16, local_files_only=True).to("cuda").eval()
        self.processor = Sam2VideoProcessor.from_pretrained(path, local_files_only=True)
        self.session = None

    def __call__(self, rgb: np.ndarray, ben: np.ndarray, reset: bool) -> np.ndarray:
        inputs = self.processor(images=rgb, device="cuda", return_tensors="pt")
        if self.session is None or reset:
            self.session = self.processor.init_video_session(inference_device="cuda", dtype=torch.bfloat16)
            self.processor.add_inputs_to_inference_session(
                inference_session=self.session, frame_idx=0, obj_ids=1,
                input_masks=[ben >= 128], original_size=inputs.original_sizes[0],
            )
        output = self.model(inference_session=self.session, frame=inputs.pixel_values[0])
        return self.processor.post_process_masks(
            [output.pred_masks], original_sizes=inputs.original_sizes,
        )[0][0, 0].cpu().numpy()


class Sam3Tracker:
    def __init__(self, path: str):
        from transformers import Sam3VideoModel, Sam3VideoProcessor

        self.model = Sam3VideoModel.from_pretrained(path, dtype=torch.bfloat16, local_files_only=True).to("cuda").eval()
        self.processor = Sam3VideoProcessor.from_pretrained(path, local_files_only=True)
        self.session = None
        self.track_id = None

    def __call__(self, rgb: np.ndarray, ben: np.ndarray, reset: bool) -> np.ndarray:
        if self.session is None or reset:
            self.session = self.processor.init_video_session(inference_device="cuda", dtype=torch.bfloat16)
            self.processor.add_text_prompt(self.session, "person")
            self.track_id = None
        inputs = self.processor(images=rgb, device="cuda", return_tensors="pt")
        output = self.model(inference_session=self.session, frame=inputs.pixel_values[0])
        result = self.processor.postprocess_outputs(self.session, output, original_sizes=inputs.original_sizes)
        ids = result["object_ids"].tolist()
        if not ids:
            return ben >= 128
        masks = result["masks"].cpu().numpy()
        if self.track_id not in ids:
            self.track_id = ids[int((masks & (ben >= 128)).sum(axis=(1, 2)).argmax())]
        return masks[ids.index(self.track_id)]


@torch.inference_mode()
def build_mattes(frames: np.ndarray, assets: dict[str, str]) -> np.ndarray:
    workflow = assets["workflow"]
    trackers = {"sam2_ben2_cutout_fallback": Sam2Tracker, "sam3_ben2_cutout": Sam3Tracker}
    tracker = trackers[workflow](assets["sam"])
    ben = load_ben(Path(assets["ben"]))
    count = len(frames)
    mattes = np.empty((count, INFER_SIZE[1], INFER_SIZE[0]), dtype=np.uint8)
    previous = None
    reset_next = False
    for i, frame in enumerate(frames):
        small = cv2.resize(frame, INFER_SIZE, interpolation=cv2.INTER_AREA)
        thumb = cv2.resize(small, (48, 80), interpolation=cv2.INTER_AREA)
        cut = previous is None or cv2.absdiff(previous, thumb).mean() > 30
        previous = thumb
        alpha = np.asarray(ben.inference(Image.fromarray(small), refine_foreground=True).getchannel("A"))
        coarse = tracker(small, alpha, cut or reset_next)
        strong = alpha >= 128
        overlap = np.count_nonzero(coarse & strong) / max(1, np.count_nonzero(coarse | strong))
        reset_next = overlap < 0.40 and np.count_nonzero(strong) > strong.size * 0.015
        if reset_next:
            # Avoid a one-frame flash from a stale track after a hard edit.
            coarse = strong
        band = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (13, 13))
        hard = coarse.astype(np.uint8)
        inner = cv2.erode(hard, band) != 0
        outer = cv2.dilate(hard, band) != 0
        mattes[i] = np.where(inner, 255, np.where(outer, alpha, 0))
        if (i + 1) % 50 == 0:
            print(f"[cutout] {i + 1}/{count}", flush=True)
    occupancy = np.count_nonzero(mattes > 128) / mattes.size
    if not 0.015 < occupancy < 0.92:
        raise RuntimeError(f"Degenerate speaker matte: {occupancy:.2%} foreground")
    return mattes


def watermark() -> Image.Image:
    """Native FFmpeg-worker equivalent of the default BrandWatermark layers."""
    layer = Image.new("RGBA", (WIDTH, HEIGHT))
    label = "anshuman3kdka.in"
    draw = ImageDraw.Draw(layer)
    font = ImageFont.truetype(FONT, 20)
    w = math.ceil(draw.textlength(label, font=font)) + 36
    x, y = WIDTH - 86 - w, 298
    draw.rounded_rectangle((x, y, x + w, y + 40), 20, fill=(13, 31, 23, 123), outline=(211, 178, 119, 96))
    draw.text((x + w / 2, y + 20), label, font=font, fill=(244, 241, 225, 199), anchor="mm")
    center = Image.new("RGBA", (500, 64))
    ImageDraw.Draw(center).text((250, 32), label, font=ImageFont.truetype(FONT, 42),
                                fill=(244, 241, 225, 56), anchor="mm")
    center = center.rotate(16, expand=True, resample=Image.Resampling.BICUBIC)
    layer.alpha_composite(center, ((WIDTH - center.width) // 2, 840 + (64 - center.height) // 2))
    return layer


def position_plate(plate: Image.Image, mattes: np.ndarray) -> tuple[int, int]:
    # Prefer a small intentional occlusion but never hide most of the lettering.
    w, h = plate.size
    silhouette = np.asarray(plate.getchannel("A").resize((w // 2, h // 2))) > 128
    if not silhouette.any():
        raise RuntimeError("Blender returned a blank alpha plate")
    candidates = []
    for x in (54, 90, 126):
        for y in (320, 390, 460, 530, 600, 670):
            area = mattes[::10, y // 2:y // 2 + h // 2, x // 2:x // 2 + w // 2]
            occlusion = (area[:, silhouette] > 128).mean(axis=1)
            cost = abs(float(np.median(occlusion)) - 0.14) + max(0., float(np.quantile(occlusion, 0.9)) - 0.36)
            candidates.append((cost + abs(x - 90) / 4000 + (y - 320) / 8000, x, y))
    _, x, y = min(candidates)
    return x, y


def composite_beat(source: Path, output: Path, assets: dict[str, str]) -> dict:
    if not torch.cuda.is_available() or not torch.version.cuda:
        raise RuntimeError("A CUDA GPU is required")
    capability = torch.cuda.get_device_capability()
    arch = f"sm_{capability[0]}{capability[1]}"
    if capability == (12, 0) and arch not in torch.cuda.get_arch_list():
        raise RuntimeError(f"PyTorch {torch.__version__} does not include {arch}")
    gpu = torch.cuda.get_device_name()
    print(f"[gpu] {gpu}, {arch}, CUDA {torch.version.cuda}", flush=True)
    cv2.setNumThreads(4)
    raw, png = output.with_suffix(".rgb"), output.with_suffix(".png")
    subprocess.run(FFMPEG + ["-i", str(source), "-map", "0:v:0", "-an", "-pix_fmt", "rgb24",
                             "-frames:v", str(FRAMES + 1), "-f", "rawvideo", str(raw)], check=True)
    if raw.stat().st_size != FRAMES * WIDTH * HEIGHT * 3:
        raise ValueError("Expected exactly 150 input frames at 1080x1920; stage a 5 s, 30 fps clip")
    frames = np.memmap(raw, mode="r", dtype=np.uint8, shape=(FRAMES, HEIGHT, WIDTH, 3))
    # Isolate Blender/OptiX from PyTorch's CUDA allocator and release its context upon exit.
    subprocess.run([sys.executable, "-c", "from pathlib import Path; import sys; "
                    "from build_master_rigs import render_alarm_plate; render_alarm_plate(Path(sys.argv[1]))",
                    str(png)], cwd=Path(__file__).parent, check=True)
    with Image.open(png) as image:
        if image.mode != "RGBA" or image.getchannel("A").getextrema() != (0, 255):
            raise RuntimeError("Expected a transparent, nonempty Cycles RGBA plate")
        plate = image.copy()
    mattes = build_mattes(frames, assets)
    x, y = position_plate(plate, mattes)
    mark = watermark()
    cmd = FFMPEG + ["-f", "rawvideo", "-pixel_format", "rgb24", "-video_size", f"{WIDTH}x{HEIGHT}",
                    "-framerate", str(FPS), "-i", "pipe:0", "-i", str(source), "-map", "0:v:0",
                    "-map", "1:a:0?", "-c:a", "copy", "-t", "5", "-c:v", "libx264", "-preset", "fast",
                    "-threads", "6", "-crf", "17", "-vf", "scale=out_color_matrix=bt709,format=yuv420p",
                    "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709",
                    "-movflags", "+faststart", str(output)]
    with subprocess.Popen(cmd, stdin=subprocess.PIPE) as encoder:
        assert encoder.stdin is not None
        try:
            for i, frame in enumerate(frames):
                t = i / FPS
                # Ease in, drift, then ease out. The title is a true Cycles plate;
                # only its position/opacity are animated in the composite.
                fade = min(1., t / 0.45, (5. - t) / 0.55)
                fade = fade * fade * (3. - 2. * fade)
                dx, dy = x + round(9 * math.sin(t * 1.7)), y + round(24 * (1 - fade))
                alpha = Image.fromarray(cv2.resize(mattes[i], (WIDTH, HEIGHT), interpolation=cv2.INTER_LINEAR))
                alpha = alpha.filter(ImageFilter.GaussianBlur(1.5)).crop((dx, dy, dx + plate.width, dy + plate.height))
                behind = np.asarray(plate.getchannel("A"), dtype=np.float32) * (1. - np.asarray(alpha) / 255.) * fade
                moving = plate.copy()
                moving.putalpha(Image.fromarray(np.rint(behind).astype(np.uint8)))
                composited = Image.fromarray(frame).convert("RGBA")
                composited.alpha_composite(moving, (dx, dy))
                composited.alpha_composite(mark)
                encoder.stdin.write(composited.convert("RGB").tobytes())
        finally:
            encoder.stdin.close()
        if encoder.wait():
            raise RuntimeError("FFmpeg failed to encode the smoke test")
    return {"gpu": gpu, "cuda": torch.version.cuda, "arch": arch, "workflow": assets["workflow"],
            "plate": "ALARM / waveform (Cycles OptiX RGBA)", "plate_xy": [x, y]}
