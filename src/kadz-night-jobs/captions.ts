import type { CaptionWord } from "../shared/brand";
import { KADZ_NIGHT_JOBS_WORDS, type RawWord } from "./words";

export const REEL_FPS = 30;
export const REEL_DURATION_FRAMES = 1781;

/** Real editorial & splice cuts detected in graded public/recordings/kadz_night_jobs.mp4 (scene > 0.05). */
export const DETECTED_CUTS = [239, 270, 351, 575, 679, 983, 1199, 1308, 1468, 1619] as const;

/** Format boundaries where layout or ground flips; caption chunks never span across them. */
export const FORMAT_BOUNDARIES = [
  0, 29, 59, 141, 239, 270, 508, 679, 912, 1199, 1308, 1468, 1619, 1749, 1781,
] as const;

export type CaptionChunk = {
  from: number;
  to: number;
  words: CaptionWord[];
  text: string;
  y: number;
  size: number;
  lightGround: boolean;
  hidden: boolean;
  topLabel?: string;
};

/**
 * Word-index overrides keyed strictly by index (per SKILL.md Gotcha #6):
 * - Fixes 4 Whisper misspellings ("Warburton's", "bucks", "HDB", "There's")
 * - Fixes Whisper sentence-boundary backwards overlaps against real cuts & pauses.
 */
const WORD_TEXT_OVERRIDES: Record<number, string> = {
  82: "Warburtons,",
  125: "months,",
  136: "HGV",
  221: "You're",
};

const START_MS_OVERRIDES: Record<number, number> = {
  45: 14590, // "So" after "hour." (14580ms)
  81: 22660, // "So" right after cut f679 (22633ms)
  133: 33110, // "to" after "want" (33100ms)
  153: 37570, // "their" after "for" (37560ms)
  172: 43620, // "airport" right after cut f1308 (43600ms)
  189: 48950, // "if" right after cut f1468 (48933ms)
  208: 53990, // "night" right after cut f1619 (53967ms)
};

const KEEP_CASE: Record<string, string> = {
  i: "I",
  "i'm": "I'm",
  "i'll": "I'll",
  "i've": "I've",
  "i'd": "I'd",
  amazon: "Amazon",
  warburtons: "Warburtons",
  hgv: "HGV",
  heathrow: "Heathrow",
};

const EMPH_CORES = new Set([
  "50,000",
  "£16.82",
  "£29",
  "interview",
  "warburtons",
  "hgv",
  "paid",
  "pay",
  "heathrow",
  "25",
  "grand",
  "harder",
  "turnover",
  "hired",
]);

const toFrames = (ms: number) => Math.round((ms / 1000) * REEL_FPS);

const casualCase = (w: RawWord): RawWord => {
  const core = w.text.replace(/[,.?!]+$/, "");
  const tail = w.text.slice(core.length);
  const mapped = KEEP_CASE[core.toLowerCase()] ?? core.toLowerCase();
  return { ...w, text: mapped + tail };
};

const boundaryIndexForFrame = (frame: number): number => {
  for (let i = 0; i < FORMAT_BOUNDARIES.length - 1; i++) {
    if (frame < FORMAT_BOUNDARIES[i + 1]) return i;
  }
  return FORMAT_BOUNDARIES.length - 2;
};

const buildChunks = (): CaptionChunk[] => {
  const patched = KADZ_NIGHT_JOBS_WORDS.map((w, idx) => ({
    ...w,
    text: WORD_TEXT_OVERRIDES[idx] ?? w.text,
    startMs: START_MS_OVERRIDES[idx] ?? w.startMs,
  }));

  const cleaned = patched.filter((w) => /[a-zA-Z0-9£]/.test(w.text)).map(casualCase);
  const chunks: CaptionChunk[] = [];
  let cur: RawWord[] = [];

  const flush = (nextWordStartMs?: number) => {
    if (cur.length === 0) return;
    const first = cur[0];
    const last = cur[cur.length - 1];
    const from = Math.max(0, toFrames(first.startMs));
    const bIdx = boundaryIndexForFrame(from);
    const nextBoundary = FORMAT_BOUNDARIES[bIdx + 1];
    const rawTo = toFrames(Math.min(last.endMs, last.startMs + 550)) + 3;
    const nextWordCap =
      nextWordStartMs !== undefined ? toFrames(nextWordStartMs) : REEL_DURATION_FRAMES;
    const to = Math.max(from + 2, Math.min(rawTo, nextBoundary, nextWordCap, REEL_DURATION_FRAMES));

    let usedEmph = false;
    const words: CaptionWord[] = cur.map((w, idx) => {
      const stripped = w.text.replace(/\.+$/, "");
      const display = idx === cur.length - 1 ? stripped : w.text;
      const core = display.replace(/[,.?!]+$/, "").toLowerCase();
      const shouldEmph = !usedEmph && EMPH_CORES.has(core);
      if (shouldEmph) usedEmph = true;
      return { text: display, emph: shouldEmph };
    });

    const isAmazonSplit = from >= 270 && from < 508;
    const isHgvSplit = from >= 912 && from < 1199;
    const isHeathrowSplit = from >= 1468 && from < 1619;
    const isLight = from >= 912 && from < 1308;

    // Words appear once: hide captions during full-screen typographic hooks (f0-29, f59-141, f1749-1781)
    const isHidden = (from >= 0 && from < 29) || (from >= 59 && from < 141) || from >= 1749;

    const y = isHgvSplit ? 765 : isAmazonSplit || isHeathrowSplit ? 915 : 1340;
    const topLabel =
      from >= 239 && from < 261
        ? "#1"
        : from >= 679 && from < 714
          ? "#2"
          : from >= 1308 && from < 1350
            ? "#3"
            : undefined;

    chunks.push({
      from,
      to,
      words,
      text: words.map((w) => w.text).join(" "),
      y,
      size: 88,
      lightGround: isLight,
      hidden: isHidden,
      topLabel,
    });
    cur = [];
  };

  for (let i = 0; i < cleaned.length; i++) {
    const w = cleaned[i];
    const next = cleaned[i + 1];
    const wFrame = toFrames(w.startMs);

    if (cur.length > 0) {
      const curBoundary = boundaryIndexForFrame(toFrames(cur[0].startMs));
      const wBoundary = boundaryIndexForFrame(wFrame);
      const candidate = [...cur, w].map((x) => x.text).join(" ");
      if (wBoundary !== curBoundary || cur.length >= 3 || candidate.length > 17) {
        flush(w.startMs);
      }
    }

    cur.push(w);

    const endsSentence = /[.?!]$/.test(w.text);
    const commaPause =
      /,$/.test(w.text) && (!next || next.startMs - w.endMs > 130 || cur.length >= 2);
    if (endsSentence || commaPause) {
      flush(next?.startMs);
    }
  }
  flush();

  return chunks;
};

export const CAPTION_CHUNKS: CaptionChunk[] = buildChunks();

const HARD_CUTS = DETECTED_CUTS.filter((c) =>
  CAPTION_CHUNKS.some((ch) => ch.from >= c - 1 && ch.from <= c + 3)
);

export const getActiveCaption = (frame: number): CaptionChunk | null => {
  let cur: CaptionChunk | null = null;
  for (const c of CAPTION_CHUNKS) {
    if (frame >= c.from && frame < c.to) {
      cur = c;
    }
  }
  if (!cur || cur.hidden) return null;
  for (const cut of HARD_CUTS) {
    if (cur.from < cut && frame >= cut) return null;
  }
  return cur;
};
