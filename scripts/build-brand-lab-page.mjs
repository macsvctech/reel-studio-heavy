#!/usr/bin/env node
/**
 * Generates out/brand-lab/brand-lab.html from src/brand-lab/samples.tsx metadata.
 * Usage:
 *   node scripts/build-brand-lab-page.mjs [--round 1] [--banner "..."]
 */
import fs from "node:fs";
import path from "node:path";

const args = process.argv.slice(2);
let round = 1;
let banner = "";
for (let i = 0; i < args.length; i++) {
  if (args[i] === "--round" && args[i + 1]) round = Number(args[++i]);
  if (args[i] === "--banner" && args[i + 1]) banner = args[++i];
}

// Parse BRAND_LAB_SAMPLES from src/brand-lab/samples.tsx safely
const srcText = fs.readFileSync(path.resolve("src", "brand-lab", "samples.tsx"), "utf8");
const match = srcText.match(/export const BRAND_LAB_SAMPLES:\s*BrandLabSampleMeta\[\]\s*=\s*(\[[\s\S]*?\n\]);/);
if (!match) {
  throw new Error("Could not locate BRAND_LAB_SAMPLES in src/brand-lab/samples.tsx");
}
const samples = new Function(`return ${match[1]};`)();

const categories = [
  "All",
  "Backgrounds",
  "Title styles",
  "Graphs",
  "Screen layouts",
  "Full-screen moments",
  "Transitions",
  "Sounds",
];

const sw = [
  { name: "Deep Pine", hex: "#0d1f17", dark: true },
  { name: "Soft Forest", hex: "#16241d", dark: true },
  { name: "Tactile Surface", hex: "#1a2a22", dark: true },
  { name: "Primary Forest", hex: "#163a2a", dark: true },
  { name: "Parchment Ink", hex: "#f4f1e1", dark: false },
  { name: "Brass Accent", hex: "#d3b277", dark: false },
  { name: "Amber Secondary", hex: "#e8a365", dark: false },
  { name: "Sage Soft", hex: "#7a9684", dark: false },
];

const esc = (s) =>
  String(s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

const cardsHtml = samples
  .map(
    (s) => {
      let clipFile = `sample-${s.num}.mp4`;
      for (let r = round; r >= 2; r--) {
        const candidate = `sample-${s.num}-r${r}.mp4`;
        if (fs.existsSync(path.resolve("out", "brand-lab", "clips", candidate))) {
          clipFile = candidate;
          break;
        }
      }
      return `
      <article class="beat" data-category="${esc(s.category)}">
        <div class="media-wrap">
          <video src="clips/${esc(clipFile)}?v=${round}" controls loop playsinline preload="metadata"></video>
        </div>
        <div class="info">
          <div class="beat-top">
            <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
              <span class="bnum">${esc(s.num)}</span>
              <span class="rprev-pill" hidden></span>
            </div>
            <span class="cat-pill">${esc(s.category)}</span>
          </div>
          <h3>${esc(s.title)}</h3>
          <p class="said">${esc(s.summary)}</p>
          <div class="meta-rows">
            <div><b>Tokens</b><span>${esc(s.tokensUsed)}</span></div>
            <div><b>Sound</b><span>${esc(s.soundNote)}</span></div>
            <div><b>Spec</b><span>1080×1920 @ 30fps · 90f (3.0s) · BrandLab-${esc(s.num)}</span></div>
          </div>
        </div>
      </article>`;
    }
  )
  .join("\n");

const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Brand Lab · anshuman3kdka.in</title>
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
      --muted: rgba(244, 241, 225, 0.72);
      --sage: #7a9684;
      --accent: #d3b277;
      --accent-2: #e8a365;
      --line: rgba(122, 150, 132, 0.22);
      --tag-bg: rgba(211, 178, 119, 0.12);
      --emboss: 6px 6px 12px #101b15, -4px -4px 10px #21352a, inset 1px 1px 1px rgba(255, 255, 255, 0.05);
      --deboss: inset 4px 4px 8px #101b15, inset -4px -4px 8px #21352a;
    }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      background: var(--bg);
      color: var(--fg);
      font-family: "Source Serif 4", Georgia, serif;
      line-height: 1.55;
      padding-bottom: 72px;
    }
    .shell {
      max-width: 1320px;
      margin: 0 auto;
      padding: 36px 24px;
    }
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
      font-weight: 600;
      letter-spacing: 0.18em;
      text-transform: uppercase;
      color: var(--accent-2);
      margin-bottom: 8px;
    }
    h1 {
      margin: 0 0 10px;
      font-family: "Libre Baskerville", Georgia, serif;
      font-size: clamp(26px, 3vw, 38px);
      line-height: 1.2;
      font-weight: 700;
    }
    h1 em {
      color: var(--accent);
      font-style: italic;
    }
    .lead {
      margin: 0 0 22px;
      color: var(--muted);
      max-width: 780px;
      font-size: 17px;
    }
    .banner {
      margin: 0 0 18px;
      padding: 12px 16px;
      border-radius: 14px;
      background: rgba(211, 178, 119, 0.14);
      border: 1px solid rgba(211, 178, 119, 0.4);
      font-family: "Inter", sans-serif;
      font-size: 14px;
      color: var(--fg);
    }
    .tokens-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(120px, 1fr));
      gap: 10px;
      margin-bottom: 18px;
    }
    .swatch {
      background: var(--bg);
      border: 1px solid var(--line);
      border-radius: 14px;
      padding: 8px 10px;
      box-shadow: var(--deboss);
      display: flex;
      align-items: center;
      gap: 10px;
    }
    .swatch i {
      width: 22px;
      height: 22px;
      border-radius: 999px;
      border: 1px solid rgba(244, 241, 225, 0.2);
      flex-shrink: 0;
    }
    .swatch small {
      display: block;
      font-family: "Inter", sans-serif;
      font-size: 11px;
      color: var(--fg);
      font-weight: 600;
      line-height: 1.2;
    }
    .swatch code {
      font-family: "JetBrains Mono", monospace;
      font-size: 10.5px;
      color: var(--sage);
    }
    .fonts-bar {
      display: flex;
      flex-wrap: wrap;
      gap: 10px;
      font-size: 13px;
      color: var(--muted);
    }
    .font-chip {
      padding: 6px 12px;
      border-radius: 999px;
      background: rgba(13, 31, 23, 0.7);
      border: 1px solid var(--line);
    }
    .cats {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
      margin: 18px 0 10px;
    }
    .cat-btn {
      font-family: "Inter", sans-serif;
      font-size: 12.5px;
      font-weight: 600;
      color: var(--muted);
      background: var(--surface);
      border: 1px solid var(--line);
      border-radius: 999px;
      padding: 6px 14px;
      cursor: pointer;
    }
    .cat-btn[aria-pressed="true"] {
      background: var(--accent);
      color: var(--bg);
      border-color: var(--accent);
    }

    /* Storyboard Review Kit Tokens + Styles */
    .sbr-bar {
      position: sticky;
      top: 0;
      z-index: 20;
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 10px 16px;
      padding: 12px 18px;
      margin: 12px 0 22px;
      background: rgba(13, 31, 23, 0.92);
      backdrop-filter: blur(10px);
      border: 1px solid var(--line);
      border-radius: 16px;
    }
    .sbr-prog {
      display: flex;
      align-items: center;
      gap: 12px;
      font-family: "Inter", sans-serif;
      font-size: 13px;
      color: var(--muted);
      font-variant-numeric: tabular-nums;
    }
    .sbr-prog b { color: var(--fg); font-weight: 700; }
    .sbr-track {
      width: 160px;
      height: 5px;
      border-radius: 999px;
      background: var(--surface-el);
      overflow: hidden;
    }
    .sbr-track i {
      display: block;
      height: 100%;
      width: 0;
      background: var(--accent);
      transition: width 0.25s;
    }
    .sbr-tog {
      font-family: "Inter", sans-serif;
      font-size: 12.5px;
      font-weight: 600;
      color: var(--fg);
      background: transparent;
      border: 1px solid var(--line);
      border-radius: 999px;
      padding: 6px 14px;
      cursor: pointer;
    }
    .sbr-tog[aria-pressed="true"] {
      background: var(--fg);
      color: var(--bg);
      border-color: var(--fg);
    }
    body.sbr-unreviewed article.beat[data-rating] { display: none; }
    body.sbr-rebuilt-only article.beat:not([data-prev="maybe"]) { display: none; }
    article.beat.is-filtered-out { display: none !important; }
    .rprev-pill {
      font-family: "Inter", sans-serif;
      font-size: 10.5px;
      font-weight: 700;
      letter-spacing: 0.08em;
      text-transform: uppercase;
      padding: 3px 9px;
      border-radius: 999px;
    }
    .rprev-pill[data-prev="keep"] { background: rgba(211, 178, 119, 0.16); color: var(--accent); border: 1px solid rgba(211, 178, 119, 0.35); }
    .rprev-pill[data-prev="maybe"] { background: rgba(79, 143, 192, 0.2); color: #8ec8f6; border: 1px solid rgba(79, 143, 192, 0.45); }
    .rprev-pill[data-prev="drop"] { background: rgba(179, 66, 99, 0.2); color: #ea8ca7; border: 1px solid rgba(179, 66, 99, 0.4); }
    .sbr-bar-actions { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; }

    .beats {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(560px, 1fr));
      gap: 22px;
    }
    @media (max-width: 680px) {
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
      transition: opacity 0.2s, box-shadow 0.2s;
    }
    .media-wrap {
      width: 210px;
      flex-shrink: 0;
      border-radius: 14px;
      overflow: hidden;
      background: #08120d;
      border: 1px solid rgba(211, 178, 119, 0.22);
      aspect-ratio: 9 / 16;
    }
    .media-wrap video {
      width: 100%;
      height: 100%;
      display: block;
      object-fit: cover;
    }
    .info {
      flex: 1;
      min-width: 0;
      display: flex;
      flex-direction: column;
      gap: 8px;
    }
    .beat-top {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
    }
    .bnum {
      font-family: "JetBrains Mono", monospace;
      font-size: 13px;
      font-weight: 600;
      color: var(--accent);
      background: var(--bg);
      box-shadow: var(--deboss);
      padding: 3px 10px;
      border-radius: 999px;
      border: 1px solid var(--line);
    }
    .cat-pill {
      font-family: "Inter", sans-serif;
      font-size: 11px;
      font-weight: 600;
      letter-spacing: 0.1em;
      text-transform: uppercase;
      color: var(--sage);
    }
    article.beat h3 {
      margin: 2px 0 0;
      font-family: "Libre Baskerville", Georgia, serif;
      font-size: 18px;
      line-height: 1.3;
      color: var(--fg);
    }
    .said {
      margin: 0;
      font-size: 14.5px;
      color: var(--muted);
    }
    .meta-rows {
      display: flex;
      flex-direction: column;
      gap: 4px;
      padding: 9px 11px;
      border-radius: 12px;
      background: var(--bg);
      box-shadow: var(--deboss);
      border: 1px solid rgba(122, 150, 132, 0.14);
      font-family: "Inter", sans-serif;
      font-size: 12px;
    }
    .meta-rows div { display: flex; gap: 8px; }
    .meta-rows b {
      color: var(--accent);
      min-width: 52px;
      font-weight: 600;
    }
    .meta-rows span { color: var(--muted); word-break: break-word; }

    .sbr {
      display: flex;
      flex-direction: column;
      gap: 8px;
      border-top: 1px dashed var(--line);
      padding-top: 10px;
      margin-top: 4px;
      font-family: "Inter", sans-serif;
    }
    .sbr-seg { display: grid; grid-template-columns: repeat(3, 1fr); gap: 6px; }
    .sbr-seg button {
      font: inherit;
      font-size: 12.5px;
      font-weight: 600;
      color: var(--fg);
      background: transparent;
      border: 1px solid var(--line);
      border-radius: 8px;
      padding: 6px 0;
      cursor: pointer;
    }
    .sbr-seg button:hover { border-color: var(--accent); }
    .sbr-seg button[aria-pressed="true"][data-v="keep"] {
      background: var(--accent);
      border-color: var(--accent);
      color: var(--bg);
    }
    .sbr-seg button[aria-pressed="true"][data-v="maybe"] {
      background: #4f8fc0;
      border-color: #4f8fc0;
      color: #fff;
    }
    .sbr-seg button[aria-pressed="true"][data-v="drop"] {
      background: #b34263;
      border-color: #b34263;
      color: #fff;
    }
    .sbr-hint { font-size: 11.5px; color: var(--sage); }
    .sbr textarea, .sbr-done textarea {
      width: 100%;
      min-height: 58px;
      resize: vertical;
      font: inherit;
      font-size: 13.5px;
      line-height: 1.45;
      color: var(--fg);
      background: var(--bg);
      border: 1px solid var(--line);
      border-radius: 10px;
      padding: 8px 11px;
    }
    .sbr-row {
      display: flex;
      justify-content: space-between;
      font-size: 11.5px;
      color: var(--sage);
      min-height: 16px;
    }
    .sbr-reply {
      font-size: 13px;
      background: var(--tag-bg);
      border-left: 2px solid var(--accent);
      border-radius: 8px;
      padding: 8px 11px;
    }
    .sbr-reply b { font-weight: 700; margin-right: 6px; color: var(--accent); }

    article.beat[data-rating="keep"] { box-shadow: 0 0 0 2px var(--accent), var(--emboss); }
    article.beat[data-rating="maybe"] { box-shadow: 0 0 0 2px #4f8fc0, var(--emboss); }
    article.beat[data-rating="drop"] { box-shadow: 0 0 0 2px #b34263, var(--emboss); opacity: 0.68; }

    .sbr-done {
      margin-top: 28px;
      background: var(--surface);
      border: 1px solid var(--line);
      border-radius: 22px;
      padding: 22px 24px;
      box-shadow: var(--emboss);
      display: flex;
      flex-direction: column;
      gap: 12px;
      font-family: "Inter", sans-serif;
    }
    .sbr-done h2 {
      margin: 0;
      font-family: "Libre Baskerville", Georgia, serif;
      font-size: 22px;
    }
    .sbr-done p { margin: 0; color: var(--muted); font-size: 14px; }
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
      <div class="eyebrow">BRAND LAB // ROUND ${round} · ANSHUMAN3KDKA.IN</div>
      <h1>20 Branded Motion Samples for <em>Your Channel</em></h1>
      <p class="lead">
        Colors and typography pulled directly from <code>anshuman3kdka.in</code>. Rate each sample <b>Keep</b>, <b>Maybe</b>, or <b>Drop</b>, add notes on what to tweak, and hit <b>Submit review</b>. Anything marked <b>Keep</b> locks into your reusable channel kit; <b>Maybe</b> samples get rebuilt from your notes.
      </p>
      ${banner ? `<div class="banner">${esc(banner)}</div>` : ""}
      <div class="tokens-grid">
        ${sw
          .map(
            (c) => `<div class="swatch"><i style="background:${c.hex}"></i><div><small>${c.name}</small><code>${c.hex}</code></div></div>`
          )
          .join("")}
      </div>
      <div class="fonts-bar">
        <span class="font-chip" style="font-family:'Libre Baskerville',serif">Libre Baskerville 700 + <em>Italic</em></span>
        <span class="font-chip" style="font-family:'Source Serif 4',serif">Source Serif 4 Body</span>
        <span class="font-chip" style="font-family:'Inter',sans-serif;font-weight:700">Inter 600/800 Captions &amp; Hooks</span>
        <span class="font-chip" style="font-family:'JetBrains Mono',monospace">JetBrains Mono Data</span>
      </div>
      <div class="cats" role="group" aria-label="Filter by category">
        ${categories
          .map(
            (cat, idx) =>
              `<button type="button" class="cat-btn" data-cat="${esc(cat)}" aria-pressed="${idx === 0 ? "true" : "false"}">${esc(cat)}</button>`
          )
          .join("")}
      </div>
    </section>

    <div class="beats" data-round="${round}">
      ${cardsHtml}
    </div>
  </main>

  <script>
  (() => {
    const beatsEl = document.querySelector(".beats");
    const ROUND = Number(beatsEl?.dataset.round || 1);
    const STORAGE_KEY = "anshuman_brand_lab_state_v1";
    const beats = [];
    const mk = (tag, cls, html) => {
      const e = document.createElement(tag);
      if (cls) e.className = cls;
      if (html != null) e.innerHTML = html;
      return e;
    };

    document.querySelectorAll("article.beat").forEach((a) => {
      const n = (a.querySelector(".bnum")?.textContent || "").trim();
      if (!n) return;
      const title = (a.querySelector("h3")?.textContent || "Sample " + n).trim();
      const cat = a.dataset.category || "";
      const w = mk("div", "sbr");
      w.innerHTML = \`
        <div class="sbr-seg" role="group" aria-label="Your call on sample \${n}">
          <button type="button" data-v="keep" aria-pressed="false">Keep</button>
          <button type="button" data-v="maybe" aria-pressed="false">Maybe</button>
          <button type="button" data-v="drop" aria-pressed="false">Drop</button>
        </div>
        <div class="sbr-hint">Keep = lock into brand kit · Maybe = rebuild from notes · Drop = discard</div>
        <textarea id="sbr-note-\${n}" aria-label="Notes on sample \${n}" placeholder="What works, what to adjust..."></textarea>
        <div class="sbr-row"><span class="sbr-status-line" aria-live="polite"></span></div>
        <div class="sbr-reply" hidden></div>
      \`;
      (a.querySelector(".info") || a).appendChild(w);
      beats.push({
        n,
        title,
        cat,
        el: a,
        w,
        ta: w.querySelector("textarea"),
        line: w.querySelector(".sbr-status-line"),
        reply: w.querySelector(".sbr-reply"),
        rating: null,
        timer: 0,
        dirty: false,
      });
    });

    const bar = mk("div", "sbr-bar", \`
      <div class="sbr-prog">
        <span><b id="sbr-n">0</b> of \${beats.length} reviewed · round \${ROUND}</span>
        <div class="sbr-track"><i id="sbr-fill"></i></div>
      </div>
      <div class="sbr-bar-actions">
        \${ROUND > 1 ? '<button class="sbr-tog" id="sbr-rebuilt" type="button" aria-pressed="false">Rebuilt Maybes only</button><button class="sbr-tog" id="sbr-lock-keeps" type="button">Carry over previous Keeps &amp; Drops</button>' : ""}
        <button class="sbr-tog" id="sbr-unrev" type="button" aria-pressed="false">Unreviewed only</button>
      </div>
    \`);
    const done = mk("section", "sbr-done", \`
      <h2>Done reviewing?</h2>
      <p>Add overall notes on palette, pacing, typography, or audio balance, then submit this round.</p>
      <textarea id="sbr-general" aria-label="General notes" placeholder="e.g. love the forest grain and brass italics, tone down card shadows slightly..."></textarea>
      <div class="sbr-actions">
        <button class="sbr-submit" id="sbr-submit" type="button">Submit review</button>
        <button class="sbr-secondary" id="sbr-copy" type="button">Copy JSON summary</button>
      </div>
      <div class="sbr-status" id="sbr-status" aria-live="polite"></div>
    \`);
    if (beatsEl) {
      beatsEl.parentNode.insertBefore(bar, beatsEl);
      beatsEl.parentNode.insertBefore(done, beatsEl.nextSibling);
    }

    // Category filter buttons
    document.querySelectorAll(".cat-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        document.querySelectorAll(".cat-btn").forEach((b) => b.setAttribute("aria-pressed", String(b === btn)));
        const cat = btn.dataset.cat;
        document.querySelectorAll("article.beat").forEach((card) => {
          card.classList.toggle("is-filtered-out", cat !== "All" && card.dataset.category !== cat);
        });
      });
    });

    const unrev = document.getElementById("sbr-unrev");
    unrev?.addEventListener("click", () => {
      const on = unrev.getAttribute("aria-pressed") !== "true";
      unrev.setAttribute("aria-pressed", String(on));
      document.body.classList.toggle("sbr-unreviewed", on);
    });
    const rebuiltBtn = document.getElementById("sbr-rebuilt");
    rebuiltBtn?.addEventListener("click", () => {
      const on = rebuiltBtn.getAttribute("aria-pressed") !== "true";
      rebuiltBtn.setAttribute("aria-pressed", String(on));
      document.body.classList.toggle("sbr-rebuilt-only", on);
    });
    const lockKeepsBtn = document.getElementById("sbr-lock-keeps");
    lockKeepsBtn?.addEventListener("click", async () => {
      const now = new Date().toISOString();
      for (const b of beats) {
        const prev = b.el.dataset.prev;
        if ((prev === "keep" || prev === "drop") && !b.rating) {
          b.rating = prev;
          paint(b);
          await persistNote("beat-" + b.n, { rating: b.rating, round: ROUND, ratedAt: now }, b.line);
        }
      }
    });

    const gen = document.getElementById("sbr-general");
    const submit = document.getElementById("sbr-submit");
    const copyBtn = document.getElementById("sbr-copy");
    const status = document.getElementById("sbr-status");

    function paint(b) {
      if (b.rating) b.el.dataset.rating = b.rating;
      else delete b.el.dataset.rating;
      b.w.querySelectorAll(".sbr-seg button").forEach((x) =>
        x.setAttribute("aria-pressed", String(x.dataset.v === b.rating))
      );
      const c = beats.filter((x) => x.rating).length;
      document.getElementById("sbr-n").textContent = String(c);
      document.getElementById("sbr-fill").style.width = (100 * c) / Math.max(1, beats.length) + "%";
    }

    function readLocal() {
      try {
        return JSON.parse(localStorage.getItem(STORAGE_KEY) || '{"general":{"note":""},"beats":{}}');
      } catch {
        return { general: { note: "" }, beats: {} };
      }
    }

    function saveLocal(id, patch) {
      const st = readLocal();
      if (id === "general") st.general = { ...(st.general || {}), ...patch };
      else {
        st.beats = st.beats || {};
        st.beats[id] = { ...(st.beats[id] || {}), ...patch };
      }
      localStorage.setItem(STORAGE_KEY, JSON.stringify(st));
    }

    let hasServer = location.protocol.startsWith("http");

    async function persistNote(id, patch, statusEl) {
      saveLocal(id, patch);
      if (hasServer) {
        try {
          const r = await fetch("/api/note", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(id === "general" ? { id, ...patch } : { id, patch }),
          });
          if (r.ok && statusEl) {
            statusEl.textContent = "Saved to workspace";
            return;
          }
        } catch {
          hasServer = false;
        }
      }
      if (statusEl) statusEl.textContent = "Saved locally";
    }

    function applyState(st) {
      if (st?.general?.note && document.activeElement !== gen) {
        gen.value = st.general.note;
      }
      beats.forEach((b) => {
        const v = st?.beats?.["beat-" + b.n];
        if (!v) return;
        const prev = v.round === ROUND - 1 ? v.rating : (v.prevRating || v.r1Rating || null);
        if (ROUND > 1 && prev) {
          b.el.dataset.prev = prev;
          const badge = b.el.querySelector(".rprev-pill");
          if (badge) {
            badge.hidden = false;
            badge.dataset.prev = prev;
            badge.textContent = prev === "maybe" ? \`R\${ROUND} Rebuilt\` : prev === "keep" ? \`R\${ROUND - 1} Kept\` : \`R\${ROUND - 1} Dropped\`;
          }
        }
        b.rating = v.round === ROUND ? v.rating || null : null;
        if (document.activeElement !== b.ta && !b.dirty) b.ta.value = v.note || "";
        if (v.reply) {
          b.reply.hidden = false;
          b.reply.innerHTML = "";
          const k = document.createElement("b");
          k.textContent = "Agent:";
          b.reply.append(k, document.createTextNode(" " + String(v.reply)));
        }
        paint(b);
      });
    }

    // Bind controls
    beats.forEach((b) => {
      b.w.querySelectorAll(".sbr-seg button").forEach((btn) =>
        btn.addEventListener("click", () => {
          b.rating = b.rating === btn.dataset.v ? null : btn.dataset.v;
          paint(b);
          persistNote("beat-" + b.n, { rating: b.rating, round: ROUND, ratedAt: new Date().toISOString() }, b.line);
        })
      );
      const saveText = () => {
        b.dirty = false;
        persistNote("beat-" + b.n, { note: b.ta.value.trim(), noteAt: new Date().toISOString() }, b.line);
      };
      b.ta.addEventListener("input", () => {
        b.dirty = true;
        b.line.textContent = "Typing...";
        clearTimeout(b.timer);
        b.timer = setTimeout(saveText, 600);
      });
      b.ta.addEventListener("blur", () => {
        if (b.dirty) {
          clearTimeout(b.timer);
          saveText();
        }
      });
    });

    let gt = 0;
    gen.addEventListener("input", () => {
      clearTimeout(gt);
      gt = setTimeout(() => persistNote("general", { note: gen.value.trim(), noteAt: new Date().toISOString() }), 600);
    });

    function buildPayload() {
      const out = {};
      let reviewed = 0, withNotes = 0;
      beats.forEach((b) => {
        const note = b.ta.value.trim();
        if (b.rating) reviewed++;
        if (note) withNotes++;
        if (b.rating || note) out[b.n] = { title: b.title, category: b.cat, rating: b.rating, note };
      });
      return {
        round: ROUND,
        submittedAt: new Date().toISOString(),
        general: gen.value.trim(),
        reviewed,
        withNotes,
        total: beats.length,
        beats: out,
      };
    }

    copyBtn.addEventListener("click", async () => {
      const payload = buildPayload();
      await navigator.clipboard.writeText(JSON.stringify(payload, null, 2));
      status.textContent = "Copied review JSON to clipboard.";
    });

    submit.addEventListener("click", async () => {
      const payload = buildPayload();
      submit.disabled = true;
      status.textContent = "Submitting...";
      try {
        if (hasServer) {
          const r = await fetch("/api/submit", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload),
          });
          if (r.ok) {
            const j = await r.json();
            status.textContent = \`Submitted \${payload.reviewed} of \${payload.total} reviewed (\${payload.withNotes} with notes) → \${j.path}. Say "done" in chat!\`;
            return;
          }
        }
        // Offline fallback: download JSON file + copy to clipboard
        const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
        const a = document.createElement("a");
        a.href = URL.createObjectURL(blob);
        a.download = \`review-round-\${ROUND}.json\`;
        a.click();
        try { await navigator.clipboard.writeText(JSON.stringify(payload, null, 2)); } catch {}
        status.textContent = \`Downloaded review-round-\${ROUND}.json (\${payload.reviewed} of \${payload.total} reviewed). Drop it in out/brand-lab/ or paste in chat!\`;
      } finally {
        submit.disabled = false;
      }
    });

    // Hydrate initial state (server first, local fallback)
    (async () => {
      applyState(readLocal());
      if (hasServer) {
        try {
          const r = await fetch("/api/state");
          if (r.ok) applyState(await r.json());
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

const outDir = path.resolve("out", "brand-lab");
fs.mkdirSync(outDir, { recursive: true });
const outFile = path.join(outDir, "brand-lab.html");
fs.writeFileSync(outFile, html, "utf8");
console.log(`Generated ${outFile} (${samples.length} samples, round ${round})`);
