"""Render matched proof clips for the standalone Heavy Stack Brand Lab on Modal."""

from __future__ import annotations

import hashlib
import json
import math
import subprocess
import sys
import tempfile
from pathlib import Path
from time import perf_counter

from stack_review import FF, check_source, encode_rgb, get_rgb, infer_depth, probe

FPS = 30
WIDTH, HEIGHT = 540, 960
FROM, TO = 530, 650  # One uninterrupted shot, independent of The Listening Seat's VFX windows.
FRAMES = TO - FROM
SAMPLE = 60
ROTOR_FRAMES = 60
HERE = Path(__file__).resolve().parent
REVISION = "heavy-phase2-r1"

PROOFS = (
    {"id": "occlusion", "name": "Surface Break", "group": "01 / Foreground",
     "stack": "SAM video · BEN2 · Cycles OptiX", "a": "Object on top", "b": "Behind the speaker",
     "description": "The same moving, ray-traced signal rotor crosses the shoulder. B puts the original cap and hoodie back in front; no pixels of the speaker are regenerated.",
     "look": "Watch the gimbal intersect the shoulder, then check the edge as it clears the silhouette.",
     "aFile": "occlusion-a", "bFile": "occlusion-b", "audio": True},
    {"id": "stage", "name": "Signal Room", "group": "02 / Environment",
     "stack": "SAM video · BEN2 · Cycles OptiX", "a": "Original room", "b": "Ray-traced acoustic set",
     "description": "An all-new graphite acoustic set replaces the room. It is physically lit in Blender and composited under the same moving subject, without regrading the face.",
     "look": "Watch the hat, shoulder and hoodie seam for holdout chatter against the lit ribs.",
     "aFile": "source", "bFile": "stage-b", "audio": True},
    {"id": "depth", "name": "Far Field", "group": "03 / Depth",
     "stack": "Video Depth Anything · CUDA · matte protection", "a": "Original room", "b": "Depth-aware focus",
     "description": "Shot-local video depth drives defocus and darkening on distant surfaces. B protects the foreground with the refined speaker matte. Depth is relative, not a distance measurement.",
     "look": "Watch the wall and panel edges soften while the speaker and microphone remain sharp.",
     "aFile": "source", "bFile": "depth-b", "audio": True},
    {"id": "planes", "name": "Between Planes", "group": "04 / Atmosphere",
     "stack": "Video Depth Anything · moving alpha · CUDA composite", "a": "Flat light sweep", "b": "Depth-gated light sweep",
     "description": "Identical light motion in both views. B uses temporal depth and the refined matte to keep the sweep behind the subject and modulate it along the set.",
     "look": "Check the hazy cyan bloom at the shoulder. B should read as light in the room, not a filter on the lens.",
     "aFile": "planes-a", "bFile": "planes-b", "audio": True},
    {"id": "plate", "name": "Signal Rotor", "group": "05 / 3D delivery",
     "stack": "Blender Cycles OptiX · ProRes 4444 alpha", "a": "Same plate / light backing", "b": "Same plate / dark backing",
     "description": "Real 3D geometry, directional reflections and emissive glass. Both previews use the same reusable transparent master over different backings, not two opaque render exports.",
      "look": "Inspect the reflections as the gimbal rotates and check its edges against both backgrounds.",
     "aFile": "plate-a", "bFile": "plate-b", "audio": False},
    {"id": "tone", "name": "Highlight Headroom", "group": "06 / CG finishing",
     "stack": "Cycles · Blender Standard vs AgX", "a": "Standard display view", "b": "AgX display view",
     "description": "One identical linear frame, two display transforms. Compare specular roll-off and emissive color on the rotor. This is a CG finishing proof; no Color Lab or footage grade.",
     "look": "Check the hot metal and the colored emitter for clipped detail and hue shifts.",
     "aFile": "tone-a", "bFile": "tone-b", "audio": False, "still": True},
)


def run(*args: str) -> None:
    subprocess.run([*FF, "-y", *args], check=True)


def digest(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as stream:
        for block in iter(lambda: stream.read(1024 * 1024), b""):
            h.update(block)
    return h.hexdigest()


def encode_plate(frames: Path, dest: Path) -> None:
    # The editing asset is 4:4:4:4 with straight alpha. Only the reviewer-facing
    # comparison videos use H.264, with a background explicitly composited in.
    run("-framerate", "15", "-i", str(frames / "%04d.png"), "-vf", "fps=30,format=yuva444p10le",
        "-c:v", "prores_ks", "-profile:v", "4", "-alpha_bits", "16", "-threads", "4", str(dest))
    video = next(s for s in probe(dest)["streams"] if s["codec_type"] == "video")
    if (video["codec_name"], video["profile"], video["avg_frame_rate"], int(video["nb_frames"])) != (
            "prores", "4444", "30/1", FRAMES) or not video["pix_fmt"].startswith("yuva"):
        raise RuntimeError(f"The rotor master lost alpha or timing: {video}")


def finish_preview(raw: Path, dest: Path, audio: Path | None) -> None:
    if audio is None:
        raw.replace(dest)
        return
    run("-i", str(raw), "-i", str(audio), "-map", "0:v:0", "-map", "1:a:0", "-c", "copy",
        "-movflags", "+faststart", str(dest))


def preview_qc(directory: Path) -> dict:
    modes = {row[key]: row["audio"] for row in PROOFS for key in ("aFile", "bFile") if not row.get("still")}
    checked, audio_hashes = {}, set()
    for name, has_audio in modes.items():
        file = directory / f"{name}.mp4"
        streams = probe(file)["streams"]
        video = next(s for s in streams if s["codec_type"] == "video")
        shape = (video["width"], video["height"], video["avg_frame_rate"], int(video["nb_frames"]))
        if shape != (WIDTH, HEIGHT, "30/1", FRAMES) or abs(float(video["duration"]) - FRAMES / FPS) > .001:
            raise RuntimeError(f"{name}: wrong A/B preview timing or resolution: {shape}")
        if any(s["codec_type"] == "audio" for s in streams) != has_audio:
            raise RuntimeError(f"{name}: wrong audio stream layout")
        if has_audio:
            pcm = subprocess.check_output(FF + ["-i", str(file), "-map", "0:a:0", "-f", "s16le", "-"])
            audio_hashes.add(hashlib.sha256(pcm).hexdigest())
        checked[name] = {"frames": FRAMES, "duration": FRAMES / FPS, "bytes": file.stat().st_size}
    if len(audio_hashes) != 1:
        raise RuntimeError("The talking-head comparison clips did not retain identical audio")
    return {"clips": checked, "identical_audio": True, "fps": FPS, "width": WIDTH, "height": HEIGHT}


def render(source: Path, out: Path, assets: dict[str, str]) -> dict:
    import cv2
    import numpy as np
    import torch
    from PIL import Image, ImageDraw, ImageFont
    from vfx_beat import build_mattes, watermark

    started = perf_counter()
    if not torch.cuda.is_available():
        raise RuntimeError("Heavy Stack Phase 2 requires a CUDA worker")
    cv2.setNumThreads(4)
    torch.set_num_threads(4)
    check_source(source)
    out.mkdir(parents=True, exist_ok=True)
    clips = out / "media"
    clips.mkdir()
    files = set()
    timing = {}
    thumb = {}
    print(f"[phase2] {torch.cuda.get_device_name()} / CUDA {torch.version.cuda} · frames {FROM}–{TO - 1}", flush=True)

    with tempfile.TemporaryDirectory(prefix="brand-phase2-") as scratch:
        work = Path(scratch)
        art = work / "art"
        riglog = work / "cycles.log"

        def checked_rig():
            # Run Cycles separately on the same machine; keep startup, assets and
            # all frames fully remote. Don't run simultaneous GPU models here.
            with riglog.open("wb") as log:
                process = subprocess.run([sys.executable, str(HERE / "brand_phase2_rig.py"), str(art), str(ROTOR_FRAMES)],
                                         stdout=log, stderr=subprocess.STDOUT)
            report = riglog.read_text(errors="replace")
            if process.returncode or "[phase2] OptiX:" not in report:
                raise RuntimeError(f"The proof rig did not run on OptiX:\n{report[-5500:]}")
            print(next(line for line in report.splitlines() if line.startswith("[phase2] OptiX:")), flush=True)

        begin = perf_counter()
        checked_rig()
        timing["cycles"] = round(perf_counter() - begin, 1)
        raw = get_rgb(source, work / "source.rgb", FROM, TO)
        begin = perf_counter()
        print("[phase2] Running SAM + BEN2 temporal foreground", flush=True)
        mattes = build_mattes(raw, assets)
        timing["matte"] = round(perf_counter() - begin, 1)
        torch.cuda.empty_cache()
        begin = perf_counter()
        print("[phase2] Running shot-local Video Depth Anything", flush=True)
        depth = infer_depth(raw, assets["depth"])
        timing["depth"] = round(perf_counter() - begin, 1)
        torch.cuda.empty_cache()

        # The same AAC stream is remuxed into every talking-head preview. No bed,
        # SFX, dialogue cleanup, normalize, or upload to an audio service.
        audio = work / "audio.m4a"
        run("-ss", f"{FROM / FPS:.9f}", "-i", str(source), "-t", f"{FRAMES / FPS:.9f}", "-map", "0:a:0", "-vn",
            "-af", "afade=t=in:d=0.015,afade=t=out:st=3.975:d=0.025", "-c:a", "aac", "-b:a", "160k", str(audio))

        dest_plate = clips / "signal-rotor-alpha.mov"
        encode_plate(art / "rotor", dest_plate)
        files.add(dest_plate.name)

        # Read the delivered alpha master back, so the two backings prove the actual asset.
        plate_rgba = subprocess.check_output(FF + ["-i", str(dest_plate), "-pix_fmt", "rgba", "-f", "rawvideo", "-"])
        frame_side = math.isqrt(len(plate_rgba) // (FRAMES * 4))
        if frame_side * frame_side * FRAMES * 4 != len(plate_rgba) or frame_side < 256:
            raise RuntimeError("Unexpected RGBA frame size on round trip")
        plate = np.frombuffer(plate_rgba, np.uint8).reshape(FRAMES, frame_side, frame_side, 4)
        if not all(p[:, :, 3].max() >= 250 and p[:, :, 3].min() == 0 for p in plate[::15]):
            raise RuntimeError("The ProRes plate did not retain clear and opaque pixels")

        wm = watermark().resize((WIDTH, HEIGHT), Image.Resampling.LANCZOS)
        w = np.asarray(wm, dtype=np.float32) / 255.
        bg_set = np.asarray(Image.open(art / "set.png").convert("RGB").resize((WIDTH, HEIGHT), Image.Resampling.LANCZOS))
        source_frames = [cv2.resize(frame, (WIDTH, HEIGHT), interpolation=cv2.INTER_AREA) for frame in raw]
        matte_small = np.asarray(mattes, dtype=np.float32) / 255.
        lo, hi = (float(x) for x in np.quantile(depth, [.05, .95]))
        if not (hi - lo > 1e-6):
            raise RuntimeError("Video Depth Anything returned a flat depth map")
        dispr = [cv2.resize(np.clip((d - lo) / (hi - lo), 0, 1), (WIDTH, HEIGHT), interpolation=cv2.INTER_LINEAR)
                 for d in depth]

        def rgb(data):
            return torch.as_tensor(np.asarray(data).copy(), dtype=torch.float32, device="cuda") / 255.

        watermark_rgba = torch.as_tensor(w, device="cuda")
        studio = rgb(bg_set)
        bright = torch.tensor([.78, .81, .81], device="cuda").reshape(1, 1, 3)
        dark = torch.tensor([.025, .036, .044], device="cuda").reshape(1, 1, 3)
        y, x = torch.meshgrid(torch.linspace(0, 1, HEIGHT, device="cuda"), torch.linspace(0, 1, WIDTH, device="cuda"), indexing="ij")
        cyan = torch.tensor([.17, .79, .91], device="cuda")
        occ = []

        def plate_pos(i: int) -> tuple[int, int]:
            p = .5 - .5 * math.cos(math.pi * i / (FRAMES - 1))
            return 23 + round(163 * p), 242 + round(26 * math.sin(math.pi * p))

        def resize_alpha(frame, side):
            return np.asarray(Image.fromarray(frame).resize((side, side), Image.Resampling.LANCZOS))

        small_plate = [resize_alpha(p, 274) for p in plate]

        def composite_plate(under, rgba, left, top, holdout=None):
            h, width = rgba.shape[:2]
            view = under[top:top + h, left:left + width]
            cover = rgba[..., 3:4]
            if holdout is not None:
                cover = cover * (1. - holdout[top:top + h, left:left + width])
            view.copy_(view + (rgba[..., :3] - view) * cover)
            return under

        def to_preview(frame):
            ra = watermark_rgba[..., 3:4]
            merged = frame + (watermark_rgba[..., :3] - frame) * ra
            return merged.clamp(0, 1).mul(255.).round().to(torch.uint8).cpu().numpy()

        def get_frame(key: str, i: int):
            if key.startswith("plate-"):
                under = (bright if key.endswith("-a") else dark).expand(HEIGHT, WIDTH, 3).clone()
                visual = rgb(resize_alpha(plate[i], 480))
                return to_preview(composite_plate(under, visual, 30, 240))

            p = rgb(source_frames[i])
            if key == "source":
                return to_preview(p)
            m = torch.as_tensor(matte_small[i], device="cuda")[..., None]
            if key in ("occlusion-a", "occlusion-b"):
                offset_x, offset_y = plate_pos(i)
                rgba = rgb(small_plate[i])
                if key.endswith("-b"):
                    alpha = rgba[..., 3:4]
                    behind = m[offset_y:offset_y + 274, offset_x:offset_x + 274]
                    occ.append(float((alpha * behind).sum() / alpha.sum().clamp(min=1)))
                return to_preview(composite_plate(p, rgba, offset_x, offset_y, None if key.endswith("-a") else m))
            if key == "stage-b":
                return to_preview(studio + (p - studio) * m)

            d = dispr[i // 2]
            if i % 2 and i // 2 + 1 < len(dispr):
                d = (d + dispr[i // 2 + 1]) * .5
            dist = torch.as_tensor(1. - d, device="cuda")[..., None]
            if key == "depth-b":
                # Filter only far-background pixels before blending them back.
                # A normalized blur avoids pulling the speaker's colors into the wall.
                v = (matte_small[i] < .12).astype(np.float32)
                orig = source_frames[i].astype(np.float32) / 255.
                denominator = cv2.GaussianBlur(v, (0, 0), 8.3)[..., None]
                pixels = cv2.GaussianBlur(orig * v[..., None], (0, 0), 8.3)
                back = np.where(denominator > .02, pixels / np.maximum(denominator, .02), orig)
                blur = torch.as_tensor(back, device="cuda")
                focus = .80 + .20 * math.sin(i / FRAMES * math.pi)
                strength = (dist.pow(1.45) * (1. - m) * focus).clamp(0, 1)
                return to_preview(p + (blur * (1. - .21 * dist) - p) * strength)
            if key in ("planes-a", "planes-b"):
                # Move the same source physically across the frame twice, once
                # flat and once restricted to farther relative-depth planes.
                pos = .22 + .48 * i / (FRAMES - 1)
                sweep = torch.exp(-((x - (pos + .25 * (y - .46))) / .119).square())
                sweep *= torch.exp(-((y - .43) / .305).square())
                keep = 1. if key.endswith("-a") else (1. - m) * (.20 + .80 * dist.pow(.8))
                return to_preview(1. - (1. - p) * (1. - .81 * sweep[..., None] * keep * cyan))
            raise ValueError(key)

        tm = [(row[key], row["audio"]) for row in PROOFS if not row.get("still") for key in ("aFile", "bFile")]
        begin = perf_counter()
        for name, with_audio in dict(tm).items():
            rawclip = work / f"{name}.mp4"
            print(f"[phase2] Assembling {name}", flush=True)

            def frames():
                for i in range(FRAMES):
                    frame = get_frame(name, i)
                    if i == SAMPLE:
                        thumb[name] = Image.fromarray(frame)
                    yield frame

            encode_rgb(rawclip, frames(), (WIDTH, HEIGHT), crf=20)
            finish_preview(rawclip, clips / f"{name}.mp4", audio if with_audio else None)
            thumb[name].save(clips / f"{name}.jpg", quality=88)
            files.update({f"{name}.mp4", f"{name}.jpg"})

        for sample, view in (("tone-a", "standard"), ("tone-b", "agx")):
            src = Image.open(art / f"tone-{view}.png").convert("RGB")
            base = Image.new("RGB", (WIDTH, HEIGHT), (6, 10, 13))
            src.thumbnail((WIDTH, 760), Image.Resampling.LANCZOS)
            base.paste(src, ((WIDTH - src.width) // 2, (HEIGHT - src.height) // 2))
            base.paste(wm, (0, 0), wm)
            thumb[sample] = base
            base.save(clips / f"{sample}.jpg", quality=92)
            files.add(f"{sample}.jpg")
        timing["composite_and_encode"] = round(perf_counter() - begin, 1)

        # Technical sheets use real output frames. Alternate stacks can be audited
        # without a re-render or pretending the isolated passes are finished clips.
        diag = Image.new("RGB", (WIDTH * 3, HEIGHT + 32), (10, 15, 19))
        label = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSansMono.ttf", 15)
        ink = (197, 227, 230)
        with torch.inference_mode():
            fg = (matte_small[SAMPLE] * 255).round().astype(np.uint8)
            dg = cv2.applyColorMap((dispr[SAMPLE // 2] * 255).round().astype(np.uint8), cv2.COLORMAP_BONE)[:, :, ::-1]
            for index, (title, im) in enumerate((("SOURCE / F590", thumb["source"]),
                                                ("ALPHA / SAM + BEN2", Image.fromarray(fg).convert("RGB")),
                                                ("RELATIVE DEPTH / VIDEO DEPTH ANYTHING", Image.fromarray(dg)))):
                if index:
                    im.paste(wm, (0, 0), wm)
                diag.paste(im, (index * WIDTH, 0))
                ImageDraw.Draw(diag).text((index * WIDTH + 12, HEIGHT + 7), title, font=label, fill=ink)
        diag.save(clips / "passes.jpg", quality=87)
        files.add("passes.jpg")

        card_w, card_h = 162, 288
        sheet = Image.new("RGB", (6 * card_w, 2 * (card_h + 26)), (10, 15, 19))
        draw = ImageDraw.Draw(sheet)
        for idx, proof in enumerate(PROOFS):
            top, left = (idx // 3) * (card_h + 26), (idx % 3) * card_w * 2
            for col, key in enumerate(("aFile", "bFile")):
                sheet.paste(thumb[proof[key]].resize((card_w, card_h), Image.Resampling.LANCZOS), (left + col * card_w, top))
            draw.text((left + 8, top + card_h + 5), f"{idx + 1:02} / {proof['name']}", font=label, fill=ink)
        sheet.save(out / "phase2-contact.jpg", quality=90)

        overlap = np.asarray(occ)
        if not (overlap.max() > .15 and overlap.min() < .85 and (overlap.max() - overlap.min()) > .13):
            raise RuntimeError(f"The new rotor does not visibly move through the foreground: {overlap.min():.2f}–{overlap.max():.2f}")

    report = {"revision": REVISION, "gpu": torch.cuda.get_device_name(), "cuda": torch.version.cuda,
              "source_range": [FROM, TO], "source_sha256": digest(source), "matte": assets["workflow"],
              "depth_maps": len(depth), "depth_percentiles": [round(lo, 4), round(hi, 4)], "optix": True,
              "alpha_format": "ProRes 4444 / straight alpha", "plate_dimensions": [frame_side, frame_side],
              "rotor_occlusion_pct": {"min": round(100 * float(overlap.min()), 1), "max": round(100 * float(overlap.max()), 1),
                                      "sample": round(100 * float(overlap[SAMPLE]), 1)},
              "seconds_by_stage": timing, "worker_seconds": round(perf_counter() - started, 1), **preview_qc(clips)}
    manifest = {"revision": REVISION, "proofs": list(PROOFS), "files": sorted(files), "report": report}
    (out / "verification.json").write_text(json.dumps(report, indent=2) + "\n", encoding="utf-8")
    (out / "manifest.json").write_text(json.dumps(manifest, indent=2) + "\n", encoding="utf-8")
    return manifest
