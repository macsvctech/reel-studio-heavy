# Cloud Heavy-Stack VFX & Cinema Studio (`reel-studio-heavy` on Modal)

Cloud-first 3D, VFX, audio cleanup, alignment, and film color for `reel-studio-heavy`.
**Active Provider:** **Modal.com** (RTX PRO 6000 with L40S fallback for heavy jobs, L4 for labs, persistent `reel-studio-weights` volume).
**On Hold:** **GCP Compute Engine** (`--provider gcp` kept ready for future use).

> GPU runs use your Modal credits or incur charges. Manage billing at <https://modal.com/settings/billing>.

## Modal GPU Tiers

| Tier Key | GPU Model | VRAM | Usage |
| --- | --- | --- | --- |
| `RTX-PRO-6000` | NVIDIA RTX PRO 6000 | 96 GB | First choice for heavy jobs |
| `L40S` | NVIDIA L40S | 48 GB | Fallback for heavy jobs |
| `L4` | NVIDIA L4 | 24 GB | Interactive labs |

The main pipeline has a 90-minute timeout. Its GPU container scales down after the job, and the volume keeps the tools, cached weights, and outputs between runs.

## Token-Guarded `modal.forward()` Labs

Run `cloud_session.py labs` to expose all 4 tools over `modal.forward()` with `CLOUD_STUDIO_TOKEN`:
- `:4173` — Brand Lab
- `:4174` — Storyboard Studio
- `:4175` — Color Lab
- `:8188` — ComfyUI + `ComfyUI-Agent-Kit`

## Quickstart (Windows Thin Client)

### V2 Blender studio rigs

```powershell
.venv\Scripts\python.exe heavy-stack-cloud-only/local/cloud_session.py run --tasks blender --blender-spec heavy-stack-cloud-only/templates/rigs/qc.json
```

This scoped Modal job generates V2's glass stat card, editorial callout, and spatial title as editable `.blend` files and review PNGs. It doesn't mount footage or sync reel outputs. See the [Blender skill](skills/blender-studio-3d/SKILL.md) for alpha animation settings and [external motion sources](../src/templates/EXTERNAL-SOURCES.md) for reusable editorial and VFX templates.

### Standalone VFX + Blender smoke runner

With the five-second clip staged at `heavy-stack-cloud-only/staging/vic_5s_test.mp4`:

```powershell
.venv\Scripts\python.exe -m modal run heavy-stack-cloud-only/local/modal_session.py::main
```

The runner verifies model weights on CPU in `reel-studio-weights`, then runs on `RTX-PRO-6000` with `L40S` as Modal's ordered fallback. Set `HF_TOKEN` in the root `.env` to enable gated SAM 3, or leave it unset for open SAM 2.1. Both paths use BEN2 refinement and put a transparent Cycles OptiX `ALARM` plate behind the speaker. `--prefetch-only` skips rendering; `--sam2-only` skips the SAM 3 access check. Modal CPU/GPU/volume usage is subject to the account's credits and billing.

The cutout JSONs in `templates/workflows/` are illustrative ComfyUI graphs, not a required runtime dependency for this runner. `cloud/remote_pipeline.py` routes the smoke test through the standalone Python implementation. Depth, upscale, and OCIO graphs are outside this test. The runner does not deploy a persistent service or replace `cloud_session.py`.

For the full 60-second follow-up and scoped Storyboard Lab, see [The Listening Seat](LISTENING-SEAT.md).

### Full studio controller

1. **Install lightweight local Python dependencies (includes `modal`):**
   ```powershell
   .venv\Scripts\python.exe -m pip install -r heavy-stack-cloud-only/requirements-local.txt
   ```
2. **Authenticate Modal once:**
   ```powershell
   .venv\Scripts\python.exe -m modal setup
   ```
3. **Run local pre-flight doctor (`₹0` spend):**
   ```powershell
   .venv\Scripts\python.exe heavy-stack-cloud-only/local/cloud_session.py doctor
   ```
4. **Check the GPU, then pre-warm Heavy’s persistent volume (one-time):**
   ```powershell
   .venv\Scripts\python.exe heavy-stack-cloud-only/local/cloud_session.py check-gpu
   .venv\Scripts\python.exe heavy-stack-cloud-only/local/cloud_session.py up
   ```
5. **Open Labs (`:4173`, `:4174`, `:4175`, `:8188`) via `modal.forward()`:**
   ```powershell
   .venv\Scripts\python.exe heavy-stack-cloud-only/local/cloud_session.py labs --gpu L4
   ```
6. **Run a heavy task, for example Blender QC or audio cleanup and transcription:**
   ```powershell
   .venv\Scripts\python.exe heavy-stack-cloud-only/local/cloud_session.py run --tasks blender
   .venv\Scripts\python.exe heavy-stack-cloud-only/local/cloud_session.py run --input public/recordings/<clip>.mp4 --tasks audio,transcribe
   ```
   Download and verify the planned VFX assets before starting Remotion. The ComfyUI graph templates need compatible nodes and are not substitutes for an end-to-end test.
7. **Stop Modal app when finished (`₹0` idle burn, cache Volume preserved):**
   ```powershell
   .venv\Scripts\python.exe heavy-stack-cloud-only/local/cloud_session.py destroy
   ```
