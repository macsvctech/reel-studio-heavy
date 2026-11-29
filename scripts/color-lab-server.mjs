#!/usr/bin/env node
/**
 * Localhost FFmpeg-backed Color Lab Server.
 * Extracts representative video frames, serves the Easy + Pro WebGL2 Color Lab UI,
 * auto-balances lighting, renders 3s Before/After MP4 motion checks, verifies exact
 * pixel parity via FFmpeg, and saves locked grade presets (grade.json + grade.cube
 * + preview-sheet.png) for agent handoff.
 *
 * Usage:
 *   node scripts/color-lab-server.mjs [port=4175] [--video path/to/video.mp4] [--frames 4] [--client slug] [--target path/grade.json]
 */
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { spawnSync, execFile } from "node:child_process";
import { promisify } from "node:util";
import {
  createDefaultGrade,
  mergeWithDefault,
  parseCubeLut,
  generateCubeLut,
  compileExactFfmpegFilter,
  compileParametricFfmpegFilter,
  computeAutoBalancePatch,
  GRADE_PRESETS,
} from "./color-lab/color-math.mjs";

const execFileAsync = promisify(execFile);

const argv = process.argv.slice(2);
let PORT = 4175;
let cliVideo = "";
let cliFrames = 4;
let cliClient = "";
let cliTarget = "";

for (let i = 0; i < argv.length; i++) {
  const a = argv[i];
  if (a === "--port" && argv[i + 1]) PORT = Number(argv[++i]);
  else if (a === "--video" && argv[i + 1]) cliVideo = argv[++i];
  else if (a === "--frames" && argv[i + 1]) cliFrames = Math.max(2, Math.min(6, Number(argv[++i]) || 4));
  else if (a === "--client" && argv[i + 1]) cliClient = argv[++i];
  else if (a === "--target" && argv[i + 1]) cliTarget = argv[++i];
  else if (/^\d+$/.test(a) && i === 0) PORT = Number(a);
}

const WORKSPACE = process.cwd();
const UI_DIR = path.resolve(WORKSPACE, "scripts", "color-lab");
const OUT_ROOT = path.resolve(WORKSPACE, process.env.REEL_COLOR_LAB_OUT || "out/color-lab");
const FRAMES_DIR = path.join(OUT_ROOT, "frames");
const VERIFIED_DIR = path.join(OUT_ROOT, "verified");
const LUTS_DIR = path.join(OUT_ROOT, "luts");
const SESSION_FILE = path.join(OUT_ROOT, "session.json");

fs.mkdirSync(FRAMES_DIR, { recursive: true });
fs.mkdirSync(VERIFIED_DIR, { recursive: true });
fs.mkdirSync(LUTS_DIR, { recursive: true });

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".mjs": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".mp4": "video/mp4",
  ".mov": "video/quicktime",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".svg": "image/svg+xml",
  ".cube": "text/plain; charset=utf-8",
};

const toPosix = (p) => p.replace(/\\/g, "/");
const relFromRoot = (absPath) => toPosix(path.relative(WORKSPACE, absPath));
const cleanInputPath = (raw) => String(raw || "").trim().replace(/^["']|["']$/g, "");

function sanitizeSlug(s) {
  return String(s || "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function readJsonSafe(file) {
  try {
    if (fs.existsSync(file)) return JSON.parse(fs.readFileSync(file, "utf8"));
  } catch {
    // ignore
  }
  return null;
}

function writeJson(file, data) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify(data, null, 2), "utf8");
}

function readDraftSession() {
  return (
    readJsonSafe(SESSION_FILE) || {
      uiMode: "easy",
      snapshots: { A: null, B: null, C: null },
      draftGrade: null,
      notes: "",
    }
  );
}

function readBody(req, maxBytes = 25 * 1024 * 1024) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let total = 0;
    req.on("data", (c) => {
      total += c.length;
      if (total > maxBytes) {
        reject(new Error("Request body too large"));
        req.destroy();
        return;
      }
      chunks.push(c);
    });
    req.on("end", () => {
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString("utf8") || "{}"));
      } catch (err) {
        reject(err);
      }
    });
    req.on("error", reject);
  });
}

function discoverVideos() {
  const roots = [
    { dir: "public/recordings", group: "Recordings" },
    { dir: "public/screen-recordings", group: "Screen Recordings" },
    { dir: "references", group: "References" },
    { dir: "out/studio", group: "Studio Renders" },
    { dir: "out/brand-lab", group: "Brand Lab" },
  ];
  const exts = new Set([".mp4", ".mov", ".mkv", ".webm", ".m4v"]);
  const results = [];

  for (const r of roots) {
    const absDir = path.resolve(WORKSPACE, r.dir);
    if (!fs.existsSync(absDir)) continue;
    const walk = (dir, depth = 0) => {
      if (depth > 2) return;
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) {
          walk(full, depth + 1);
        } else if (exts.has(path.extname(entry.name).toLowerCase())) {
          const stat = fs.statSync(full);
          results.push({
            path: relFromRoot(full),
            label: `${r.group}: ${entry.name}`,
            group: r.group,
            sizeMb: Number((stat.size / (1024 * 1024)).toFixed(1)),
          });
        }
      }
    };
    walk(absDir);
  }
  return results;
}

function discoverLuts() {
  const dirs = ["brand/luts", "brand/luts/film-stocks", "luts", "out/color-lab/luts"];
  const manifest = readJsonSafe(path.resolve(WORKSPACE, "brand", "luts", "manifest.json"));
  const metaByPath = new Map(
    (manifest?.luts || []).map((item) => [toPosix(item.path || ""), item])
  );
  const seen = new Set();
  const luts = [];
  for (const d of dirs) {
    const abs = path.resolve(WORKSPACE, d);
    if (!fs.existsSync(abs)) continue;
    for (const entry of fs.readdirSync(abs, { withFileTypes: true })) {
      if (entry.isFile() && entry.name.toLowerCase().endsWith(".cube")) {
        const rel = relFromRoot(path.join(abs, entry.name));
        if (seen.has(rel)) continue;
        seen.add(rel);
        const meta = metaByPath.get(rel);
        luts.push({
          name: meta?.name || entry.name.replace(/\.cube$/i, ""),
          path: rel,
          description: meta?.description || "",
        });
      }
    }
  }
  return luts;
}

function discoverClients() {
  const clientsRoot = path.resolve(WORKSPACE, "brand", "clients");
  const clients = [];
  if (fs.existsSync(clientsRoot)) {
    for (const entry of fs.readdirSync(clientsRoot, { withFileTypes: true })) {
      if (entry.isDirectory()) {
        const gradePath = path.join(clientsRoot, entry.name, "color-grade.json");
        clients.push({
          slug: entry.name,
          hasGrade: fs.existsSync(gradePath),
          gradePath: relFromRoot(gradePath),
        });
      }
    }
  }
  return clients;
}

function discoverSavedGrades() {
  const candidates = [
    { id: "default", label: "Current Reel (out/color-lab/grade.json)", path: "out/color-lab/grade.json" },
    { id: "personal", label: "Personal Brand (brand/color-grade.json)", path: "brand/color-grade.json" },
  ];
  for (const c of discoverClients()) {
    candidates.push({
      id: `client:${c.slug}`,
      label: `Client: ${c.slug} (${c.gradePath})`,
      path: c.gradePath,
    });
  }
  const outRoot = path.resolve(WORKSPACE, "out");
  if (fs.existsSync(outRoot)) {
    for (const entry of fs.readdirSync(outRoot, { withFileTypes: true })) {
      if (entry.isDirectory() && entry.name !== "color-lab") {
        const gp = path.join(outRoot, entry.name, "grade.json");
        if (fs.existsSync(gp)) {
          candidates.push({
            id: `project:${entry.name}`,
            label: `Project: ${entry.name} (${relFromRoot(gp)})`,
            path: relFromRoot(gp),
          });
        }
      }
    }
  }
  return candidates.map((item) => ({
    ...item,
    exists: fs.existsSync(path.resolve(WORKSPACE, item.path)),
  }));
}

function isHdrColorInfo(info = {}) {
  const trc = String(info.colorTransfer || "").toLowerCase();
  const pri = String(info.colorPrimaries || "").toLowerCase();
  return trc === "arib-std-b67" || trc === "smpte2084" || trc === "bt2020-10" || trc === "bt2020-12" || pri === "bt2020";
}

function buildHdrTonemapPrefix(info = {}, { fullRange = true } = {}) {
  const trc = String(info.colorTransfer || "").toLowerCase();
  const pri = String(info.colorPrimaries || "").toLowerCase();
  const space = String(info.colorSpace || "").toLowerCase();
  const pixFmt = String(info.pixFmt || "").toLowerCase();
  const isRgb = pixFmt.startsWith("rgb") || pixFmt.startsWith("bgr") || pixFmt.startsWith("gbr") || pixFmt.startsWith("rgba");
  const rangeOut = fullRange ? "pc" : "tv";

  if (trc === "arib-std-b67" || trc === "smpte2084") {
    const inHints = [];
    if (!isRgb && (!space || space === "unknown")) inHints.push("min=bt2020nc");
    if (!pri || pri === "unknown") inHints.push("pin=bt2020");
    const firstZ = inHints.length ? `zscale=t=linear:npl=100:${inHints.join(":")}` : "zscale=t=linear:npl=100";
    return `${firstZ},format=gbrpf32le,zscale=p=bt709,tonemap=tonemap=hable:desat=0,zscale=t=bt709:m=bt709:r=${rangeOut}`;
  }
  if (pri === "bt2020" || trc === "bt2020-10" || trc === "bt2020-12") {
    return `zscale=p=bt709:t=bt709:m=bt709:r=${rangeOut}`;
  }
  return "";
}

function buildSdrPngFilter(info = {}, scaleExpr = "scale='min(540,iw)':-2") {
  const tonemap = buildHdrTonemapPrefix(info, { fullRange: true });
  return tonemap ? `${tonemap},${scaleExpr},format=rgb24` : `${scaleExpr},format=rgb24`;
}

const PNG_SIG = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
const STRIP_PNG_CHUNKS = new Set(["cICP", "iCCP", "cHRM", "gAMA"]);

/**
 * Remove color-profile / HDR signaling chunks (cICP, iCCP, cHRM, gAMA) from SDR PNGs
 * so Chromium/WebGL2 treats raw RGB bytes 1:1 as standard sRGB without HDR boost/clipping.
 */
function stripPngColorProfileChunks(filePath) {
  if (!fs.existsSync(filePath)) return;
  const buf = fs.readFileSync(filePath);
  if (buf.length < 8 || !buf.subarray(0, 8).equals(PNG_SIG)) return;
  const parts = [PNG_SIG];
  let pos = 8;
  let stripped = false;
  while (pos + 12 <= buf.length) {
    const len = buf.readUInt32BE(pos);
    const total = 12 + len;
    if (pos + total > buf.length) return;
    const type = buf.subarray(pos + 4, pos + 8).toString("ascii");
    if (STRIP_PNG_CHUNKS.has(type)) {
      stripped = true;
    } else {
      parts.push(buf.subarray(pos, pos + total));
    }
    pos += total;
    if (type === "IEND") break;
  }
  if (stripped) {
    fs.writeFileSync(filePath, Buffer.concat(parts));
  }
}

function probeVideo(videoAbsPath) {
  const res = spawnSync(
    "ffprobe",
    [
      "-v",
      "error",
      "-select_streams",
      "v:0",
      "-show_entries",
      "stream=width,height,r_frame_rate,avg_frame_rate,duration,pix_fmt,color_space,color_transfer,color_primaries,color_range",
      "-show_entries",
      "format=duration",
      "-of",
      "json",
      videoAbsPath,
    ],
    { encoding: "utf8" }
  );
  if (res.status !== 0) {
    throw new Error(`Could not read video with ffprobe: ${res.stderr || "invalid file"}`);
  }
  const info = JSON.parse(res.stdout || "{}");
  const st = info.streams?.[0] || {};
  const fmt = info.format || {};
  const duration = Number(fmt.duration || st.duration || 10);
  const fpsStr = st.avg_frame_rate && st.avg_frame_rate !== "0/0" ? st.avg_frame_rate : st.r_frame_rate || "30/1";
  const [num, den] = fpsStr.split("/").map(Number);
  const fps = den ? num / den : Number(num) || 30;
  const colorTransfer = st.color_transfer || "unknown";
  const colorPrimaries = st.color_primaries || "unknown";
  const colorSpace = st.color_space || "unknown";
  const colorRange = st.color_range || "unknown";
  const pixFmt = st.pix_fmt || "";
  return {
    width: Number(st.width || 1080),
    height: Number(st.height || 1920),
    duration: Number.isFinite(duration) && duration > 0 ? duration : 10,
    fps: Number.isFinite(fps) && fps > 0 ? Number(fps.toFixed(3)) : 30,
    pixFmt,
    colorTransfer,
    colorPrimaries,
    colorSpace,
    colorRange,
    isHdr: isHdrColorInfo({ colorTransfer, colorPrimaries }),
  };
}

function clearDirPngs(dir) {
  if (!fs.existsSync(dir)) return;
  for (const f of fs.readdirSync(dir)) {
    if (f.endsWith(".png")) fs.unlinkSync(path.join(dir, f));
  }
}

function formatTimecode(sec) {
  const m = Math.floor(sec / 60);
  const s = sec - m * 60;
  return `${String(m).padStart(2, "0")}:${s.toFixed(2).padStart(5, "0")}`;
}

async function extractSingleFrame(videoAbsPath, slotIndex, timestampSec, fps, colorInfo = null) {
  const outFile = path.join(FRAMES_DIR, `slot-${slotIndex}.png`);
  const clamped = Math.max(0, timestampSec);
  const vf = buildSdrPngFilter(colorInfo || {});
  try {
    await execFileAsync("ffmpeg", [
      "-v",
      "error",
      "-y",
      "-ss",
      clamped.toFixed(3),
      "-i",
      videoAbsPath,
      "-frames:v",
      "1",
      "-vf",
      vf,
      outFile,
    ]);
  } catch (err) {
    if (!colorInfo?.isHdr) throw err;
    await execFileAsync("ffmpeg", [
      "-v",
      "error",
      "-y",
      "-ss",
      clamped.toFixed(3),
      "-i",
      videoAbsPath,
      "-frames:v",
      "1",
      "-vf",
      "scale='min(540,iw)':-2,format=rgb24",
      outFile,
    ]);
  }
  stripPngColorProfileChunks(outFile);
  const stamp = Date.now();
  return {
    index: slotIndex,
    label: `Frame ${slotIndex + 1}`,
    timestampSec: Number(clamped.toFixed(3)),
    timecode: formatTimecode(clamped),
    frameNum: Math.round(clamped * fps),
    url: `/frames/slot-${slotIndex}.png?v=${stamp}`,
  };
}

async function extractVideoFrames(videoInputPath, count = 4) {
  const cleaned = cleanInputPath(videoInputPath);
  const abs = path.isAbsolute(cleaned) ? cleaned : path.resolve(WORKSPACE, cleaned);
  if (!fs.existsSync(abs)) {
    throw new Error(`File not found: ${cleaned}`);
  }
  const ext = path.extname(abs).toLowerCase();
  if ([".png", ".jpg", ".jpeg", ".webp", ".bmp", ".avif", ".heic", ".tif", ".tiff"].includes(ext)) {
    clearDirPngs(FRAMES_DIR);
    clearDirPngs(VERIFIED_DIR);
    let imgMeta = {};
    try {
      imgMeta = probeVideo(abs);
    } catch {
      imgMeta = {};
    }
    const outFile = path.join(FRAMES_DIR, "slot-0.png");
    const vf = buildSdrPngFilter(imgMeta);
    try {
      await execFileAsync("ffmpeg", ["-v", "error", "-y", "-i", abs, "-vf", vf, outFile]);
    } catch (err) {
      if (!imgMeta.isHdr) throw err;
      await execFileAsync("ffmpeg", ["-v", "error", "-y", "-i", abs, "-vf", "scale='min(540,iw)':-2,format=rgb24", outFile]);
    }
    stripPngColorProfileChunks(outFile);
    let outMeta = { width: 540, height: 960 };
    try {
      outMeta = probeVideo(outFile);
    } catch {
      // keep fallback
    }
    session = {
      mode: "image",
      sourceVideo: relFromRoot(abs).startsWith("..") ? abs : relFromRoot(abs),
      absVideoPath: abs,
      duration: 0,
      fps: 30,
      width: outMeta.width || 540,
      height: outMeta.height || 960,
      isHdr: Boolean(imgMeta.isHdr),
      sourceColor: {
        transfer: imgMeta.colorTransfer || "unknown",
        primaries: imgMeta.colorPrimaries || "unknown",
        space: imgMeta.colorSpace || "unknown",
        range: imgMeta.colorRange || "unknown",
      },
      frames: [
        {
          index: 0,
          label: path.basename(abs),
          timestampSec: 0,
          timecode: "STILL",
          frameNum: 0,
          url: `/frames/slot-0.png?v=${Date.now()}`,
        },
      ],
    };
    return session;
  }

  const meta = probeVideo(abs);
  clearDirPngs(FRAMES_DIR);
  clearDirPngs(VERIFIED_DIR);

  const fractions =
    count === 2
      ? [0.22, 0.72]
      : count === 3
        ? [0.14, 0.5, 0.84]
        : count === 6
          ? [0.08, 0.24, 0.42, 0.6, 0.78, 0.92]
          : [0.1, 0.35, 0.62, 0.86];

  const frames = await Promise.all(
    fractions.map((f, idx) =>
      extractSingleFrame(abs, idx, Math.min(Math.max(0.05, meta.duration * f), Math.max(0.05, meta.duration - 0.15)), meta.fps, meta)
    )
  );

  session = {
    mode: "video",
    sourceVideo: relFromRoot(abs).startsWith("..") ? abs : relFromRoot(abs),
    absVideoPath: abs,
    duration: meta.duration,
    fps: meta.fps,
    width: meta.width,
    height: meta.height,
    isHdr: meta.isHdr,
    sourceColor: {
      transfer: meta.colorTransfer,
      primaries: meta.colorPrimaries,
      space: meta.colorSpace,
      range: meta.colorRange,
      pixFmt: meta.pixFmt,
    },
    frames,
  };
  return session;
}

async function generateCalibrationSession() {
  clearDirPngs(FRAMES_DIR);
  clearDirPngs(VERIFIED_DIR);

  const jobs = [
    {
      index: 0,
      label: "Skin & Studio Key",
      filter:
        "color=c=0x1e2226:s=540x960:d=0.1," +
        "geq=r='clip(16 + 195*(1-Y/H)*0.65 + if(between(X,90,450)*between(Y,180,580), 85 - 0.18*hypot(X-270,Y-360), 0), 0, 255)':" +
        "g='clip(18 + 150*(1-Y/H)*0.60 + if(between(X,90,450)*between(Y,180,580), 42 - 0.14*hypot(X-270,Y-360), 0), 0, 255)':" +
        "b='clip(22 + 125*(1-Y/H)*0.55 + if(between(X,90,450)*between(Y,180,580), 20 - 0.11*hypot(X-270,Y-360), 0), 0, 255)'," +
        "drawbox=x=60:y=660:w=130:h=130:color=0xd9a180:t=fill," +
        "drawbox=x=205:y=660:w=130:h=130:color=0xb97b58:t=fill," +
        "drawbox=x=350:y=660:w=130:h=130:color=0x7a4b34:t=fill," +
        "drawbox=x=60:y=810:w=130:h=60:color=0x1a1a1a:t=fill," +
        "drawbox=x=205:y=810:w=130:h=60:color=0x808080:t=fill," +
        "drawbox=x=350:y=810:w=130:h=60:color=0xebebeb:t=fill",
    },
    {
      index: 1,
      label: "SMPTE & Luma Ramp",
      filter:
        "smptehdbars=s=540x960:d=0.1," +
        "drawbox=x=0:y=680:w=540:h=120:color=0x808080:t=fill," +
        "geq=r='if(between(Y,680,800), 255*X/W, r(X,Y))':g='if(between(Y,680,800), 255*X/W, g(X,Y))':b='if(between(Y,680,800), 255*X/W, b(X,Y))'",
    },
    {
      index: 2,
      label: "Forest & Brass Palette",
      filter:
        "color=c=0x0d1f17:s=540x960:d=0.1," +
        "geq=r='clip(13 + 35*(1-Y/H) + 120*exp(-((X-270)^2+(Y-340)^2)/26000), 0, 255)':" +
        "g='clip(31 + 48*(1-Y/H) + 98*exp(-((X-270)^2+(Y-340)^2)/26000), 0, 255)':" +
        "b='clip(23 + 30*(1-Y/H) + 52*exp(-((X-270)^2+(Y-340)^2)/26000), 0, 255)'," +
        "drawbox=x=60:y=600:w=200:h=140:color=0x163a2a:t=fill," +
        "drawbox=x=280:y=600:w=200:h=140:color=0xd3b277:t=fill," +
        "drawbox=x=60:y=760:w=200:h=100:color=0xf4f1e1:t=fill," +
        "drawbox=x=280:y=760:w=200:h=100:color=0x7a9684:t=fill",
    },
    {
      index: 3,
      label: "Daylight & Contrast",
      filter:
        "color=c=0x808080:s=540x960:d=0.1," +
        "geq=r='clip(70 + 165*(1-Y/H)*0.75 + 45*sin(X/85), 0, 255)':" +
        "g='clip(125 + 115*(1-Y/H)*0.75 + 30*cos(X/110), 0, 255)':" +
        "b='clip(175 + 75*(1-Y/H)*0.75 + 25*sin(Y/90), 0, 255)'," +
        "drawbox=x=90:y=560:w=360:h=240:color=0x2c363f:t=fill," +
        "drawbox=x=120:y=590:w=300:h=180:color=0xe0a986:t=fill",
    },
  ];

  const stamp = Date.now();
  const frames = [];
  for (const job of jobs) {
    const outFile = path.join(FRAMES_DIR, `slot-${job.index}.png`);
    await execFileAsync("ffmpeg", ["-v", "error", "-y", "-f", "lavfi", "-i", job.filter, "-frames:v", "1", outFile]);
    frames.push({
      index: job.index,
      label: job.label,
      timestampSec: 0,
      timecode: "CAL",
      frameNum: job.index,
      url: `/frames/slot-${job.index}.png?v=${stamp}`,
    });
  }

  session = {
    mode: "calibration",
    sourceVideo: "calibration://studio-charts",
    absVideoPath: "",
    duration: 0,
    fps: 30,
    width: 540,
    height: 960,
    frames,
  };
  return session;
}

function loadExternalLut(lutRelOrAbs) {
  if (!lutRelOrAbs) return null;
  const abs = path.isAbsolute(lutRelOrAbs) ? lutRelOrAbs : path.resolve(WORKSPACE, lutRelOrAbs);
  if (!fs.existsSync(abs)) return null;
  return parseCubeLut(fs.readFileSync(abs, "utf8"));
}

async function runAutoBalance() {
  if (!session.frames.length) throw new Error("No frames loaded to analyze.");
  const buffers = [];
  for (const fr of session.frames) {
    const srcPng = path.join(FRAMES_DIR, `slot-${fr.index}.png`);
    if (!fs.existsSync(srcPng)) continue;
    const res = spawnSync(
      "ffmpeg",
      ["-v", "error", "-i", srcPng, "-vf", "scale=90:160:flags=area", "-f", "rawvideo", "-pix_fmt", "rgb24", "-"],
      { maxBuffer: 4 * 1024 * 1024 }
    );
    if (res.status === 0 && res.stdout?.length) {
      buffers.push(res.stdout);
    }
  }
  const combined = Buffer.concat(buffers);
  return computeAutoBalancePatch(combined);
}

async function runFfmpegVerify(grade) {
  if (!session.frames.length) throw new Error("No frames loaded.");
  const start = Date.now();
  const merged = mergeWithDefault(grade);
  const extLut = loadExternalLut(merged.lutPath);
  const verifyCubeAbs = path.join(OUT_ROOT, "verify.cube");
  const verifyCubeRel = relFromRoot(verifyCubeAbs);
  fs.writeFileSync(verifyCubeAbs, generateCubeLut(merged, extLut, 33, "Color Lab Verify"), "utf8");

  const vf = compileExactFfmpegFilter(merged, verifyCubeRel);
  const stamp = Date.now();

  const outFrames = await Promise.all(
    session.frames.map(async (fr) => {
      const srcPng = path.join(FRAMES_DIR, `slot-${fr.index}.png`);
      const dstPng = path.join(VERIFIED_DIR, `slot-${fr.index}.png`);
      await execFileAsync("ffmpeg", ["-v", "error", "-y", "-i", srcPng, "-vf", vf, dstPng]);
      stripPngColorProfileChunks(dstPng);
      return {
        index: fr.index,
        url: `/verified/slot-${fr.index}.png?v=${stamp}`,
      };
    })
  );

  return {
    ok: true,
    elapsedMs: Date.now() - start,
    ffmpegFilter: vf,
    ffmpegParametricFilter: compileParametricFfmpegFilter(merged),
    frames: outFrames,
  };
}

async function renderMotionPreviewClip(grade, slotIndex = 0) {
  if (session.mode !== "video" || !session.absVideoPath) {
    throw new Error("Load a video file first to preview motion.");
  }
  const start = Date.now();
  const merged = mergeWithDefault(grade);
  const extLut = loadExternalLut(merged.lutPath);
  const clipCubeAbs = path.join(OUT_ROOT, "verify.cube");
  fs.writeFileSync(clipCubeAbs, generateCubeLut(merged, extLut, 33, "Color Lab Motion"), "utf8");

  const vf = compileExactFfmpegFilter(merged, relFromRoot(clipCubeAbs));
  const fr = session.frames[slotIndex] || session.frames[0];
  const ss = Math.max(0, Math.min(Math.max(0, session.duration - 3.0), (fr?.timestampSec || 0) - 0.5));
  const outMp4 = path.join(OUT_ROOT, "preview-clip.mp4");
  const meta = probeVideo(session.absVideoPath);
  const hdrPrefix = meta.isHdr ? buildHdrTonemapPrefix(meta, { fullRange: false }) : "";
  const preChain = hdrPrefix ? `${hdrPrefix},scale=360:-2` : "scale=360:-2";

  await execFileAsync("ffmpeg", [
    "-v",
    "error",
    "-y",
    "-ss",
    ss.toFixed(3),
    "-t",
    "3.0",
    "-i",
    session.absVideoPath,
    "-filter_complex",
    `[0:v]${preChain},split[orig][copy];[copy]${vf}[graded];[orig]pad=iw+4:ih:0:0:0x111214[origp];[origp][graded]hstack=inputs=2,format=yuv420p`,
    "-c:v",
    "libx264",
    "-preset",
    "ultrafast",
    "-crf",
    "22",
    "-an",
    outMp4,
  ]);

  return {
    ok: true,
    elapsedMs: Date.now() - start,
    url: `/preview-clip.mp4?v=${Date.now()}`,
    startSec: Number(ss.toFixed(2)),
  };
}

function resolveSaveTarget(targetMode, clientSlug, projectSlug, customTarget) {
  if (customTarget) {
    const abs = path.resolve(WORKSPACE, customTarget);
    const dir = path.dirname(abs);
    const base = path.basename(abs, ".json");
    return {
      targetId: customTarget,
      gradePath: abs,
      cubePath: path.join(dir, `${base}.cube`),
      sheetPath: path.join(dir, `${base}-preview-sheet.png`),
    };
  }
  if (targetMode === "personal") {
    return {
      targetId: "personal",
      gradePath: path.resolve(WORKSPACE, "brand", "color-grade.json"),
      cubePath: path.resolve(WORKSPACE, "brand", "grade.cube"),
      sheetPath: path.join(OUT_ROOT, "personal-preview-sheet.png"),
    };
  }
  if (targetMode === "client") {
    const slug = sanitizeSlug(clientSlug) || "client-1";
    const dir = path.resolve(WORKSPACE, "brand", "clients", slug);
    return {
      targetId: `client:${slug}`,
      gradePath: path.join(dir, "color-grade.json"),
      cubePath: path.join(dir, "grade.cube"),
      sheetPath: path.join(dir, "color-preview-sheet.png"),
    };
  }
  if (targetMode === "project") {
    const slug = sanitizeSlug(projectSlug) || "current-reel";
    const dir = path.resolve(WORKSPACE, "out", slug);
    return {
      targetId: `project:${slug}`,
      gradePath: path.join(dir, "grade.json"),
      cubePath: path.join(dir, "grade.cube"),
      sheetPath: path.join(dir, "grade-preview-sheet.png"),
    };
  }
  return {
    targetId: "default",
    gradePath: path.join(OUT_ROOT, "grade.json"),
    cubePath: path.join(OUT_ROOT, "grade.cube"),
    sheetPath: path.join(OUT_ROOT, "preview-sheet.png"),
  };
}

async function buildBeforeAfterSheet(vf, sheetAbsPath) {
  if (!session.frames.length) return null;
  fs.mkdirSync(path.dirname(sheetAbsPath), { recursive: true });
  const tempPairs = [];
  try {
    for (const fr of session.frames) {
      const src = path.join(FRAMES_DIR, `slot-${fr.index}.png`);
      const pairOut = path.join(VERIFIED_DIR, `_pair-${fr.index}.png`);
      await execFileAsync("ffmpeg", [
        "-v",
        "error",
        "-y",
        "-i",
        src,
        "-filter_complex",
        `[0:v]scale=270:-2,split[orig][copy];[copy]${vf}[graded];[orig]pad=iw+4:ih:0:0:0x111214[origp];[origp][graded]hstack=inputs=2,pad=iw+8:ih+8:4:4:0x111214`,
        pairOut,
      ]);
      tempPairs.push(pairOut);
    }
    const inputs = tempPairs.flatMap((p) => ["-i", p]);
    if (tempPairs.length === 1) {
      fs.copyFileSync(tempPairs[0], sheetAbsPath);
    } else if (tempPairs.length === 2 || tempPairs.length === 3) {
      await execFileAsync("ffmpeg", ["-v", "error", "-y", ...inputs, "-filter_complex", `vstack=inputs=${tempPairs.length}`, sheetAbsPath]);
    } else if (tempPairs.length === 4) {
      await execFileAsync("ffmpeg", [
        "-v",
        "error",
        "-y",
        ...inputs,
        "-filter_complex",
        "[0:v][1:v]hstack=inputs=2[top];[2:v][3:v]hstack=inputs=2[bot];[top][bot]vstack=inputs=2",
        sheetAbsPath,
      ]);
    } else {
      await execFileAsync("ffmpeg", [
        "-v",
        "error",
        "-y",
        ...inputs,
        "-filter_complex",
        "[0:v][1:v][2:v]hstack=inputs=3[top];[3:v][4:v][5:v]hstack=inputs=3[bot];[top][bot]vstack=inputs=2",
        sheetAbsPath,
      ]);
    }
    stripPngColorProfileChunks(sheetAbsPath);
    return relFromRoot(sheetAbsPath);
  } finally {
    for (const p of tempPairs) {
      if (fs.existsSync(p)) fs.unlinkSync(p);
    }
  }
}

let session = {
  mode: "calibration",
  sourceVideo: "",
  absVideoPath: "",
  duration: 0,
  fps: 30,
  width: 540,
  height: 960,
  isHdr: false,
  sourceColor: null,
  frames: [],
};

async function initDefaultSession() {
  if (cliVideo) {
    return extractVideoFrames(cliVideo, cliFrames);
  }
  const discovered = discoverVideos();
  const preferred =
    discovered.find((v) => v.path.startsWith("public/recordings/")) ||
    discovered.find((v) => v.path === "out/studio/master.mp4") ||
    discovered.find((v) => v.path === "out/brand-lab/master.mp4") ||
    discovered[0];

  if (preferred) {
    try {
      return await extractVideoFrames(preferred.path, cliFrames);
    } catch {
      // fall through
    }
  }
  return generateCalibrationSession();
}

function serveStatic(req, res, filePath) {
  if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
    res.writeHead(404);
    return res.end("Not found");
  }
  const ext = path.extname(filePath).toLowerCase();
  const contentType = MIME[ext] || "application/octet-stream";
  const stat = fs.statSync(filePath);
  const range = req.headers.range;

  if (range && (ext === ".mp4" || ext === ".mov")) {
    const [startStr, endStr] = range.replace(/bytes=/, "").split("-");
    const start = parseInt(startStr, 10) || 0;
    const end = endStr ? parseInt(endStr, 10) : stat.size - 1;
    res.writeHead(206, {
      "Content-Range": `bytes ${start}-${end}/${stat.size}`,
      "Accept-Ranges": "bytes",
      "Content-Length": end - start + 1,
      "Content-Type": contentType,
      "Cache-Control": "no-store",
    });
    return fs.createReadStream(filePath, { start, end }).pipe(res);
  }

  res.writeHead(200, {
    "Content-Type": contentType,
    "Content-Length": stat.size,
    "Accept-Ranges": "bytes",
    "Cache-Control": "no-store",
  });
  return fs.createReadStream(filePath).pipe(res);
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url || "/", `http://${req.headers.host || "localhost"}`);
  const p = decodeURIComponent(url.pathname);

  try {
    if (req.method === "GET" && p === "/api/init") {
      const savedGrades = discoverSavedGrades();
      const draft = readDraftSession();
      const defaultTargetMode = cliClient ? "client" : draft.targetMode || "default";
      const existingGrade =
        readJsonSafe(cliTarget ? path.resolve(WORKSPACE, cliTarget) : path.join(OUT_ROOT, "grade.json")) || null;

      const initialGrade = draft.draftGrade
        ? mergeWithDefault(draft.draftGrade)
        : existingGrade?.params
          ? mergeWithDefault(existingGrade.params)
          : createDefaultGrade();

      res.writeHead(200, { "Content-Type": "application/json; charset=utf-8" });
      return res.end(
        JSON.stringify({
          session,
          videos: discoverVideos(),
          luts: discoverLuts(),
          clients: discoverClients(),
          savedGrades,
          presets: GRADE_PRESETS,
          defaults: {
            uiMode: draft.uiMode || "easy",
            snapshots: draft.snapshots || { A: null, B: null, C: null },
            targetMode: defaultTargetMode,
            clientSlug: cliClient || draft.clientSlug || "",
            projectSlug: draft.projectSlug || "",
            customTarget: cliTarget || "",
            grade: initialGrade,
            notes: draft.notes ?? existingGrade?.notes ?? "",
          },
        })
      );
    }

    if (req.method === "POST" && p === "/api/draft") {
      const body = await readBody(req);
      const current = readDraftSession();
      const next = {
        ...current,
        ...body,
        updatedAt: new Date().toISOString(),
      };
      writeJson(SESSION_FILE, next);
      res.writeHead(200, { "Content-Type": "application/json; charset=utf-8" });
      return res.end(JSON.stringify({ ok: true }));
    }

    if (req.method === "POST" && p === "/api/auto-balance") {
      const result = await runAutoBalance();
      res.writeHead(200, { "Content-Type": "application/json; charset=utf-8" });
      return res.end(JSON.stringify({ ok: true, ...result }));
    }

    if (req.method === "POST" && p === "/api/preview-clip") {
      const body = await readBody(req);
      const result = await renderMotionPreviewClip(body.grade || {}, Number(body.slotIndex || 0));
      res.writeHead(200, { "Content-Type": "application/json; charset=utf-8" });
      return res.end(JSON.stringify(result));
    }

    if (req.method === "GET" && p === "/api/lut") {
      const lutPath = url.searchParams.get("path") || "";
      const abs = path.resolve(WORKSPACE, lutPath);
      if (!abs.startsWith(WORKSPACE) || !fs.existsSync(abs)) {
        res.writeHead(404, { "Content-Type": "application/json" });
        return res.end(JSON.stringify({ error: "LUT file not found" }));
      }
      const parsed = parseCubeLut(fs.readFileSync(abs, "utf8"));
      res.writeHead(200, { "Content-Type": "application/json; charset=utf-8" });
      return res.end(
        JSON.stringify({
          title: parsed.title,
          size: parsed.size,
          domainMin: parsed.domainMin,
          domainMax: parsed.domainMax,
          data: Array.from(parsed.data),
        })
      );
    }

    if (req.method === "GET" && p === "/api/load-grade") {
      const rel = url.searchParams.get("path") || "";
      const abs = path.resolve(WORKSPACE, rel);
      if (!abs.startsWith(WORKSPACE) || !fs.existsSync(abs)) {
        res.writeHead(404, { "Content-Type": "application/json" });
        return res.end(JSON.stringify({ error: "Saved grade not found" }));
      }
      const data = JSON.parse(fs.readFileSync(abs, "utf8"));
      res.writeHead(200, { "Content-Type": "application/json; charset=utf-8" });
      return res.end(JSON.stringify(data));
    }

    if (req.method === "POST" && p === "/api/extract") {
      const body = await readBody(req);
      const count = Math.max(2, Math.min(6, Number(body.frames || cliFrames || 4)));
      const next = await extractVideoFrames(body.videoPath, count);
      res.writeHead(200, { "Content-Type": "application/json; charset=utf-8" });
      return res.end(JSON.stringify({ ok: true, session: next }));
    }

    if (req.method === "POST" && p === "/api/nudge-frame") {
      const body = await readBody(req);
      const idx = Number(body.slotIndex);
      const ts = Number(body.timestampSec);
      if (session.mode !== "video" || !session.absVideoPath) {
        res.writeHead(400, { "Content-Type": "application/json" });
        return res.end(JSON.stringify({ error: "Frame scrubbing requires a video source." }));
      }
      const clamped = Math.max(0, Math.min(Math.max(0, session.duration - 0.04), ts));
      const colorInfo = session.sourceColor
        ? {
            isHdr: Boolean(session.isHdr),
            colorTransfer: session.sourceColor.transfer,
            colorPrimaries: session.sourceColor.primaries,
            colorSpace: session.sourceColor.space,
            pixFmt: session.sourceColor.pixFmt,
          }
        : null;
      const updated = await extractSingleFrame(session.absVideoPath, idx, clamped, session.fps, colorInfo);
      session.frames[idx] = updated;
      res.writeHead(200, { "Content-Type": "application/json; charset=utf-8" });
      return res.end(JSON.stringify({ ok: true, frame: updated }));
    }

    if (req.method === "POST" && p === "/api/generate-calibration") {
      const next = await generateCalibrationSession();
      res.writeHead(200, { "Content-Type": "application/json; charset=utf-8" });
      return res.end(JSON.stringify({ ok: true, session: next }));
    }

    if (req.method === "POST" && p === "/api/upload-frames") {
      const body = await readBody(req, 30 * 1024 * 1024);
      const items = Array.isArray(body.frames) ? body.frames : [];
      if (!items.length) throw new Error("No frames uploaded");
      clearDirPngs(FRAMES_DIR);
      clearDirPngs(VERIFIED_DIR);
      const stamp = Date.now();
      const outFrames = [];
      let anyHdr = false;
      for (const [idx, item] of items.slice(0, 6).entries()) {
        const rawUrl = String(item.dataUrl || "");
        const mimeMatch = rawUrl.match(/^data:image\/([a-zA-Z0-9+.-]+);base64,/);
        const extRaw = mimeMatch ? mimeMatch[1].toLowerCase().replace("jpeg", "jpg") : "png";
        const b64 = rawUrl.replace(/^data:image\/[a-zA-Z0-9+.-]+;base64,/, "");
        const buf = Buffer.from(b64, "base64");
        const tmpFile = path.join(FRAMES_DIR, `_upload-${idx}.${extRaw}`);
        const outFile = path.join(FRAMES_DIR, `slot-${idx}.png`);
        fs.writeFileSync(tmpFile, buf);
        try {
          let imgMeta = {};
          try {
            imgMeta = probeVideo(tmpFile);
          } catch {
            imgMeta = {};
          }
          if (imgMeta.isHdr) anyHdr = true;
          const vf = buildSdrPngFilter(imgMeta);
          try {
            await execFileAsync("ffmpeg", ["-v", "error", "-y", "-i", tmpFile, "-vf", vf, outFile]);
          } catch {
            await execFileAsync("ffmpeg", ["-v", "error", "-y", "-i", tmpFile, "-vf", "scale='min(540,iw)':-2,format=rgb24", outFile]);
          }
          stripPngColorProfileChunks(outFile);
        } finally {
          if (fs.existsSync(tmpFile)) fs.unlinkSync(tmpFile);
        }
        outFrames.push({
          index: idx,
          label: item.label || `Frame ${idx + 1}`,
          timestampSec: Number(item.timestampSec || 0),
          timecode: item.timecode || formatTimecode(Number(item.timestampSec || 0)),
          frameNum: Math.round(Number(item.timestampSec || 0) * 30),
          url: `/frames/slot-${idx}.png?v=${stamp}`,
        });
      }
      session = {
        mode: "uploaded",
        sourceVideo: body.sourceName || "dropped-media",
        absVideoPath: "",
        duration: Number(body.duration || 0),
        fps: 30,
        width: Number(body.width || 540),
        height: Number(body.height || 960),
        isHdr: anyHdr,
        frames: outFrames,
      };
      res.writeHead(200, { "Content-Type": "application/json; charset=utf-8" });
      return res.end(JSON.stringify({ ok: true, session }));
    }

    if (req.method === "POST" && p === "/api/upload-lut") {
      const body = await readBody(req, 12 * 1024 * 1024);
      const safeName = (String(body.name || "custom-lut").replace(/[^a-zA-Z0-9._-]+/g, "-") || "custom").replace(/\.cube$/i, "") + ".cube";
      const parsed = parseCubeLut(body.content || "");
      const outPath = path.join(LUTS_DIR, safeName);
      fs.writeFileSync(outPath, String(body.content || ""), "utf8");
      res.writeHead(200, { "Content-Type": "application/json; charset=utf-8" });
      return res.end(
        JSON.stringify({
          ok: true,
          lut: { name: safeName.replace(/\.cube$/i, ""), path: relFromRoot(outPath) },
          luts: discoverLuts(),
          parsed: {
            title: parsed.title,
            size: parsed.size,
            domainMin: parsed.domainMin,
            domainMax: parsed.domainMax,
            data: Array.from(parsed.data),
          },
        })
      );
    }

    if (req.method === "POST" && p === "/api/verify") {
      const body = await readBody(req);
      const result = await runFfmpegVerify(body.grade || {});
      res.writeHead(200, { "Content-Type": "application/json; charset=utf-8" });
      return res.end(JSON.stringify(result));
    }

    if (req.method === "POST" && p === "/api/save") {
      const body = await readBody(req);
      const grade = mergeWithDefault(body.grade || {});
      const target = resolveSaveTarget(body.targetMode, body.clientSlug, body.projectSlug, body.customTarget);
      const extLut = loadExternalLut(grade.lutPath);

      fs.mkdirSync(path.dirname(target.gradePath), { recursive: true });
      fs.writeFileSync(target.cubePath, generateCubeLut(grade, extLut, 33, `Color Lab · ${target.targetId}`), "utf8");

      const cubeRel = relFromRoot(target.cubePath);
      const baseFfmpegFilter = compileExactFfmpegFilter(grade, cubeRel);
      const hdrTonemapPrefix = session.isHdr
        ? buildHdrTonemapPrefix(
            {
              colorTransfer: session.sourceColor?.transfer,
              colorPrimaries: session.sourceColor?.primaries,
              colorSpace: session.sourceColor?.space,
              pixFmt: session.sourceColor?.pixFmt,
            },
            { fullRange: false }
          )
        : "";
      const ffmpegFilter = hdrTonemapPrefix
        ? baseFfmpegFilter === "null"
          ? hdrTonemapPrefix
          : `${hdrTonemapPrefix},${baseFfmpegFilter}`
        : baseFfmpegFilter;
      const ffmpegParametricFilter = compileParametricFfmpegFilter(grade);
      const sheetRel = await buildBeforeAfterSheet(baseFfmpegFilter, target.sheetPath);

      const payload = {
        version: 1,
        savedAt: new Date().toISOString(),
        target: target.targetId,
        sourceVideo: session.sourceVideo,
        sourceIsHdr: Boolean(session.isHdr),
        hdrTonemapFilter: hdrTonemapPrefix || null,
        frameTimestamps: session.frames.map((f) => ({ index: f.index, timestampSec: f.timestampSec, frameNum: f.frameNum })),
        cubePath: cubeRel,
        previewSheetPath: sheetRel,
        ffmpegFilter,
        ffmpegParametricFilter,
        ffmpegCommandTemplate: `ffmpeg -y -i "<input.mp4>" -vf "${ffmpegFilter}" -c:v libx264 -preset medium -crf 18 -pix_fmt yuv420p -r 30 -c:a aac -b:a 192k "<output.mp4>"`,
        notes: String(body.notes || "").trim(),
        params: grade,
      };

      writeJson(target.gradePath, payload);
      res.writeHead(200, { "Content-Type": "application/json; charset=utf-8" });
      return res.end(
        JSON.stringify({
          ok: true,
          gradePath: relFromRoot(target.gradePath),
          cubePath: cubeRel,
          previewSheetPath: sheetRel,
          previewSheetUrl: sheetRel ? `/workspace-asset?path=${encodeURIComponent(sheetRel)}&v=${Date.now()}` : null,
          ffmpegFilter,
          savedGrades: discoverSavedGrades(),
        })
      );
    }

    if (p === "/workspace-asset") {
      const rel = url.searchParams.get("path") || "";
      const abs = path.resolve(WORKSPACE, rel);
      if (!abs.startsWith(WORKSPACE) || !abs.endsWith(".png")) {
        res.writeHead(403);
        return res.end("Forbidden");
      }
      return serveStatic(req, res, abs);
    }

    if (p === "/" || p === "/index.html") {
      return serveStatic(req, res, path.join(UI_DIR, "index.html"));
    }
    if (p === "/color-math.mjs") {
      return serveStatic(req, res, path.join(UI_DIR, "color-math.mjs"));
    }
    if (p === "/preview-clip.mp4") {
      return serveStatic(req, res, path.join(OUT_ROOT, "preview-clip.mp4"));
    }
    if (p.startsWith("/frames/")) {
      const target = path.resolve(FRAMES_DIR, p.slice("/frames/".length));
      if (!target.startsWith(FRAMES_DIR)) {
        res.writeHead(403);
        return res.end("Forbidden");
      }
      return serveStatic(req, res, target);
    }
    if (p.startsWith("/verified/")) {
      const target = path.resolve(VERIFIED_DIR, p.slice("/verified/".length));
      if (!target.startsWith(VERIFIED_DIR)) {
        res.writeHead(403);
        return res.end("Forbidden");
      }
      return serveStatic(req, res, target);
    }

    res.writeHead(404);
    return res.end("Not found");
  } catch (err) {
    res.writeHead(500, { "Content-Type": "application/json; charset=utf-8" });
    return res.end(JSON.stringify({ error: err?.message || String(err) }));
  }
});

initDefaultSession()
  .then(() => {
    server.listen(PORT, "127.0.0.1", () => {
      console.log(`Color Lab listening at http://127.0.0.1:${PORT}/`);
      console.log(`Source: ${session.sourceVideo} (${session.frames.length} frames)`);
    });
  })
  .catch((err) => {
    console.error("Failed to initialize Color Lab:", err);
    process.exit(1);
  });
