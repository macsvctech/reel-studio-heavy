# DO NOT RUN LOCALLY — CLOUD HEAVY-STACK QUARANTINE

> **CRITICAL HARDWARE & AGENT GUARDRAIL**
>
> This local Windows workstation has **7.75 GB usable RAM** and **NO NVIDIA GPU**.
> Everything inside `heavy-stack-cloud-only/cloud/` is engineered to execute **100% on Modal.com Linux GPU containers** (or on-hold GCP Compute Engine VMs via `--provider gcp`).

## Hard Rules for All AI Agents & Developers

1. **ZERO Heavy Local Installs on Windows:**
   - **NEVER** install `torch` (CUDA), `blender`, `ComfyUI`, `whisperx`, `sam3` / `sam2`, `ben2`, `depth-anything`, `seedvr2`, `deepfilternet`, `demucs`, or large model checkpoints locally on Windows.
   - Only lightweight controller packages in `requirements-local.txt` (`modal`, `httpx`, `pyyaml`, `rich`, `python-dotenv`) are permitted locally.

2. **Never Execute `cloud/*.py` (except `modal_app.py` via `modal run`) or `cloud/*.sh` on Windows:**
   - Cloud workloads execute inside Modal's Linux CUDA `modal.Image` backed by the persistent `modal.Volume("reel-studio-cache")`.
   - Local Windows only runs `heavy-stack-cloud-only/local/cloud_session.py` and `heavy-stack-cloud-only/local/visual_diff_qc.py`.

3. **Zero-Burn Timeout & Cache Persistence:**
   - Every Modal GPU function enforces `timeout=5400` (90-minute hard cutoff) so containers shut down automatically when idle (`₹0` idle burn).
   - Store all heavy software & weights in `reel-studio-cache` so zero GPU credits are wasted re-downloading.
   - If using the on-hold GCP provider (`--provider gcp`), always tear down with `cloud_session.py --provider gcp destroy`.

4. **Skill Quarantine (Strictly 3 Skills Total):**
   - Master timeline/captions/2D motion/safe-zone skill remains `.agents/skills/remotion-reel/SKILL.md` (untouched).
   - Cloud 3D & VFX skills live strictly here inside `heavy-stack-cloud-only/skills/`:
     - `heavy-stack-cloud-only/skills/blender-studio-3d/SKILL.md`
     - `heavy-stack-cloud-only/skills/comfyui-vfx-kit/SKILL.md`

5. **Clean-Plate Compositing Rule:**
   - Never pass clean talking-head footage through a generative diffusion VAE.
   - Generate only masked cutouts, depth maps, alpha-capable 3D plates (`VP9 RGBA .webm` or `ProRes 4444 .mov`), or isolated B-roll, and composite them over the untouched original video graded identically via `grade.cube`.
