import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { build } from "esbuild";
import { audit, chapters, studies } from "../brand/website-lab/studies.mjs";
import { renderScene, sceneIds } from "../brand/website-lab/scenes.mjs";
import { exportRound, makeRound, readRound, SITE } from "../brand/website-lab/review.mjs";

const root = resolve(import.meta.dirname, "..");
const source = join(root, "brand", "website-lab");
const output = join(root, "out", "website-brand-lab", "index.html");
const text = (file) => readFile(join(source, file), "utf8");
const origin = new URL(SITE).origin;

function checkStudies() {
  assert.equal(studies.length, 20);
  assert.equal(new Set(studies.map(({ id }) => id)).size, 20);
  assert.deepEqual([...sceneIds].sort(), studies.map(({ id }) => id).sort());
  assert.equal(chapters.length, 5);
  for (const { id } of chapters) assert.equal(studies.filter((item) => item.chapter === id).length, 4);
  assert.equal(audit.length, 6);
  for (const study of studies) {
    const { id, frames, cue, hold } = study;
    assert.match(id, /^[a-z0-9-]+$/);
    for (const value of [frames, cue, hold]) assert(Number.isInteger(value), id);
    assert(0 < cue && cue < hold && hold < frames, id);
    assert.equal(new URL(study.source.url).origin, origin, id);
    for (const value of [study.title, study.source.fact, study.move, study.pick, study.use, study.handoff]) {
      assert(typeof value === "string" && value.trim(), id);
    }
    const setup = renderScene(study, 0);
    const settled = renderScene(study, frames - 1);
    assert.notEqual(setup, settled, `${id} must show a decision in motion`);
    for (const frame of [0, cue, hold, frames - 1]) {
      const scene = renderScene(study, frame, { safe: true });
      assert.match(scene, /viewBox="0 0 1080 1920"/, id);
      assert.match(scene, /anshuman3kdka\.in/, id);
      assert(!/(?:NaN|Infinity|undefined)/.test(scene), `${id} f${frame}`);
    }
  }
}

async function embedFonts() {
  const faces = [
    ["Libre Baskerville", "normal", "400 700", "libre-baskerville-latin.woff2"],
    ["Libre Baskerville", "italic", "400", "libre-baskerville-italic-latin.woff2"],
    ["Source Serif 4", "normal", "400 600", "source-serif-4-latin.woff2"],
  ];
  const css = await Promise.all(faces.map(async ([family, style, weight, file]) => {
    const buffer = await readFile(join(source, "fonts", file));
    assert.equal(buffer.toString("ascii", 0, 4), "wOF2", file);
    return `@font-face{font-family:"${family}";font-style:${style};font-weight:${weight};font-display:swap;src:url(data:font/woff2;base64,${buffer.toString("base64")}) format("woff2")}`;
  }));
  const license = await Promise.all(["Libre Baskerville", "Source Serif 4"].map(async (family) => {
    const notice = await text(`fonts/${family.toLowerCase().replaceAll(" ", "-")}-OFL.txt`);
    assert(notice.includes("SIL OPEN FONT LICENSE"), family);
    return { family, notice };
  }));
  return { css: css.join("\n"), license: JSON.stringify(license).replaceAll("<", "\\u003c") };
}

checkStudies();
const [template, styles, fonts, bundle] = await Promise.all([
  text("index.html"), text("lab.css"), embedFonts(),
  build({ entryPoints: [join(source, "lab.mjs")], bundle: true, write: false,
    format: "iife", platform: "browser", target: "es2022", minify: true, charset: "utf8" }),
]);
const js = bundle.outputFiles[0].text.replace(/<\/script/gi, "<\\/script");
const revision = createHash("sha256").update(JSON.stringify([template, styles, fonts, js])).digest("hex").slice(0, 16);
const round = makeRound();
const sample = studies[0].id;
round.decisions[sample] = { rating: "Keep", keepAs: "conditional", note: "Test review round trip" };
assert.deepEqual(readRound(exportRound(round, revision), revision).decisions, round.decisions);
assert.throws(() => readRound(exportRound(round, revision), `${revision}-different`));

const sections = {
  REVISION: revision, FONTS: "embedded", FONT_CSS: fonts.css, LAB_CSS: styles,
  FONT_LICENSES: fonts.license, LAB_JS: js,
};
const found = new Set();
const page = template.replace(/__([A-Z_]+)__/g, (token, key) => {
  assert(Object.hasOwn(sections, key) && !found.has(key), `Unexpected template token ${token}`);
  found.add(key);
  return sections[key];
});
assert.equal(found.size, Object.keys(sections).length, "Missing lab template token");
await mkdir(dirname(output), { recursive: true });
await writeFile(output, page);
console.log(`Archive in Motion: ${studies.length} studies · ${revision} · ${Math.round(Buffer.byteLength(page) / 1024)} KiB\n${output}`);
