# Studio motion templates

**Volume 02: [Universal v2 motion library](v2/README.md)** — 14 creator-economy talking-head templates with editable source and [per-template usage context](v2/usage.json).

Use this index to pick a motion by timestamp from the 57-second **Studio Showcase**. The last column gives the existing Remotion preview ID. Import any of the components from `src/templates/index.ts`; the first 13 still live under `rve/`, and the six skill-demo templates live under `studio/`.

| Time | Template export | Preview ID |
| --- | --- | --- |
| 0:00 | `StatCounterEditorial` | `Studio-RVE-01` |
| 0:03 | `DonutGaugeEditorial` | `Studio-RVE-02` |
| 0:06 | `ComparisonSplitChart` | `Studio-RVE-03` |
| 0:09 | `AreaTrajectoryChart` | `Studio-RVE-04` |
| 0:12 | `ProgressStepsVertical` | `Studio-RVE-05` |
| 0:15 | `AnimatedChecklistCard` | `Studio-RVE-06` |
| 0:18 | `TextHighlightSweep` | `Studio-RVE-07` |
| 0:21 | `TypewriterNoteCard` | `Studio-RVE-08` |
| 0:24 | `NotificationStackCards` | `Studio-RVE-09` |
| 0:27 | `LowerThirdEditorial` | `Studio-RVE-10` |
| 0:30 | `PhotoStackEditorial` | `Studio-RVE-11` |
| 0:33 | `ImageComparisonWipe` | `Studio-RVE-12` |
| 0:36 | `WhipPanEditorial` | `Studio-RVE-13` |
| 0:39 | `WaveformCutMarkers` | `Studio-Skill-01` |
| 0:42 | `CaptionToneFlip` | `Studio-Skill-02` |
| 0:45 | `ScreenCameraCursor` | `Studio-Skill-03` |
| 0:48 | `BehindSubjectTitle` | `Studio-Skill-04` |
| 0:51 | `FullFrameToSplit` | `Studio-Skill-05` |
| 0:54 | `AudioMixMeter` | `Studio-Skill-06` |

## Customizing the six skill templates

Use a Remotion `Sequence` to set the start frame. Timing props are relative to that sequence. The showcase uses 90 frames per beat at 30 fps on a 1080 × 1920 canvas. Defaults reproduce the demo visuals; `sound` opts into the demo cues, and is off by default so it won't collide with an edit's existing mix. Keep the brand watermark at the composition level.

| Template | Inputs | What it does not do |
| --- | --- | --- |
| `WaveformCutMarkers` | `bars` (display heights), `gapIndices` (zero-based), `cutFrame`, and `{ frame, label }` markers | Doesn't detect silence or edit footage. Supply measured data if the graphic needs to match the take. |
| `CaptionToneFlip` | Caption `chunks` (`from`, optional exclusive `until`, `words`), `lightFrom`, `y`, and dark/light content slots | Doesn't transcribe or measure brightness. Use measured timings and pass the flip frame. |
| `ScreenCameraCursor` | Screen content in `children` (900 × 680 viewport), camera zoom/translation/origin, and cursor points/times in viewport coordinates; `cursor={null}` hides it | Doesn't auto-track the cursor or verify pan speed. Check coverage and speed for your crop. |
| `BehindSubjectTitle` | Aligned original take in `background`, transparent subject layer in `foreground`, `title`, `enterFrame`, `titleStyle`, and an optional caption (`null` hides it) | Doesn't generate a matte. Align and mute the foreground copy so it doesn't double the voice. |
| `FullFrameToSplit` | `opener`, `top`, `bottom`, `cutFrame`, and `splitOverlay` (`null` hides the sample hook/caption). Panes are 1080 × 960 each. | Doesn't auto-crop footage. Supply the face-safe crop and preserve the source playback time across the cut. |
| `AudioMixMeter` | `channels(frame)` for labeled levels and colors, optional sound `cues`, and custom title/copy | Doesn't measure, duck, or verify audio. Feed it measured levels if used as proof; defaults are illustrative. |

```tsx
import { Sequence } from "remotion";
import { WaveformCutMarkers } from "../templates";

<Sequence from={120} durationInFrames={90}>
  <WaveformCutMarkers
    eyebrow="EDIT BREAKDOWN"
    title="Cut the pauses"
    description="The graphic hits on the word, not after it."
    cutFrame={22}
    markers={[{ frame: 18, label: "f18 · start" }, { frame: 48, label: "f48 · payoff" }]}
  />
</Sequence>;
```
