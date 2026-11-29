# Personal Brand Sheet — Anshuman (`anshuman3kdka.in`)

This is **Anshuman's personal brand** (`1080x1920 @ 30fps`), extracted from `https://anshuman3kdka.in` and **locked across Brand Lab Rounds 1–3** (**18 Keep styles locked**, **2 Drop retired**, **0 Maybe remaining**).

> **Freelance Client Rule:** Keep this file strictly for personal-brand videos. For every new freelance client, run a fresh Brand Lab (20 samples rated Keep / Maybe / Drop) and save their locked kit under `brand/clients/<client>/`.

Import everything directly in any video composition from `src/shared/brand.ts` (re-exporting `brand/index.ts`):

```tsx
import {
  BRAND_COLORS, BRAND_FONTS, ForestGrainGround, ParchmentPaperGround,
  EditorialKineticTitle, BrandTextHook, TimecodeTitleCard, PullQuotePage,
  TactileBarChart, EditorialLineChart, ProofStatCard, ClientDmCard,
  SplitPaneLayout, TalkingHeadBrollSplit, SparingFaceOverlay,
  HairlineIrisTransition, BrandCaption,
} from "../shared/brand";
```

---

## 1. Locked Colour System

| Role | Token | Hex / Value | Usage |
| --- | --- | --- | --- |
| Deep Pine Ground | `bg` | `#0d1f17` | Primary full-bleed dark ground |
| Soft Forest Ground | `bgSoft` | `#16241d` | Secondary recessed ground |
| Tactile Surface | `surface` | `#1a2a22` | Cards, DM shells, chart containers |
| Elevated Surface | `surfaceElevated` | `#20352a` | Active highlights & nested boxes |
| Primary Forest | `forest` | `#163a2a` | Accent fills, paper ink accents, B-roll timeline blocks |
| Parchment Ink | `ink` | `#f4f1e1` | Headlines & body text on dark grounds |
| Muted Parchment | `inkMuted` | `rgba(244, 241, 225, 0.74)` | Supporting prose & labels |
| Sage Soft Ink | `sage` | `#7a9684` | Eyebrows, gridlines, metadata pills |
| Brass Gold Accent | `accent` | `#d3b277` / `#d4b886` | Italic payoff words, chart curves, hairline dividers, reply pills |
| Warm Amber Secondary | `accentSecondary` | `#e8a365` | Uppercase eyebrows, subtle accents |
| Parchment Paper (Contrast) | `paper` / `paperAlt` | `#f4f1e1` / `#eae4ce` | Light editorial ground (triggers `BrandCaption lightGround`) |

**Retired / Out-of-bounds (never use):**
- Purple or violet hues anywhere; neon gradients; pooled center glow vignettes.
- Full-frame embossed bevel frame (**Dropped R1 — #03**).
- Two-thirds bottom rounded panel (**Dropped R1 — #12**).
- Annoying electronic `pop.mp3` boops (**Retired per R1 #18 note**); loud EDM `riser.mp3` / `whoosh-loud.mp3` (**Retired per R1 #19/#20**).

---

## 2. Locked Typography & Titles

- **Faces (`BRAND_FONTS`):**
  - `heading` / `headingItalic`: `Libre Baskerville` (`400`, `700`, `italic`)
  - `body`: `Source Serif 4` (`400`, `500`, `600`)
  - `sans`: `Inter` (`600` for `BrandTextHook`, `800` for `BrandCaption`)
  - `mono`: `JetBrains Mono` (`400`, `500`, `600`)
- **Locked Components:**
  - `BrandCaption` — Outlined TikTok SVG (`paintOrder: "stroke"`), brass italic emphasis word option, automatic `#0d1f17` ink flip on light parchment (`lightGround`).
  - `BrandTextHook` — Unified non-pinching `hookPath` pill (`"parchment"` & `"forest"` variants).
  - `EditorialKineticTitle` — Opposing horizontal split slide + left brass accent rule + underline sweep + soft bass tap.
  - `TimecodeTitleCard` — `01 / ESSAY FOLIO` card with live debossed `JetBrains Mono` timecode and `TactileOrb` seal.
  - `PullQuotePage` — Script-page full-screen kinetic quote (`"awesome actually"` — hide regular captions while active).

---

## 3. Locked Graphs, Workflow & Layouts

- **Graphs (`brand/graphs.tsx`):**
  - `TactileBarChart` — Debossed recessed tracks, single scale, brass vs sage series.
  - `EditorialLineChart` — Continuous SVG `strokeDashoffset` curve, brass area wash, pulsing `TactileOrb` inflection pin.
  - `ProofStatCard` — Single hero figure (`Libre Baskerville 700`) + `Source Serif 4` claim + brass highlight + source pill.
  - `ClientDmCard` — Video-editor Client DM revision brief (anonymized handle, debossed client bubble, typing indicator, warm brass reply pill).
- **Screen Layouts (`brand/layouts.tsx`):**
  - `TalkingHeadBrollSplit` — Full-frame talking head cutting cleanly into 50/50 at the beat (`f36`), placing B-roll timeline + animated SVG motion graphics in the top half and seam-locked captions at `y915`.
  - `SplitPaneLayout` — Persistent 50/50 split with `4px` `#d3b277` brass seam (`y960`), caption above seam (`y915`), hook below seam (`y1000`).
  - `SparingFaceOverlay` — Floating single proof receipt card positioned below eye-line (`y900`), exiting cleanly so eyes/expression remain unobstructed.

---

## 4. Locked Transitions

- `HairlineIrisTransition` — Fast Remotion-native concentric brass hairline iris wipe (`#0d1f17` → `#f4f1e1`).
- **HyperFrames WebGL Shader** (`hyperframes/brand-lab-shader/`, composited asset `public/hyperframes/brand-lab-shader.mp4`) — Native `1080x1920` GLSL domain-warp brass transition between forest pine and warm parchment.

---

## 5. Sound Pack & Audio Cadence

- **Direction:** Warm low-end bass cuts + crisp organic mechanical ticks; zero electronic boops (`pop.mp3`), zero harsh risers.
- **Sample 19 (Keep R3):** Rhythmic `tape-pull.mp3` (7f reverse sub-pull) → `bass-tap.mp3` drop → double `tick-soft.mp3` groove.

| File | Duration | Onset Lead | Peak / RMS | Usage |
| --- | --- | --- | --- | --- |
| `bass-tap.mp3` | `0.350s (10f)` | `0.002s (0f)` | `-4.3 dB / -15.1 dB` | Primary low-end cut & card land |
| `thump.mp3` | `0.350s (10f)` | `0.001s (0f)` | `-1.6 dB / -12.9 dB` | Heavy transition / card punch |
| `tick-soft.mp3` | `0.045s (1f)` | `0.000s (0f)` | `-15.5 dB / -27.6 dB` | Organic mechanical UI / DM / groove tick |
| `tape-pull.mp3` | `0.240s (7f)` | `0.000s (0f)` | `-12.0 dB / -22.3 dB` | Reverse sub pull directly into a `bass-tap.mp3` cut |
| `whoosh-soft.mp3` | `0.450s (14f)` | `0.045s (1f)` | `-15.4 dB / -23.8 dB` | Subtle low-passed breath (optional) |
| `pop.mp3` *(retired)* | `0.140s (4f)` | — | `-2.7 dB / -13.9 dB` | Electronic boop — avoid |
| `riser.mp3` / `whoosh-loud.mp3` *(retired)* | — | — | — | Too heavy — avoid |
