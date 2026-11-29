# Universal motion templates / v2

The shared home for all 14 approved **Creator Punch Kit** motions. Use [`usage.json`](usage.json) to select a template by editing intent: each entry names its component and source file, shows a sample spoken line and landing word, lists the props to replace, and flags common misuses. The usage catalog is also exported as `V2_TEMPLATE_USAGE` for tools that want to search it programmatically. No part of this library requires Modal, CUDA, or the heavy-stack folder. The 38-second showcase uses illustrative copy and source slots, not fabricated analytics, testimonials, or footage.

| Time / frame | Template | When it lands in an edit |
| --- | --- | --- |
| 0:00 / 0 | `QualifiedYes` | “A click isn't **trust**.” Turn an apparent yes into “Show me.” |
| 0:02 / 60 | `QuestionAnchor` | “They clicked to know what to **say first**.” Keep their question fixed while the backstory leaves. |
| 0:04.5 / 135 | `TearOut` | “Cut the **recap**.” Rip away the detour without replacing it with another one. |
| 0:07 / 210 | `BaitCut` | “I answered a **different** question.” Keep the promise on screen and cut the payoff to the wrong subject. |
| 0:09.5 / 285 | `ShadowFirst` | “Write the **ending** first.” The payoff takes shape before the opener arrives. |
| 0:12 / 360 | `ClaimTrim` | “That proves **interest**, not sales.” Narrow the claim to what your actual source supports. |
| 0:15 / 450 | `CarryPrint` | “Out of **context**…” Carry the missing subject from the long clip into a short that stands on its own. |
| 0:18 / 540 | `SmallTrigger` | “One **comment** became a whole episode.” Let one small input visibly open a larger result. |
| 0:20.5 / 615 | `GiveAndTake` | “Add a deliverable? **Swap** one out.” Give one side room by taking it from the other. |
| 0:23 / 690 | `FootnoteLift` | “Free, but you need my **email**?” Bring a material term up to the headline. |
| 0:25.5 / 765 | `FrictionPress` | “Every extra **step** is another ask.” Make the same CTA turn into the next demand. |
| 0:28.5 / 855 | `VerbCollision` | “Give them **one** next step.” Cut the competing commands and leave one. |
| 0:31 / 930 | `MotionStrip` *(retained)* | “Here's what **changed** between the takes.” Stagger three real frames or moments for comparison. |
| 0:34 / 1020 | `RuleStencil` *(retained)* | “Keep the **promise**.” Reveal one closing rule and hold it. |

Import from `src/templates` or `src/templates/v2`. Copy, source media, and key labels are replaceable. `layout="overlay"` leaves the rest of the frame transparent; set `overlayTop` from the measured face and caption positions, or use `layout="insert"` for a full-screen cutaway. The example stage spans x90–990 on a 1080 × 1920 canvas. Review the actual face/caption clearance on each take; don't assume the storyboard guide is the take. On a real clip, set `hit` relative to the enclosing `Sequence` using the stressed word where the template supports it. For **Motion Strip** and **Rule Stencil**, place the sequence itself on the desired cue. Avoid duplicating exact on-screen words in subtitles.

```tsx
import { Sequence } from 'remotion';
import { ClaimTrim } from '../templates';

<Sequence from={183} durationInFrames={90}>
  <ClaimTrim
    layout="overlay"
    overlayTop={1000}
    hit={12}
    overclaim="It doubled sales."
    precise="More viewers asked for the link."
    evidence={redactedSourceScreenshot}
  />
</Sequence>;
```

## Use a client brand without rewriting the motion

Build a `PunchBrand` from the client's locked `brand/clients/<client>/BRAND.md`. Use four hex colors (`dark`, `light`, `accent`, `muted`) and optionally a fifth (`surface`, for dark panels). `dark` and `light` should contrast so they can swap background and text roles. The stage derives matching panel and accent tints for both tones. `heading` supplies title and italic title faces; `body` supplies copy and small labels. Register any non-system font in the client composition and pass its loaded family name.

```tsx
import { PunchBrandProvider, type PunchBrand } from '../templates/v2';

// Illustrative navy-and-white palette; replace with the client's locked kit.
const financeBrand = {
  colors: { dark: '#10243E', light: '#F5F8FC', accent: '#3981D4', muted: '#6C819B', surface: '#183555' },
  fonts: { heading: 'Georgia, serif', body: 'Arial, sans-serif' },
} satisfies PunchBrand;

<PunchBrandProvider brand={financeBrand}><ClientEdit /></PunchBrandProvider>;
```

For a single override, pass `brand={financeBrand}` directly to any v2 template or `PunchStage`. For the compiled showcase, use `<CreatorPunchFilm brand={financeBrand} />`. Without a brand, the existing personal pine/paper styles and fonts are unchanged. Theme helpers and new v2 templates should read colors and fonts from `usePunchTheme()` inside their stage, not import the locked brand tokens directly. The theme doesn't change watermark settings or affect older RVE or studio templates that don't use `PunchStage`.

`npm run creator:storyboard` builds the playable board at `out/creator-punch/storyboard.html`. The standalone `CreatorPunchKit` composition in `src/creator-punch/` uses this library and keeps showcase-only timing and sound cues separate.
