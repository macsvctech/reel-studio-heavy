---
name: blender-studio-3d
description: Modal-only Blender 4.5.3 studio rigs, verified Poly Haven 2K lighting, Cycles OptiX alpha plates, and three-pass visual QC. Never install or run Blender locally on Windows.
---

# Blender Studio 3D (Modal GPU)

Windows is a thin controller only. The scoped Blender job does not upload footage, run a lab, or touch other reel deliverables. Use Modal `AUTO` (RTX PRO 6000, then L40S), `RTX-PRO-6000`, or `L40S`.

| Rig ID | Materials | 2K Poly Haven lighting | Editable text |
| --- | --- | --- | --- |
| `glass_stat_card` | Frosted glass, dark anodized backing | `studio_small_09` | `metric`, `label` |
| `editorial_3d_callout` | Dark metal, frosted register | `studio_small_03` | `title`, `subtitle` |
| `luxury_spatial_title` | Extruded lettering, dark metal and inlaid accent | `studio_small_08` | `eyebrow`, `title` |

The V2 contract is in `templates/rigs/v2/rigs_manifest.json`; the older manifest and helper functions are retained for legacy consumers. The imported source in `cloud/studio_rigs_v2/` generates the editable `.blend` files. The worker verifies and caches the [Poly Haven CC0](https://polyhaven.com/license) EXRs in `reel-studio-weights`; no flat-world or CPU fallback. Rigs use Cycles OptiX, AgX High Contrast, 1080×1920 at 30fps, and transparent film.

## Review before animating

```powershell
.venv\Scripts\python.exe heavy-stack-cloud-only/local/cloud_session.py run --tasks blender --blender-spec heavy-stack-cloud-only/templates/rigs/qc.json
```

- Inspect the two-background `contact.jpg` for legibility, depth, edges, sheen and framing. Artifacts live under `out/studio-rigs/<job>/`: the editable `.blend` and a PNG per rig plus `verification.json` with lighting, geometry and decoded alpha bounds. When tuning a single rig, use its ID, text fields and `qc_pass: 1`–`3`; these render frame 45 at 64 samples. Demo text such as `94%` is not evidence.
- After approval, specify one rig and `qc_pass: 0` for 90 frames at 128 samples. `format: "mov"` gives **ProRes 4444** (default); `format: "webm"` gives **VP9 alpha**. No opaque MP4 plates. `ffprobe` and alpha checks run on Modal before the artifacts sync down.
- On the reel, verify composited graphics against the actual subject matte and phone safe areas. Review the motion at playback speed, not just the hero frame.

## Isolated motion test

Use `cloud_session.py run --tasks blender-void` for all three stock rigs. This renders their full three-second animations on one Modal GPU without staging footage. `out/studio-rigs/void-<job>/index.html` plays the three silent black-background MP4s. Those MP4s are review copies; the files to composite are the matching transparent ProRes masters.
