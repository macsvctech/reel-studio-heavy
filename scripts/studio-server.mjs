#!/usr/bin/env node
/**
 * Local Studio Storyboard & Live Preview Server.
 * Serves out/studio/storyboard.html, local clips from out/studio/clips/ and
 * out/brand-lab/clips/, and persists notes/ratings/briefs to disk.
 *
 * Usage:
 *   node scripts/studio-server.mjs [port=4174]
 */
import http from "node:http";
import fs from "node:fs";
import path from "node:path";

const PORT = Number(process.argv[2] || 4174);
const STUDIO_ROOT = path.resolve("out", "studio");
const AUDIO_VS_VIDEO_ROOT = path.resolve("out", "audio-vs-video");
const AUDIO_VS_VIDEO_FRAMES_ROOT = path.resolve("out", "audio_vs_video");
const KADZ_ROOT = path.resolve("out", "kadz-night-jobs");
const BRAND_CLIPS_ROOT = path.resolve("out", "brand-lab", "clips");
const HF_PUBLIC_ROOT = path.resolve("public", "hyperframes");
const NOTES_FILE = path.join(STUDIO_ROOT, "notes.json");

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".mp4": "video/mp4",
  ".mov": "video/quicktime",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".svg": "image/svg+xml",
};

function notesFileFor(project) {
  if (project === "kadz-night-jobs") return path.join(KADZ_ROOT, "notes.json");
  return NOTES_FILE;
}

function readNotes(project = "studio") {
  const file = notesFileFor(project);
  try {
    if (fs.existsSync(file)) {
      return JSON.parse(fs.readFileSync(file, "utf8"));
    }
  } catch {
    // ignore partial reads
  }
  return { general: { note: "", noteAt: null }, pinned: [], beats: {} };
}

function writeJson(file, data) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify(data, null, 2), "utf8");
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    req.on("data", (c) => chunks.push(c));
    req.on("end", () => {
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString("utf8") || "{}"));
      } catch (e) {
        reject(e);
      }
    });
    req.on("error", reject);
  });
}

function serveFile(req, res, filePath) {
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
    });
    return fs.createReadStream(filePath, { start, end }).pipe(res);
  }

  res.writeHead(200, {
    "Content-Type": contentType,
    "Content-Length": stat.size,
    "Accept-Ranges": "bytes",
  });
  return fs.createReadStream(filePath).pipe(res);
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url || "/", `http://${req.headers.host || "localhost"}`);
  const p = decodeURIComponent(url.pathname);

  if (req.method === "GET" && p === "/api/state") {
    const project = url.searchParams.get("project") || "studio";
    res.writeHead(200, { "Content-Type": "application/json; charset=utf-8" });
    return res.end(JSON.stringify(readNotes(project)));
  }

  if (req.method === "POST" && p === "/api/note") {
    try {
      const body = await readBody(req);
      const project = body.project || "studio";
      const state = readNotes(project);
      if (body.id === "general") {
        state.general = { ...(state.general || {}), note: body.note ?? "", noteAt: body.noteAt };
      } else if (body.id === "pinned") {
        state.pinned = Array.isArray(body.pinned) ? body.pinned : [];
      } else if (body.id) {
        state.beats = state.beats || {};
        state.beats[body.id] = { ...(state.beats[body.id] || {}), ...body.patch };
      }
      writeJson(notesFileFor(project), state);
      res.writeHead(200, { "Content-Type": "application/json; charset=utf-8" });
      return res.end(JSON.stringify({ ok: true }));
    } catch (err) {
      res.writeHead(400, { "Content-Type": "application/json" });
      return res.end(JSON.stringify({ error: String(err) }));
    }
  }

  if (req.method === "POST" && p === "/api/submit") {
    try {
      const payload = await readBody(req);
      const project = payload.project || "studio";
      const round = Number(payload.round || 1);
      const root = project === "kadz-night-jobs" ? KADZ_ROOT : STUDIO_ROOT;
      const outPath = path.join(root, `review-round-${round}.json`);
      writeJson(outPath, payload);
      res.writeHead(200, { "Content-Type": "application/json; charset=utf-8" });
      return res.end(JSON.stringify({ ok: true, path: path.relative(process.cwd(), outPath).replace(/\\/g, "/") }));
    } catch (err) {
      res.writeHead(400, { "Content-Type": "application/json" });
      return res.end(JSON.stringify({ error: String(err) }));
    }
  }

  if (p.startsWith("/kadz-night-jobs")) {
    const rel = p.slice("/kadz-night-jobs".length).replace(/^\/+/, "") || "storyboard.html";
    const target = path.resolve(KADZ_ROOT, rel);
    if (!target.startsWith(KADZ_ROOT)) {
      res.writeHead(403);
      return res.end("Forbidden");
    }
    return serveFile(req, res, target);
  }

  if (p.startsWith("/audio-vs-video/")) {
    const rel = p.slice("/audio-vs-video/".length) || "storyboard.html";
    const target = path.resolve(AUDIO_VS_VIDEO_ROOT, rel);
    if (!target.startsWith(AUDIO_VS_VIDEO_ROOT)) {
      res.writeHead(403);
      return res.end("Forbidden");
    }
    return serveFile(req, res, target);
  }

  if (p.startsWith("/audio_vs_video/")) {
    const rel = p.slice("/audio_vs_video/".length);
    const target = path.resolve(AUDIO_VS_VIDEO_FRAMES_ROOT, rel);
    if (!target.startsWith(AUDIO_VS_VIDEO_FRAMES_ROOT)) {
      res.writeHead(403);
      return res.end("Forbidden");
    }
    return serveFile(req, res, target);
  }

  if (p.startsWith("/brand-lab-clips/")) {
    const rel = p.slice("/brand-lab-clips/".length);
    const target = path.resolve(BRAND_CLIPS_ROOT, rel);
    if (!target.startsWith(BRAND_CLIPS_ROOT)) {
      res.writeHead(403);
      return res.end("Forbidden");
    }
    return serveFile(req, res, target);
  }

  if (p.startsWith("/hyperframes-assets/")) {
    const rel = p.slice("/hyperframes-assets/".length);
    const target = path.resolve(HF_PUBLIC_ROOT, rel);
    if (!target.startsWith(HF_PUBLIC_ROOT)) {
      res.writeHead(403);
      return res.end("Forbidden");
    }
    return serveFile(req, res, target);
  }

  const rel = p === "/" ? "storyboard.html" : p.replace(/^\/+/, "");
  const filePath = path.resolve(STUDIO_ROOT, rel);
  if (!filePath.startsWith(STUDIO_ROOT)) {
    res.writeHead(403);
    return res.end("Forbidden");
  }
  return serveFile(req, res, filePath);
});

server.listen(PORT, "127.0.0.1", () => {
  console.log(`Studio Storyboard listening at http://127.0.0.1:${PORT}/`);
});
