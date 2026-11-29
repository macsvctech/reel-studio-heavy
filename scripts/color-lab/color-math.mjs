/**
 * Shared Color Lab math, presets, auto-balance analyzer, curve PCHIP solver,
 * 3D LUT (.cube) generator/parser, and FFmpeg filtergraph compilers.
 *
 * Used identically by both:
 *   - Node backend (scripts/color-lab-server.mjs) for .cube generation & FFmpeg rendering
 *   - Browser UI (scripts/color-lab/index.html) for LUT/curve evaluation & parity
 */

export const WHEEL_STRENGTH = 0.28;

export function createDefaultGrade() {
  return {
    strength: 1.0, // 0.0 .. 1.5 master look intensity multiplier
    temp: 0, // -100 (cool) .. +100 (warm)
    tint: 0, // -100 (green) .. +100 (magenta)
    exposure: 0, // -2.0 .. +2.0 EV
    contrast: 1.0, // 0.5 .. 1.8
    brightness: 0.0, // -0.3 .. +0.3
    gamma: 1.0, // 0.5 .. 2.0
    highlights: 0, // -100 .. +100
    shadows: 0, // -100 .. +100
    whites: 0, // -100 .. +100
    blacks: 0, // -100 .. +100
    fade: 0, // 0 .. 100 (matte black lift)
    saturation: 1.0, // 0.0 .. 2.0
    vibrance: 0.0, // -1.0 .. +1.5
    hue: 0, // -45 .. +45 degrees
    preserveLuma: true,
    wheels: {
      shadows: { x: 0, y: 0, luma: 0 },
      midtones: { x: 0, y: 0, luma: 0 },
      highlights: { x: 0, y: 0, luma: 0 },
    },
    curves: {
      master: [
        [0, 0],
        [1, 1],
      ],
      red: [
        [0, 0],
        [1, 1],
      ],
      green: [
        [0, 0],
        [1, 1],
      ],
      blue: [
        [0, 0],
        [1, 1],
      ],
    },
    hsl: {
      reds: { h: 0, s: 0, l: 0 },
      yellows: { h: 0, s: 0, l: 0 },
      greens: { h: 0, s: 0, l: 0 },
      cyans: { h: 0, s: 0, l: 0 },
      blues: { h: 0, s: 0, l: 0 },
      magentas: { h: 0, s: 0, l: 0 },
    },
    sharpen: 0, // -1.0 .. +2.0 (ffmpeg unsharp la)
    vignette: 0, // 0 .. 100
    lutPath: "", // optional external .cube relative/session path
    lutMix: 1.0, // 0 .. 1
    lutPlacement: "pre", // "pre" | "post"
  };
}

export function cloneGrade(g) {
  return JSON.parse(JSON.stringify(mergeWithDefault(g)));
}

export function mergeWithDefault(partial = {}) {
  const def = createDefaultGrade();
  return {
    ...def,
    ...partial,
    wheels: {
      shadows: { ...def.wheels.shadows, ...(partial.wheels?.shadows || {}) },
      midtones: { ...def.wheels.midtones, ...(partial.wheels?.midtones || {}) },
      highlights: { ...def.wheels.highlights, ...(partial.wheels?.highlights || {}) },
    },
    curves: {
      master: Array.isArray(partial.curves?.master) ? partial.curves.master.map((p) => [...p]) : def.curves.master,
      red: Array.isArray(partial.curves?.red) ? partial.curves.red.map((p) => [...p]) : def.curves.red,
      green: Array.isArray(partial.curves?.green) ? partial.curves.green.map((p) => [...p]) : def.curves.green,
      blue: Array.isArray(partial.curves?.blue) ? partial.curves.blue.map((p) => [...p]) : def.curves.blue,
    },
    hsl: {
      reds: { ...def.hsl.reds, ...(partial.hsl?.reds || {}) },
      yellows: { ...def.hsl.yellows, ...(partial.hsl?.yellows || {}) },
      greens: { ...def.hsl.greens, ...(partial.hsl?.greens || {}) },
      cyans: { ...def.hsl.cyans, ...(partial.hsl?.cyans || {}) },
      blues: { ...def.hsl.blues, ...(partial.hsl?.blues || {}) },
      magentas: { ...def.hsl.magentas, ...(partial.hsl?.magentas || {}) },
    },
  };
}

export const GRADE_PRESETS = [
  {
    id: "neutral",
    name: "Original (No Look)",
    badge: "RAW",
    easyDesc: "Exact camera colors with zero edits.",
    description: "Zeroed baseline directly from source footage.",
    patch: {},
  },
  {
    id: "clean-talking-head",
    name: "Natural Talking Head",
    badge: "EASY",
    easyDesc: "Clean skin tones, bright face, soft crispness.",
    description: "Natural skin tones, lifted shadow detail, subtle crispness for face-to-camera reels.",
    patch: {
      temp: 6,
      tint: 2,
      exposure: 0.08,
      contrast: 1.05,
      highlights: -18,
      shadows: 18,
      saturation: 1.03,
      vibrance: 0.18,
      wheels: {
        shadows: { x: -0.05, y: 0.06, luma: 0 },
        midtones: { x: 0.06, y: -0.05, luma: 0.02 },
        highlights: { x: 0.04, y: -0.05, luma: 0 },
      },
      sharpen: 0.45,
      vignette: 14,
    },
  },
  {
    id: "editorial-forest-brass",
    name: "Forest & Brass (Brand)",
    badge: "BRAND",
    easyDesc: "Matches your anshuman3kdka.in warm editorial vibe.",
    description: "Warm golden highlights, rich pine shadows, gentle S-curve matching anshuman3kdka.in.",
    patch: {
      temp: 10,
      tint: -2,
      contrast: 1.07,
      highlights: -14,
      shadows: 10,
      vibrance: 0.14,
      fade: 10,
      wheels: {
        shadows: { x: 0.12, y: 0.18, luma: -0.02 },
        midtones: { x: 0.08, y: -0.06, luma: 0.01 },
        highlights: { x: 0.14, y: -0.14, luma: 0.02 },
      },
      curves: {
        master: [
          [0, 0.015],
          [0.24, 0.215],
          [0.76, 0.79],
          [1, 0.985],
        ],
      },
      hsl: {
        greens: { h: -10, s: -0.12, l: -0.04 },
        reds: { h: 4, s: 0.05, l: 0.02 },
      },
      sharpen: 0.35,
      vignette: 22,
    },
  },
  {
    id: "warm-kodak-film",
    name: "Warm Analog Film",
    badge: "FILM",
    easyDesc: "Creamy soft blacks and golden sunlit tones.",
    description: "Creamy lifted blacks, warm midtones, soft highlight rolloff, tactile film depth.",
    patch: {
      temp: 16,
      tint: 4,
      contrast: 1.08,
      highlights: -26,
      shadows: 14,
      fade: 24,
      saturation: 0.96,
      vibrance: 0.22,
      wheels: {
        shadows: { x: 0.04, y: 0.14, luma: 0.02 },
        midtones: { x: 0.15, y: -0.12, luma: 0.01 },
        highlights: { x: 0.18, y: -0.15, luma: -0.02 },
      },
      curves: {
        master: [
          [0, 0.03],
          [0.25, 0.235],
          [0.75, 0.775],
          [1, 0.96],
        ],
        blue: [
          [0, 0.025],
          [0.5, 0.48],
          [1, 0.93],
        ],
      },
      sharpen: 0.2,
      vignette: 32,
    },
  },
  {
    id: "moody-teal-amber",
    name: "Moody Cinema",
    badge: "CINE",
    easyDesc: "Deep cool shadows with warm glowing skin.",
    description: "Cool cyan-teal shadows paired with warm amber skin tones and deep contrast.",
    patch: {
      temp: 8,
      tint: -4,
      contrast: 1.14,
      highlights: -20,
      shadows: -10,
      saturation: 0.95,
      vibrance: 0.24,
      wheels: {
        shadows: { x: -0.24, y: 0.14, luma: -0.03 },
        midtones: { x: 0.18, y: -0.1, luma: 0.01 },
        highlights: { x: 0.14, y: -0.12, luma: 0.02 },
      },
      hsl: {
        blues: { h: -12, s: 0.18, l: -0.05 },
        reds: { h: 5, s: 0.1, l: 0 },
      },
      sharpen: 0.4,
      vignette: 36,
    },
  },
  {
    id: "crisp-daylight-tech",
    name: "Bright & Crisp Tech",
    badge: "TECH",
    easyDesc: "Punchy, clean whites and sharp details.",
    description: "Clean neutral whites, punchy micro-contrast, bright open shadows for product/desk shots.",
    patch: {
      temp: -5,
      tint: 0,
      exposure: 0.12,
      contrast: 1.09,
      highlights: -10,
      shadows: 22,
      saturation: 1.06,
      vibrance: 0.2,
      wheels: {
        shadows: { x: -0.08, y: 0.05, luma: 0 },
        midtones: { x: 0, y: 0, luma: 0.01 },
        highlights: { x: -0.06, y: -0.02, luma: 0.02 },
      },
      sharpen: 0.65,
      vignette: 8,
    },
  },
  {
    id: "noir-monochrome",
    name: "Editorial B&W",
    badge: "B&W",
    easyDesc: "Classic punchy black-and-white storytelling.",
    description: "High-contrast silver-gelatin black & white with subtle warm split-tone fade.",
    patch: {
      contrast: 1.24,
      highlights: -12,
      shadows: -8,
      fade: 18,
      saturation: 0.0,
      curves: {
        master: [
          [0, 0.02],
          [0.25, 0.2],
          [0.75, 0.81],
          [1, 0.98],
        ],
      },
      sharpen: 0.55,
      vignette: 38,
    },
  },
];

export const clamp = (v, min = 0, max = 1) => (v < min ? min : v > max ? max : v);
export const smoothstep = (e0, e1, x) => {
  const t = clamp((x - e0) / (e1 - e0), 0, 1);
  return t * t * (3 - 2 * t);
};
export const mix = (a, b, t) => a + (b - a) * t;

export function wheelXyToRgbOffset(x, y) {
  const r = Math.min(1, Math.hypot(x, y));
  if (r < 1e-5) return [0, 0, 0];
  const hueDeg = ((Math.atan2(x, -y) * 180) / Math.PI + 360) % 360;
  const [cr, cg, cb] = hsvToRgb(hueDeg, 1.0, 1.0);
  const avg = (cr + cg + cb) / 3;
  const mag = Math.pow(r, 1.15) * WHEEL_STRENGTH;
  return [(cr - avg) * mag, (cg - avg) * mag, (cb - avg) * mag];
}

export function hsvToRgb(hDeg, s, v) {
  const h = (((hDeg % 360) + 360) % 360) / 60;
  const c = v * s;
  const x = c * (1 - Math.abs((h % 2) - 1));
  const m = v - c;
  let r = 0,
    g = 0,
    b = 0;
  if (h < 1) [r, g, b] = [c, x, 0];
  else if (h < 2) [r, g, b] = [x, c, 0];
  else if (h < 3) [r, g, b] = [0, c, x];
  else if (h < 4) [r, g, b] = [0, x, c];
  else if (h < 5) [r, g, b] = [x, 0, c];
  else [r, g, b] = [c, 0, x];
  return [r + m, g + m, b + m];
}

export function rgbToHsl(r, g, b) {
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) * 0.5;
  const d = max - min;
  if (d < 1e-6) return [0, 0, l];
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h;
  if (max === r) h = (g - b) / d + (g < b ? 6 : 0);
  else if (max === g) h = (b - r) / d + 2;
  else h = (r - g) / d + 4;
  return [h * 60, s, l];
}

function hue2rgb(p, q, t) {
  let tt = t;
  if (tt < 0) tt += 1;
  if (tt > 1) tt -= 1;
  if (tt < 1 / 6) return p + (q - p) * 6 * tt;
  if (tt < 1 / 2) return q;
  if (tt < 2 / 3) return p + (q - p) * (2 / 3 - tt) * 6;
  return p;
}

export function hslToRgb(hDeg, s, l) {
  if (s <= 1e-6) return [l, l, l];
  const h = (((hDeg % 360) + 360) % 360) / 360;
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  return [hue2rgb(p, q, h + 1 / 3), hue2rgb(p, q, h), hue2rgb(p, q, h - 1 / 3)];
}

export function computeWbGains(temp, tint) {
  const t = clamp(temp / 100, -1, 1);
  const m = clamp(tint / 100, -1, 1);
  let r = 1 + (t >= 0 ? 0.34 * t : 0.24 * t);
  let g = 1 + (t >= 0 ? 0.04 * t : -0.02 * t);
  let b = 1 + (t >= 0 ? -0.34 * t : -0.38 * t);

  r *= 1 + 0.14 * m;
  g *= 1 - 0.28 * m;
  b *= 1 + 0.14 * m;

  r = Math.max(0.2, r);
  g = Math.max(0.2, g);
  b = Math.max(0.2, b);

  const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  return [r / lum, g / lum, b / lum];
}

export function tempToFfmpegKelvin(temp) {
  if (Math.abs(temp) < 0.5) return 6500;
  if (temp > 0) return Math.round(6500 - (temp / 100) * 3100);
  return Math.round(6500 + (-temp / 100) * 5000);
}

/**
 * Analyze raw RGB byte buffer(s) [r,g,b,...] and suggest a gentle, skin-safe Auto-Balance grade.
 */
export function computeAutoBalancePatch(rgbBytes) {
  const histL = new Uint32Array(256);
  let sumR = 0,
    sumG = 0,
    sumB = 0;
  let count = 0;
  for (let i = 0; i < rgbBytes.length; i += 3) {
    const r = rgbBytes[i],
      g = rgbBytes[i + 1],
      b = rgbBytes[i + 2];
    const l = Math.min(255, Math.round(0.2126 * r + 0.7152 * g + 0.0722 * b));
    histL[l]++;
    // Include mid-luminance non-clipped pixels for cast analysis
    if (l > 30 && l < 235) {
      sumR += r;
      sumG += g;
      sumB += b;
      count++;
    }
  }
  const totalPx = Math.max(1, rgbBytes.length / 3);
  const pct = (target) => {
    let acc = 0;
    const goal = totalPx * target;
    for (let i = 0; i < 256; i++) {
      acc += histL[i];
      if (acc >= goal) return i / 255;
    }
    return 1;
  };
  const p2 = pct(0.02);
  const p50 = pct(0.5);
  const p98 = pct(0.98);

  const actions = [];
  let exposure = 0;
  if (p50 < 0.36) {
    exposure = Number(clamp((0.42 - p50) * 1.4, 0.05, 0.55).toFixed(2));
    actions.push(`brightened exposure (+${exposure.toFixed(2)} EV)`);
  } else if (p50 > 0.65) {
    exposure = Number(clamp((0.56 - p50) * 1.1, -0.45, -0.05).toFixed(2));
    actions.push(`toned down exposure (${exposure.toFixed(2)} EV)`);
  }

  let shadows = 0;
  if (p2 < 0.06 && p50 < 0.45) {
    shadows = 18;
    actions.push("opened dark shadows (+18)");
  }

  let highlights = 0;
  if (p98 > 0.94) {
    highlights = -20;
    actions.push("protected bright highlights (-20)");
  }

  const dynRange = p98 - p2;
  let contrast = 1.04;
  if (dynRange < 0.55) {
    contrast = 1.12;
    actions.push("added contrast (+1.12)");
  }

  let temp = 0,
    tint = 0;
  if (count > 50) {
    const avgR = sumR / count / 255;
    const avgG = sumG / count / 255;
    const avgB = sumB / count / 255;
    // Gentle 35% gray-world nudge so natural lighting stays authentic
    const rbDelta = avgB - avgR;
    temp = Math.round(clamp(rbDelta * 85, -18, 18));
    const gmDelta = avgG - (avgR + avgB) * 0.5;
    tint = Math.round(clamp(gmDelta * 75, -12, 12));
    if (Math.abs(temp) >= 3) actions.push(`${temp > 0 ? "warmed" : "cooled"} white balance (${temp > 0 ? "+" : ""}${temp})`);
  }

  const vibrance = 0.15;
  const sharpen = 0.3;
  if (!actions.length) actions.push("polished contrast, vibrance & crispness");

  return {
    patch: {
      strength: 1.0,
      exposure,
      contrast,
      shadows,
      highlights,
      temp,
      tint,
      vibrance,
      sharpen,
    },
    summary: `Auto-balanced: ${actions.join(", ")}.`,
    metrics: { p2: Number(p2.toFixed(2)), p50: Number(p50.toFixed(2)), p98: Number(p98.toFixed(2)) },
  };
}

export function buildCurveLut(points, size = 256) {
  const pts = (points && points.length >= 2 ? points : [[0, 0], [1, 1]])
    .map(([x, y]) => [clamp(Number(x), 0, 1), clamp(Number(y), 0, 1)])
    .sort((a, b) => a[0] - b[0]);

  const clean = [];
  for (const pt of pts) {
    if (clean.length && Math.abs(pt[0] - clean[clean.length - 1][0]) < 1e-4) {
      clean[clean.length - 1] = pt;
    } else {
      clean.push(pt);
    }
  }
  if (clean.length < 2) {
    clean.unshift([0, clean[0]?.[1] ?? 0]);
    clean.push([1, clean[clean.length - 1]?.[1] ?? 1]);
  }

  const n = clean.length;
  const xs = clean.map((p) => p[0]);
  const ys = clean.map((p) => p[1]);
  const h = new Array(n - 1);
  const delta = new Array(n - 1);
  for (let i = 0; i < n - 1; i++) {
    h[i] = Math.max(1e-6, xs[i + 1] - xs[i]);
    delta[i] = (ys[i + 1] - ys[i]) / h[i];
  }

  const d = new Array(n).fill(0);
  if (n === 2) {
    d[0] = delta[0];
    d[1] = delta[0];
  } else {
    for (let i = 1; i < n - 1; i++) {
      if (delta[i - 1] * delta[i] <= 0) {
        d[i] = 0;
      } else {
        const w1 = 2 * h[i] + h[i - 1];
        const w2 = h[i] + 2 * h[i - 1];
        d[i] = (w1 + w2) / (w1 / delta[i - 1] + w2 / delta[i]);
      }
    }
    d[0] = ((2 * h[0] + h[1]) * delta[0] - h[0] * delta[1]) / (h[0] + h[1]);
    if (d[0] * delta[0] <= 0) d[0] = 0;
    else if (Math.abs(d[0]) > 3 * Math.abs(delta[0])) d[0] = 3 * delta[0];

    d[n - 1] = ((2 * h[n - 2] + h[n - 3]) * delta[n - 2] - h[n - 2] * delta[n - 3]) / (h[n - 2] + h[n - 3]);
    if (d[n - 1] * delta[n - 2] <= 0) d[n - 1] = 0;
    else if (Math.abs(d[n - 1]) > 3 * Math.abs(delta[n - 2])) d[n - 1] = 3 * delta[n - 2];
  }

  const lut = new Float32Array(size);
  let seg = 0;
  for (let i = 0; i < size; i++) {
    const x = i / (size - 1);
    if (x <= xs[0]) {
      lut[i] = ys[0];
      continue;
    }
    if (x >= xs[n - 1]) {
      lut[i] = ys[n - 1];
      continue;
    }
    while (seg < n - 2 && x > xs[seg + 1]) seg++;
    const t = (x - xs[seg]) / h[seg];
    const t2 = t * t;
    const t3 = t2 * t;
    const h00 = 2 * t3 - 3 * t2 + 1;
    const h10 = t3 - 2 * t2 + t;
    const h01 = -2 * t3 + 3 * t2;
    const h11 = t3 - t2;
    lut[i] = clamp(h00 * ys[seg] + h10 * h[seg] * d[seg] + h01 * ys[seg + 1] + h11 * h[seg] * d[seg + 1], 0, 1);
  }
  return lut;
}

export function sampleLut1D(lut, x) {
  const n = lut.length - 1;
  const pos = clamp(x, 0, 1) * n;
  const i0 = Math.floor(pos);
  const i1 = Math.min(n, i0 + 1);
  return mix(lut[i0], lut[i1], pos - i0);
}

export function parseCubeLut(text) {
  const lines = String(text).split(/\r?\n/);
  let title = "";
  let size = 0;
  let domainMin = [0, 0, 0];
  let domainMax = [1, 1, 1];
  const entries = [];

  for (const raw of lines) {
    const line = raw.replace(/#.*$/, "").trim();
    if (!line) continue;
    if (line.startsWith("TITLE")) {
      title = line.slice(5).trim().replace(/^"|"$/g, "");
      continue;
    }
    if (line.startsWith("LUT_3D_SIZE")) {
      size = parseInt(line.split(/\s+/)[1], 10);
      continue;
    }
    if (line.startsWith("DOMAIN_MIN")) {
      domainMin = line.split(/\s+/).slice(1, 4).map(Number);
      continue;
    }
    if (line.startsWith("DOMAIN_MAX")) {
      domainMax = line.split(/\s+/).slice(1, 4).map(Number);
      continue;
    }
    if (/^[A-Z_]+/.test(line)) continue;
    const parts = line.split(/\s+/);
    if (parts.length >= 3) {
      const r = Number(parts[0]);
      const g = Number(parts[1]);
      const b = Number(parts[2]);
      if (Number.isFinite(r) && Number.isFinite(g) && Number.isFinite(b)) {
        entries.push(r, g, b);
      }
    }
  }

  if (!size || entries.length !== size * size * size * 3) {
    throw new Error(`Invalid .cube LUT: expected ${size}^3 entries, got ${entries.length / 3}`);
  }

  return { title, size, domainMin, domainMax, data: new Float32Array(entries) };
}

export function sampleCubeLut3D(lut, rIn, gIn, bIn) {
  const { size, domainMin, domainMax, data } = lut;
  const nr = clamp((rIn - domainMin[0]) / Math.max(1e-6, domainMax[0] - domainMin[0]), 0, 1) * (size - 1);
  const ng = clamp((gIn - domainMin[1]) / Math.max(1e-6, domainMax[1] - domainMin[1]), 0, 1) * (size - 1);
  const nb = clamp((bIn - domainMin[2]) / Math.max(1e-6, domainMax[2] - domainMin[2]), 0, 1) * (size - 1);

  const r0 = Math.floor(nr),
    g0 = Math.floor(ng),
    b0 = Math.floor(nb);
  const r1 = Math.min(size - 1, r0 + 1),
    g1 = Math.min(size - 1, g0 + 1),
    b1 = Math.min(size - 1, b0 + 1);
  const fr = nr - r0,
    fg = ng - g0,
    fb = nb - b0;

  const idx = (ri, gi, bi) => ((bi * size + gi) * size + ri) * 3;
  const c000 = idx(r0, g0, b0),
    c100 = idx(r1, g0, b0);
  const c010 = idx(r0, g1, b0),
    c110 = idx(r1, g1, b0);
  const c001 = idx(r0, g0, b1),
    c101 = idx(r1, g0, b1);
  const c011 = idx(r0, g1, b1),
    c111 = idx(r1, g1, b1);

  const out = [0, 0, 0];
  for (let k = 0; k < 3; k++) {
    const x00 = mix(data[c000 + k], data[c100 + k], fr);
    const x10 = mix(data[c010 + k], data[c110 + k], fr);
    const x01 = mix(data[c001 + k], data[c101 + k], fr);
    const x11 = mix(data[c011 + k], data[c111 + k], fr);
    out[k] = mix(mix(x00, x10, fg), mix(x01, x11, fg), fb);
  }
  return out;
}

const HSL_BANDS = [
  { key: "reds", center: 0 },
  { key: "yellows", center: 60 },
  { key: "greens", center: 120 },
  { key: "cyans", center: 180 },
  { key: "blues", center: 240 },
  { key: "magentas", center: 300 },
];

export function prepareGradeContext(grade, externalLut = null) {
  const g = mergeWithDefault(grade);
  const wb = computeWbGains(g.temp, g.tint);
  const expMul = Math.pow(2, g.exposure);
  const wheelS = wheelXyToRgbOffset(g.wheels.shadows.x, g.wheels.shadows.y);
  const wheelM = wheelXyToRgbOffset(g.wheels.midtones.x, g.wheels.midtones.y);
  const wheelH = wheelXyToRgbOffset(g.wheels.highlights.x, g.wheels.highlights.y);
  const curveM = buildCurveLut(g.curves.master, 256);
  const curveR = buildCurveLut(g.curves.red, 256);
  const curveG = buildCurveLut(g.curves.green, 256);
  const curveB = buildCurveLut(g.curves.blue, 256);

  const hslActive = HSL_BANDS.some((b) => {
    const v = g.hsl[b.key];
    return Math.abs(v.h) > 0.01 || Math.abs(v.s) > 0.005 || Math.abs(v.l) > 0.005;
  });

  return { g, wb, expMul, wheelS, wheelM, wheelH, curveM, curveR, curveG, curveB, hslActive, externalLut };
}

export function evaluatePixel(rIn, gIn, bIn, ctx) {
  const { g, wb, expMul, wheelS, wheelM, wheelH, curveM, curveR, curveG, curveB, hslActive, externalLut } = ctx;
  let r = rIn,
    gr = gIn,
    b = bIn;

  if (externalLut && g.lutPlacement === "pre" && g.lutMix > 0.001) {
    const [lr, lg, lb] = sampleCubeLut3D(externalLut, r, gr, b);
    r = mix(r, lr, g.lutMix);
    gr = mix(gr, lg, g.lutMix);
    b = mix(b, lb, g.lutMix);
  }

  r = clamp(r * wb[0], 0, 1);
  gr = clamp(gr * wb[1], 0, 1);
  b = clamp(b * wb[2], 0, 1);

  if (Math.abs(g.exposure) > 0.001) {
    r = clamp(Math.pow(Math.pow(r, 2.2) * expMul, 1 / 2.2), 0, 1);
    gr = clamp(Math.pow(Math.pow(gr, 2.2) * expMul, 1 / 2.2), 0, 1);
    b = clamp(Math.pow(Math.pow(b, 2.2) * expMul, 1 / 2.2), 0, 1);
  }

  const blk = (g.blacks / 100) * 0.12;
  const wht = 1.0 - (g.whites / 100) * 0.12;
  if (Math.abs(blk) > 1e-4 || Math.abs(wht - 1.0) > 1e-4) {
    const span = Math.max(0.1, wht - blk);
    r = clamp((r - blk) / span, 0, 1);
    gr = clamp((gr - blk) / span, 0, 1);
    b = clamp((b - blk) / span, 0, 1);
  }

  if (Math.abs(g.contrast - 1.0) > 1e-4 || Math.abs(g.brightness) > 1e-4) {
    r = clamp((r - 0.5) * g.contrast + 0.5 + g.brightness, 0, 1);
    gr = clamp((gr - 0.5) * g.contrast + 0.5 + g.brightness, 0, 1);
    b = clamp((b - 0.5) * g.contrast + 0.5 + g.brightness, 0, 1);
  }
  if (Math.abs(g.gamma - 1.0) > 1e-4) {
    const invG = 1.0 / clamp(g.gamma, 0.25, 4.0);
    r = Math.pow(r, invG);
    gr = Math.pow(gr, invG);
    b = Math.pow(b, invG);
  }

  if (Math.abs(g.shadows) > 0.1 || Math.abs(g.highlights) > 0.1) {
    const lum = 0.2126 * r + 0.7152 * gr + 0.0722 * b;
    const sw = Math.pow(1.0 - lum, 2.2);
    const hw = Math.pow(lum, 2.2);
    const delta = (g.shadows / 100) * 0.28 * sw + (g.highlights / 100) * 0.28 * hw;
    r = clamp(r + delta, 0, 1);
    gr = clamp(gr + delta, 0, 1);
    b = clamp(b + delta, 0, 1);
  }

  {
    const lum = 0.2126 * r + 0.7152 * gr + 0.0722 * b;
    const wS = smoothstep(0.68, 0.0, lum);
    const wM = 4.0 * lum * (1.0 - lum);
    const wH = smoothstep(0.32, 1.0, lum);

    let dr = wheelS[0] * wS + wheelM[0] * wM + wheelH[0] * wH;
    let dg = wheelS[1] * wS + wheelM[1] * wM + wheelH[1] * wH;
    let db = wheelS[2] * wS + wheelM[2] * wM + wheelH[2] * wH;

    if (g.preserveLuma) {
      const lumaShift = 0.2126 * dr + 0.7152 * dg + 0.0722 * db;
      dr -= lumaShift;
      dg -= lumaShift;
      db -= lumaShift;
    }

    const lumaLift = g.wheels.shadows.luma * 0.25 * wS;
    const lumaGain = 1.0 + g.wheels.highlights.luma * 0.35 * wH;
    const lumaGamma = Math.pow(2.0, -g.wheels.midtones.luma * 0.55);

    r = clamp((r + dr + lumaLift) * lumaGain, 0, 1);
    gr = clamp((gr + dg + lumaLift) * lumaGain, 0, 1);
    b = clamp((b + db + lumaLift) * lumaGain, 0, 1);

    if (Math.abs(g.wheels.midtones.luma) > 1e-4) {
      r = Math.pow(r, lumaGamma);
      gr = Math.pow(gr, lumaGamma);
      b = Math.pow(b, lumaGamma);
    }
  }

  r = sampleLut1D(curveR, sampleLut1D(curveM, r));
  gr = sampleLut1D(curveG, sampleLut1D(curveM, gr));
  b = sampleLut1D(curveB, sampleLut1D(curveM, b));

  if (Math.abs(g.hue) > 0.05) {
    const rad = (g.hue * Math.PI) / 180;
    const c = Math.cos(rad),
      s = Math.sin(rad),
      k = 1 / 3,
      sq = Math.sqrt(k);
    const m00 = c + (1 - c) * k,
      m01 = (1 - c) * k - sq * s,
      m02 = (1 - c) * k + sq * s;
    const nr = clamp(r * m00 + gr * m01 + b * m02, 0, 1);
    const ng = clamp(r * m02 + gr * m00 + b * m01, 0, 1);
    const nb = clamp(r * m01 + gr * m02 + b * m00, 0, 1);
    r = nr;
    gr = ng;
    b = nb;
  }

  if (Math.abs(g.saturation - 1.0) > 1e-4 || Math.abs(g.vibrance) > 1e-4) {
    const lum = 0.2126 * r + 0.7152 * gr + 0.0722 * b;
    let satScale = g.saturation;
    if (Math.abs(g.vibrance) > 1e-4) {
      const curSat = Math.max(r, gr, b) - Math.min(r, gr, b);
      const skinGuard = r > gr && gr > b ? 0.45 : 1.0;
      satScale = Math.max(0, satScale + g.vibrance * (1.0 - curSat) * skinGuard);
    }
    r = clamp(mix(lum, r, satScale), 0, 1);
    gr = clamp(mix(lum, gr, satScale), 0, 1);
    b = clamp(mix(lum, b, satScale), 0, 1);
  }

  if (hslActive) {
    const [hDeg, sVal, lVal] = rgbToHsl(r, gr, b);
    const satMask = smoothstep(0.02, 0.14, sVal);
    if (satMask > 1e-4) {
      let dh = 0,
        ds = 0,
        dl = 0;
      for (const band of HSL_BANDS) {
        const adj = g.hsl[band.key];
        let diff = Math.abs(hDeg - band.center);
        if (diff > 180) diff = 360 - diff;
        if (diff < 60) {
          const w = Math.pow(Math.cos((diff / 60) * (Math.PI / 2)), 2);
          dh += adj.h * w;
          ds += adj.s * w;
          dl += adj.l * w;
        }
      }
      const nh = (hDeg + dh * satMask + 360) % 360;
      const ns = clamp(sVal * (1 + ds * satMask), 0, 1);
      const nl = clamp(lVal + dl * 0.35 * satMask, 0, 1);
      [r, gr, b] = hslToRgb(nh, ns, nl);
    }
  }

  if (g.fade > 0.1) {
    const lift = (g.fade / 100) * 0.14;
    r = clamp(r * (1 - lift) + lift, 0, 1);
    gr = clamp(gr * (1 - lift) + lift, 0, 1);
    b = clamp(b * (1 - lift) + lift, 0, 1);
  }

  if (externalLut && g.lutPlacement === "post" && g.lutMix > 0.001) {
    const [lr, lg, lb] = sampleCubeLut3D(externalLut, r, gr, b);
    r = clamp(mix(r, lr, g.lutMix), 0, 1);
    gr = clamp(mix(gr, lg, g.lutMix), 0, 1);
    b = clamp(mix(b, lb, g.lutMix), 0, 1);
  }

  // Apply master Look Intensity (0 = original, 1 = 100%, 1.5 = exaggerated)
  const st = clamp(g.strength ?? 1.0, 0, 1.5);
  if (Math.abs(st - 1.0) > 1e-4) {
    r = clamp(rIn + (r - rIn) * st, 0, 1);
    gr = clamp(gIn + (gr - gIn) * st, 0, 1);
    b = clamp(bIn + (b - bIn) * st, 0, 1);
  }

  return [r, gr, b];
}

export function generateCubeLut(grade, externalLut = null, size = 33, title = "Color Lab Grade") {
  const ctx = prepareGradeContext(grade, externalLut);
  const lines = [`TITLE "${title.replace(/"/g, "'")}"`, `LUT_3D_SIZE ${size}`, "DOMAIN_MIN 0.0 0.0 0.0", "DOMAIN_MAX 1.0 1.0 1.0"];
  const denom = size - 1;
  for (let bi = 0; bi < size; bi++) {
    const b = bi / denom;
    for (let gi = 0; gi < size; gi++) {
      const gr = gi / denom;
      for (let ri = 0; ri < size; ri++) {
        const r = ri / denom;
        const [or, og, ob] = evaluatePixel(r, gr, b, ctx);
        lines.push(`${or.toFixed(6)} ${og.toFixed(6)} ${ob.toFixed(6)}`);
      }
    }
  }
  return lines.join("\n") + "\n";
}

export function vignetteStrengthToAngle(vignette) {
  const v = clamp(vignette / 100, 0, 1.3);
  if (v <= 0.005) return 0;
  return 0.14 + v * 0.96;
}

export function hasColorTransform(grade) {
  const g = mergeWithDefault(grade);
  if (g.strength <= 0.005) return false;
  if (
    Math.abs(g.temp) > 0.1 ||
    Math.abs(g.tint) > 0.1 ||
    Math.abs(g.exposure) > 0.005 ||
    Math.abs(g.contrast - 1) > 0.005 ||
    Math.abs(g.brightness) > 0.005 ||
    Math.abs(g.gamma - 1) > 0.005 ||
    Math.abs(g.highlights) > 0.1 ||
    Math.abs(g.shadows) > 0.1 ||
    Math.abs(g.whites) > 0.1 ||
    Math.abs(g.blacks) > 0.1 ||
    Math.abs(g.fade) > 0.1 ||
    Math.abs(g.saturation - 1) > 0.005 ||
    Math.abs(g.vibrance) > 0.005 ||
    Math.abs(g.hue) > 0.1 ||
    (g.lutPath && g.lutMix > 0.005)
  ) {
    return true;
  }
  for (const w of [g.wheels.shadows, g.wheels.midtones, g.wheels.highlights]) {
    if (Math.hypot(w.x, w.y) > 0.005 || Math.abs(w.luma) > 0.005) return true;
  }
  for (const key of ["master", "red", "green", "blue"]) {
    const pts = g.curves[key];
    if (pts.length !== 2 || Math.hypot(pts[0][0], pts[0][1]) > 0.005 || Math.hypot(pts[1][0] - 1, pts[1][1] - 1) > 0.005) {
      return true;
    }
  }
  for (const b of HSL_BANDS) {
    const v = g.hsl[b.key];
    if (Math.abs(v.h) > 0.1 || Math.abs(v.s) > 0.005 || Math.abs(v.l) > 0.005) return true;
  }
  return false;
}

export function compileExactFfmpegFilter(grade, cubePathForFfmpeg) {
  const g = mergeWithDefault(grade);
  const st = clamp(g.strength ?? 1.0, 0, 1.5);
  const filters = [];

  if (hasColorTransform(g) && cubePathForFfmpeg) {
    const safePath = String(cubePathForFfmpeg).replace(/\\/g, "/").replace(/'/g, "\\'");
    filters.push(`lut3d=file='${safePath}':interp=tetrahedral`);
  }
  const effSharpen = g.sharpen * st;
  if (Math.abs(effSharpen) > 0.01) {
    filters.push(`unsharp=lx=5:ly=5:la=${clamp(effSharpen, -2, 3).toFixed(2)}`);
  }
  const vigAngle = vignetteStrengthToAngle(g.vignette * Math.min(1.2, st));
  if (vigAngle > 0.01) {
    filters.push(`vignette=angle=${vigAngle.toFixed(3)}`);
  }

  return filters.length ? filters.join(",") : "null";
}

export function compileParametricFfmpegFilter(grade) {
  const g = mergeWithDefault(grade);
  const st = clamp(g.strength ?? 1.0, 0, 1.5);
  if (st <= 0.005) return "null";
  const filters = [];

  const kelvin = tempToFfmpegKelvin(g.temp * st);
  if (kelvin !== 6500) {
    filters.push(`colortemperature=temperature=${kelvin}:mix=1:pl=0.4`);
  }

  const eqParts = [];
  const effContrast = clamp(1 + (g.contrast - 1) * st + (g.whites - g.blacks) * st * 0.001, 0.2, 3.0);
  const effBright = clamp((g.brightness + g.exposure * 0.12 + (g.fade / 100) * 0.04) * st, -1, 1);
  const effGamma = clamp(1 + (g.gamma * Math.pow(2, g.exposure * 0.22) - 1) * st, 0.1, 10);
  const effSat = clamp(1 + (g.saturation - 1) * st, 0, 3);
  if (Math.abs(effContrast - 1) > 0.005) eqParts.push(`contrast=${effContrast.toFixed(3)}`);
  if (Math.abs(effBright) > 0.005) eqParts.push(`brightness=${effBright.toFixed(3)}`);
  if (Math.abs(effGamma - 1) > 0.005) eqParts.push(`gamma=${effGamma.toFixed(3)}`);
  if (Math.abs(effSat - 1) > 0.005) eqParts.push(`saturation=${effSat.toFixed(3)}`);
  if (eqParts.length) filters.push(`eq=${eqParts.join(":")}`);

  if (Math.abs(g.vibrance * st) > 0.01) {
    filters.push(`vibrance=intensity=${clamp(g.vibrance * st, -2, 2).toFixed(2)}`);
  }
  if (Math.abs(g.hue * st) > 0.1) {
    filters.push(`hue=h=${(g.hue * st).toFixed(1)}`);
  }

  const cbS = wheelXyToRgbOffset(g.wheels.shadows.x, g.wheels.shadows.y);
  const cbM = wheelXyToRgbOffset(g.wheels.midtones.x, g.wheels.midtones.y);
  const cbH = wheelXyToRgbOffset(g.wheels.highlights.x, g.wheels.highlights.y);
  const cbParts = [];
  const addCb = (arr, sfx) => {
    const keys = ["r", "g", "b"];
    arr.forEach((v, i) => {
      if (Math.abs(v * st) > 0.004) cbParts.push(`${keys[i]}${sfx}=${clamp(v * st * 1.4, -1, 1).toFixed(3)}`);
    });
  };
  addCb(cbS, "s");
  addCb(cbM, "m");
  addCb(cbH, "h");
  if (cbParts.length) {
    if (g.preserveLuma) cbParts.push("pl=1");
    filters.push(`colorbalance=${cbParts.join(":")}`);
  }

  const curveArgs = [];
  const fmtPts = (pts) => pts.map(([x, y]) => `${x.toFixed(3)}/${clamp(x + (y - x) * st, 0, 1).toFixed(3)}`).join(" ");
  for (const [k, flag] of [
    ["master", "m"],
    ["red", "r"],
    ["green", "g"],
    ["blue", "b"],
  ]) {
    const pts = g.curves[k];
    if (pts.length !== 2 || Math.hypot(pts[0][0], pts[0][1]) > 0.005 || Math.hypot(pts[1][0] - 1, pts[1][1] - 1) > 0.005) {
      curveArgs.push(`${flag}='${fmtPts(pts)}'`);
    }
  }
  if (curveArgs.length) {
    filters.push(`curves=${curveArgs.join(":")}:interp=pchip`);
  }

  if (Math.abs(g.sharpen * st) > 0.01) {
    filters.push(`unsharp=lx=5:ly=5:la=${clamp(g.sharpen * st, -2, 3).toFixed(2)}`);
  }
  const vigAngle = vignetteStrengthToAngle(g.vignette * Math.min(1.2, st));
  if (vigAngle > 0.01) {
    filters.push(`vignette=angle=${vigAngle.toFixed(3)}`);
  }

  return filters.length ? filters.join(",") : "null";
}
