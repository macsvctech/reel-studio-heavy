// Original scene sketches. The same integer frame always produces the same image.
// All coordinates are at 1080×1920. Essential content stays in the 4:5 crop.
const c = {
  bg: "#0d1f17", soft: "#16241d", forest: "#163a2a", surface: "#1a2a22",
  raised: "#20352a", ink: "#f4f1e1", gold: "#d3b277", sage: "#7a9684",
  warm: "#e8a365", muted: "#c7cbbc", rule: "#7a968455",
};
const clamp = (n) => Math.max(0, Math.min(1, n));
const mix = (a, b, p) => a + (b - a) * p;
const slide = (f, start, length) => 1 - (1 - clamp((f - start) / length)) ** 3;
const smooth = (p) => clamp(p) ** 2 * (3 - 2 * clamp(p));
const n = (num) => Number(num.toFixed(3));
const esc = (s) => String(s).replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
const colorMix = (a, b, p) => `#${[1, 3, 5].map((at) => Math.round(mix(parseInt(a.slice(at, at + 2), 16), parseInt(b.slice(at, at + 2), 16), p)).toString(16).padStart(2, "0")).join("")}`;

function text(x, y, words, size, { face = "display", fill = c.ink, italic = false, weight = face === "display" ? 700 : 400, tracking = face === "display" ? -size * .039 : 0, anchor = "start" } = {}) {
  const content = Array.isArray(words) ? words.map(([word, color, isItalic]) =>
    `<tspan${color ? ` fill="${color}"` : ""}${isItalic ? ' font-style="italic" font-weight="400"' : ""}>${esc(word)}</tspan>`).join("") : esc(words);
  return `<text x="${n(x)}" y="${n(y)}" class="${face}" fill="${fill}" font-size="${size}" font-style="${italic ? "italic" : "normal"}" font-weight="${weight}" letter-spacing="${n(tracking)}" text-anchor="${anchor}" xml:space="preserve">${content}</text>`;
}
const body = (x, y, s, size = 49, fill = c.muted) => text(x, y, s, size, { face: "body", fill });
const note = (x, y, s, fill = c.muted, size = 25, anchor = "start") => text(x, y, s, size, { face: "label", fill, tracking: 3.3, weight: 600, anchor });
const line = (x, y, end, fill = c.rule, width = 2) => `<path d="M${n(x)} ${n(y)}H${n(end)}" stroke="${fill}" stroke-width="${width}"/>`;
const vertical = (x, y, end, fill = c.rule, width = 2) => `<path d="M${n(x)} ${n(y)}V${n(end)}" stroke="${fill}" stroke-width="${width}"/>`;
const rect = (x, y, w, h, fill, outline = "none", rx = 0) => `<rect x="${n(x)}" y="${n(y)}" width="${n(w)}" height="${n(h)}" rx="${rx}" fill="${fill}" stroke="${outline}" stroke-width="2"/>`;
const dot = (x, y, r, fill, outline = "none") => `<circle cx="${n(x)}" cy="${n(y)}" r="${r}" fill="${fill}" stroke="${outline}" stroke-width="2"/>`;
const group = (s, { x = 0, y = 0, opacity = 1, scale = 1 } = {}) => `<g opacity="${n(opacity)}" transform="translate(${n(x)} ${n(y)}) scale(${n(scale)})">${s}</g>`;
const headline = (x, y, rows, size, leading = size * 1.12, opts) => rows.map((s, i) => text(x, y + i * leading, s, size, opts)).join("");
const storyLabel = (x, y, s) => note(x, y, s, c.gold);
const folio = (left, right, x = 112, y = 1507) => `${line(x, y, 968)}${note(x, y + 48, left)}${note(968, y + 48, right, c.muted, 23, "end")}`;

function ground(mode, fx = 0) {
  const isDesk = mode === "desk";
  return `<defs>
    <linearGradient id="g-paper" x2=".8" y2="1" gradientUnits="objectBoundingBox"><stop stop-color="${c.ink}"/><stop offset="1" stop-color="#d8d6c3"/></linearGradient>
    <linearGradient id="g-room" x1="0" x2=".83" y1=".16" y2="1"><stop stop-color="${isDesk ? c.raised : mode === "shelf" ? c.soft : c.bg}"/><stop offset=".67" stop-color="${c.bg}"/><stop offset="1" stop-color="${c.soft}"/></linearGradient>
    <linearGradient id="g-edge" x2="0" y2="1"><stop stop-color="${c.sage}" stop-opacity=".44"/><stop offset=".64" stop-color="${c.sage}" stop-opacity=".06"/><stop offset="1" stop-color="${c.bg}" stop-opacity=".85"/></linearGradient>
    <radialGradient id="g-forest"><stop stop-color="${c.forest}" stop-opacity=".97"/><stop offset="1" stop-color="${c.forest}" stop-opacity="0"/></radialGradient>
    <radialGradient id="g-gold"><stop stop-color="${c.gold}" stop-opacity=".49"/><stop offset="1" stop-color="${c.gold}" stop-opacity="0"/></radialGradient>
    <pattern id="g-fibers" width="13" height="17" patternUnits="userSpaceOnUse"><path d="M2 5h1m7 8h1m-6 3h1" stroke="${c.ink}" stroke-opacity=".10" stroke-width=".65"/></pattern>
  </defs>
  ${rect(0, 0, 1080, 1920, "url(#g-room)")}
  <ellipse cx="${n((isDesk ? 235 : 760) + fx)}" cy="${n(775 + fx / 2)}" rx="${isDesk ? 740 : 960}" ry="1020" fill="url(#g-forest)" opacity="${mode === "room" ? .24 : .41}"/>
  ${rect(0, 0, 1080, 1920, "url(#g-fibers)")}`;
}

function watermark() {
  return `<g aria-hidden="true" style="pointer-events:none">
    <rect x="757" y="298" width="237" height="45" rx="22.5" fill="#0d1f17" fill-opacity=".62" stroke="#d3b277" stroke-opacity=".48"/>
    <text x="875.5" y="327" class="mark" text-anchor="middle" font-size="20" font-weight="600" letter-spacing="1.2" fill="${c.ink}" opacity=".78">anshuman3kdka.in</text>
    <text x="540" y="879" class="mark" text-anchor="middle" font-size="42" font-weight="600" letter-spacing="5.88" fill="${c.ink}" opacity=".22" transform="rotate(-16 540 879)">anshuman3kdka.in</text>
  </g>`;
}

function safeGuide() {
  return `<g aria-hidden="true" pointer-events="none">
    ${rect(0, 0, 1080, 285, "#0d1f17b8")}${rect(0, 1635, 1080, 285, "#0d1f17b8")}
    <path d="M0 285H1080M0 1635H1080" stroke="${c.gold}" stroke-width="4" stroke-dasharray="14 8"/>
    ${note(112, 253, "4:5 CROP · TOP", c.gold, 30)}${note(112, 1686, "4:5 CROP · BOTTOM", c.gold, 30)}
  </g>`;
}

// Transitions live here rather than in CSS so seeking, replay and snapshots agree.
const scenes = {
  "one-word-of-gold": (f, t) => {
    const p = slide(f, t.cue, 21);
    return `${storyLabel(112, 615, "THE INVITATION")}
      ${headline(106, 760, ["Words that", "question."], 109, 117)}
      ${text(106, 1103, "Stories that", 100)}
      ${text(106, 1220, "stay.", 116, { fill: colorMix(c.ink, c.gold, p), italic: p > .18 })}
      ${line(112, 1281, mix(113, 404, p), c.gold, 3)}${folio("ANSHUMAN'S ARCHIVE", "INVITATION")}`;
  },
  "one-door": (f, t) => {
    const p = slide(f, t.cue, 26);
    const rows = [["01", "Read an essay", "ESSAYS"], ["02", "Browse the work", "CREATIVE"], ["03", "Take a chance", "ARCHIVE"]];
    return `${storyLabel(112, 507, "THREE WAYS IN")}${headline(108, 628, ["Choose a door,", "not a menu."], 83, 96)}
      ${rows.map(([num, label, route], i) => {
        const y = 824 + i * 171;
        const selected = i === 0;
        const x = selected ? mix(168, 111, p) : 168;
        return group(`${line(x, y, 963, selected ? colorMix(c.rule.slice(0, 7), c.gold, p) : c.rule)}
          ${note(x, y + 54, num, selected ? c.gold : c.sage)}${text(x + 94, y + 91, label, 57)}
          ${note(962, y + 48, route, c.muted, 22, "end")}`, { opacity: selected ? 1 : 1 - .66 * p, x: selected ? 0 : 17 * p });
      }).join("")}${folio("THREE ROUTES", "ONE CHOICE")}`;
  },
  "chance-as-punctuation": (f, t) => {
    const p = slide(f, t.cue, 21);
    const angle = mix(-2.72, .36, p);
    const x = 785;
    const y = 1220;
    return `${storyLabel(112, 566, "A WAY INTO THE ARCHIVE")}
      ${headline(106, 734, ["Don’t choose.", "Let the archive", [["choose.", c.gold, true]]], 95, 116)}
      ${line(112, y, 610)}${note(112, y + 53, "AN UNEXPECTED ENTRY")}
      <g opacity="${n(mix(.24, .88, p))}">${dot(x, y, 116, "none", c.rule)}${dot(x, y, 87, "none", c.gold)}
      <path d="M${x - 40} ${y}h80m-40 -40v80" stroke="${c.sage}" stroke-width="2"/>
      <path d="M${x} ${y - 54}l50 54-50 54-50 -54Z" fill="none" stroke="${c.gold}" stroke-width="2"/></g>
      ${dot(x + 116 * Math.cos(angle), y + 116 * Math.sin(angle), 11, c.gold)}${folio("ARCHIVE", "CHANCE")}`;
  },
  "threshold-to-page": (f, t) => {
    const p = slide(f, t.cue, 23);
    const q = slide(f, t.cue + 7, 24);
    const header = slide(f, t.cue + 14, 15);
    return `${storyLabel(112, 534, "FROM THE ARCHIVE")}
      ${group(headline(0, 0, ["Words that", "question."], 112, 124), { x: 106, y: mix(788, 596, p), scale: mix(1, .34, p), opacity: 1 - header })}
      ${group(`${text(112, 602, "Words that question.", 39, { italic: true, weight: 400 })}${line(112, 644, 968)}`, { opacity: header })}
      ${group(`${headline(108, 827, ["Archaeological", "Site Report"], 84, 100)}${body(112, 1039, "Excavation #2005 CB", 48)}
        ${storyLabel(112, 1229, "I. SITE OVERVIEW")}${body(112, 1301, "We have uncovered a mass grave.", 42)}`, { y: 47 * (1 - q), opacity: q })}
      ${folio("READING ROOM", "01 · SITE OVERVIEW")}`;
  },
  "quiet-count": (f, t) => {
    const p = slide(f, t.cue, 23);
    return `${storyLabel(112, 577, "ESSAYS")}${line(112, 650, 969)}
      ${rect(111, 744, 143, 420, c.bg, c.rule, 12)}${line(125, 1146, 240, c.sage, 1)}
      ${text(181, 918, "01", 54, { weight: 400, fill: c.sage, anchor: "middle" })}${note(182, 981, "INDEX", c.muted, 21, "middle")}
      ${group(`${headline(303, 868, ["Archaeological", "Site Report"], 65, 82)}${body(306, 1070, "Excavation #2005 CB", 44)}`, { y: 26 * (1 - p), opacity: mix(.38, 1, p) })}
      ${line(306, 1158, mix(341, 967, p), c.rule)}${folio("COLLECTION", "FIRST ENTRY")}`;
  },
  "three-spines": (f, t) => {
    const entries = [["01", "PROSE", "A Letter to You"], ["02", "POETRY", "Merchants of Lush II"], ["03", "ESSAY", "Archaeological Site Report"]];
    return `${storyLabel(112, 512, "THREE WORKS")}${text(108, 652, "On the shelf.", 96)}${line(112, 740, 968)}
      ${entries.map(([num, type, title], i) => {
        const p = slide(f, t.cue + 16 * i, 12);
        const y = 780 + i * 182;
        return `${line(112, y + 141, 968)}${group(`${note(113, y + 43, num, c.gold)}${note(202, y + 43, type)}
          ${text(199, y + 112, title, 53)}`, { x: 27 * (1 - p), opacity: p })}`;
      }).join("")}${folio("COLLECTION", "ONE READING GRID")}`;
  },
  "index-to-excerpt": (f, t) => {
    const p = slide(f, t.cue, 21);
    const q = slide(f, t.cue + 7, 20);
    return `${storyLabel(112, 534, "PROSE · RED PEN EDIT")}
      ${group(headline(0, 0, ["A Letter", "to You"], 117, 117), { x: 108, y: mix(789, 630, p), scale: mix(1, .4, p), opacity: 1 - p })}
      ${group(`${text(112, 628, "A Letter to You (Red Pen Edit)", 44, { weight: 400 })}${line(112, 664, 970)}`, { opacity: p })}
      ${group(`${headline(111, 871, ["In the dream, we", "were in a school."], 86, 115)}${body(113, 1194, "It was ours, but it wasn’t.", 54)}`, { y: 32 * (1 - q), opacity: q })}
      ${folio("READING ROOM", "OPENING SENTENCES")}`;
  },
  "shared-baseline": (f, t) => {
    const shelf = [["ESSAYS", ["Archaeological", "Site Report"], "EXCAVATION #2005 CB"], ["CREATIVE", ["A Letter to You"], "RED PEN EDIT"], ["CERTIFICATES", ["Google"], "ISSUER HEADING"]];
    const start = [0, t.cue, t.cue + 24];
    const current = f >= start[2] ? 2 : f >= start[1] ? 1 : 0;
    const p = current ? slide(f, start[current], 14) : 1;
    const entry = ([type, rows, meta]) => `${storyLabel(112, 840, type)}${headline(112, 980, rows, 79, 92)}${note(112, 1200, meta)}`;
    return `${storyLabel(112, 549, "SAME READING GRID")}${text(108, 680, "Archive index.", 94)}
      ${line(112, 754, 968, c.gold)}${line(112, 1255, 968)}
      ${p < 1 ? group(entry(shelf[current - 1]), { y: -29 * p, opacity: 1 - p }) : ""}
      ${group(entry(shelf[current]), { y: 32 * (1 - p), opacity: p })}${folio("THE SHELF STAYS", `0${current + 1} / 03`)}`;
  },
  "margin-takes-over": (f, t) => {
    const p = slide(f, t.cue, 22);
    const q = slide(f, t.cue + 8, 22);
    return `${storyLabel(112, 500, "I. SITE OVERVIEW")}
      ${group(headline(0, 0, ["We have uncovered", "a mass grave."], 82, 103), { x: 110, y: mix(838, 611, p), scale: mix(1, .47, p), opacity: mix(1, .71, p) })}
      ${group(`${line(113, 705, 968)}${text(108, 938, "Not of bodies,", 96)}
        ${text(108, 1071, [["but of "], ["creativity.", c.gold, true]], 88)}`, { y: 33 * (1 - q), opacity: q })}
      ${folio("ARCHAEOLOGICAL SITE REPORT", "THE TURN")}`;
  },
  "red-pen": (f, t) => {
    const p = slide(f, t.cue, 18);
    const q = slide(f, t.cue + 3, 22);
    return `${storyLabel(112, 593, "A LETTER TO YOU")}${note(112, 645, "RED PEN EDIT")}
      ${text(111, 870, "It was ours,", 103)}
      ${line(113, 952, 967)}${vertical(118, 986, mix(986, 1126, p), c.warm, 4)}
      ${group(text(158, 1073, "but it wasn’t.", 97, { italic: true, weight: 400, fill: c.gold }), { x: 22 * (1 - q), opacity: q })}
      ${folio("PROSE", "THE CORRECTION")}`;
  },
  "line-break": (f, t) => {
    return `${storyLabel(112, 634, "MERCHANTS OF LUSH II")}
      ${text(112, 861, "We’ll wake on dewy grass,", 65, { weight: 400 })}
      ${f >= t.cue ? text(112, 1013, "And forget how we fell,", 65, { weight: 400 }) : ""}
      ${folio("POETRY", "TWO OPENING LINES")}`;
  },
  "section-spine": (f, t) => {
    const p = slide(f, t.cue, 24);
    const first = `${storyLabel(249, 721, "I. SITE OVERVIEW")}${headline(246, 902, ["We have", "uncovered", "a mass grave."], 66, 79)}`;
    const second = `${storyLabel(249, 721, "II. THE TURN")}${headline(246, 902, ["Not of bodies,", "but of creativity."], 66, 79)}`;
    return `${storyLabel(112, 557, "THE READING ROOM")}${vertical(210, 655, 1314, c.gold)}
      ${note(112, 725, f < t.cue + 10 ? "01" : "02", c.muted, 29)}${line(249, 772, 969)}
      ${p < 1 ? group(first, { opacity: 1 - p, y: -39 * p }) : ""}
      ${p > 0 ? group(second, { opacity: p, y: 39 * (1 - p) }) : ""}${folio("SECTION BREAK", "SAME COLUMN")}`;
  },
  "one-pinned-proof": (f, t) => {
    const p = slide(f, t.cue, 31);
    return `${storyLabel(112, 548, "ACHIEVEMENTS · CREATIVE WRITING")}${text(110, 657, "A marked entry.", 78)}
      ${vertical(149, 765, 1345, c.rule, 4)}${[820, 918, 1283, 1343].map((y, i) => dot(149, y, i === 1 ? 12 : 6, i === 1 ? c.gold : c.sage)).join("")}
      ${line(162, 918, mix(163, 224, p), c.gold)}
      <defs><clipPath id="pin-open">${rect(211, 768, mix(0, 759, p), 480, "#fff")}</clipPath></defs>
      <g clip-path="url(#pin-open)">${rect(215, 772, 753, 464, c.surface, c.rule, 12)}
        ${storyLabel(259, 850, "TABULA RASA")}${text(252, 973, "1st Place", 100)}
        ${body(258, 1052, "Storywriting competition", 48)}${line(258, 1113, 918)}${note(258, 1172, "HANSRAJ COLLEGE")}</g>
      ${folio("PINNED PROOF", "INSTITUTION ATTACHED")}`;
  },
  "portrait-with-breath": (f, t) => {
    const p = slide(f, t.cue, 30);
    return `${storyLabel(112, 559, "ABOUT · THE DESK")}
      ${rect(534, 679, 436, 658, c.bg, c.rule, 27)}${rect(557, 702, 391, 611, "url(#g-room)", c.rule, 18)}
      <ellipse cx="772" cy="971" rx="218" ry="279" fill="url(#g-forest)"/>
      ${group(`${text(0, 0, "Student writer,", 62)}${body(3, 85, "archive-builder,", 56)}
        ${body(3, 148, "and occasional", 56)}${body(3, 211, "vibe-coder.", 56, c.gold)}`, { x: mix(398, 111, p), y: 963 })}
      <path d="M562 1299v-29c0-91 74-175 157-191c-49-25-80-78-80-141c0-82 52-151 119-151c68 0 122 69 122 151c0 63-31 116-82 141c72 16 134 73 149 148v72Z" fill="${c.raised}" stroke="url(#g-edge)" stroke-width="4"/>
      ${note(752, 1397, "SUBJECT DIAGRAM", c.muted, 22, "middle")}${folio("HUMAN CONTEXT", "LEAVE THE FACE CLEAR")}`;
  },
  "desk-light": (f, t) => {
    const p = slide(f, t.cue, 34);
    return `${storyLabel(112, 539, "THE DESK · STUDY OF SURFACES")}${headline(111, 655, ["Light tells you", "what’s nearer."], 76, 88)}
      <defs><clipPath id="desk-well"><path d="M151 925L790 878l153 254-661 138Z"/></clipPath></defs>
      <path d="M121 918L804 855l175 301-714 157Z" fill="${c.raised}" stroke="${c.rule}" stroke-width="3"/>
      <path d="M151 925L790 878l153 254-661 138Z" fill="${c.bg}" stroke="url(#g-edge)" stroke-width="5"/>
      <g clip-path="url(#desk-well)"><ellipse cx="${n(mix(330, 669, p))}" cy="${n(mix(910, 1093, p))}" rx="370" ry="166" transform="rotate(-13 515 1050)" fill="url(#g-gold)" opacity="${n(mix(.35, .92, p))}"/></g>
      <path d="M327 1053l374-61 66 86-375 87Z" fill="${c.surface}" stroke="${colorMix(c.sage, c.gold, p * .61)}" stroke-width="3"/>
      <path d="M392 1165l375-87v14l-367 90Z" fill="${c.bg}"/>
      ${folio("LIGHT, NOT A FILTER", "FRONT / RECESS")}`;
  },
  "leave-the-note": (f, t) => {
    const p = slide(f, t.cue, 28);
    return `${storyLabel(112, 550, "CONTACT · THE DESK")}${line(112, 1294, 969)}
      <g transform="translate(${n(mix(18, 0, p))} ${n(mix(-17, 0, p))}) rotate(${n(mix(-3.4, 0, p))} 537 1261)">
        ${rect(131, 716, 838, 579, "#0d1f1780", "none", 12)}${rect(112, 695, 837, 577, "url(#g-paper)", "none", 12)}
        ${note(170, 789, "A NOTE ON THE DESK", c.forest, 24)}
        ${headline(168, 944, ["Send the note.", "I’ll find it", "on the desk."], 83, 93, { fill: c.bg })}
        ${line(172, 1181, 878, "#163a2a55")}
      </g>${folio("CONTACT", "NO SALES LINE")}`;
  },
  "question-to-match": (f, t) => {
    const p = slide(f, t.cue, 12);
    return `${storyLabel(112, 632, "LOOKUP")}${line(112, 699, 968)}
      ${note(112, 788, f < t.cue + 3 ? "QUESTION" : "MATCH", f < t.cue + 3 ? c.muted : c.gold)}
      ${p < 1 ? group(headline(110, 939, ["What can", "I read here?"], 94, 106), { y: -18 * p, opacity: 1 - p }) : ""}
      ${group(headline(110, 939, ["Essays, prose,", "and poetry."], 93, 106), { y: 20 * (1 - p), opacity: p })}
      ${line(112, 1154, 968)}${folio("A DIRECT ANSWER", "NO SEARCH SIMULATION")}`;
  },
  "one-record": (f, t) => {
    const p = slide(f, t.cue, 24);
    const q = slide(f, t.cue + 4, 23);
    return `${storyLabel(112, 524, "RÉSUMÉ · RECORD")}
      ${group(text(0, 0, "Anshuman", 108), { x: 112, y: mix(814, 629, p), scale: mix(1, .51, p) })}
      ${line(112, 689, 968)}
      ${group(`${storyLabel(112, 789, "EDUCATION")}${headline(110, 918, ["Sri Venkateswara", "College"], 72, 85)}
        ${body(112, 1089, "University of Delhi", 51)}${line(112, 1152, 968)}
        ${body(112, 1233, "Bachelor of Commerce (B.Com Hons)", 43)}${note(112, 1303, "2025 – PRESENT")}`, { y: 26 * (1 - q), opacity: q })}
      ${folio("RECORD", "FACTS FIRST")}`;
  },
  "ink-over-atmosphere": (f, t) => {
    const travel = smooth(f / (t.cue + 15));
    return `<ellipse cx="${n(mix(891, 554, travel))}" cy="${n(mix(845, 998, travel))}" rx="914" ry="640" fill="url(#g-forest)" opacity=".72"/>
      <ellipse cx="${n(mix(43, 314, travel))}" cy="${n(mix(1450, 1318, travel))}" rx="704" ry="457" fill="url(#g-forest)" opacity=".40"/>
      ${storyLabel(112, 614, "THE READING PLANE")}${headline(108, 843, ["Keep the text.", "Let the room", "move."], 89, 108)}
      ${body(113, 1240, "Atmosphere belongs behind the line.", 43)}${folio("FOREST DRIFT", "INK FIRST")}`;
  },
  "soft-return": (f, t) => {
    const turned = f >= t.cue;
    return `${storyLabel(112, 625, "A PROJECT IN THE ARCHIVE")}
      ${headline(108, 828, turned ? ["The site", [["did "], ["not", c.gold, true], [" change."]]] : ["The agent", "made changes."], 101, 121)}
      ${line(112, 1127, turned ? mix(806, 394, slide(f, t.cue, 21)) : 806)}
      ${folio("PROJECT NOTE", "BACK TO THE ARCHIVE")}`;
  },
};

export const sceneIds = Object.keys(scenes);

export function renderScene(study, frame, { safe = false } = {}) {
  const f = Math.max(0, Math.min(study.frames - 1, Math.round(frame)));
  if (!Object.hasOwn(scenes, study.id)) throw new Error(`No motion sketch for ${study.id}`);
  return `<svg class="motion-frame" viewBox="0 0 1080 1920" aria-hidden="true" xmlns="http://www.w3.org/2000/svg">${ground(study.chapter)}${scenes[study.id](f, study)}${watermark()}${safe ? safeGuide() : ""}</svg>`;
}
