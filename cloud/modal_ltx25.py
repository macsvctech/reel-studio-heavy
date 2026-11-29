"""Modal-only LTX-2.5 worker. Importing this module locally only needs Modal."""

import io
import json
import os
from pathlib import Path
import subprocess
import tempfile
import time

import modal


MODEL = "Lightricks/LTX-2.5-Diffusers"
REVISION = "b5a5b838599e6eee1fa310b3282705fe1fe79cc4"
WEIGHTS = Path("/weights/ltx25") / REVISION
READY = WEIGHTS / ".ready.json"
WIDTH, HEIGHT, FPS = 1088, 1920, 24
app = modal.App("reel-studio-heavy-ltx25")
weights_vol = modal.Volume.from_name("reel-studio-weights", create_if_missing=True)
base = modal.Image.debian_slim(python_version="3.12")
prefetch_image = base.pip_install("huggingface_hub", "hf_transfer").env({
    "HF_HUB_ENABLE_HF_TRANSFER": "1", "HF_XET_HIGH_PERFORMANCE": "1",
})
gpu_image = (
    base.apt_install("ffmpeg", "git", "libgl1")
    .pip_install("torch", index_url="https://download.pytorch.org/whl/cu128")
    .pip_install(
        "git+https://github.com/huggingface/diffusers.git@ffd566461df1ab130c46bee8b0131469bcc756ed",
        "transformers>=5.5", "accelerate", "sentencepiece", "hf_transfer", "av", "pillow",
    )
    .env({"HF_HUB_OFFLINE": "1", "TRANSFORMERS_OFFLINE": "1"})
)
if modal.is_local():
    gpu_image = gpu_image.add_local_dir(
        Path(__file__).resolve().parent, remote_path="/reel/cloud", copy=False,
        ignore=["**/__pycache__", "**/*.pyc"],
    )


def ready():
    if not READY.is_file():
        return False
    try:
        files = json.loads(READY.read_text())["files"]
        return bool(files) and all((WEIGHTS / name).stat().st_size == size for name, size in files.items())
    except (OSError, ValueError, TypeError, KeyError):
        return False


@app.function(image=prefetch_image, cpu=4, memory=16384, volumes={"/weights": weights_vol},
              timeout=1800, max_containers=1)
def prefetch(hf_token: str) -> dict:
    from huggingface_hub import snapshot_download

    weights_vol.reload()
    if ready():
        return {"cached": True, "revision": REVISION}
    if not hf_token:
        raise ValueError("Set HF_TOKEN and accept the LTX-2.5-Diffusers license")
    os.environ["HF_TOKEN"] = hf_token
    components = ("audio_vae", "connectors", "duration_head", "latent_upsampler", "scheduler",
                  "text_encoder", "tokenizer", "transformer", "vae", "vocoder")
    common = dict(repo_id=MODEL, revision=REVISION, local_dir=WEIGHTS, token=hf_token)
    # Only metadata first, then the exact shards named by the revision's indices.
    # Do not download the alternate full transformer, decoder, enhancer, or LoRA.
    snapshot_download(**common, allow_patterns=["model_index.json", *(f"{c}/*.json" for c in components),
                                                "tokenizer/*.jinja"])
    needed = {"model_index.json"}
    for c in components:
        folder = WEIGHTS / c
        config = list(folder.glob("*.json")) + list(folder.glob("*.jinja"))
        if not config:
            raise RuntimeError(f"Missing model metadata for {c}")
        needed.update(p.relative_to(WEIGHTS).as_posix() for p in config)
        if c in {"tokenizer", "scheduler"}:
            continue
        index = next(iter(folder.glob("*.safetensors.index.json")), None)
        names = (set(json.loads(index.read_text())["weight_map"].values()) if index else
                 {"diffusion_pytorch_model.safetensors"})
        needed.update(f"{c}/{name}" for name in names)
    snapshot_download(**common, allow_patterns=sorted(needed), max_workers=4)
    files = {name: (WEIGHTS / name).stat().st_size for name in sorted(needed)}
    if not all(files.values()):
        raise RuntimeError("Incomplete LTX-2.5 snapshot")
    READY.write_text(json.dumps({"files": files}))
    weights_vol.commit()
    return {"cached": False, "revision": REVISION, "bytes": sum(files.values())}


def validate(mode, prompt, frames, first, last):
    if mode not in {"t2v", "i2v", "flf2v"} or not prompt.strip():
        raise ValueError("Choose a valid mode and supply a prompt")
    if (bool(first), bool(last)) != (mode != "t2v", mode == "flf2v"):
        raise ValueError("t2v needs no images; i2v needs --first; flf2v needs --first and --last")
    if not 9 <= frames <= 121 or (frames - 1) % 8:
        raise ValueError("--frames must be 8k+1 between 9 and 121")


@app.function(image=gpu_image, gpu="RTX-PRO-6000", timeout=600, cpu=4, memory=98304,
              volumes={"/weights": weights_vol})
def generate(mode: str, prompt: str, frames: int, seed: int, first: bytes = b"", last: bytes = b"") -> dict:
    started = time.perf_counter()
    validate(mode, prompt, frames, first, last)
    weights_vol.reload()
    if not ready():
        raise RuntimeError("CPU-prefetched weights not ready. No weights are downloaded on GPU.")

    import torch
    from diffusers.models.latent_upscaler import LTX2LatentUpsamplerModel
    from diffusers.pipelines.ltx2 import LTX2ConditionPipeline, LTX2LatentUpsamplePipeline, LTX2Pipeline
    from diffusers.pipelines.ltx2.pipeline_ltx2_condition import LTX2VideoCondition
    from diffusers.pipelines.ltx2.utils import DISTILLED_SIGMA_VALUES, STAGE_2_DISTILLED_SIGMA_VALUES
    from diffusers.utils import encode_video
    from PIL import Image, ImageOps

    if not torch.cuda.is_available() or torch.version.cuda != "12.8" or not torch.cuda.is_bf16_supported():
        raise RuntimeError("LTX-2.5 requires the CUDA 12.8 BF16 image")
    device = "cuda:0"
    args = dict(dtype=torch.bfloat16, local_files_only=True, use_safetensors=True)
    cls = LTX2Pipeline if mode == "t2v" else LTX2ConditionPipeline
    pipe = cls.from_pretrained(str(WEIGHTS), processor=None, prompt_enhancer=None, **args)
    for model in (pipe.transformer, pipe.text_encoder):
        if getattr(model, "hf_quantizer", None) is not None or getattr(model, "is_quantized", False):
            raise RuntimeError("Quantized checkpoints are not allowed in the BF16 pipeline")
        if next(model.parameters()).dtype != torch.bfloat16:
            raise RuntimeError("Expected BF16 transformer and text encoder weights")
    pipe.to(device)
    pipe.vae.enable_tiling()
    common = dict(prompt=prompt, num_frames=frames, frame_rate=float(FPS), guidance_scale=1.0,
                  audio_guidance_scale=1.0, generator=torch.Generator(device).manual_seed(seed), return_dict=False)

    def conditions(w, h):
        if mode == "t2v":
            return {}
        return {"conditions": [LTX2VideoCondition(
            frames=ImageOps.fit(ImageOps.exif_transpose(Image.open(io.BytesIO(data))).convert("RGB"),
                                (w, h), Image.Resampling.LANCZOS), index=index, strength=1.0,
        ) for data, index in ((first, 0), (last, -1)) if data]}

    with torch.inference_mode():
        video_latent, audio_latent = pipe(
            **common, **conditions(WIDTH // 2, HEIGHT // 2),
            width=WIDTH // 2, height=HEIGHT // 2, sigmas=DISTILLED_SIGMA_VALUES, output_type="latent",
        )
        upsampler = LTX2LatentUpsamplerModel.from_pretrained(str(WEIGHTS), subfolder="latent_upsampler", **args)
        upscale = LTX2LatentUpsamplePipeline(vae=pipe.vae, latent_upsampler=upsampler).to(device)
        upscaled = upscale(latents=video_latent, latents_normalized=False, output_type="latent", return_dict=False)[0]
        del upscale, upsampler, video_latent
        video, audio = pipe(
            **common, **conditions(WIDTH, HEIGHT), width=WIDTH, height=HEIGHT, latents=upscaled,
            audio_latents=audio_latent, sigmas=STAGE_2_DISTILLED_SIGMA_VALUES,
            noise_scale=STAGE_2_DISTILLED_SIGMA_VALUES[0], output_type="np",
        )
    with tempfile.TemporaryDirectory() as folder:
        output = Path(folder) / "clip.mp4"
        encode_video(video[0], fps=FPS, audio=audio[0].float().cpu(),
                     audio_sample_rate=pipe.vocoder.config.output_sampling_rate, output_path=str(output))
        stream = json.loads(subprocess.check_output([
            "ffprobe", "-v", "error", "-select_streams", "v:0", "-show_entries",
            "stream=width,height,nb_frames", "-of", "json", str(output),
        ]))["streams"][0]
        if (stream["width"], stream["height"], int(stream["nb_frames"])) != (WIDTH, HEIGHT, frames):
            raise RuntimeError(f"Unexpected LTX-2.5 output: {stream}")
        content = output.read_bytes()
    torch.cuda.synchronize()
    return {"mp4": content, "gpu_seconds": time.perf_counter() - started}
