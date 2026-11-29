#!/usr/bin/env node
/**
 * Shared health check for reel-studio-v2 (OpenCode + Antigravity/Gemini).
 * Validates one set of rules, one shared skill bundle, and one dependency set.
 */
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const checkCmd = (label, cmd, args, optional = false) => {
  const isWinCmd = process.platform === "win32" && ["npx", "npm"].includes(cmd);
  const res = spawnSync(cmd, args, { encoding: "utf8", shell: isWinCmd });
  const ok = res.status === 0;
  const line = (res.stdout || res.stderr || "").trim().split(/\r?\n/)[0] || "";
  console.log(`${ok ? "[OK]" : optional ? "[WARN]" : "[FAIL]"} ${label}: ${line || "not found"}`);
  return ok || optional;
};

const checkFile = (label, file) => {
  const ok = fs.existsSync(file);
  console.log(`${ok ? "[OK]" : "[FAIL]"} file ${label}: ${file}`);
  return ok;
};

const checkCondition = (label, ok, detail = "") => {
  console.log(`${ok ? "[OK]" : "[FAIL]"} ${label}${detail ? `: ${detail}` : ""}`);
  return ok;
};

const commandExists = (cmd) =>
  spawnSync(process.platform === "win32" ? "where" : "which", [cmd], {
    stdio: "ignore",
  }).status === 0;

const requiredDirs = [
  ".agents/skills/remotion-reel",
  "brand",
  "brand/clients",
  "public/recordings",
  "public/screen-recordings",
  "public/images",
  "public/logos",
  "public/sound pack",
  "public/music pack",
  "public/hyperframes",
  "hyperframes",
  "references",
  "src/templates/rve",
  "out",
];

const requiredFiles = [
  ["canonical rules", "AGENTS.md"],
  ["Antigravity orchestration", "GEMINI.md"],
  ["shared skill", ".agents/skills/remotion-reel/SKILL.md"],
  ["Groq transcription", "scripts/transcribe.mjs"],
  ["Node manifest", "package.json"],
  ["locked Node dependencies", "package-lock.json"],
];

let allOk = true;

allOk &= checkCmd("Node.js", "node", ["-v"]);
allOk &= checkCmd("ffmpeg", "ffmpeg", ["-version"]);
allOk &= checkCmd("ffprobe", "ffprobe", ["-version"]);
allOk &= checkCmd("HyperFrames", "npx", ["hyperframes", "--version"]);

const pyBin = path.resolve(".venv", "Scripts", "python.exe");
if (fs.existsSync(pyBin)) {
  allOk &= checkCmd("Python (.venv)", pyBin, [
    "-c",
    "import numpy, PIL; print('numpy + Pillow ready')",
  ]);
} else {
  console.log("[FAIL] Python (.venv): missing .venv/Scripts/python.exe");
  allOk = false;
}

const chromePaths = [
  "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
  "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe",
];
const foundChrome = chromePaths.find((p) => fs.existsSync(p));
console.log(
  `${foundChrome ? "[OK]" : "[WARN]"} Google Chrome: ${
    foundChrome || "not found in standard Program Files"
  }`
);

for (const [label, file] of requiredFiles) {
  allOk &= checkFile(label, file);
}

if (fs.existsSync("GEMINI.md") && fs.existsSync("AGENTS.md")) {
  const gemini = fs.readFileSync("GEMINI.md", "utf8");
  allOk &= checkCondition(
    "GEMINI.md points to canonical AGENTS.md",
    /\[AGENTS\.md\]\(AGENTS\.md\)/.test(gemini)
  );
  allOk &= checkCondition(
    "GEMINI.md contains no duplicated core rule block",
    !/^##\s+1\.\s+Core Project Rules/m.test(gemini)
  );
}

if (fs.existsSync(".agents/skills/remotion-reel/SKILL.md")) {
  const skill = fs.readFileSync(".agents/skills/remotion-reel/SKILL.md", "utf8");
  allOk &= checkCondition(
    "shared skill frontmatter",
    skill.startsWith("---") &&
      /^name:\s*remotion-reel$/m.test(skill) &&
      /^description:\s*\S/m.test(skill)
  );
  allOk &= checkCondition(
    "shared skill uses low-memory renders",
    !/--concurrency=10/.test(skill) && /--concurrency=1/.test(skill),
    "--concurrency=1"
  );
}

const envPath = path.resolve(".env");
const envText = fs.existsSync(envPath) ? fs.readFileSync(envPath, "utf8") : "";
const hasEnvKey = (key) =>
  Boolean(process.env[key]) ||
  new RegExp(`^\\s*${key}\\s*=\\s*\\S`, "m").test(envText);

allOk &= checkCondition(
  "GROQ_API_KEY available (value not printed)",
  hasEnvKey("GROQ_API_KEY"),
  "required for Groq transcription"
);
checkCondition(
  "PIXABAY_API_KEY available (optional, value not printed)",
  hasEnvKey("PIXABAY_API_KEY")
);

const skills = fs.existsSync(".agents/skills") ? fs.readdirSync(".agents/skills") : [];
console.log(
  `[${skills.length === 1 && skills[0] === "remotion-reel" ? "OK" : "WARN"}] .agents/skills: [${skills.join(", ")}]`
);

for (const label of ["Antigravity CLI (optional)", "Gemini CLI (optional)", "OpenCode CLI (optional)"]) {
  const cmd = label.startsWith("Antigravity")
    ? "agy"
    : label.startsWith("Gemini")
      ? "gemini"
      : "opencode";
  const exists = commandExists(cmd);
  console.log(`${exists ? "[OK]" : "[WARN]"} ${label}: ${exists ? cmd : "not on PATH"}`);
}

for (const d of requiredDirs) {
  const exists = fs.existsSync(d);
  if (!exists) {
    fs.mkdirSync(d, { recursive: true });
    console.log(`[CREATED] ${d}`);
  } else {
    console.log(`[OK] dir ${d}`);
  }
}

process.exit(allOk ? 0 : 1);
