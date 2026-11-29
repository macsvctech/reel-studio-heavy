import React from "react";
import { AbsoluteFill, Audio, Sequence, staticFile } from "remotion";
import { BRAND_COLORS } from "../shared/brand";
import {
  AnimatedChecklistCard,
  AreaTrajectoryChart,
  ComparisonSplitChart,
  DonutGaugeEditorial,
  ImageComparisonWipe,
  LowerThirdEditorial,
  NotificationStackCards,
  PhotoStackEditorial,
  ProgressStepsVertical,
  StatCounterEditorial,
  TextHighlightSweep,
  TypewriterNoteCard,
  WhipPanEditorial,
} from "../templates/rve";
import {
  SkillDemoAdaptiveCaptions,
  SkillDemoAudioVerification,
  SkillDemoBehindHeadMatte,
  SkillDemoFullToSplit,
  SkillDemoScreenCamera,
  SkillDemoSilenceAndSync,
} from "./skill-demos";

export const STUDIO_FRAMES = 90;

export type StudioClipMeta = {
  id: string;
  num: string;
  compId: string;
  group: "rve" | "skill";
  category: string;
  sourceFile: string;
  title: string;
  summary: string;
  whenToUse: string;
  promptCue: string;
  soundNote: string;
};

const Hit: React.FC<{ from: number; file: string; volume?: number }> = ({
  from,
  file,
  volume = 0.65,
}) => (
  <Sequence from={Math.max(0, from)} durationInFrames={Math.max(1, STUDIO_FRAMES - Math.max(0, from))}>
    <Audio src={staticFile(`sound pack/${file}`)} volume={volume} />
  </Sequence>
);

const Rve01: React.FC = () => (
  <>
    <StatCounterEditorial />
    <Hit from={4} file="thump.mp3" volume={0.62} />
    <Hit from={48} file="tick-soft.mp3" volume={0.8} />
  </>
);

const Rve02: React.FC = () => (
  <>
    <DonutGaugeEditorial />
    <Hit from={6} file="bass-tap.mp3" volume={0.56} />
    <Hit from={36} file="tick-soft.mp3" volume={0.78} />
  </>
);

const Rve03: React.FC = () => (
  <>
    <ComparisonSplitChart />
    <Hit from={18} file="bass-tap.mp3" volume={0.6} />
    <Hit from={52} file="tick-soft.mp3" volume={0.82} />
  </>
);

const Rve04: React.FC = () => (
  <>
    <AreaTrajectoryChart />
    <Hit from={15} file="tick-soft.mp3" volume={0.75} />
    <Hit from={43} file="bass-tap.mp3" volume={0.54} />
  </>
);

const Rve05: React.FC = () => (
  <>
    <ProgressStepsVertical />
    <Hit from={4} file="tick-soft.mp3" volume={0.76} />
    <Hit from={22} file="tick-soft.mp3" volume={0.76} />
    <Hit from={40} file="tick-soft.mp3" volume={0.76} />
    <Hit from={58} file="bass-tap.mp3" volume={0.6} />
  </>
);

const Rve06: React.FC = () => (
  <>
    <AnimatedChecklistCard />
    <Hit from={4} file="tick-soft.mp3" volume={0.78} />
    <Hit from={16} file="tick-soft.mp3" volume={0.78} />
    <Hit from={28} file="tick-soft.mp3" volume={0.78} />
    <Hit from={40} file="bass-tap.mp3" volume={0.55} />
  </>
);

const Rve07: React.FC = () => (
  <>
    <TextHighlightSweep />
    <Hit from={18} file="bass-tap.mp3" volume={0.55} />
    <Hit from={46} file="tick-soft.mp3" volume={0.8} />
  </>
);

const Rve08: React.FC = () => (
  <>
    <TypewriterNoteCard />
    <Hit from={8} file="tick-soft.mp3" volume={0.72} />
    <Hit from={28} file="tick-soft.mp3" volume={0.72} />
    <Hit from={50} file="tick-soft.mp3" volume={0.72} />
  </>
);

const Rve09: React.FC = () => (
  <>
    <NotificationStackCards />
    <Hit from={4} file="tick-soft.mp3" volume={0.8} />
    <Hit from={22} file="tick-soft.mp3" volume={0.8} />
    <Hit from={40} file="bass-tap.mp3" volume={0.62} />
  </>
);

const Rve10: React.FC = () => (
  <>
    <LowerThirdEditorial />
    <Hit from={4} file="bass-tap.mp3" volume={0.56} />
  </>
);

const Rve11: React.FC = () => (
  <>
    <PhotoStackEditorial />
    <Hit from={2} file="tick-soft.mp3" volume={0.78} />
    <Hit from={14} file="tick-soft.mp3" volume={0.78} />
    <Hit from={28} file="bass-tap.mp3" volume={0.62} />
  </>
);

const Rve12: React.FC = () => (
  <>
    <ImageComparisonWipe />
    <Hit from={10} file="whoosh-soft.mp3" volume={0.45} />
    <Hit from={74} file="tick-soft.mp3" volume={0.78} />
  </>
);

const Rve13: React.FC = () => (
  <>
    <WhipPanEditorial />
    <Hit from={25} file="tape-pull.mp3" volume={0.76} />
    <Hit from={32} file="bass-tap.mp3" volume={0.68} />
  </>
);

export const STUDIO_SHOWCASE_ITEMS: { meta: StudioClipMeta; Component: React.FC }[] = [
  {
    Component: Rve01,
    meta: {
      id: "rve-01",
      num: "RVE-01",
      compId: "Studio-RVE-01",
      group: "rve",
      category: "Charts & Data",
      sourceFile: "src/templates/rve/StatCounterEditorial.tsx",
      title: "Tabular Brass Counter + Delta Pill",
      summary: "Restyled from RVE stat-counter: large Libre Baskerville count-up with delta pill in debossed pine.",
      whenToUse: "When quoting a big milestone, view count, revenue jump, or follower benchmark.",
      promptCue: "Use the counting stat card when I say the big number.",
      soundNote: "thump.mp3 @ f4 · tick-soft.mp3 @ f48",
    },
  },
  {
    Component: Rve02,
    meta: {
      id: "rve-02",
      num: "RVE-02",
      compId: "Studio-RVE-02",
      group: "rve",
      category: "Charts & Data",
      sourceFile: "src/templates/rve/DonutGaugeEditorial.tsx",
      title: "Segmented Ring Breakdown + Center Stat",
      summary: "Restyled from RVE donut-chart: brass/amber/sage segments sweeping round a central hero figure.",
      whenToUse: "When splitting a result into 3–4 percentages or audience segments.",
      promptCue: "Show the ring breakdown chart here to split the numbers.",
      soundNote: "bass-tap.mp3 @ f6 · tick-soft.mp3 @ f36",
    },
  },
  {
    Component: Rve03,
    meta: {
      id: "rve-03",
      num: "RVE-03",
      compId: "Studio-RVE-03",
      group: "rve",
      category: "Charts & Data",
      sourceFile: "src/templates/rve/ComparisonSplitChart.tsx",
      title: "Before vs After Column Split",
      summary: "Restyled from RVE comparison-chart: sage baseline vs glowing brass target separated by hairline rule.",
      whenToUse: "When contrasting old workflow vs new workflow or raw vs edited numbers.",
      promptCue: "Use the before-and-after column chart when I compare the two.",
      soundNote: "bass-tap.mp3 @ f18 · tick-soft.mp3 @ f52",
    },
  },
  {
    Component: Rve04,
    meta: {
      id: "rve-04",
      num: "RVE-04",
      compId: "Studio-RVE-04",
      group: "rve",
      category: "Charts & Data",
      sourceFile: "src/templates/rve/AreaTrajectoryChart.tsx",
      title: "Milestone Area Trajectory Curve",
      summary: "Restyled from RVE area-chart: sweeping brass gradient fill with popping data-node pins.",
      whenToUse: "When showing growth over days, weeks, or multiple uploads.",
      promptCue: "Draw the brass area chart across the timeline.",
      soundNote: "tick-soft.mp3 @ f15 · bass-tap.mp3 @ f43",
    },
  },
  {
    Component: Rve05,
    meta: {
      id: "rve-05",
      num: "RVE-05",
      compId: "Studio-RVE-05",
      group: "rve",
      category: "Content & Lists",
      sourceFile: "src/templates/rve/ProgressStepsVertical.tsx",
      title: "Vertical 4-Step Process Pipeline",
      summary: "Restyled from RVE progress-steps: vertical numbered brass nodes filling sequentially.",
      whenToUse: "When explaining a 3- or 4-step system, workflow, or framework.",
      promptCue: "Show the numbered step-by-step pipeline as I list each step.",
      soundNote: "tick-soft.mp3 @ f4, f22, f40 · bass-tap.mp3 @ f58",
    },
  },
  {
    Component: Rve06,
    meta: {
      id: "rve-06",
      num: "RVE-06",
      compId: "Studio-RVE-06",
      group: "rve",
      category: "Content & Lists",
      sourceFile: "src/templates/rve/AnimatedChecklistCard.tsx",
      title: "Staggered Editorial Checklist Card",
      summary: "Restyled from RVE animated-list: crisp debossed items sliding in with brass checkmarks & tags.",
      whenToUse: "When ticking off requirements, takeaways, or editing rules.",
      promptCue: "Animate the checklist items one by one as I say them.",
      soundNote: "tick-soft.mp3 @ f4, f16, f28 · bass-tap.mp3 @ f40",
    },
  },
  {
    Component: Rve07,
    meta: {
      id: "rve-07",
      num: "RVE-07",
      compId: "Studio-RVE-07",
      group: "rve",
      category: "Kinetic Type",
      sourceFile: "src/templates/rve/TextHighlightSweep.tsx",
      title: "Sequential Brass Word Highlight",
      summary: "Restyled from RVE text-highlight: key thesis words sweep in antique brass (regular captions stay off).",
      whenToUse: "For a punchy spoken sentence you want viewers to read word for word.",
      promptCue: "Go full screen with the brass word-highlight sweep on this line.",
      soundNote: "bass-tap.mp3 @ f18 · tick-soft.mp3 @ f46",
    },
  },
  {
    Component: Rve08,
    meta: {
      id: "rve-08",
      num: "RVE-08",
      compId: "Studio-RVE-08",
      group: "rve",
      category: "Kinetic Type",
      sourceFile: "src/templates/rve/TypewriterNoteCard.tsx",
      title: "Monospace Prompt / Brief Terminal",
      summary: "Restyled from RVE typewriter-subtitle: deterministic JetBrains Mono typing inside debossed pine box.",
      whenToUse: "When showing a plain-English instruction, prompt, or code note.",
      promptCue: "Type out my instruction inside the monospace brief box.",
      soundNote: "tick-soft.mp3 @ f8, f28, f50",
    },
  },
  {
    Component: Rve09,
    meta: {
      id: "rve-09",
      num: "RVE-09",
      compId: "Studio-RVE-09",
      group: "rve",
      category: "UI & Social",
      sourceFile: "src/templates/rve/NotificationStackCards.tsx",
      title: "Milestone Alert Card Stack",
      summary: "Restyled from RVE notification-pop: tactile pine cards sliding in with timestamp metadata.",
      whenToUse: "When walking through notifications, feedback updates, or status milestones.",
      promptCue: "Pop in the notification stack as each update happens.",
      soundNote: "tick-soft.mp3 @ f4, f22 · bass-tap.mp3 @ f40",
    },
  },
  {
    Component: Rve10,
    meta: {
      id: "rve-10",
      num: "RVE-10",
      compId: "Studio-RVE-10",
      group: "rve",
      category: "UI & Social",
      sourceFile: "src/templates/rve/LowerThirdEditorial.tsx",
      title: "Safe-Band Creator Lower Third",
      summary: "Restyled from RVE lower-third: brass-ruled intro nameplate sitting cleanly above IG 4:5 crop.",
      whenToUse: "When introducing yourself, a guest, or switching to a new topic.",
      promptCue: "Drop in my branded lower-third nameplate when I introduce this.",
      soundNote: "bass-tap.mp3 @ f4",
    },
  },
  {
    Component: Rve11,
    meta: {
      id: "rve-11",
      num: "RVE-11",
      compId: "Studio-RVE-11",
      group: "rve",
      category: "Media & Framing",
      sourceFile: "src/templates/rve/PhotoStackEditorial.tsx",
      title: "Fanned Proof / Reel Card Stack",
      summary: "Restyled from RVE photo-stack: layered vertical cards displaying metrics and past reels.",
      whenToUse: "When showcasing multiple past reels, client results, or screenshots.",
      promptCue: "Fan in the 3 reel proof cards over the screen.",
      soundNote: "tick-soft.mp3 @ f2, f14 · bass-tap.mp3 @ f28",
    },
  },
  {
    Component: Rve12,
    meta: {
      id: "rve-12",
      num: "RVE-12",
      compId: "Studio-RVE-12",
      group: "rve",
      category: "Media & Framing",
      sourceFile: "src/templates/rve/ImageComparisonWipe.tsx",
      title: "Before / After Brass Divider Wipe",
      summary: "Restyled from RVE image-comparison-slider: interactive brass handle wiping raw vs graded master.",
      whenToUse: "When proving an edit transformation, color grade, or redesign.",
      promptCue: "Wipe across the before-and-after divider slider.",
      soundNote: "whoosh-soft.mp3 @ f10 · tick-soft.mp3 @ f74",
    },
  },
  {
    Component: Rve13,
    meta: {
      id: "rve-13",
      num: "RVE-13",
      compId: "Studio-RVE-13",
      group: "rve",
      category: "Transitions",
      sourceFile: "src/templates/rve/WhipPanEditorial.tsx",
      title: "Directional Whip-Pan Scene Cut",
      summary: "Restyled from RVE whip-pan: fast horizontal stretch-pan from Deep Pine into Warm Parchment.",
      whenToUse: "For high-energy transitions between two distinct chapters or tones.",
      promptCue: "Use a fast whip-pan cut into parchment paper here.",
      soundNote: "tape-pull.mp3 @ f25 · bass-tap.mp3 @ f32",
    },
  },
  {
    Component: SkillDemoSilenceAndSync,
    meta: {
      id: "skill-01",
      num: "SKILL-01",
      compId: "Studio-Skill-01",
      group: "skill",
      category: "Ingest & Timing",
      sourceFile: ".agents/skills/remotion-reel/SKILL.md",
      title: "Dead-Air Cut + Word-Start Anchoring",
      summary: "Cuts every pause >0.1s, detects soft cuts at scene>0.05, and pins graphics to word startMs.",
      whenToUse: "Automatic on every raw clip you drop into public/recordings/.",
      promptCue: "Cut dead air over 0.1s and pin each visual to the exact word.",
      soundNote: "tick-soft.mp3 · bass-tap.mp3",
    },
  },
  {
    Component: SkillDemoAdaptiveCaptions,
    meta: {
      id: "skill-02",
      num: "SKILL-02",
      compId: "Studio-Skill-02",
      group: "skill",
      category: "Captions & Contrast",
      sourceFile: ".agents/skills/remotion-reel/references/captions.md",
      title: "Word-Synced SVG Captions + Tone Flip",
      summary: "1–3 casual words with brass italic emphasis; measures background luminance to flip ink automatically.",
      whenToUse: "Across every talking-head and motion-graphic stretch (unless script-page mode is active).",
      promptCue: "Use my default captions and flip dark on light slides.",
      soundNote: "tick-soft.mp3 @ f45",
    },
  },
  {
    Component: SkillDemoScreenCamera,
    meta: {
      id: "skill-03",
      num: "SKILL-03",
      compId: "Studio-Skill-03",
      group: "skill",
      category: "Screen Recordings",
      sourceFile: ".agents/skills/remotion-reel/references/screen-recordings.md",
      title: "Screen Studio Camera + Pan-Speed Check",
      summary: "Eased source-pixel zoom & sine pan capped under 25 output px/frame with brass cursor ring.",
      whenToUse: "Whenever you drop a desktop recording in public/screen-recordings/.",
      promptCue: "Zoom cleanly onto the export button and follow my cursor.",
      soundNote: "tick-soft.mp3 @ f44",
    },
  },
  {
    Component: SkillDemoBehindHeadMatte,
    meta: {
      id: "skill-04",
      num: "SKILL-04",
      compId: "Studio-Skill-04",
      group: "skill",
      category: "Depth & Matting",
      sourceFile: ".agents/skills/remotion-reel/references/background-removal.md",
      title: "Behind-the-Head Person Matte Layering",
      summary: "Local ProRes 4444 alpha cutout isolates speaker so giant serif titles sit cleanly behind your head.",
      whenToUse: "For dramatic hook words or oversized chapter titles behind you.",
      promptCue: "Put the word CRAFT behind my head for this opening line.",
      soundNote: "bass-tap.mp3 @ f8",
    },
  },
  {
    Component: SkillDemoFullToSplit,
    meta: {
      id: "skill-05",
      num: "SKILL-05",
      compId: "Studio-Skill-05",
      group: "skill",
      category: "Layouts & Framing",
      sourceFile: ".agents/skills/remotion-reel/references/split-screen-from-full-frame.md",
      title: "Full-Frame to 50/50 Split on Cut",
      summary: "Turns one full-frame talking head into a 50/50 split with head measured 25–60px under the brass seam.",
      whenToUse: "When you want B-roll or UI above while keeping your talking head visible below.",
      promptCue: "Start full screen, then cut to 50/50 split when I show the proof.",
      soundNote: "bass-tap.mp3 @ f32",
    },
  },
  {
    Component: SkillDemoAudioVerification,
    meta: {
      id: "skill-06",
      num: "SKILL-06",
      compId: "Studio-Skill-06",
      group: "skill",
      category: "Audio & QA",
      sourceFile: ".agents/skills/remotion-reel/scripts/verify-audio.py",
      title: "Music Ducking & Residual Voice Proof",
      summary: "Trims original tracks in code, targets -16 dB under voice, and verifies every cue peak via subtraction.",
      whenToUse: "Runs automatically before final delivery of every reel.",
      promptCue: "Pick an instrumental track, duck it -16 dB under my voice, and verify SFX.",
      soundNote: "tape-pull.mp3 @ f17 · bass-tap.mp3 @ f24 · tick-soft.mp3 @ f52",
    },
  },
];

export const StudioShowcaseAll: React.FC = () => (
  <AbsoluteFill style={{ background: BRAND_COLORS.bg }}>
    {STUDIO_SHOWCASE_ITEMS.map(({ Component, meta }, i) => (
      <Sequence key={meta.id} from={i * STUDIO_FRAMES} durationInFrames={STUDIO_FRAMES}>
        <Component />
      </Sequence>
    ))}
  </AbsoluteFill>
);
