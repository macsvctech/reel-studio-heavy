import type { CaptionWord } from "../shared/brand";
import { AUDIO_VS_VIDEO_WORDS, type RawWord } from "./words";

export const REEL_FPS = 30;
export const REEL_DURATION_FRAMES = 1463;

/** Real editorial cuts detected in tightened audio_vs_video.mp4 (scene > 0.05). */
export const DETECTED_CUTS = [190, 457, 502, 734, 780, 876, 980, 1023, 1125, 1280, 1378] as const;

/** Format boundaries where caption placement or ground flips; chunks never span across them. */
export const FORMAT_BOUNDARIES = [0, 190, 734, 876, 980, 1023, 1125, 1280, 1463] as const;

export type CaptionChunk = {
  from: number;
  to: number;
  words: CaptionWord[];
  text: string;
  y: number;
  lightGround: boolean;
  hidden: boolean;
};

/**
 * Word-index onset fixes measured from the 10ms audio envelope to eliminate
 * Whisper sentence-boundary backwards overlaps (keyed by index per SKILL.md).
 */
const START_MS_OVERRIDES: Record<number, number> = {
  7: 1800, // "You" after "eyes." (1500ms)
  21: 6380, // "That" right after cut f190 (6333ms)
  32: 9100, // "It's" after "for." (8950ms)
  36: 10380, // "You" after "system." (10200ms)
  47: 13350, // "And" after "ears." (13150ms)
  72: 20400, // "a" after "history," (20280ms)
  84: 24500, // "When" right after cut f734 (24467ms)
  98: 29200, // "The" right at cut f876 (29200ms)
  117: 34160, // "The" right after cut f1023 (34100ms)
  128: 37500, // "When" right at cut f1125 (37500ms)
  146: 42700, // "You" right after cut f1280 (42667ms)
  157: 45950, // "and" right after cut f1378 (45933ms)
};

const KEEP_CASE: Record<string, string> = {
  i: "I",
  "i'm": "I'm",
  "i'll": "I'll",
  "i've": "I've",
  "i'd": "I'd",
};

const EMPH_CORES = new Set([
  "quicker",
  "faster",
  "alarm",
  "can't",
  "sleep",
  "flinch",
  "eat",
  "clips",
  "distorts",
  "volume",
  "flinches",
  "quieter",
  "damage",
  "muddy",
  "echoey",
  "harder",
  "frustrating",
  "tiring",
  "tires",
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
  const patched = AUDIO_VS_VIDEO_WORDS.map((w, idx) =>
    START_MS_OVERRIDES[idx] !== undefined ? { ...w, startMs: START_MS_OVERRIDES[idx] } : w
  );
  const cleaned = patched.filter((w) => /[a-zA-Z0-9]/.test(w.text)).map(casualCase);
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
    const nextWordCap = nextWordStartMs !== undefined ? toFrames(nextWordStartMs) : REEL_DURATION_FRAMES;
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

    const isLight = from >= 734 && from < 876;
    const isSplit = from >= 1125 && from < 1280;
    const isHidden = from >= 980 && from < 1023;

    chunks.push({
      from,
      to,
      words,
      text: words.map((w) => w.text).join(" "),
      y: isSplit ? 915 : 1360,
      lightGround: isLight,
      hidden: isHidden,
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
    const commaPause = /,$/.test(w.text) && (!next || next.startMs - w.endMs > 140 || cur.length >= 2);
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
