import { studies } from "./studies.mjs";

export const SITE = "https://anshuman3kdka.in/";
export const SCHEMA = "archive-in-motion/round-1";
export const RATINGS = ["Keep", "Maybe", "Drop"];
export const blankDecision = () => ({ rating: "", keepAs: "", note: "" });
const ids = new Set(studies.map(({ id }) => id));
const record = (value) => value !== null && typeof value === "object" && !Array.isArray(value);

export function makeRound() {
  return { note: "", decisions: Object.fromEntries(studies.map(({ id }) => [id, blankDecision()])) };
}

export function readRound(doc, revision) {
  if (!record(doc) || doc.schema !== SCHEMA || doc.site !== SITE || doc.round !== 1) {
    throw new Error("This is not an Archive in Motion Round 01 review.");
  }
  if (doc.revision !== revision) throw new Error("These notes are for a different build. Open that build to import them.");
  if (typeof doc.note !== "string" || doc.note.length > 5000 || !record(doc.decisions)) throw new Error("Invalid round notes.");
  const keys = Object.keys(doc.decisions);
  if (keys.length !== ids.size || keys.some((id) => !ids.has(id))) throw new Error("The file does not contain this round’s exact 20 studies.");
  const state = makeRound();
  state.note = doc.note;
  for (const id of ids) {
    const row = doc.decisions[id];
    if (!record(row) || !["", ...RATINGS].includes(row.rating) || typeof row.note !== "string" || row.note.length > 1400 ||
        (row.rating === "Keep" ? !["default", "conditional"].includes(row.keepAs) : row.keepAs !== "")) {
      throw new Error(`Invalid decision for ${id}.`);
    }
    state.decisions[id] = { rating: row.rating, keepAs: row.keepAs, note: row.note };
  }
  return state;
}

export function exportRound(state, revision) {
  return {
    schema: SCHEMA, round: 1, site: SITE, revision, note: state.note,
    decisions: Object.fromEntries(studies.map((study) => [study.id, {
      title: study.title, source: study.source.url, ...state.decisions[study.id],
    }])),
  };
}
