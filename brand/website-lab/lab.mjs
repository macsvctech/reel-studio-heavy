import { chapters, studies, audit } from "./studies.mjs";
import { renderScene } from "./scenes.mjs";
import { SITE, RATINGS, makeRound, readRound, exportRound } from "./review.mjs";

const revision = document.documentElement.dataset.revision;
const key = `archive-in-motion:${revision}`;
const $ = (id) => document.getElementById(id);
const stage = $("stage");
const scrub = $("scrub");
const safe = $("safe-crop");
const unrated = $("unrated-only");
const select = $("study-select");
const ratings = [...$("ratings").querySelectorAll("[data-rating]")];
const node = (tag, content, cls) => {
  const el = document.createElement(tag);
  if (content !== undefined) el.textContent = content;
  if (cls) el.className = cls;
  return el;
};
const pad = (v, places = 2) => String(v).padStart(places, "0");
const studyIndex = new Map(studies.map(({ id }, i) => [id, i]));
const chapterIndex = new Map(chapters.map((c) => [c.id, c]));
const chapterEls = new Map();
const studyEls = new Map();

let state = makeRound();
let current = 0;
let frame = 0;
let animation = 0;
let playing = false;
let storageAvailable = true;

function restore() {
  let raw;
  try {
    raw = localStorage.getItem(key);
  } catch {
    storageAvailable = false;
    return;
  }
  if (!raw) return;
  try {
    const saved = JSON.parse(raw);
    state = readRound(saved.review, revision);
    current = studyIndex.get(saved.selected) ?? 0;
    safe.checked = saved.safe === true;
    unrated.checked = saved.onlyUnrated === true;
  } catch {
    $("review-status").textContent = "Couldn’t restore the browser draft. You can still import a matching review file.";
  }
}

function storageStatus() {
  $("storage-status").textContent = storageAvailable ? "Draft stays in this browser." : "Browser saving is unavailable. Download your notes before closing.";
}

function saveDraft() {
  if (storageAvailable) {
    try {
      localStorage.setItem(key, JSON.stringify({ review: exportRound(state, revision), selected: studies[current].id,
        safe: safe.checked, onlyUnrated: unrated.checked }));
    } catch {
      storageAvailable = false;
    }
  }
  storageStatus();
}

function sourceLink(text, url) {
  const link = node("a", text);
  link.href = url;
  link.target = "_blank";
  link.rel = "noopener noreferrer";
  return link;
}

function buildCatalog() {
  for (const c of chapters) {
    const group = node("section", undefined, "chapter");
    const label = node("h3");
    label.append(node("span", c.number), c.name);
    const rows = node("div", undefined, "chapter-rows");
    const optgroup = node("optgroup");
    optgroup.label = c.name;
    group.append(label, rows);
    chapterEls.set(c.id, group);
    for (const s of studies.filter((s) => s.chapter === c.id)) {
      const ix = studyIndex.get(s.id);
      const btn = node("button", undefined, "study-button");
      btn.type = "button";
      btn.dataset.study = s.id;
      const lamp = node("i", undefined, "lamp");
      lamp.setAttribute("aria-hidden", "true");
      lamp.hidden = true;
      btn.append(node("span", pad(ix + 1), "num"), node("span", s.title), lamp);
      btn.addEventListener("click", () => choose(ix));
      rows.append(btn);
      studyEls.set(s.id, { btn, lamp });
      const opt = node("option", `${pad(ix + 1)} · ${s.title}`);
      opt.value = s.id;
      optgroup.append(opt);
    }
    $("catalog").append(group);
    select.append(optgroup);
  }
  const empty = node("p", "All studies have a rating. Turn off the filter to revisit them.", "catalog-empty");
  empty.id = "catalog-empty";
  empty.hidden = true;
  $("catalog").append(empty);
}

function buildAudit() {
  for (const item of audit) {
    const card = node("article", undefined, "audit-item");
    const label = node("div", undefined, "eyebrow");
    label.append(sourceLink(`${item.page} ↗`, new URL(item.path, SITE).href));
    card.append(label, node("h3", item.mode), node("p", item.observation), node("p", item.principle));
    $("audit-modes").append(card);
  }
  const palette = [["Canvas", "#0d1f17"], ["Soft field", "#16241d"], ["Forest", "#163a2a"], ["Surface", "#1a2a22"],
    ["Raised", "#20352a"], ["Ivory", "#f4f1e1"], ["Brass", "#d3b277"], ["Sage", "#7a9684"], ["Warm note", "#e8a365"]];
  for (const [name, hex] of palette) {
    const swatch = node("div", undefined, "swatch");
    const chip = node("i");
    chip.style.background = hex;
    swatch.append(chip, node("span", name), node("code", hex));
    $("swatches").append(swatch);
  }
  $("font-status").textContent = document.documentElement.dataset.fonts === "embedded" ?
    "The site’s Latin fonts are embedded. The previews play offline." : "These previews play offline using an available serif fallback if the site fonts aren’t installed.";
}

function draw() {
  const s = studies[current];
  stage.innerHTML = renderScene(s, frame, { safe: safe.checked });
  stage.dataset.study = s.id;
  stage.dataset.frame = frame;
  scrub.value = frame;
  scrub.setAttribute("aria-valuetext", `Frame ${frame} of ${s.frames - 1}`);
  $("frame-readout").textContent = `f${pad(frame, 3)} / ${pad(s.frames - 1, 3)}`;
  for (const [id, at] of [["setup", 0], ["change", s.cue], ["hold", s.hold]]) $(id).dataset.current = String(at === frame);
}

function goFrame(n) {
  frame = Math.max(0, Math.min(studies[current].frames - 1, Math.round(n)));
  draw();
}

function stop() {
  if (!playing) return;
  playing = false;
  cancelAnimationFrame(animation);
  $("play").textContent = frame === studies[current].frames - 1 ? "Replay study" : "Play study";
}

function togglePlay() {
  if (playing) return stop();
  const last = studies[current].frames - 1;
  if (frame === last) goFrame(0);
  const baseFrame = frame;
  const started = performance.now();
  playing = true;
  $("play").textContent = "Pause study";
  const tick = (time) => {
    if (!playing) return;
    const next = Math.min(last, baseFrame + Math.max(0, Math.floor((time - started) * 30 / 1000)));
    if (frame !== next) goFrame(next);
    if (next === last) stop();
    else animation = requestAnimationFrame(tick);
  };
  animation = requestAnimationFrame(tick);
}

function seek(at) {
  stop();
  goFrame(at);
  $("play").textContent = frame === studies[current].frames - 1 ? "Replay study" : "Play study";
}

function browseStep(delta) {
  for (let index = current + delta; index >= 0 && index < studies.length; index += delta) {
    if (!unrated.checked || !state.decisions[studies[index].id].rating) return index;
  }
  return -1;
}

function updateCatalog() {
  let remaining = 0;
  for (const c of chapters) {
    let visible = 0;
    for (const s of studies.filter((s) => s.chapter === c.id)) {
      const { btn, lamp } = studyEls.get(s.id);
      const { rating, keepAs } = state.decisions[s.id];
      btn.hidden = unrated.checked && !!rating;
      visible += btn.hidden ? 0 : 1;
      btn.setAttribute("aria-current", String(studies[current].id === s.id));
      btn.setAttribute("aria-label", `${pad(studyIndex.get(s.id) + 1)}. ${s.title}${rating ? `, ${rating}${keepAs ? ` ${keepAs}` : ""}` : ""}`);
      btn.dataset.rating = rating;
      lamp.hidden = !rating;
    }
    chapterEls.get(c.id).hidden = visible === 0;
    remaining += visible;
  }
  $("catalog-empty").hidden = remaining > 0;
  $("previous").disabled = browseStep(-1) === -1;
  $("next").disabled = browseStep(1) === -1;
}

function updateRatings() {
  const item = state.decisions[studies[current].id];
  ratings.forEach((el) => el.setAttribute("aria-pressed", String(el.dataset.rating === item.rating)));
  $("scope-wrap").hidden = item.rating !== "Keep";
  $("scope").value = item.keepAs || "conditional";
  $("clear-rating").hidden = !item.rating;
  $("study-note").value = item.note;
  const counts = Object.fromEntries(["Keep", "Maybe", "Drop", "Unrated"].map((r) => [r, 0]));
  for (const value of Object.values(state.decisions)) counts[value.rating || "Unrated"]++;
  $("progress-label").textContent = `${studies.length - counts.Unrated} of ${studies.length} rated`;
  $("round-progress").value = studies.length - counts.Unrated;
  $("round-tally").replaceChildren(...Object.entries(counts).map(([r, count]) => node("span", `${count} ${r}`)));
  updateCatalog();
}

function choose(index, persist = true) {
  if (!Number.isInteger(index) || index < 0 || index >= studies.length) return;
  stop();
  current = index;
  const s = studies[index];
  select.value = s.id;
  const chapter = chapterIndex.get(s.chapter);
  $("study-chapter").textContent = `${pad(index + 1)} / ${chapter.name}`;
  $("study-title").textContent = s.title;
  $("study-type").textContent = s.type;
  $("study-move").textContent = s.move;
  $("study-question").textContent = s.pick;
  $("study-use").textContent = `Use: ${s.use}`;
  $("study-handoff").textContent = `If selected: ${s.handoff}`;
  $("study-link").textContent = `${s.source.label} ↗`;
  $("study-link").href = s.source.url;
  $("site-fact").textContent = s.source.fact;
  $("frame-meta").textContent = `9:16 · ${s.frames} frames at 30 fps · silent`;
  scrub.max = s.frames - 1;
  $("change").title = `Go to change cue · f${pad(s.cue, 3)}`;
  $("hold").title = `Go to settled frame · f${pad(s.hold, 3)}`;
  scrub.parentElement.style.setProperty("--cue", `${s.cue * 100 / (s.frames - 1)}%`);
  scrub.parentElement.style.setProperty("--hold", `${s.hold * 100 / (s.frames - 1)}%`);
  seek(0);
  updateRatings();
  if (persist) saveDraft();
}

function rate(rating) {
  const item = state.decisions[studies[current].id];
  item.rating = rating;
  item.keepAs = rating === "Keep" ? item.keepAs || "conditional" : "";
  updateRatings();
  saveDraft();
}

function download() {
  const data = { ...exportRound(state, revision), exportedAt: new Date().toISOString() };
  const file = new Blob([JSON.stringify(data, null, 2) + "\n"], { type: "application/json" });
  const ref = URL.createObjectURL(file);
  const link = node("a");
  link.href = ref;
  link.download = `archive-in-motion-${revision}-notes.json`;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(ref), 1000);
  $("review-status").textContent = "Notes exported. Send the JSON to carry these decisions into the next round.";
}

async function importFile(file) {
  if (!file) return;
  const msg = $("review-status");
  try {
    if (file.size > 250_000) throw new Error("This file is too large to be a Round 01 review.");
    const incoming = readRound(JSON.parse(await file.text()), revision);
    const nonempty = !!state.note || Object.values(state.decisions).some((d) => d.rating || d.note);
    if (nonempty && !confirm("Replace the current draft with these notes? Cancel to download your current draft first.")) return;
    state = incoming;
    $("round-note").value = state.note;
    updateRatings();
    saveDraft();
    msg.textContent = "Imported this build’s review.";
  } catch (error) {
    msg.textContent = error instanceof SyntaxError ? "This file isn’t valid review JSON." : error.message;
  }
}

restore();
buildCatalog();
buildAudit();
$("revision").textContent = revision;
$("round-note").value = state.note;
storageStatus();
choose(current, false);

$("play").addEventListener("click", togglePlay);
$("previous").addEventListener("click", () => choose(browseStep(-1)));
$("next").addEventListener("click", () => choose(browseStep(1)));
select.addEventListener("change", () => choose(studyIndex.get(select.value)));
$("back-frame").addEventListener("click", () => seek(frame - 1));
$("forward-frame").addEventListener("click", () => seek(frame + 1));
$("setup").addEventListener("click", () => seek(0));
$("change").addEventListener("click", () => seek(studies[current].cue));
$("hold").addEventListener("click", () => seek(studies[current].hold));
scrub.addEventListener("input", () => seek(scrub.valueAsNumber));
safe.addEventListener("change", () => { draw(); saveDraft(); });
unrated.addEventListener("change", () => { updateCatalog(); saveDraft(); });
document.addEventListener("visibilitychange", () => { if (document.hidden) stop(); });
ratings.forEach((el) => el.addEventListener("click", () => { if (RATINGS.includes(el.dataset.rating)) rate(el.dataset.rating); }));
$("clear-rating").addEventListener("click", () => { rate(""); ratings[0].focus(); });
$("scope").addEventListener("change", () => { state.decisions[studies[current].id].keepAs = $("scope").value; saveDraft(); });
$("study-note").addEventListener("input", () => { state.decisions[studies[current].id].note = $("study-note").value; saveDraft(); });
$("round-note").addEventListener("input", () => { state.note = $("round-note").value; saveDraft(); });
$("download").addEventListener("click", download);
$("import").addEventListener("click", () => $("import-file").click());
$("import-file").addEventListener("change", async () => {
  const input = $("import-file");
  await importFile(input.files[0]);
  input.value = "";
});
