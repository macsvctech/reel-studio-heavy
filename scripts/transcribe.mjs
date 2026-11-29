#!/usr/bin/env node
/**
 * Transcribe an mp4 (or audio/video file) into word-level timestamps using Groq Whisper API:
 *   [{ text, startMs, endMs }, ...]
 *
 * Usage:
 *   node scripts/transcribe.mjs <input.mp4> [output.words.json] [--model whisper-large-v3]
 *
 * Requires GROQ_API_KEY in environment or .env at project root.
 */
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

function loadDotEnv() {
  const envPath = path.resolve(".env");
  if (!fs.existsSync(envPath)) return;
  for (const rawLine of fs.readFileSync(envPath, "utf8").split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const eq = line.indexOf("=");
    if (eq === -1) continue;
    const key = line.slice(0, eq).trim();
    const val = line.slice(eq + 1).trim().replace(/^["']|["']$/g, "");
    if (key && !(key in process.env)) {
      process.env[key] = val;
    }
  }
}

loadDotEnv();

const args = process.argv.slice(2);
if (args.length === 0 || args.includes("--help") || args.includes("-h")) {
  console.error(
    "Usage: node scripts/transcribe.mjs <input.mp4> [output.words.json] [--model whisper-large-v3]"
  );
  process.exit(args.length === 0 ? 1 : 0);
}

let model = "whisper-large-v3";
const positional = [];
for (let i = 0; i < args.length; i++) {
  if (args[i] === "--model" && args[i + 1]) {
    model = args[++i];
  } else {
    positional.push(args[i]);
  }
}

const apiKey = process.env.GROQ_API_KEY;
if (!apiKey) {
  console.error("GROQ_API_KEY is not set in environment or .env");
  process.exit(1);
}

const inputPath = path.resolve(positional[0]);
if (!fs.existsSync(inputPath)) {
  console.error(`Input file not found: ${inputPath}`);
  process.exit(1);
}

const outputPath = path.resolve(
  positional[1] ?? inputPath.replace(/\.[^.]+$/, "") + ".words.json"
);

const tmpMp3 = path.join(
  os.tmpdir(),
  `groq-transcribe-${Date.now()}-${Math.random().toString(36).slice(2)}.mp3`
);

try {
  const ff = spawnSync(
    "ffmpeg",
    [
      "-y",
      "-v",
      "error",
      "-i",
      inputPath,
      "-vn",
      "-ac",
      "1",
      "-ar",
      "16000",
      "-b:a",
      "64k",
      tmpMp3,
    ],
    { stdio: "inherit" }
  );
  if (ff.status !== 0 || !fs.existsSync(tmpMp3)) {
    console.error("ffmpeg audio extraction failed");
    process.exit(1);
  }

  const audioBuffer = fs.readFileSync(tmpMp3);
  const form = new FormData();
  form.append("file", new Blob([audioBuffer], { type: "audio/mpeg" }), "audio.mp3");
  form.append("model", model);
  form.append("response_format", "verbose_json");
  form.append("timestamp_granularities[]", "word");
  form.append("language", "en");

  const res = await fetch("https://api.groq.com/openai/v1/audio/transcriptions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
    },
    body: form,
  });

  if (!res.ok) {
    const errText = await res.text();
    console.error(`Groq API error (${res.status}): ${errText}`);
    process.exit(1);
  }

  const data = await res.json();
  const rawWords = Array.isArray(data.words) ? data.words : [];
  const words = [];

  for (const w of rawWords) {
    const text = String(w.word ?? "").trim();
    if (!text) continue;
    words.push({
      text,
      startMs: Math.round(Number(w.start) * 1000),
      endMs: Math.round(Number(w.end) * 1000),
    });
  }

  fs.mkdirSync(path.dirname(outputPath), { recursive: true });
  fs.writeFileSync(outputPath, JSON.stringify(words, null, 2), "utf8");
  console.log(`Wrote ${words.length} words to ${outputPath} via Groq (${model})`);
} finally {
  if (fs.existsSync(tmpMp3)) {
    fs.unlinkSync(tmpMp3);
  }
}
