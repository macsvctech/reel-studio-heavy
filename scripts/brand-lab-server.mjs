#!/usr/bin/env node
/**
 * Local Brand Lab & Storyboard Review server.
 * Serves out/brand-lab/ and persists Keep / Maybe / Drop ratings, notes,
 * and round submissions directly to disk for agent handoff.
 *
 * Usage:
 *   node scripts/brand-lab-server.mjs [port=4173]
 */
import http from "node:http";
import fs from "node:fs";
import path from "node:path";

const PORT = Number(process.argv[2] || 4173);
const ROOT = path.resolve("out", "brand-lab");
const NOTES_FILE = path.join(ROOT, "notes.json");

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".mp4": "video/mp4",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".svg": "image/svg+xml",
};

function readNotes() {
  try {
    if (fs.existsSync(NOTES_FILE)) {
      return JSON.parse(fs.readFileSync(NOTES_FILE, "utf8"));
    }
  } catch {
    // ignore corrupt partial reads
  }
  return { general: { note: "", noteAt: null }, beats: {} };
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

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url || "/", `http://${req.headers.host || "localhost"}`);
  const p = decodeURIComponent(url.pathname);

  if (req.method === "GET" && p === "/api/state") {
    res.writeHead(200, { "Content-Type": "application/json; charset=utf-8" });
    return res.end(JSON.stringify(readNotes()));
  }

  if (req.method === "POST" && p === "/api/note") {
    try {
      const body = await readBody(req);
      const state = readNotes();
      if (body.id === "general") {
        state.general = { ...(state.general || {}), note: body.note ?? "", noteAt: body.noteAt };
      } else if (body.id) {
        state.beats = state.beats || {};
        state.beats[body.id] = { ...(state.beats[body.id] || {}), ...body.patch };
      }
      writeJson(NOTES_FILE, state);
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
      const round = Number(payload.round || 1);
      const outPath = path.join(ROOT, `review-round-${round}.json`);
      writeJson(outPath, payload);
      res.writeHead(200, { "Content-Type": "application/json; charset=utf-8" });
      return res.end(JSON.stringify({ ok: true, path: `out/brand-lab/review-round-${round}.json` }));
    } catch (err) {
      res.writeHead(400, { "Content-Type": "application/json" });
      return res.end(JSON.stringify({ error: String(err) }));
    }
  }

  // Static files inside out/brand-lab (with HTTP Range support for smooth video scrubbing)
  let rel = p === "/" ? "brand-lab.html" : p.replace(/^\/+/, "");
  const filePath = path.resolve(ROOT, rel);
  if (!filePath.startsWith(ROOT) || !fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
    res.writeHead(404);
    return res.end("Not found");
  }

  const ext = path.extname(filePath).toLowerCase();
  const contentType = MIME[ext] || "application/octet-stream";
  const stat = fs.statSync(filePath);
  const range = req.headers.range;

  if (range && ext === ".mp4") {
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
});

server.listen(PORT, "127.0.0.1", () => {
  console.log(`Brand Lab review page listening at http://127.0.0.1:${PORT}/`);
});
