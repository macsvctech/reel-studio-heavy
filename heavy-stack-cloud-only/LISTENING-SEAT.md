# The Listening Seat — round 1 cloud test

**Source:** `public/recordings/audio_vs_video.mp4`, with its existing aligned transcript and timing corrections. 1,463 source frames at 1×, then 117 frames of added room reflections, 117 frames of the same excerpt without added reflections, and a 103-frame takeaway. The master target is 1,800 frames at 1080×1920 and 30 fps.

## What belongs in this edit

| Capability | Use case | Round 1 decision |
| --- | --- | --- |
| [SAM video tracking](https://ai.meta.com/research/sam2) + [BEN2 refinement](https://huggingface.co/PramaLLC/BEN2) | Let a title, prop, or room plate sit **behind** a subject, while preserving hair and clothing edges. | Behind-the-shoulder chair at f876–949. Keep the original subject pixels. Check the matte around the hat, hoodie, and shoulders in the bench. |
| [Cycles transparent film](https://docs.blender.org/manual/en/latest/render/cycles/render_settings/film.html) | Put a physically lit, properly occluded object on the plate; render negative space as real alpha. | A pine-velvet/brass chair recoils at f888 and reappears in the reverse shot. Both versions use the same geometry. OptiX only. |
| [Video Depth Anything](https://github.com/DepthAnything/Video-Depth-Anything) | Focus falloff and atmosphere related to the room geometry, rather than a flat blur. Monocular depth is relative. | f1147–1267 uses a separate shot-local estimate with foreground protection. Review the maps and the raw-versus-treated comparison before increasing the strength. |
| [SeedVR2](https://github.com/IceClear/SeedVR2) | Restore isolated degraded B-roll when compression, noise, or low resolution visibly hurt the shot. It reconstructs plausible detail rather than recovering a lost original. | Hold out of this cut. The source is already 1080p and the clean speaking plate must not go through a generative VAE. Validate on a labelled archival or webcam insert when there is one. |
| [AgX and ACES output transforms](https://docs.acescentral.com/background/about-aces-2) | Make highlights and saturated colors roll off consistently; test known inputs instead of trying to restore already-clipped detail. | AgX is applied to CG only. No Color Lab session or footage-wide grade. ACES 2 is a future choice, not a treatment applied here. |
| [DeepFilterNet](https://github.com/Rikorose/DeepFilterNet) | Reduce actual noise in dialogue, then compare plosives, consonants and level against the source. | No cleanup or retranscription of this aligned take. The A/B adds measured room reflections to a **copy** of one excerpt, not to the narration. |

## Review and reproduce

```powershell
$env:REEL_HEAVY_REVIEW_INPUT = (Get-Item -LiteralPath 'public/recordings/audio_vs_video.mp4').FullName
$env:REEL_HEAVY_REVIEW_PHASE = 'prepare'
.venv\Scripts\python.exe -m modal run heavy-stack-cloud-only/local/modal_session.py::prepare_review
$env:REEL_HEAVY_REVIEW_PHASE = 'render'
.venv\Scripts\python.exe -m modal run heavy-stack-cloud-only/local/modal_session.py::render_review
node scripts/build-listening-seat-board.mjs
.venv\Scripts\python.exe heavy-stack-cloud-only/local/cloud_session.py labs --gpu L4 --stack-storyboard
```

The GPU stage uses `RTX-PRO-6000` with ordered `L40S` fallback. The renderer uses the exact root npm lockfile inside a scoped Modal container; `--concurrency=6`. The preview is 540×960, 30 fps. `verification.json` records exact duration and frame count, narration alignment, actual encoded A/B levels, and runtime. Clips and the browser review page are in `out/audio-vs-video-60/`. The same private session also links to a reference copy of the existing Brand Lab when its 20 playable samples are available; that copy does not modify the locked brand or its saved reviews. The session writes `review-round-1.json` and closes after submission or times out after 20 minutes; the local pages and notes export still work without the cloud session. Render `--final` only after review, and retain the watermark unless explicitly asked for a clean version.
