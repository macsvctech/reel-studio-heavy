"use strict";

const $ = (id) => document.getElementById(id);
const { bundle, revision, proofs, report } = JSON.parse($("manifest").textContent);
const { fps, width, height, source_range: [first, end] } = report;
const hosted = document.body.dataset.mode === "hosted";
const values = ["Keep", "Maybe", "Drop"];
const storageKey = `reel-studio:brand-phase2:${bundle}:review-1`;
let draft = {};
try { draft = JSON.parse(localStorage.getItem(storageKey)) ?? {}; } catch { /* Optional for local files. */ }
const text = (value, length) => typeof value === "string" ? value.slice(0, length) : "";
const notes = Object.fromEntries(proofs.map(({ id }) => [id, {
  rating: values.includes(draft.proofs?.[id]?.rating) ? draft.proofs[id].rating : "",
  note: text(draft.proofs?.[id]?.note, 1500),
}]));

let index = 0;
let player = null;
let hear = false;
let submitted = false;
const nav = [];
const ratings = [];
const pad = (n) => String(n).padStart(3, "0");
const el = (tag, content, cls) => {
  const item = document.createElement(tag);
  if (content !== undefined) item.textContent = content;
  if (cls) item.className = cls;
  return item;
};

function payload() {
  return { lab: "heavy-stack-brand-phase2", bundle, revision, round: 1, general: $("general").value, proofs: notes };
}

function persist() {
  try {
    localStorage.setItem(storageKey, JSON.stringify(payload()));
    $("saved").textContent = "Draft saved in this browser.";
  } catch {
    $("saved").textContent = "Download your notes to keep this draft.";
  }
}

function syncRatings() {
  let rated = 0;
  proofs.forEach(({ id }, i) => {
    const { rating } = notes[id];
    rated += Number(Boolean(rating));
    nav[i].status.textContent = rating || "Unrated";
    nav[i].button.setAttribute("aria-current", String(i === index));
  });
  for (const button of ratings) {
    button.setAttribute("aria-pressed", String(button.dataset.value === notes[proofs[index].id].rating));
  }
  $("progress").textContent = `${rated} / ${proofs.length} rated`;
  $("submit").disabled = rated < proofs.length || submitted;
}

function status(message = "", error = false) {
  $("play-status").textContent = message;
  $("play-status").classList.toggle("sr-only", !error);
}

function clock(time, last) {
  const frame = Math.min(last, Math.max(0, Math.floor(time * fps + 0.001)));
  $("frame").value = frame;
  $("frame-label").value = `${pad(frame)} / ${pad(last)}`;
}

function playLabel(active) {
  $("play").textContent = active ? "❚❚" : "▶";
  $("play").setAttribute("aria-label", active ? "Pause both previews" : "Play both previews");
}

function stop(p) {
  if (!p) return;
  p.ticket++;
  p.running = false;
  cancelAnimationFrame(p.raf);
  for (const video of p.videos) video.pause();
  playLabel(false);
}

function position(p, frame) {
  const time = (frame + (frame ? .25 : 0)) / fps;
  p.finished = frame === p.last;
  p.videos.forEach((video) => {
    video.removeAttribute("poster");
    video.currentTime = time;
  });
  clock(time, p.last);
}

function showSound() {
  const on = Boolean(player?.audio && hear);
  if (player) player.videos[0].muted = !on;
  $("sound").disabled = !player?.audio;
  $("sound").textContent = player?.audio ? `Sound ${on ? "on" : "off"}` : "Silent proof";
  $("sound").setAttribute("aria-pressed", String(on));
}

function follow(p) {
  if (p !== player || !p.running) return;
  const [a, b] = p.videos;
  if (b.readyState >= 2 && !b.seeking && Math.abs(b.currentTime - a.currentTime) > 1.5 / fps) {
    b.currentTime = a.currentTime;
  }
  clock(a.currentTime, p.last);
  p.raf = requestAnimationFrame(() => follow(p));
}

async function togglePlay() {
  const p = player;
  if (!p || $("play").disabled) return;
  const [a, b] = p.videos;
  if (p.running) {
    stop(p);
    position(p, Math.min(p.last, Math.floor(a.currentTime * fps)));
    return;
  }
  if (p.finished || a.ended || b.ended) position(p, 0);
  p.running = true;
  const ticket = ++p.ticket;
  playLabel(true);
  status("Loading the two previews.");
  try {
    // Only A carries sound. The worker verifies that both sides have identical dialogue.
    await Promise.all(p.videos.map((video) => video.play()));
    if (p === player && p.ticket === ticket) {
      status("Playing both previews.");
      follow(p);
    }
  } catch {
    if (p === player && p.ticket === ticket) {
      stop(p);
      status("Could not play both previews. Try Play again, or open the full lab folder.", true);
    }
  }
}

function show(i, focus = false) {
  const old = player;
  stop(old);
  player = null;
  $("pair").replaceChildren();
  old?.videos.forEach((video) => { video.removeAttribute("src"); video.load(); });
  index = i;
  const proof = proofs[i];
  const { still, audio, a, b, aFile, bFile } = proof;
  $("group").textContent = proof.group;
  $("proof-title").textContent = proof.name;
  $("stack").textContent = proof.stack;
  $("brief").textContent = proof.description;
  $("look").textContent = proof.look;
  $("note").value = notes[proof.id].note;
  $("prev").disabled = i === 0;
  $("next").disabled = i === proofs.length - 1;
  $("transport").hidden = Boolean(still);
  $("play").disabled = $("frame").disabled = false;
  status();

  const videos = [];
  for (const [letter, label, name] of [["A", a, aFile], ["B", b, bFile]]) {
    const fig = el("figure");
    const caption = el("figcaption");
    caption.append(el("span", letter), document.createTextNode(label));
    if (still) {
      const image = el("img");
      image.src = `media/${name}.jpg`;
      image.alt = `${proof.name}: ${label}`;
      fig.append(caption, image);
    } else {
      const video = el("video");
      video.setAttribute("aria-label", `${letter}: ${label}`);
      video.playsInline = true;
      video.preload = "auto";
      video.muted = true;
      video.poster = `media/${name}.jpg`;
      video.src = `media/${name}.mp4`;
      videos.push(video);
      fig.append(caption, video);
    }
    $("pair").append(fig);
  }
  if (!still) {
    const p = { audio, videos, last: report.clips[aFile].frames - 1, running: false, ticket: 0, raf: 0 };
    player = p;
    $("frame").max = p.last;
    clock(0, p.last);
    p.videos.forEach((video) => {
      video.addEventListener("ended", () => {
        if (p !== player) return;
        stop(p);
        position(p, p.last);
        status("End of comparison.");
      });
      video.addEventListener("error", () => {
        if (p !== player) return;
        stop(p);
        $("play").disabled = $("frame").disabled = true;
        status("A preview did not load. Open the full lab folder or reopen the private link.", true);
      });
    });
  }
  showSound();
  syncRatings();
  if (focus) $("proof-title").focus();
}

$("mode").textContent = hosted ? "Private review" : "Offline review";
$("gpu").textContent = report.gpu;
$("spec").textContent = `${width} × ${height} · ${fps} fps · ${report.clips[proofs[0].aFile].duration}s motion proofs`;
for (const [label, value] of [
  ["Source window", `f${first}–${end - 1} · ${end - first} frames`],
  ["Temporal maps", report.depth_maps],
  ["Rotor occluded", `${report.rotor_occlusion_pct.min}–${report.rotor_occlusion_pct.max}% over the shot`],
  ["Alpha master", `${report.plate_dimensions.join(" × ")} · 30 fps`],
  ["Dialogue A/B", report.identical_audio ? "Identical decoded audio" : "Not verified"],
  ["Cloud worker time", `${report.worker_seconds.toFixed(1)} s`],
]) $("metrics").append(el("dt", label), el("dd", value));

proofs.forEach(({ name }, i) => {
  const button = el("button", undefined, "proof-link");
  button.type = "button";
  const labels = el("span");
  const status = el("span", "Unrated", "disposition");
  labels.append(el("span", name, "proof-name"), status);
  button.append(el("span", String(i + 1).padStart(2, "0"), "ordinal"), labels);
  nav.push({ button, status });
  button.onclick = () => show(i, true);
  $("tests").append(button);
});
for (const value of values) {
  const button = el("button", value);
  button.type = "button";
  button.dataset.value = value;
  button.onclick = () => {
    const item = notes[proofs[index].id];
    item.rating = item.rating === value ? "" : value;
    persist();
    syncRatings();
  };
  ratings.push(button);
  $("ratings").append(button);
}

$("proof-title").tabIndex = -1;
$("play").onclick = togglePlay;
$("frame").oninput = () => {
  if (!player) return;
  const frame = Number($("frame").value);
  stop(player);
  position(player, frame);
};
$("sound").onclick = () => { hear = !hear; showSound(); };
$("prev").onclick = () => show(index - 1, true);
$("next").onclick = () => show(index + 1, true);
$("note").oninput = () => { notes[proofs[index].id].note = $("note").value; persist(); };
$("general").value = text(draft.general, 3000);
$("general").oninput = persist;
$("export").onclick = () => {
  const uri = URL.createObjectURL(new Blob([JSON.stringify({ ...payload(), exportedAt: new Date().toISOString() }, null, 2)], { type: "application/json" }));
  const link = el("a");
  link.href = uri;
  link.download = `heavy-phase2-${bundle.slice(0, 8)}-round-1.json`;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(uri), 1000);
};
$("submit").hidden = !hosted;
$("submit-help").textContent = hosted
  ? "Rate all six to submit and close the private session. You can download a draft at any time."
  : "Download your ratings and notes as JSON and send that file back here.";
$("submit").onclick = async () => {
  submitted = true;
  syncRatings();
  $("saved").textContent = "Saving your review…";
  try {
    const response = await fetch("api/review", {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload()),
    });
    if (!response.ok) throw Error(`HTTP ${response.status}`);
    $("saved").textContent = "Review submitted. This private session will close.";
  } catch {
    submitted = false;
    syncRatings();
    $("saved").textContent = "Could not submit. Download your review JSON to keep it.";
  }
};
show(0);
