import { loadFont as loadLibreBaskerville } from "@remotion/google-fonts/LibreBaskerville";
import { loadFont as loadSourceSerif4 } from "@remotion/google-fonts/SourceSerif4";
import { loadFont as loadInter } from "@remotion/google-fonts/Inter";
import { loadFont as loadJetBrainsMono } from "@remotion/google-fonts/JetBrainsMono";

const libre = loadLibreBaskerville("normal", { weights: ["400", "700"] });
const libreItalic = loadLibreBaskerville("italic", { weights: ["400", "700"] });
const sourceSerif = loadSourceSerif4("normal", { weights: ["400", "500", "600"] });
const sourceSerifItalic = loadSourceSerif4("italic", { weights: ["400", "600"] });
const inter = loadInter("normal", { weights: ["500", "600", "700", "800"] });
const mono = loadJetBrainsMono("normal", { weights: ["400", "500", "600"] });

export const BRAND_FONTS = {
  heading: libre.fontFamily,
  headingItalic: libreItalic.fontFamily,
  body: sourceSerif.fontFamily,
  bodyItalic: sourceSerifItalic.fontFamily,
  sans: inter.fontFamily,
  mono: mono.fontFamily,
} as const;

/**
 * Exact palette extracted from https://anshuman3kdka.in (:root CSS tokens),
 * paired with a warm parchment contrast plate for light editorial scenes.
 */
export const BRAND_COLORS = {
  bg: "#0d1f17",
  bgSoft: "#16241d",
  surface: "#1a2a22",
  surfaceElevated: "#20352a",
  forest: "#163a2a",
  ink: "#f4f1e1",
  inkMuted: "rgba(244, 241, 225, 0.74)",
  sage: "#7a9684",
  moss: "#5d7b5d",
  olive: "#6a7453",
  accent: "#d3b277",
  accentAlt: "#d4b886",
  accentSoft: "rgba(212, 184, 134, 0.16)",
  accentSecondary: "#e8a365",
  rule: "rgba(122, 150, 132, 0.22)",
  ruleGold: "rgba(211, 178, 119, 0.36)",
  paper: "#f4f1e1",
  paperAlt: "#eae4ce",
  brassDark: "#9a773c",
} as const;

export const BRAND_SHADOWS = {
  emboss: "6px 6px 12px #101b15, -4px -4px 10px #21352a, inset 1px 1px 1px rgba(255, 255, 255, 0.05)",
  deboss: "inset 4px 4px 8px #101b15, inset -4px -4px 8px #21352a",
  debossActive: "inset 8px 8px 16px #0c140f, inset -8px -8px 16px #19281f",
  card: "0 18px 46px rgba(10, 15, 12, 0.42)",
  paperCard: "0 18px 46px rgba(13, 31, 23, 0.16)",
} as const;

export const BRAND_RADII = {
  lg: 28,
  md: 18,
  sm: 12,
  pill: 999,
} as const;

export const REEL = {
  width: 1080,
  height: 1920,
  fps: 30,
} as const;

export const SAFE_BAND = {
  xMin: 90,
  xMax: 990,
  width: 900,
  igTop: 285,
  igBottom: 1635,
} as const;

export const SOUND_LEADS: Record<string, { leadFrames: number; durationFrames: number }> = {
  "bass-tap.mp3": { leadFrames: 0, durationFrames: 10 },
  "thump.mp3": { leadFrames: 0, durationFrames: 10 },
  "tick-soft.mp3": { leadFrames: 0, durationFrames: 1 },
  "tape-pull.mp3": { leadFrames: 0, durationFrames: 7 },
  "whoosh-soft.mp3": { leadFrames: 1, durationFrames: 14 },
  "pop.mp3": { leadFrames: 0, durationFrames: 4 },
  "riser.mp3": { leadFrames: 5, durationFrames: 36 },
  "whoosh.mp3": { leadFrames: 1, durationFrames: 14 },
  "whoosh-loud.mp3": { leadFrames: 1, durationFrames: 14 },
};
