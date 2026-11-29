#!/usr/bin/env node
/**
 * Builds out/studio/storyboard.html — Anshuman's zero-code interactive
 * Storyboard & Live Preview Studio combining:
 *   1. Visual Talk-to-Edit Workflow Storyboard (Michael Ly pipeline + Client Brand Lab)
 *   2. 18 Locked Brand Lab Styles (from Brand Lab Rounds 1–3)
 *   3. 13 Brand-Restyled RVE Remotion Templates (.tsx)
 *   4. 6 Local Brand-Restyled HyperFrames HTML Blocks + 8 HyperFrames Catalog Highlights
 *   5. 6 Live Skill Workflow Demos (.agents/skills/remotion-reel)
 *
 * Usage:
 *   node scripts/build-studio-storyboard.mjs [--round 1]
 */
import fs from "node:fs";
import path from "node:path";

const args = process.argv.slice(2);
let round = 1;
for (let i = 0; i < args.length; i++) {
  if (args[i] === "--round" && args[i + 1]) round = Number(args[++i]);
}

const esc = (s) =>
  String(s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

// 1. Load Locked Brand Lab samples + R3 review status
const samplesSrc = fs.readFileSync(path.resolve("src", "brand-lab", "samples.tsx"), "utf8");
const samplesMatch = samplesSrc.match(
  /export const BRAND_LAB_SAMPLES:\s*BrandLabSampleMeta\[\]\s*=\s*(\[[\s\S]*?\n\]);/
);
if (!samplesMatch) throw new Error("Could not parse BRAND_LAB_SAMPLES");
const brandSamplesRaw = new Function(`return ${samplesMatch[1]};`)();

let r3Beats = {};
const r3Path = path.resolve("out", "brand-lab", "review-round-3.json");
if (fs.existsSync(r3Path)) {
  const r3 = JSON.parse(fs.readFileSync(r3Path, "utf8"));
  r3Beats = r3.beats || {};
}

const brandPromptCues = {
  "01": "Use my deep pine grain background here.",
  "02": "Flip to warm parchment paper here with dark captions.",
  "04": "Open with the opposing kinetic editorial title and brass underline.",
  "05": "Put my unified parchment pill hook at the top.",
  "06": "Use the chapter timecode folio card with the brass seal.",
  "07": "Compare these numbers with the debossed bar chart.",
  "08": "Draw the brass trajectory curve and pin the key inflection.",
  "09": "Pop the single-figure proof stat card with source citation.",
  "10": "Start full screen, then cut cleanly into the 50/50 B-roll + SVG split.",
  "11": "Keep a persistent 50/50 split pane with caption above the brass seam.",
  "13": "Go full-screen script page here with captions hidden and brass highlight.",
  "14": "Show the client DM revision card with typing dots and reply pill.",
  "15": "Float one sparing receipt card below my eye-line, then exit clean.",
  "16": "Transition cleanly with the concentric brass hairline iris wipe.",
  "17": "Use the HyperFrames domain-warp brass shader transition into parchment.",
  "18": "Hit the land with a warm bass thump (no electronic boops).",
  "19": "Use the 7-frame reverse tape-pull into a bass drop + double tick.",
  "20": "Keep audio dry and organic: bass cut + mechanical timeline ticks.",
};

const resolveBrandClip = (num) => {
  for (const suffix of ["-r3", "-r2", ""]) {
    const candidate = `sample-${num}${suffix}.mp4`;
    if (fs.existsSync(path.resolve("out", "brand-lab", "clips", candidate))) {
      return `/brand-lab-clips/${candidate}`;
    }
  }
  return `/brand-lab-clips/sample-${num}.mp4`;
};

const brandCards = brandSamplesRaw.map((s) => {
  const verdict = r3Beats[s.num]?.rating || "keep";
  return {
    id: `brand-${s.num}`,
    badge: `BRAND-${s.num}`,
    section: "brand",
    sectionLabel: "Locked Brand Kit",
    category: s.category,
    title: s.title,
    summary: s.summary,
    whenToUse:
      verdict === "drop"
        ? "Retired in Brand Lab Round 1 — hidden unless toggled."
        : `Locked Keep style (${s.category}) from Brand Lab Rounds 1–3.`,
    promptCue: brandPromptCues[s.num] || `Use Brand Lab style #${s.num} (${s.title}).`,
    soundNote: s.soundNote,
    sourceRef: `brand/BRAND.md · BrandLab-${s.num}`,
    videoUrl: resolveBrandClip(s.num),
    aspect: "9:16",
    retired: verdict === "drop",
  };
});

// 2. Load RVE TSX + Skill Demo metadata from src/studio/showcase.tsx
const rveCards = [
  {
    id: "rve-01",
    badge: "RVE-01",
    section: "rve",
    sectionLabel: "RVE Remotion Template",
    category: "Charts & Data",
    title: "Tabular Brass Counter + Delta Pill",
    summary: "Restyled from RVE stat-counter: oversized Libre Baskerville count-up with debossed delta pill.",
    whenToUse: "When calling out a big milestone, view count, or growth benchmark.",
    promptCue: "Use the counting stat card when I say the big number.",
    soundNote: "thump.mp3 @ f4 · tick-soft.mp3 @ f48",
    sourceRef: "src/templates/rve/StatCounterEditorial.tsx (from RVE stat-counter.tsx)",
    videoUrl: "clips/rve-01.mp4",
    aspect: "9:16",
  },
  {
    id: "rve-02",
    badge: "RVE-02",
    section: "rve",
    sectionLabel: "RVE Remotion Template",
    category: "Charts & Data",
    title: "Segmented Ring Breakdown + Center Stat",
    summary: "Restyled from RVE donut-chart: brass, amber, and sage segments sweeping around a central figure.",
    whenToUse: "When splitting a result into 3–4 percentages or viewer segments.",
    promptCue: "Show the ring breakdown chart here to split the numbers.",
    soundNote: "bass-tap.mp3 @ f6 · tick-soft.mp3 @ f36",
    sourceRef: "src/templates/rve/DonutGaugeEditorial.tsx (from RVE donut-chart.tsx)",
    videoUrl: "clips/rve-02.mp4",
    aspect: "9:16",
  },
  {
    id: "rve-03",
    badge: "RVE-03",
    section: "rve",
    sectionLabel: "RVE Remotion Template",
    category: "Charts & Data",
    title: "Before vs After Column Split",
    summary: "Restyled from RVE comparison-chart: muted sage baseline vs brass target divided by a hairline rule.",
    whenToUse: "When contrasting old workflow vs new workflow or raw vs edited metrics.",
    promptCue: "Use the before-and-after column chart when I compare the two.",
    soundNote: "bass-tap.mp3 @ f18 · tick-soft.mp3 @ f52",
    sourceRef: "src/templates/rve/ComparisonSplitChart.tsx (from RVE comparison-chart.tsx)",
    videoUrl: "clips/rve-03.mp4",
    aspect: "9:16",
  },
  {
    id: "rve-04",
    badge: "RVE-04",
    section: "rve",
    sectionLabel: "RVE Remotion Template",
    category: "Charts & Data",
    title: "Milestone Area Trajectory Curve",
    summary: "Restyled from RVE area-chart: sweeping brass area gradient with popping milestone node pins.",
    whenToUse: "When showing growth over days, weeks, or consecutive uploads.",
    promptCue: "Draw the brass area chart across the timeline.",
    soundNote: "tick-soft.mp3 @ f15 · bass-tap.mp3 @ f43",
    sourceRef: "src/templates/rve/AreaTrajectoryChart.tsx (from RVE area-chart.tsx)",
    videoUrl: "clips/rve-04.mp4",
    aspect: "9:16",
  },
  {
    id: "rve-05",
    badge: "RVE-05",
    section: "rve",
    sectionLabel: "RVE Remotion Template",
    category: "Content & Lists",
    title: "Vertical 4-Step Process Pipeline",
    summary: "Restyled from RVE progress-steps: numbered brass nodes filling sequentially down a vertical spine.",
    whenToUse: "When explaining a 3- or 4-step workflow, system, or client framework.",
    promptCue: "Show the numbered step-by-step pipeline as I list each step.",
    soundNote: "tick-soft.mp3 @ f4, f22, f40 · bass-tap.mp3 @ f58",
    sourceRef: "src/templates/rve/ProgressStepsVertical.tsx (from RVE progress-steps.tsx)",
    videoUrl: "clips/rve-05.mp4",
    aspect: "9:16",
  },
  {
    id: "rve-06",
    badge: "RVE-06",
    section: "rve",
    sectionLabel: "RVE Remotion Template",
    category: "Content & Lists",
    title: "Staggered Editorial Checklist Card",
    summary: "Restyled from RVE animated-list: debossed items sliding in with brass checkmarks & mono tags.",
    whenToUse: "When ticking off rules, requirements, or key takeaways.",
    promptCue: "Animate the checklist items one by one as I say them.",
    soundNote: "tick-soft.mp3 @ f4, f16, f28 · bass-tap.mp3 @ f40",
    sourceRef: "src/templates/rve/AnimatedChecklistCard.tsx (from RVE animated-list.tsx)",
    videoUrl: "clips/rve-06.mp4",
    aspect: "9:16",
  },
  {
    id: "rve-07",
    badge: "RVE-07",
    section: "rve",
    sectionLabel: "RVE Remotion Template",
    category: "Kinetic Type",
    title: "Sequential Brass Word Highlight",
    summary: "Restyled from RVE text-highlight: thesis words sweep in antique brass while regular captions stay off.",
    whenToUse: "For a punchy spoken sentence you want viewers to read word for word.",
    promptCue: "Go full screen with the brass word-highlight sweep on this line.",
    soundNote: "bass-tap.mp3 @ f18 · tick-soft.mp3 @ f46",
    sourceRef: "src/templates/rve/TextHighlightSweep.tsx (from RVE text-highlight.tsx)",
    videoUrl: "clips/rve-07.mp4",
    aspect: "9:16",
  },
  {
    id: "rve-08",
    badge: "RVE-08",
    section: "rve",
    sectionLabel: "RVE Remotion Template",
    category: "Kinetic Type",
    title: "Monospace Prompt / Brief Terminal",
    summary: "Restyled from RVE typewriter-subtitle: deterministic JetBrains Mono typing in a debossed pine box.",
    whenToUse: "When showing a plain-English instruction, prompt, or brief snippet.",
    promptCue: "Type out my instruction inside the monospace brief box.",
    soundNote: "tick-soft.mp3 @ f8, f28, f50",
    sourceRef: "src/templates/rve/TypewriterNoteCard.tsx (from RVE typewriter-subtitle.tsx)",
    videoUrl: "clips/rve-08.mp4",
    aspect: "9:16",
  },
  {
    id: "rve-09",
    badge: "RVE-09",
    section: "rve",
    sectionLabel: "RVE Remotion Template",
    category: "UI & Social",
    title: "Milestone Alert Card Stack",
    summary: "Restyled from RVE notification-pop: tactile pine cards sliding in with timestamps & numbered badges.",
    whenToUse: "When walking through notifications, client messages, or pipeline updates.",
    promptCue: "Pop in the notification stack as each update happens.",
    soundNote: "tick-soft.mp3 @ f4, f22 · bass-tap.mp3 @ f40",
    sourceRef: "src/templates/rve/NotificationStackCards.tsx (from RVE notification-pop.tsx)",
    videoUrl: "clips/rve-09.mp4",
    aspect: "9:16",
  },
  {
    id: "rve-10",
    badge: "RVE-10",
    section: "rve",
    sectionLabel: "RVE Remotion Template",
    category: "UI & Social",
    title: "Safe-Band Creator Lower Third",
    summary: "Restyled from RVE lower-third: brass-ruled intro nameplate sitting safely inside the IG 4:5 crop.",
    whenToUse: "When introducing yourself, a guest, or switching to a new chapter.",
    promptCue: "Drop in my branded lower-third nameplate when I introduce this.",
    soundNote: "bass-tap.mp3 @ f4",
    sourceRef: "src/templates/rve/LowerThirdEditorial.tsx (from RVE lower-third.tsx)",
    videoUrl: "clips/rve-10.mp4",
    aspect: "9:16",
  },
  {
    id: "rve-11",
    badge: "RVE-11",
    section: "rve",
    sectionLabel: "RVE Remotion Template",
    category: "Media & Framing",
    title: "Fanned Proof / Reel Card Stack",
    summary: "Restyled from RVE photo-stack: layered vertical cards fanning in to display past reels or receipts.",
    whenToUse: "When showcasing multiple past reels, client results, or screenshots.",
    promptCue: "Fan in the 3 reel proof cards over the screen.",
    soundNote: "tick-soft.mp3 @ f2, f14 · bass-tap.mp3 @ f28",
    sourceRef: "src/templates/rve/PhotoStackEditorial.tsx (from RVE photo-stack.tsx)",
    videoUrl: "clips/rve-11.mp4",
    aspect: "9:16",
  },
  {
    id: "rve-12",
    badge: "RVE-12",
    section: "rve",
    sectionLabel: "RVE Remotion Template",
    category: "Media & Framing",
    title: "Before / After Brass Divider Wipe",
    summary: "Restyled from RVE image-comparison-slider: brass handle sweeping across raw vs branded master.",
    whenToUse: "When proving an edit transformation, color grade, or redesign.",
    promptCue: "Wipe across the before-and-after divider slider.",
    soundNote: "whoosh-soft.mp3 @ f10 · tick-soft.mp3 @ f74",
    sourceRef: "src/templates/rve/ImageComparisonWipe.tsx (from RVE image-comparison-slider.tsx)",
    videoUrl: "clips/rve-12.mp4",
    aspect: "9:16",
  },
  {
    id: "rve-13",
    badge: "RVE-13",
    section: "rve",
    sectionLabel: "RVE Remotion Template",
    category: "Transitions",
    title: "Directional Whip-Pan Scene Cut",
    summary: "Restyled from RVE whip-pan: fast horizontal stretch-pan from Deep Pine into Warm Parchment.",
    whenToUse: "For crisp high-energy transitions between two scenes or tones.",
    promptCue: "Use a fast whip-pan cut into parchment paper here.",
    soundNote: "tape-pull.mp3 @ f25 · bass-tap.mp3 @ f32",
    sourceRef: "src/templates/rve/WhipPanEditorial.tsx (from RVE whip-pan.tsx)",
    videoUrl: "clips/rve-13.mp4",
    aspect: "9:16",
  },
];

// 3. HyperFrames HTML Restyled Blocks (6 local MP4 renders) + 8 Flagship HyperFrames Catalog Highlights
const hfLocalCards = [
  {
    id: "hf-01",
    badge: "HF-HTML-01",
    section: "hyperframes",
    sectionLabel: "HyperFrames HTML (Restyled)",
    category: "Data & KPIs",
    title: "Stacked Brass KPI Metric Grid",
    summary: "Restyled from RVE metric-grid.html: 3 vertical pine tiles with counting metrics and SVG sparklines.",
    whenToUse: "When summarizing 3 channel stats (views, hold rate, edit time) at once.",
    promptCue: "Show the 3-card HyperFrames KPI metric grid here.",
    soundNote: "Composite asset (add tick-soft on each tile)",
    sourceRef: "hyperframes/rve-templates/metric-grid/index.html",
    videoUrl: "clips/hf-01.mp4",
    aspect: "9:16",
  },
  {
    id: "hf-02",
    badge: "HF-HTML-02",
    section: "hyperframes",
    sectionLabel: "HyperFrames HTML (Restyled)",
    category: "Data & KPIs",
    title: "Ranked Leaderboard Bars",
    summary: "Restyled from RVE ranked-bars.html: top-ranked brass channel driver above sage runners-up.",
    whenToUse: "When ranking top 5 hooks, traffic sources, or client deliverables.",
    promptCue: "Show the ranked leaderboard bars for the top 5 items.",
    soundNote: "Composite asset (add staggered tick-soft)",
    sourceRef: "hyperframes/rve-templates/ranked-bars/index.html",
    videoUrl: "clips/hf-02.mp4",
    aspect: "9:16",
  },
  {
    id: "hf-03",
    badge: "HF-HTML-03",
    section: "hyperframes",
    sectionLabel: "HyperFrames HTML (Restyled)",
    category: "Data & KPIs",
    title: "Precision Radial Target Gauge",
    summary: "Restyled from RVE radial-gauge.html: sweeping brass progress arc with leading parchment dot.",
    whenToUse: "When emphasizing a single percentage goal or completion rate.",
    promptCue: "Use the sweeping radial brass gauge for this percentage.",
    soundNote: "Composite asset (add bass-tap on target lock)",
    sourceRef: "hyperframes/rve-templates/radial-gauge/index.html",
    videoUrl: "clips/hf-03.mp4",
    aspect: "9:16",
  },
  {
    id: "hf-04",
    badge: "HF-HTML-04",
    section: "hyperframes",
    sectionLabel: "HyperFrames HTML (Restyled)",
    category: "Social & Proof",
    title: "3D Tilt Spotlight Testimonial",
    summary: "Restyled from RVE spotlight-testimonial.html: 3D-tilting client praise card with brass sheen & stars.",
    whenToUse: "When featuring a client quote, DM praise, or review.",
    promptCue: "Drop in the 3D spotlight testimonial card with 5 brass stars.",
    soundNote: "Composite asset (add tick-soft on stars)",
    sourceRef: "hyperframes/rve-templates/spotlight-testimonial/index.html",
    videoUrl: "clips/hf-04.mp4",
    aspect: "9:16",
  },
  {
    id: "hf-05",
    badge: "HF-HTML-05",
    section: "hyperframes",
    sectionLabel: "HyperFrames HTML (Restyled)",
    category: "Transitions",
    title: "Warm Brass Light-Leak Wipe",
    summary: "Restyled from RVE light-leak-wipe.html: diagonal antique-gold optical flare wiping pine to paper.",
    whenToUse: "For an organic analog film-burn transition between chapters.",
    promptCue: "Use the warm brass light-leak wipe into parchment here.",
    soundNote: "Composite asset (pair with whoosh-soft + bass-tap)",
    sourceRef: "hyperframes/rve-templates/light-leak-wipe/index.html",
    videoUrl: "clips/hf-05.mp4",
    aspect: "9:16",
  },
  {
    id: "hf-06",
    badge: "HF-HTML-06",
    section: "hyperframes",
    sectionLabel: "HyperFrames HTML (Native FX)",
    category: "Hand-Drawn FX",
    title: "Hand-Drawn Brass Arrow & Callout Circle",
    summary: "Transparent-ready SVG stroke callout circling key metrics directly over footage or cards.",
    whenToUse: "When pointing attention to one exact number or word on screen.",
    promptCue: "Circle the key figure with a hand-drawn brass arrow and ring.",
    soundNote: "Transparent .mov layer over talking head or UI",
    sourceRef: "hyperframes/rve-templates/hand-drawn-callout/index.html",
    videoUrl: "clips/hf-06.mp4",
    aspect: "9:16",
  },
];

const hfCatalogCards = [
  {
    id: "hf-cat-01",
    badge: "CATALOG-3D",
    section: "hyperframes",
    sectionLabel: "HyperFrames Catalog (448 Blocks)",
    category: "3D & Devices",
    title: "3D Orbit Card Ring (orbit-card)",
    summary: "Three.js orbiting cards in real 3D space (16:9 band; auto-recolored/mounted in top split or band).",
    whenToUse: "When visualizing interconnected features, ideas, or content pillars.",
    promptCue: "Render a HyperFrames 3D orbit-card showcase for the top half.",
    soundNote: "On-demand HyperFrames render",
    sourceRef: "npx hyperframes add orbit-card",
    videoUrl: "https://static.heygen.ai/hyperframes-oss/docs/images/catalog/blocks/orbit-card.mp4",
    aspect: "16:9",
  },
  {
    id: "hf-cat-02",
    badge: "CATALOG-GLASS",
    section: "hyperframes",
    sectionLabel: "HyperFrames Catalog (448 Blocks)",
    category: "Liquid Glass",
    title: "iOS 26 Liquid Glass UI (ios26-liquid-glass)",
    summary: "WebGPU hardware-accelerated glass refraction rendered via Google Chrome.",
    whenToUse: "For Apple/mobile UI moments requiring genuine refractive glass.",
    promptCue: "Use HyperFrames Liquid Glass for this notification/UI beat.",
    soundNote: "Renders through Google Chrome WebGPU",
    sourceRef: "npx hyperframes add ios26-liquid-glass",
    videoUrl: "https://static.heygen.ai/hyperframes-oss/docs/images/catalog/blocks/ios26-liquid-glass.mp4",
    aspect: "16:9",
  },
  {
    id: "hf-cat-03",
    badge: "CATALOG-CHAT",
    section: "hyperframes",
    sectionLabel: "HyperFrames Catalog (448 Blocks)",
    category: "Mock UI (Vertical)",
    title: "Claude Exchange Mockup (claude-exchange)",
    summary: "Native 1080×1920 conversational AI thread reveal with realistic token streaming.",
    whenToUse: "When demonstrating an AI prompt/response without filming a screen.",
    promptCue: "Show a HyperFrames Claude chat exchange streaming this answer.",
    soundNote: "Native 1080x1920 vertical block",
    sourceRef: "npx hyperframes add claude-exchange",
    videoUrl: "https://static.heygen.ai/hyperframes/templates/promoted/254fe4bd8a3f00c1e70ac5e38a1bce25060f7590/claude-exchange/preview.mp4",
    aspect: "9:16",
  },
  {
    id: "hf-cat-04",
    badge: "CATALOG-CTA",
    section: "hyperframes",
    sectionLabel: "HyperFrames Catalog (448 Blocks)",
    category: "Mock UI (Vertical)",
    title: "Instagram Follow CTA (instagram-follow)",
    summary: "Native 1080×1920 transparent-ready social follow pill for reel endings.",
    whenToUse: "At the outro CTA when asking viewers to follow or comment.",
    promptCue: "End with an Instagram follow CTA card customized to @anshuman3kdka.",
    soundNote: "Native 1080x1920 vertical block",
    sourceRef: "npx hyperframes add instagram-follow",
    videoUrl: "https://static.heygen.ai/hyperframes-oss/docs/images/catalog/blocks/instagram-follow.mp4",
    aspect: "9:16",
  },
  {
    id: "hf-cat-05",
    badge: "CATALOG-SHADER",
    section: "hyperframes",
    sectionLabel: "HyperFrames Catalog (448 Blocks)",
    category: "WebGL Shaders",
    title: "Domain Warp Dissolve Shader",
    summary: "GLSL fluid noise transition blending Shot A into Shot B across organic waves.",
    whenToUse: "When morphing cleanly between two shots (restyled into brass/pine on demand).",
    promptCue: "Bridge these two shots with a HyperFrames domain-warp shader.",
    soundNote: "Full-frame MP4 insert over cut",
    sourceRef: "npx hyperframes add domain-warp-dissolve",
    videoUrl: "https://static.heygen.ai/hyperframes-oss/docs/images/catalog/blocks/domain-warp-dissolve.mp4",
    aspect: "16:9",
  },
  {
    id: "hf-cat-06",
    badge: "CATALOG-DEVICE",
    section: "hyperframes",
    sectionLabel: "HyperFrames Catalog (448 Blocks)",
    category: "3D & Devices",
    title: "iPhone & MacBook 3D Showcase",
    summary: "True 3D hardware device showcase with your screen recording mapped inside.",
    whenToUse: "When presenting an app launch, website reveal, or studio walkthrough.",
    promptCue: "Put my screen recording inside the 3D iPhone/MacBook HyperFrames scene.",
    soundNote: "Mounted as 16:9 top split or full band",
    sourceRef: "npx hyperframes add vfx-iphone-device",
    videoUrl: "https://static.heygen.ai/hyperframes-oss/docs/images/catalog/blocks/vfx-iphone-device.mp4",
    aspect: "16:9",
  },
  {
    id: "hf-cat-07",
    badge: "CATALOG-MSG",
    section: "hyperframes",
    sectionLabel: "HyperFrames Catalog (448 Blocks)",
    category: "Mock UI (Vertical)",
    title: "Message Thread Reveal",
    summary: "Native 1080×1920 realistic iMessage-style back-and-forth exchange.",
    whenToUse: "When acting out a client conversation or DM story beat.",
    promptCue: "Show this conversation as a vertical HyperFrames message thread.",
    soundNote: "Native 1080x1920 vertical block",
    sourceRef: "npx hyperframes add message-thread-reveal",
    videoUrl: "https://static.heygen.ai/hyperframes/templates/promoted/254fe4bd8a3f00c1e70ac5e38a1bce25060f7590/message-thread-reveal/preview.mp4",
    aspect: "9:16",
  },
  {
    id: "hf-cat-08",
    badge: "CATALOG-LEAK",
    section: "hyperframes",
    sectionLabel: "HyperFrames Catalog (448 Blocks)",
    category: "Overlays & Film",
    title: "Organic Light Leak Overlay",
    summary: "Film burn light-leak overlay rendered with alpha to warm up cuts.",
    whenToUse: "Over talking-head B-roll cuts for tactile analog warmth.",
    promptCue: "Layer a subtle HyperFrames organic light-leak overlay over this cut.",
    soundNote: "Transparent .mov overlay",
    sourceRef: "npx hyperframes add organic-light-leak-overlay",
    videoUrl: "https://static.heygen.ai/hyperframes-oss/docs/images/catalog/blocks/organic-light-leak-overlay.mp4",
    aspect: "16:9",
  },
];

// 4. Skill Demos (6 local MP4 renders)
const skillCards = [
  {
    id: "skill-01",
    badge: "SKILL-01",
    section: "skills",
    sectionLabel: "Skill Capability",
    category: "Ingest & Timing",
    title: "Dead-Air Cut + Word-Start Anchoring",
    summary: "Transcodes .mov to 30fps H.264, slices silence >0.10s, detects cuts at scene>0.05, and anchors beats to word startMs.",
    whenToUse: "Automatic on every raw video you drop into public/recordings/.",
    promptCue: "Cut dead air over 0.1s and pin every beat to the exact spoken word.",
    soundNote: "tick-soft.mp3 · bass-tap.mp3",
    sourceRef: ".agents/skills/remotion-reel/SKILL.md",
    videoUrl: "clips/skill-01.mp4",
    aspect: "9:16",
  },
  {
    id: "skill-02",
    badge: "SKILL-02",
    section: "skills",
    sectionLabel: "Skill Capability",
    category: "Captions & Contrast",
    title: "Word-Synced SVG Captions + Tone Flip",
    summary: "1–3 casual words with brass italic emphasis; measures caption band luminance (>140) and flips ink automatically.",
    whenToUse: "Runs across all talking-head and graphic stretches (hides during script-page type).",
    promptCue: "Add my default captions and auto-flip dark ink on light parchment.",
    soundNote: "tick-soft.mp3 @ f45 (no SFX on captions)",
    sourceRef: ".agents/skills/remotion-reel/references/captions.md + scripts/caption-tone.py",
    videoUrl: "clips/skill-02.mp4",
    aspect: "9:16",
  },
  {
    id: "skill-03",
    badge: "SKILL-03",
    section: "skills",
    sectionLabel: "Skill Capability",
    category: "Screen Recordings",
    title: "Screen Studio Camera + Pan-Speed Check",
    summary: "Eased source-pixel zoom and sine pan verified <= 25 output px/frame with custom brass cursor highlight.",
    whenToUse: "Whenever you drop a screen recording in public/screen-recordings/.",
    promptCue: "Zoom smoothly onto the export panel and highlight where I click.",
    soundNote: "tick-soft.mp3 @ f44 (screen recordings muted)",
    sourceRef: ".agents/skills/remotion-reel/references/screen-recordings.md + scripts/camera-check.py",
    videoUrl: "clips/skill-03.mp4",
    aspect: "9:16",
  },
  {
    id: "skill-04",
    badge: "SKILL-04",
    section: "skills",
    sectionLabel: "Skill Capability",
    category: "Depth & Matting",
    title: "Behind-the-Head Person Matte Layering",
    summary: "Local ProRes 4444 alpha segmentation places giant editorial typography cleanly behind your head silhouette.",
    whenToUse: "For dramatic hero words or chapter titles that interact with your silhouette.",
    promptCue: "Put a giant serif title behind my head when I say the hook.",
    soundNote: "bass-tap.mp3 @ f8",
    sourceRef: ".agents/skills/remotion-reel/references/background-removal.md",
    videoUrl: "clips/skill-04.mp4",
    aspect: "9:16",
  },
  {
    id: "skill-05",
    badge: "SKILL-05",
    section: "skills",
    sectionLabel: "Skill Capability",
    category: "Layouts & Framing",
    title: "Full-Frame to 50/50 Split on Real Cut",
    summary: "Turns a single full-frame take into a 50/50 split on a detected cut with head measured 25–60px below the seam.",
    whenToUse: "When you want B-roll or charts on top while keeping your face visible below.",
    promptCue: "Start full screen with the hook, then cut to 50/50 split on the turn.",
    soundNote: "bass-tap.mp3 @ f32",
    sourceRef: ".agents/skills/remotion-reel/references/split-screen-from-full-frame.md",
    videoUrl: "clips/skill-05.mp4",
    aspect: "9:16",
  },
  {
    id: "skill-06",
    badge: "SKILL-06",
    section: "skills",
    sectionLabel: "Skill Capability",
    category: "Audio & QA",
    title: "Music Ducking & Residual Voice Proof",
    summary: "Trims original tracks in code (-16 dB under voice), verifies voice gain 1.000x, and measures every SFX cue peak.",
    whenToUse: "Automatic pre-delivery check on every final render.",
    promptCue: "Duck a chill hip-hop bed -16 dB under my voice and verify every SFX peak.",
    soundNote: "tape-pull @ f17 · bass-tap @ f24 · tick-soft @ f52",
    sourceRef: ".agents/skills/remotion-reel/scripts/verify-audio.py",
    videoUrl: "clips/skill-06.mp4",
    aspect: "9:16",
  },
];

const allCards = [...brandCards, ...rveCards, ...hfLocalCards, ...hfCatalogCards, ...skillCards];

const renderCard = (c) => `
  <article
    class="beat ${c.retired ? "is-retired" : ""}"
    data-id="${esc(c.id)}"
    data-section="${esc(c.section)}"
    data-category="${esc(c.category)}"
    data-retired="${c.retired ? "true" : "false"}"
    data-cue="${esc(c.promptCue)}"
    data-title="${esc(c.title)}"
  >
    <div class="media-wrap ${c.aspect === "16:9" ? "is-wide" : ""}">
      <video src="${esc(c.videoUrl)}" controls loop playsinline preload="metadata"></video>
    </div>
    <div class="info">
      <div class="beat-top">
        <div class="badge-row">
          <span class="bnum">${esc(c.badge)}</span>
          <span class="sec-pill">${esc(c.sectionLabel)}</span>
        </div>
        <span class="cat-pill">${esc(c.category)}</span>
      </div>
      <h3>${esc(c.title)}</h3>
      <p class="said">${esc(c.summary)}</p>
      <div class="meta-rows">
        <div><b>Use When</b><span>${esc(c.whenToUse)}</span></div>
        <div><b>Say This</b><span class="cue-text">&ldquo;${esc(c.promptCue)}&rdquo;</span></div>
        <div><b>Audio</b><span>${esc(c.soundNote)}</span></div>
      </div>
      <div class="cue-actions">
        <button type="button" class="pin-btn" data-pin="${esc(c.id)}">+ Add to Next Reel Brief</button>
        <button type="button" class="copy-cue-btn" data-copy-cue="${esc(c.promptCue)}">Copy Cue</button>
      </div>
      <details class="tech-ref">
        <summary>Technical reference (optional)</summary>
        <code>${esc(c.sourceRef)}</code>
      </details>
    </div>
  </article>
`;

const workflowSteps = [
  {
    step: "01",
    title: "Drop Raw Clips",
    detail: "Place talking-head takes in public/recordings/, screen captures in public/screen-recordings/, screenshots in public/images/.",
  },
  {
    step: "02",
    title: "Measure Before Building",
    detail: "Auto-transcode to 30fps H.264, transcribe exact word timestamps, detect cuts (0.05), and read eye/head/mic pixel rows.",
  },
  {
    step: "03",
    title: "Speak Your Edit in Plain English",
    detail: "Say \"cut pauses, pop this stat when I say 68%, put CRAFT behind my head\" — no timeline scrubbing or code.",
  },
  {
    step: "04",
    title: "Build in Your Brand + Templates",
    detail: "Combines your 18 locked Brand Lab styles, 13 restyled RVE templates, HyperFrames FX, and warm bass/tick sound design.",
  },
  {
    step: "05",
    title: "Review Beat-by-Beat Storyboard",
    detail: "Rate each beat Keep / Maybe / Drop and leave notes in the browser, then say \"done\" in chat for round 2 tweaks.",
  },
  {
    step: "06",
    title: "Verify Audio & Deliver 9:16 MP4",
    detail: "Renders frame-verified contact sheets and subtracts voice to prove 1.000x voice gain + -16 dB bed + every SFX peak.",
  },
];

const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Reel Studio v2 · Live Storyboard &amp; Capabilities</title>
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Inter:wght@500;600;700;800&family=JetBrains+Mono:wght@400;500;600&family=Libre+Baskerville:ital,wght@0,400;0,700;1,400&family=Source+Serif+4:wght@400;500;600&display=swap" rel="stylesheet" />
  <style>
    :root {
      --bg: #0d1f17;
      --bg-soft: #16241d;
      --surface: #1a2a22;
      --surface-el: #20352a;
      --fg: #f4f1e1;
      --muted: rgba(244, 241, 225, 0.74);
      --sage: #7a9684;
      --accent: #d3b277;
      --accent-2: #e8a365;
      --line: rgba(122, 150, 132, 0.24);
      --tag-bg: rgba(211, 178, 119, 0.13);
      --emboss: 6px 6px 12px #101b15, -4px -4px 10px #21352a, inset 1px 1px 1px rgba(255, 255, 255, 0.05);
      --deboss: inset 4px 4px 8px #101b15, inset -4px -4px 8px #21352a;
    }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      background: var(--bg);
      color: var(--fg);
      font-family: "Source Serif 4", Georgia, serif;
      line-height: 1.5;
      padding-bottom: 84px;
    }
    .shell { max-width: 1380px; margin: 0 auto; padding: 34px 24px; }
    .hero {
      background: linear-gradient(180deg, var(--surface) 0%, var(--bg-soft) 100%);
      border: 1px solid var(--line);
      border-radius: 28px;
      padding: 32px 34px;
      box-shadow: var(--emboss);
      margin-bottom: 24px;
    }
    .eyebrow {
      font-family: "Inter", sans-serif;
      font-size: 11px;
      font-weight: 700;
      letter-spacing: 0.18em;
      text-transform: uppercase;
      color: var(--accent-2);
      margin-bottom: 8px;
    }
    h1 {
      margin: 0 0 10px;
      font-family: "Libre Baskerville", Georgia, serif;
      font-size: clamp(26px, 3vw, 40px);
      line-height: 1.18;
    }
    h1 em { color: var(--accent); font-style: italic; }
    .lead { margin: 0 0 22px; color: var(--muted); max-width: 860px; font-size: 17px; }
    .stats-row {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(175px, 1fr));
      gap: 12px;
      margin-bottom: 22px;
    }
    .stat-box {
      background: var(--bg);
      border: 1px solid var(--line);
      border-radius: 16px;
      padding: 12px 16px;
      box-shadow: var(--deboss);
    }
    .stat-box strong {
      display: block;
      font-family: "Libre Baskerville", Georgia, serif;
      font-size: 26px;
      color: var(--accent);
      line-height: 1.15;
    }
    .stat-box span {
      font-family: "Inter", sans-serif;
      font-size: 12px;
      color: var(--muted);
    }
    .workflow-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(210px, 1fr));
      gap: 12px;
      margin-bottom: 18px;
    }
    .wf-card {
      background: var(--bg);
      border: 1px solid var(--line);
      border-radius: 16px;
      padding: 14px 16px;
      box-shadow: var(--deboss);
    }
    .wf-step {
      font-family: "JetBrains Mono", monospace;
      font-size: 11px;
      font-weight: 600;
      color: var(--accent);
      margin-bottom: 4px;
    }
    .wf-card h4 {
      margin: 0 0 5px;
      font-family: "Inter", sans-serif;
      font-size: 14px;
      color: var(--fg);
    }
    .wf-card p {
      margin: 0;
      font-family: "Inter", sans-serif;
      font-size: 12.5px;
      line-height: 1.45;
      color: var(--muted);
    }
    .brand-lanes {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(300px, 1fr));
      gap: 12px;
    }
    .lane {
      background: rgba(13, 31, 23, 0.65);
      border: 1px solid rgba(211, 178, 119, 0.28);
      border-radius: 16px;
      padding: 14px 18px;
      font-family: "Inter", sans-serif;
      font-size: 13px;
      color: var(--muted);
    }
    .lane b { color: var(--accent); }
    .lane code { font-family: "JetBrains Mono", monospace; font-size: 11.5px; color: var(--fg); }

    /* Sticky filter & progress bar */
    .sbr-bar {
      position: sticky;
      top: 0;
      z-index: 30;
      display: flex;
      flex-direction: column;
      gap: 10px;
      padding: 14px 18px;
      margin: 16px 0 22px;
      background: rgba(13, 31, 23, 0.94);
      backdrop-filter: blur(12px);
      border: 1px solid var(--line);
      border-radius: 18px;
      box-shadow: 0 12px 30px rgba(0, 0, 0, 0.35);
    }
    .bar-row {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 10px 16px;
    }
    .tabs { display: flex; flex-wrap: wrap; gap: 8px; }
    .tab-btn {
      font-family: "Inter", sans-serif;
      font-size: 13px;
      font-weight: 600;
      color: var(--muted);
      background: var(--surface);
      border: 1px solid var(--line);
      border-radius: 999px;
      padding: 7px 15px;
      cursor: pointer;
    }
    .tab-btn[aria-pressed="true"] {
      background: var(--accent);
      color: var(--bg);
      border-color: var(--accent);
    }
    .search-input {
      font-family: "Inter", sans-serif;
      font-size: 13px;
      color: var(--fg);
      background: var(--bg);
      border: 1px solid var(--line);
      border-radius: 999px;
      padding: 7px 14px;
      min-width: 230px;
    }
    .sbr-prog {
      display: flex;
      align-items: center;
      gap: 12px;
      font-family: "Inter", sans-serif;
      font-size: 13px;
      color: var(--muted);
    }
    .sbr-prog b { color: var(--fg); }
    .sbr-track {
      width: 150px;
      height: 5px;
      border-radius: 999px;
      background: var(--surface-el);
      overflow: hidden;
    }
    .sbr-track i { display: block; height: 100%; width: 0; background: var(--accent); transition: width 0.25s; }
    .sbr-tog {
      font-family: "Inter", sans-serif;
      font-size: 12.5px;
      font-weight: 600;
      color: var(--fg);
      background: transparent;
      border: 1px solid var(--line);
      border-radius: 999px;
      padding: 6px 13px;
      cursor: pointer;
    }
    .sbr-tog[aria-pressed="true"] { background: var(--fg); color: var(--bg); border-color: var(--fg); }

    .beats {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(590px, 1fr));
      gap: 22px;
    }
    @media (max-width: 720px) {
      .beats { grid-template-columns: 1fr; }
      article.beat { flex-direction: column; }
      .media-wrap { width: 100% !important; }
    }
    article.beat {
      background: var(--surface);
      border: 1px solid var(--line);
      border-radius: 24px;
      box-shadow: var(--emboss);
      padding: 18px;
      display: flex;
      gap: 18px;
      align-items: flex-start;
    }
    article.beat.is-hidden { display: none !important; }
    article.beat.is-retired:not(.show-retired) { display: none !important; }
    article.beat[data-rating="keep"] { box-shadow: 0 0 0 2px var(--accent), var(--emboss); }
    article.beat[data-rating="maybe"] { box-shadow: 0 0 0 2px #4f8fc0, var(--emboss); }
    article.beat[data-rating="drop"] { box-shadow: 0 0 0 2px #b34263, var(--emboss); opacity: 0.66; }

    .media-wrap {
      width: 215px;
      flex-shrink: 0;
      border-radius: 14px;
      overflow: hidden;
      background: #08120d;
      border: 1px solid rgba(211, 178, 119, 0.24);
      aspect-ratio: 9 / 16;
    }
    .media-wrap.is-wide {
      width: 240px;
      aspect-ratio: 16 / 9;
      align-self: center;
    }
    .media-wrap video { width: 100%; height: 100%; display: block; object-fit: cover; }
    .info { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 8px; }
    .beat-top { display: flex; align-items: center; justify-content: space-between; gap: 8px; flex-wrap: wrap; }
    .badge-row { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
    .bnum {
      font-family: "JetBrains Mono", monospace;
      font-size: 12px;
      font-weight: 600;
      color: var(--accent);
      background: var(--bg);
      box-shadow: var(--deboss);
      padding: 3px 10px;
      border-radius: 999px;
      border: 1px solid var(--line);
    }
    .sec-pill {
      font-family: "Inter", sans-serif;
      font-size: 10.5px;
      font-weight: 600;
      color: var(--fg);
      background: rgba(122, 150, 132, 0.16);
      padding: 3px 9px;
      border-radius: 999px;
    }
    .cat-pill {
      font-family: "Inter", sans-serif;
      font-size: 11px;
      font-weight: 600;
      letter-spacing: 0.08em;
      text-transform: uppercase;
      color: var(--sage);
    }
    article.beat h3 {
      margin: 2px 0 0;
      font-family: "Libre Baskerville", Georgia, serif;
      font-size: 18px;
      line-height: 1.28;
    }
    .said { margin: 0; font-size: 14px; color: var(--muted); }
    .meta-rows {
      display: flex;
      flex-direction: column;
      gap: 5px;
      padding: 9px 11px;
      border-radius: 12px;
      background: var(--bg);
      box-shadow: var(--deboss);
      border: 1px solid rgba(122, 150, 132, 0.14);
      font-family: "Inter", sans-serif;
      font-size: 12px;
    }
    .meta-rows div { display: flex; gap: 8px; }
    .meta-rows b { color: var(--accent); min-width: 60px; font-weight: 600; flex-shrink: 0; }
    .meta-rows span { color: var(--muted); word-break: break-word; }
    .cue-text { color: var(--fg) !important; font-style: italic; }

    .cue-actions { display: flex; gap: 8px; flex-wrap: wrap; }
    .pin-btn, .copy-cue-btn {
      font-family: "Inter", sans-serif;
      font-size: 12px;
      font-weight: 600;
      border-radius: 8px;
      padding: 6px 11px;
      cursor: pointer;
      border: 1px solid var(--line);
      background: var(--bg);
      color: var(--fg);
    }
    .pin-btn[aria-pressed="true"] {
      background: var(--accent);
      color: var(--bg);
      border-color: var(--accent);
    }
    details.tech-ref {
      font-family: "Inter", sans-serif;
      font-size: 11px;
      color: var(--sage);
    }
    details.tech-ref summary { cursor: pointer; }
    details.tech-ref code {
      display: block;
      margin-top: 4px;
      font-family: "JetBrains Mono", monospace;
      color: var(--muted);
      word-break: break-all;
    }

    .sbr {
      display: flex;
      flex-direction: column;
      gap: 7px;
      border-top: 1px dashed var(--line);
      padding-top: 9px;
      margin-top: 2px;
      font-family: "Inter", sans-serif;
    }
    .sbr-seg { display: grid; grid-template-columns: repeat(3, 1fr); gap: 6px; }
    .sbr-seg button {
      font: inherit;
      font-size: 12px;
      font-weight: 600;
      color: var(--fg);
      background: transparent;
      border: 1px solid var(--line);
      border-radius: 8px;
      padding: 5px 0;
      cursor: pointer;
    }
    .sbr-seg button[aria-pressed="true"][data-v="keep"] { background: var(--accent); border-color: var(--accent); color: var(--bg); }
    .sbr-seg button[aria-pressed="true"][data-v="maybe"] { background: #4f8fc0; border-color: #4f8fc0; color: #fff; }
    .sbr-seg button[aria-pressed="true"][data-v="drop"] { background: #b34263; border-color: #b34263; color: #fff; }
    .sbr textarea, .sbr-done textarea {
      width: 100%;
      min-height: 52px;
      resize: vertical;
      font: inherit;
      font-size: 13px;
      color: var(--fg);
      background: var(--bg);
      border: 1px solid var(--line);
      border-radius: 10px;
      padding: 8px 10px;
    }
    .sbr-row { font-size: 11px; color: var(--sage); min-height: 15px; }

    .sbr-done {
      margin-top: 30px;
      background: var(--surface);
      border: 1px solid rgba(211, 178, 119, 0.32);
      border-radius: 24px;
      padding: 24px 26px;
      box-shadow: var(--emboss);
      display: flex;
      flex-direction: column;
      gap: 12px;
      font-family: "Inter", sans-serif;
    }
    .sbr-done h2 { margin: 0; font-family: "Libre Baskerville", Georgia, serif; font-size: 24px; }
    .sbr-done p { margin: 0; color: var(--muted); font-size: 14px; }
    .pinned-chips { display: flex; flex-wrap: wrap; gap: 8px; }
    .pinned-chip {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      font-size: 12.5px;
      background: var(--bg);
      border: 1px solid var(--accent);
      color: var(--fg);
      padding: 5px 12px;
      border-radius: 999px;
    }
    .pinned-chip button {
      background: none;
      border: 0;
      color: var(--accent);
      cursor: pointer;
      font-weight: 700;
    }
    .brief-preview {
      background: var(--bg);
      box-shadow: var(--deboss);
      border: 1px solid var(--line);
      border-radius: 12px;
      padding: 14px;
      font-family: "JetBrains Mono", monospace;
      font-size: 12.5px;
      line-height: 1.55;
      color: var(--fg);
      white-space: pre-wrap;
    }
    .sbr-actions { display: flex; flex-wrap: wrap; gap: 10px; align-items: center; }
    .sbr-submit {
      font: inherit;
      font-size: 13px;
      font-weight: 700;
      letter-spacing: 0.08em;
      text-transform: uppercase;
      color: var(--bg);
      background: linear-gradient(180deg, #e5c98e, var(--accent));
      border: 0;
      border-radius: 10px;
      padding: 11px 18px;
      cursor: pointer;
    }
    .sbr-secondary {
      font: inherit;
      font-size: 12.5px;
      font-weight: 600;
      color: var(--fg);
      background: transparent;
      border: 1px solid var(--line);
      border-radius: 10px;
      padding: 10px 14px;
      cursor: pointer;
    }
    .sbr-status { font-size: 13.5px; min-height: 20px; color: var(--accent); }
  </style>
</head>
<body>
  <main class="shell">
    <section class="hero">
      <div class="eyebrow">REEL STUDIO V2 // POST-BRAND-LAB MASTER STORYBOARD</div>
      <h1>Your Entire Video Engine, <em>Live &amp; Code-Free</em></h1>
      <p class="lead">
        Before editing your next reel, preview every locked Brand Lab style, cherry-picked RVE Remotion &amp; HyperFrames HTML template (restyled to <code>brand/BRAND.md</code>), and automated editing skill below. Click <b>+ Add to Next Reel Brief</b> on any animation you like, or rate <b>Keep / Maybe / Drop</b> and submit.
      </p>

      <div class="stats-row">
        <div class="stat-box"><strong>18</strong><span>Locked Brand Lab Styles (R1–R3)</span></div>
        <div class="stat-box"><strong>13</strong><span>Restyled RVE Remotion Templates</span></div>
        <div class="stat-box"><strong>14</strong><span>HyperFrames HTML &amp; Hybrid FX</span></div>
        <div class="stat-box"><strong>6</strong><span>Live Editing Skill Capabilities</span></div>
      </div>

      <div class="workflow-grid">
        ${workflowSteps
          .map(
            (w) => `
          <div class="wf-card">
            <div class="wf-step">STEP ${w.step}</div>
            <h4>${esc(w.title)}</h4>
            <p>${esc(w.detail)}</p>
          </div>`
          )
          .join("")}
      </div>

      <div class="brand-lanes">
        <div class="lane">
          <b>Personal Channel (Locked):</b> Uses <code>brand/BRAND.md</code> (#0d1f17 deep pine, #f4f1e1 parchment, #d3b277 brass, Libre Baskerville &amp; Source Serif 4, bass-tap &amp; mechanical ticks).
        </div>
        <div class="lane">
          <b>New Freelance Clients:</b> Never overwrites your kit. Run a fresh 20-sample Brand Lab per client saved permanently under <code>brand/clients/&lt;client&gt;/</code>.
        </div>
        <div class="lane">
          <b>Active Reel Edit:</b> <a href="/audio-vs-video/storyboard.html" style="color:var(--accent);font-weight:700;">Open Audio vs Video (6-Beat Storyboard) &rarr;</a>
        </div>
      </div>
    </section>

    <div class="sbr-bar">
      <div class="bar-row">
        <div class="tabs" role="group" aria-label="Section filter">
          <button type="button" class="tab-btn" data-tab="all" aria-pressed="true">All (${allCards.filter((c) => !c.retired).length})</button>
          <button type="button" class="tab-btn" data-tab="brand" aria-pressed="false">Locked Brand Kit (18)</button>
          <button type="button" class="tab-btn" data-tab="rve" aria-pressed="false">RVE Remotion (13)</button>
          <button type="button" class="tab-btn" data-tab="hyperframes" aria-pressed="false">HyperFrames FX (14)</button>
          <button type="button" class="tab-btn" data-tab="skills" aria-pressed="false">Skill Workflows (6)</button>
        </div>
        <input type="search" id="studio-search" class="search-input" placeholder="Search animations, charts, skills..." />
      </div>
      <div class="bar-row">
        <div class="sbr-prog">
          <span><b id="sbr-n">0</b> reviewed · <b id="pin-n">0</b> pinned for next reel</span>
          <div class="sbr-track"><i id="sbr-fill"></i></div>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;">
          <button class="sbr-tog" id="tog-retired" type="button" aria-pressed="false">Show 2 retired drops</button>
          <button class="sbr-tog" id="sbr-unrev" type="button" aria-pressed="false">Unreviewed only</button>
        </div>
      </div>
    </div>

    <div class="beats" data-round="${round}">
      ${allCards.map(renderCard).join("\n")}
    </div>

    <section class="sbr-done">
      <h2>My Next Reel Brief (Plain English)</h2>
      <p>Pin animations above or write notes below, then hit <b>Copy Plain-English Brief</b> or <b>Save &amp; Submit Review</b> and tell your agent &ldquo;done&rdquo;.</p>
      <div class="pinned-chips" id="pinned-chips"></div>
      <pre class="brief-preview" id="brief-preview">Pin any animations above to build a ready-to-paste plain-English brief...</pre>
      <textarea id="sbr-general" aria-label="Overall notes" placeholder="Overall feedback: which RVE templates to lock permanently, tweaks to HyperFrames pacing, or notes for your first reel..."></textarea>
      <div class="sbr-actions">
        <button class="sbr-submit" id="sbr-submit" type="button">Save &amp; Submit Review</button>
        <button class="sbr-secondary" id="copy-brief" type="button">Copy Plain-English Brief</button>
      </div>
      <div class="sbr-status" id="sbr-status" aria-live="polite"></div>
    </section>
  </main>

  <script>
  (() => {
    const ROUND = Number(document.querySelector(".beats")?.dataset.round || 1);
    const STORAGE_KEY = "reel_studio_v2_storyboard_state";
    let activeTab = "all";
    let showRetired = false;
    let onlyUnreviewed = false;
    let searchTerm = "";
    let pinned = [];
    const beats = [];

    document.querySelectorAll("article.beat").forEach((a) => {
      const id = a.dataset.id;
      const title = a.dataset.title || id;
      const w = document.createElement("div");
      w.className = "sbr";
      w.innerHTML = \`
        <div class="sbr-seg" role="group" aria-label="Rate \${id}">
          <button type="button" data-v="keep" aria-pressed="false">Keep</button>
          <button type="button" data-v="maybe" aria-pressed="false">Maybe</button>
          <button type="button" data-v="drop" aria-pressed="false">Drop</button>
        </div>
        <textarea placeholder="Notes on timing, copy, colors, or tweaks..."></textarea>
        <div class="sbr-row"><span class="sbr-status-line"></span></div>
      \`;
      a.querySelector(".info").appendChild(w);
      beats.push({
        id,
        title,
        section: a.dataset.section,
        cue: a.dataset.cue,
        retired: a.dataset.retired === "true",
        el: a,
        w,
        ta: w.querySelector("textarea"),
        line: w.querySelector(".sbr-status-line"),
        pinBtn: a.querySelector(".pin-btn"),
        rating: null,
        timer: 0,
        dirty: false,
      });
    });

    const gen = document.getElementById("sbr-general");
    const submitBtn = document.getElementById("sbr-submit");
    const copyBriefBtn = document.getElementById("copy-brief");
    const statusEl = document.getElementById("sbr-status");
    const chipsEl = document.getElementById("pinned-chips");
    const briefEl = document.getElementById("brief-preview");

    let hasServer = location.protocol.startsWith("http");

    function readLocal() {
      try {
        return JSON.parse(localStorage.getItem(STORAGE_KEY) || '{"general":{"note":""},"pinned":[],"beats":{}}');
      } catch {
        return { general: { note: "" }, pinned: [], beats: {} };
      }
    }

    function saveLocal(id, patch) {
      const st = readLocal();
      if (id === "general") st.general = { ...(st.general || {}), ...patch };
      else if (id === "pinned") st.pinned = patch;
      else {
        st.beats = st.beats || {};
        st.beats[id] = { ...(st.beats[id] || {}), ...patch };
      }
      localStorage.setItem(STORAGE_KEY, JSON.stringify(st));
    }

    async function persist(id, payload, lineEl) {
      saveLocal(id, id === "pinned" ? payload.pinned : payload);
      if (hasServer) {
        try {
          const body = id === "general" ? { id, ...payload } : id === "pinned" ? { id, pinned: payload.pinned } : { id, patch: payload };
          const r = await fetch("/api/note", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(body),
          });
          if (r.ok && lineEl) {
            lineEl.textContent = "Saved to workspace";
            return;
          }
        } catch {
          hasServer = false;
        }
      }
      if (lineEl) lineEl.textContent = "Saved locally";
    }

    function applyFilters() {
      const q = searchTerm.trim().toLowerCase();
      beats.forEach((b) => {
        b.el.classList.toggle("show-retired", showRetired);
        const matchTab = activeTab === "all" || b.section === activeTab;
        const matchRetired = !b.retired || showRetired;
        const matchUnrev = !onlyUnreviewed || !b.rating;
        const matchQuery =
          !q ||
          b.title.toLowerCase().includes(q) ||
          b.el.textContent.toLowerCase().includes(q);
        b.el.classList.toggle("is-hidden", !(matchTab && matchRetired && matchUnrev && matchQuery));
      });
    }

    function renderBrief() {
      document.getElementById("pin-n").textContent = String(pinned.length);
      beats.forEach((b) => {
        const isPinned = pinned.includes(b.id);
        b.pinBtn.setAttribute("aria-pressed", String(isPinned));
        b.pinBtn.textContent = isPinned ? "✓ Added to Reel Brief" : "+ Add to Next Reel Brief";
      });

      chipsEl.innerHTML = "";
      pinned.forEach((pid) => {
        const b = beats.find((x) => x.id === pid);
        if (!b) return;
        const chip = document.createElement("span");
        chip.className = "pinned-chip";
        chip.innerHTML = \`<span>\${b.id.toUpperCase()} · \${b.title}</span><button type="button" aria-label="Remove">×</button>\`;
        chip.querySelector("button").addEventListener("click", () => togglePin(pid));
        chipsEl.appendChild(chip);
      });

      if (pinned.length === 0 && !gen.value.trim()) {
        briefEl.textContent = "Pin any animations above to build a ready-to-paste plain-English brief...";
        return;
      }
      const lines = [
        "Edit my next vertical reel (1080x1920 @ 30fps) using my locked brand/BRAND.md:",
        ...pinned.map((pid, idx) => {
          const b = beats.find((x) => x.id === pid);
          if (!b) return "";
          const note = b.ta.value.trim();
          return \`\${idx + 1}. [\${b.title}] \${b.cue}\${note ? " (Note: " + note + ")" : ""}\`;
        }).filter(Boolean),
      ];
      if (gen.value.trim()) lines.push("", "Overall notes: " + gen.value.trim());
      briefEl.textContent = lines.join("\\n");
    }

    function togglePin(id) {
      if (pinned.includes(id)) pinned = pinned.filter((x) => x !== id);
      else pinned = [...pinned, id];
      renderBrief();
      persist("pinned", { pinned });
    }

    function paint(b) {
      if (b.rating) b.el.dataset.rating = b.rating;
      else delete b.el.dataset.rating;
      b.w.querySelectorAll(".sbr-seg button").forEach((x) =>
        x.setAttribute("aria-pressed", String(x.dataset.v === b.rating))
      );
      const activeTotal = beats.filter((x) => !x.retired).length;
      const c = beats.filter((x) => x.rating && !x.retired).length;
      document.getElementById("sbr-n").textContent = String(c);
      document.getElementById("sbr-fill").style.width = (100 * c) / Math.max(1, activeTotal) + "%";
    }

    document.querySelectorAll(".tab-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        activeTab = btn.dataset.tab;
        document.querySelectorAll(".tab-btn").forEach((b) => b.setAttribute("aria-pressed", String(b === btn)));
        applyFilters();
      });
    });

    document.getElementById("studio-search").addEventListener("input", (e) => {
      searchTerm = e.target.value || "";
      applyFilters();
    });

    const retBtn = document.getElementById("tog-retired");
    retBtn.addEventListener("click", () => {
      showRetired = !showRetired;
      retBtn.setAttribute("aria-pressed", String(showRetired));
      applyFilters();
    });

    const unrevBtn = document.getElementById("sbr-unrev");
    unrevBtn.addEventListener("click", () => {
      onlyUnreviewed = !onlyUnreviewed;
      unrevBtn.setAttribute("aria-pressed", String(onlyUnreviewed));
      applyFilters();
    });

    document.querySelectorAll(".copy-cue-btn").forEach((btn) => {
      btn.addEventListener("click", async () => {
        await navigator.clipboard.writeText(btn.dataset.copyCue || "");
        const prev = btn.textContent;
        btn.textContent = "Copied!";
        setTimeout(() => { btn.textContent = prev; }, 1200);
      });
    });

    beats.forEach((b) => {
      b.pinBtn.addEventListener("click", () => togglePin(b.id));
      b.w.querySelectorAll(".sbr-seg button").forEach((btn) => {
        btn.addEventListener("click", () => {
          b.rating = b.rating === btn.dataset.v ? null : btn.dataset.v;
          paint(b);
          applyFilters();
          persist(b.id, { rating: b.rating, round: ROUND, ratedAt: new Date().toISOString() }, b.line);
        });
      });
      const saveText = () => {
        b.dirty = false;
        renderBrief();
        persist(b.id, { note: b.ta.value.trim(), noteAt: new Date().toISOString() }, b.line);
      };
      b.ta.addEventListener("input", () => {
        b.dirty = true;
        b.line.textContent = "Typing...";
        clearTimeout(b.timer);
        b.timer = setTimeout(saveText, 600);
      });
      b.ta.addEventListener("blur", () => {
        if (b.dirty) { clearTimeout(b.timer); saveText(); }
      });
    });

    let gt = 0;
    gen.addEventListener("input", () => {
      renderBrief();
      clearTimeout(gt);
      gt = setTimeout(() => persist("general", { note: gen.value.trim(), noteAt: new Date().toISOString() }), 600);
    });

    copyBriefBtn.addEventListener("click", async () => {
      await navigator.clipboard.writeText(briefEl.textContent || "");
      statusEl.textContent = "Copied plain-English brief to clipboard.";
    });

    submitBtn.addEventListener("click", async () => {
      const out = {};
      let reviewed = 0, withNotes = 0;
      beats.forEach((b) => {
        const note = b.ta.value.trim();
        if (b.rating) reviewed++;
        if (note) withNotes++;
        if (b.rating || note) out[b.id] = { title: b.title, section: b.section, rating: b.rating, note };
      });
      const payload = {
        round: ROUND,
        submittedAt: new Date().toISOString(),
        pinned,
        plainEnglishBrief: briefEl.textContent,
        general: gen.value.trim(),
        reviewed,
        withNotes,
        beats: out,
      };
      submitBtn.disabled = true;
      statusEl.textContent = "Saving...";
      try {
        if (hasServer) {
          const r = await fetch("/api/submit", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload),
          });
          if (r.ok) {
            const j = await r.json();
            statusEl.textContent = \`Saved \${reviewed} ratings + \${pinned.length} pinned beats → \${j.path}. Tell your agent "done"!\`;
            return;
          }
        }
        statusEl.textContent = "Saved locally (start npm run studio for disk persistence).";
      } finally {
        submitBtn.disabled = false;
      }
    });

    (async () => {
      const hydrate = (st) => {
        if (!st) return;
        if (Array.isArray(st.pinned)) pinned = st.pinned;
        if (st.general?.note && document.activeElement !== gen) gen.value = st.general.note;
        beats.forEach((b) => {
          const v = st.beats?.[b.id];
          if (!v) return;
          b.rating = v.rating || null;
          if (document.activeElement !== b.ta && !b.dirty) b.ta.value = v.note || "";
          paint(b);
        });
        renderBrief();
        applyFilters();
      };
      hydrate(readLocal());
      if (hasServer) {
        try {
          const r = await fetch("/api/state");
          if (r.ok) hydrate(await r.json());
        } catch {
          hasServer = false;
        }
      }
    })();
  })();
  </script>
</body>
</html>
`;

const outDir = path.resolve("out", "studio");
fs.mkdirSync(outDir, { recursive: true });
const outFile = path.join(outDir, "storyboard.html");
fs.writeFileSync(outFile, html, "utf8");
console.log(`Generated ${outFile} (${allCards.length} preview cards)`);
