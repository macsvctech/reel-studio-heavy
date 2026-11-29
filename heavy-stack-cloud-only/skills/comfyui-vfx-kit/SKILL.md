---
name: comfyui-vfx-kit
description: Cloud-only ComfyUI VFX pipeline on RunPod GPU (:8188) using ComfyUI-Agent-Kit and official Comfy-Org/workflow_templates index. Covers SAM 3.1 (with SAM 2.1 + BEN v2 MIT fallback), Video Depth Anything / DA3, SeedVR2 upscaling, and OCIO ACES 2.0 passes while strictly obeying the Clean-Plate Compositing Rule.
---

# ComfyUI VFX Kit (Cloud RunPod GPU Only)

> **Quarantine Rule:** Never install ComfyUI, PyTorch CUDA, SAM, BEN v2, Depth Anything, or SeedVR2 locally on Windows. Run all workflows inside the RunPod GPU pod via `cloud_session.py` or `https://<POD_ID>-8188.proxy.runpod.net/`.

## 1. Clean-Plate Compositing Rule (Non-Negotiable)

- **NEVER** pass clean talking-head footage through a generative diffusion VAE (it smears skin pores, eyes, and teeth).
- Generate **only**:
  - Alpha mattes (`public/mattes/<name>_matte.webm`) -> `cutout`
  - Temporal depth passes (`public/mattes/<name>_depth.mp4`) -> `depth`
  - Isolated B-roll / archival upscales (`public/broll-ai/`) -> `upscale`
  - OCIO ACES 2.0 / AgX color transforms -> `ocio_aces_pass`
- Always composite mattes & 3D plates in Remotion over the **untouched original talking-head video** (graded identically via `grade.cube`).

## 2. Official Workflow Lookup & Curated Stubs

- On the pod, `bootstrap_taste_assets.py` builds a compact lookup index from `Comfy-Org/workflow_templates` at `heavy-stack-cloud-only/templates/workflows/comfy_templates_index.json` (plus `ComfyUI-Agent-Kit` index) — search that index instead of reading hundreds of raw JSONs.
- Curated production API stubs in `heavy-stack-cloud-only/templates/workflows/`:
  - `sam3_ben2_cutout.json` — Primary speaker foreground matte (`HF_TOKEN` required for gated SAM 3.1).
  - `sam2_ben2_cutout_fallback.json` — Automatic open-weights fallback (`SAM 2.1 hiera_large` + `BEN v2` MIT hair matting) when `HF_TOKEN` is unset.
  - `video_depth_anything.json` — `Video-Depth-Anything-Large` + `Depth-Anything-3` temporal depth pass.
  - `seedvr2_upscale.json` — `SeedVR2` 1080p/4K restoration for B-roll only.
  - `ocio_aces_pass.json` — `OCIOColorTransform` (`ACEScg` -> `AgX`).

## 3. Running from Thin Controller

```bash
python heavy-stack-cloud-only/local/cloud_session.py run \
  --input public/recordings/take.mp4 \
  --tasks cutout,depth \
  --comfy-workflow sam2_ben2_cutout_fallback
```
