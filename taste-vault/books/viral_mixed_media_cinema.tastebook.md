# TASTE BOOK: Viral Mixed-Media & Behind-Head Cinema
**Book ID:** `viral_mixed_media_cinema`
**Best For:** High-retention creator hooks, storytelling reels, showcase edits, Tier-2 Cinema retainers.
**Primary Stack:** Modal `SAM3/BEN2` Cutouts + `Video Depth Anything` + `Modal LTX-2.5 (flf2v)` + Remotion SVG/CSS 3D + Pixabay Textures.

## 1. Opening Hook Rules (0.0s – 4.0s)
- **Rule 1.1 — Behind-Subject Arc / Bubble Slam (0.0s–1.8s):** Open immediately with oversized display typography or a bold graphic container positioned *behind* or wrapping the speaker—never open on a bare, unstyled talking head.
  - *Evidence:* `ref_transitions_behind_head @ 00:00–00:02` (Curved red SVG `<textPath>` `"EXPERIMENTING"` arcing left of head while bold `"with AI"` anchors bottom-right behind shoulder); `ref_storytelling_mixed_media @ 00:00–00:01` (Yellow speech bubble `"TELL A STORY?"` + glowing floor path tracking speaker).
  - *Stack Recipe:* Run Modal `SAM3/BEN2` (`refine_foreground=True`) on 0–4s clip -> Layer 1: Background plate (slightly dimmed/desaturated) -> Layer 2: Remotion SVG `<textPath>` or paper-cutout badge -> Layer 3: Speaker foreground alpha cutout.
- **Rule 1.2 — Zero Dead Air:** First spoken syllable lands at `<= 0.12s`.

## 2. Pacing & Visual Beat Density
- **Rule 2.1 — 2.0s to 3.5s Visual Reset Cadence:** Never hold a static talking-head frame longer than `3.5s` in high-tempo storytelling (or `6.0s` max in B2B). Every 2–4 seconds must trigger ONE of: (a) a camera framing/angle cut, (b) a tactile full-screen insert card, or (c) spatial text interacting with the subject.
  - *Evidence:* `ref_storytelling_mixed_media @ 00:00–00:21` (11 distinct visual resets across 21 seconds: street wide -> warm indoor close -> comic 3-panel -> 3D newspaper tilt -> street banner -> silhouette wheel -> comic split).

## 3. Spatial Typography & Cutout Layering (Signature Look)
- **Rule 3.1 — Giant Swiss Red/Contrast Behind-Head Titles:** Use ultra-tight tracking (`-0.04em`), heavy sans-serif (`Inter Black` / `Helvetica Now` / `Syne`), high-contrast accent (`#E50914` crimson or `#FFE600` electric yellow) scaled to `180px–320px` height so the speaker's head/shoulders occlude 15%–25% of the word while keeping it 100% readable.
  - *Evidence:* `ref_transitions_behind_head @ 00:04` (`"transitions"` spanning full width behind grey sweater), `@ 00:22` (`"ARC"` massive top-left behind desk), `@ 00:28` (staggered `"every single one"` left vs `"was generated"` right).
- **Rule 3.2 — Body-Wrapping & Silhouette Path Text:** Curve kinetic phrases along shoulder contours or dark silhouettes using SVG bezier paths rather than flat horizontal bars.
  - *Evidence:* `ref_storytelling_mixed_media @ 00:15–00:16` (text orbiting Ferris wheel silhouette), `@ 00:29–00:30` (`"The greater the stakes"` curving across chest/shoulders), `@ 00:41–00:42` (hand-drawn white bezier spline with glowing yellow comet head leading into `[get] [lose]`).
- **Rule 3.3 — Dark-Room Glow Wall Text:** On moody/low-key beats, dim background exposure by 45% via `Video Depth Anything` Z-mask and place soft-blooming handwritten/serif neon text (`text-shadow` multi-pass glow) floating on the back wall behind the speaker's silhouette.
  - *Evidence:* `ref_storytelling_mixed_media @ 00:26–00:28` (`"could never build a life"` glowing warm yellow behind backlit desk silhouette).

## 4. Tactile Full-Screen Cutaway Inserts (Zero Generic Stock Footage)
When cutting away from the speaker to illustrate a concept, build **textured 2.5D physical artifacts** in Remotion + `public/textures/` (fetched via Pixabay)—NEVER flat solid-color boxes or plastic Blender furniture:
- **Recipe A — 3D Tilted Print Newspaper + Red Marker Circle:** Off-white newsprint texture (`#EAE6DF`), serif headline (`Playfair`/`Times`), grayscale subject photo, CSS `perspective(1200px) rotateX(18deg) rotateZ(-4deg)` slow push-in, finished with an animated `stroke-dashoffset` red hand-drawn circle around the key phrase.
  - *Evidence:* `ref_storytelling_mixed_media @ 00:07–00:08` (`"YOU CAN TELL A GREAT STORY"` + red marker circle on `"people connect with."`).
- **Recipe B — Comic Halftone Multi-Panel Split:** Thick black ink borders (`6px`), Ben-Day halftone dot overlay (`mix-blend-mode: multiply`), muted yellow/teal/rust paper fills, housing live video clips inside angled panels with speech-bubble callouts (`"WHO?"`, `"WHAT THEY WANT?"`).
  - *Evidence:* `ref_storytelling_mixed_media @ 00:04` and `@ 00:18–00:20`.
- **Recipe C — Detective Corkboard / String Map:** Warm cork texture + dark radial vignette + swinging overhead warm light cone (`00:37`), Polaroid frames taped at slight angles (`-3deg` to `+4deg`), connected step-by-step by red yarn SVG lines animating point-to-point between red pushpins.
  - *Evidence:* `ref_storytelling_mixed_media @ 00:35–00:37` (`"THE REJECTION" -> "THE LOSS" -> "THE MOMENT IT ALL FALLS APART"`).

## 5. Generative Camera Transitions (When Requested)
- **Rule 5.1 — Seamless Keyframe Morphs (`Modal LTX-2.5 flf2v`):** Use `LTX-2.5` (`BF16` + `x2` spatial upscaler) strictly for 2.0s–3.0s `firstFrame -> lastFrame` camera transitions (`SET` lighting swap, `WHIP` pan, `ROLL` 360° barrel spin, `ARC` overhead orbit). Never exceed 4 seconds per generated bridge.
  - *Evidence:* `ref_transitions_behind_head @ 00:05–00:24`.

## 6. Proof-Led Graphics

- **Rule 6.1 — Draw where the eye should go.** The stroke's moving tip and its new mark are one action. Hold the page and completed mark steady; add a second mark only when the sentence introduces it. Apply to actual recorded evidence, not generic prop illustrations.
- **Rule 6.2 — Freeze the shell, cut the proof.** Hold one editorial heading/index at a stable position while the footage or artifact inside it changes on a cue. Do not animate all surrounding items. Recap with actual previously seen proof only when it resolves a comparison.
- **Rule 6.3 — Make type occupy the shot, not cover it.** Give the subject real foreground occlusion and leave deliberate negative space for the word. An oversized key word replaces its duplicate subtitle only while the word is readable. Let the real material take over when the viewer is being asked to judge it.

## Evidence Log

- `SnapReels.Net_AQMFW7LIHrK8n7m5RW76LX_Y2K6_ii_gOr4GIxcw92b0ol6unkE30YjuoWPmTSa0yPSNiod610tPRnSUHvStsUXjOU1UzA4FHS0lht8.mp4` @ 00:05.000 — pen marks inside a checklist while the already-drawn figure stays put; [recipe](../playbooks/snapreels-net-aqmfw7lihrk8n7m5rw76lx-y2k6-ii-gor4gixcw92b0ol6unke30yju-f0018f9586.md).
- `SnapReels.Net_AQPDlMFJhf1xLNPIDRhvWnncqqlcZH_IOp150Lor24QBRsAArfCWLLe0aYsDFQnr2NDJCdfoT6rZldNsTa9gQ4_1ZD0vf_sTM07_JJE.mp4` @ 00:09.000 — clear map insert in the same editorial window used for the earlier clips, as the serif heading and index hold; [recipe](../playbooks/snapreels-net-aqpdlmfjhf1xlnpidrhvwnncqqlczh-iop150lor24qbrsaarfcwlle0-6ee8010050.md).
- `SnapReels.Net_AQMqoFtoR95bNK8XXmWfgsEJlcaCrkbAFyKhniUiJIy0WQpV1CV3o9G27iuUxOUKzo5auNWRGrEluImeviYFd1G69q5sqfqqGk0wSo8.mp4` @ 00:01.000 — profile and blurred foreground break the curved display type; the face remains readable even with the giant letters; [recipe](../playbooks/snapreels-net-aqmqoftor95bnk8xxmwfgsejlcacrkbafykhniuijiy0wqpv1cv3o9g2-4627faa03b.md).
