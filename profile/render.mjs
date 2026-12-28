import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";
import * as simpleIcons from "simple-icons";
import subsetFont from "subset-font";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const CONFIG_PATH = path.join(__dirname, "config.json");
const DATA_PATH = path.join(__dirname, "data", "github.json");
const CARDS_DIR = path.join(__dirname, "cards");
const README_PATH = path.join(ROOT, "README.md");

const FONT_400_PATH = path.join(
  ROOT,
  "node_modules",
  "@fontsource",
  "jetbrains-mono",
  "files",
  "jetbrains-mono-latin-400-normal.woff2"
);
const FONT_700_PATH = path.join(
  ROOT,
  "node_modules",
  "@fontsource",
  "jetbrains-mono",
  "files",
  "jetbrains-mono-latin-700-normal.woff2"
);

// Build lookup map for simple-icons by slug
const ICON_BY_SLUG = new Map();
for (const val of Object.values(simpleIcons)) {
  if (val && typeof val === "object" && val.slug && val.path) {
    ICON_BY_SLUG.set(val.slug, val);
  }
}

// Clean minimal line-icon fallbacks for logos not in simple-icons
const LINE_ICON_FALLBACKS = {
  visualstudiocode: `<g fill="none" stroke="CURRENT" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M17.5 3.5L21 5.2v13.6L17.5 20.5 7 12l10.5-8.5z"/><path d="M7 12L3.5 8.8 5 7l4.5 3.5"/><path d="M7 12l-3.5 3.2L5 17l4.5-3.5"/><path d="M17.5 3.5v17"/></g>`,
  linkedin: `<g fill="none" stroke="CURRENT" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="3"/><path d="M8 10.5v6"/><circle cx="8" cy="7.5" r="0.6" fill="CURRENT"/><path d="M12 16.5v-6m0 2.2c0-1.5 1.1-2.4 2.3-2.4 1.3 0 2.2.9 2.2 2.5v3.7"/></g>`,
  mail: `<g fill="none" stroke="CURRENT" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3.5 6.5l8.5 6.5 8.5-6.5"/></g>`,
  default: `<g fill="none" stroke="CURRENT" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="4" width="7" height="7" rx="1.2"/><rect x="13" y="4" width="7" height="7" rx="1.2"/><rect x="4" y="13" width="7" height="7" rx="1.2"/><rect x="13" y="13" width="7" height="7" rx="1.2"/></g>`,
};

// 5x7 crisp pixel bitmap font
const PIXEL_FONT = {
  A: ["01110", "10001", "10001", "11111", "10001", "10001", "10001"],
  B: ["11110", "10001", "10001", "11110", "10001", "10001", "11110"],
  C: ["01110", "10001", "10000", "10000", "10000", "10001", "01110"],
  D: ["11110", "10001", "10001", "10001", "10001", "10001", "11110"],
  E: ["11111", "10000", "10000", "11110", "10000", "10000", "11111"],
  F: ["11111", "10000", "10000", "11110", "10000", "10000", "10000"],
  G: ["01110", "10001", "10000", "10111", "10001", "10001", "01110"],
  H: ["10001", "10001", "10001", "11111", "10001", "10001", "10001"],
  I: ["01110", "00100", "00100", "00100", "00100", "00100", "01110"],
  J: ["00111", "00010", "00010", "00010", "10010", "10010", "01100"],
  K: ["10001", "10010", "10100", "11000", "10100", "10010", "10001"],
  L: ["10000", "10000", "10000", "10000", "10000", "10000", "11111"],
  M: ["10001", "11011", "10101", "10101", "10001", "10001", "10001"],
  N: ["10001", "11001", "10101", "10011", "10001", "10001", "10001"],
  O: ["01110", "10001", "10001", "10001", "10001", "10001", "01110"],
  P: ["11110", "10001", "10001", "11110", "10000", "10000", "10000"],
  Q: ["01110", "10001", "10001", "10001", "10101", "10010", "01101"],
  R: ["11110", "10001", "10001", "11110", "10100", "10010", "10001"],
  S: ["01111", "10000", "10000", "01110", "00001", "00001", "11110"],
  T: ["11111", "00100", "00100", "00100", "00100", "00100", "00100"],
  U: ["10001", "10001", "10001", "10001", "10001", "10001", "01110"],
  V: ["10001", "10001", "10001", "10001", "10001", "01010", "00100"],
  W: ["10001", "10001", "10001", "10101", "10101", "11011", "10001"],
  X: ["10001", "10001", "01010", "00100", "01010", "10001", "10001"],
  Y: ["10001", "10001", "01010", "00100", "00100", "00100", "00100"],
  Z: ["11111", "00001", "00010", "00100", "01000", "10000", "11111"],
  "0": ["01110", "10011", "10101", "10101", "11001", "10001", "01110"],
  "1": ["00100", "01100", "00100", "00100", "00100", "00100", "01110"],
  "2": ["01110", "10001", "00001", "00110", "01000", "10000", "11111"],
  "3": ["11110", "00001", "00001", "01110", "00001", "00001", "11110"],
  "4": ["00010", "00110", "01010", "10010", "11111", "00010", "00010"],
  "5": ["11111", "10000", "10000", "11110", "00001", "00001", "11110"],
  "6": ["01110", "10000", "10000", "11110", "10001", "10001", "01110"],
  "7": ["11111", "00001", "00010", "00100", "01000", "01000", "01000"],
  "8": ["01110", "10001", "10001", "01110", "10001", "10001", "01110"],
  "9": ["01110", "10001", "10001", "01111", "00001", "00001", "01110"],
  "-": ["00000", "00000", "00000", "11111", "00000", "00000", "00000"],
  ".": ["00000", "00000", "00000", "00000", "00000", "01100", "01100"],
  " ": ["000", "000", "000", "000", "000", "000", "000"],
};

function esc(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function shortHash(text) {
  return crypto.createHash("sha1").update(text).digest("hex").slice(0, 7);
}

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function seedFromString(str) {
  return crypto.createHash("sha1").update(str).digest().readUInt32BE(0);
}

function wrapText(text, maxChars, maxLines = 2) {
  const words = String(text || "").trim().split(/\s+/).filter(Boolean);
  const lines = [];
  let current = "";
  let idx = 0;

  while (idx < words.length) {
    const word = words[idx];
    const candidate = current ? `${current} ${word}` : word;
    if (candidate.length <= maxChars) {
      current = candidate;
      idx += 1;
    } else if (current) {
      lines.push(current);
      current = "";
      if (lines.length === maxLines) break;
    } else {
      lines.push(word.slice(0, maxChars - 1) + "…");
      idx += 1;
      if (lines.length === maxLines) break;
    }
  }
  if (current && lines.length < maxLines) {
    lines.push(current);
  }
  if (idx < words.length && lines.length > 0) {
    let last = lines[lines.length - 1];
    if (last.length > maxChars - 1) last = last.slice(0, maxChars - 1);
    lines[lines.length - 1] = last.replace(/[.,;:\s]+$/, "") + "…";
  }
  return lines;
}

function fmtShortDate(dateStr) {
  if (!dateStr) return "—";
  const d = new Date(`${dateStr}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return dateStr;
  return d.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
}

function fmtRange(streak) {
  if (!streak || !streak.count || !streak.start) return "No active days";
  if (streak.start === streak.end) return fmtShortDate(streak.start);
  return `${fmtShortDate(streak.start)} – ${fmtShortDate(streak.end)}`;
}

function renderIconMarkup(slug, size, color) {
  const icon = ICON_BY_SLUG.get(slug);
  if (icon) {
    const scale = (size / 24).toFixed(4);
    return `<g transform="scale(${scale})"><path d="${icon.path}" fill="${color}"/></g>`;
  }
  const fallback = (LINE_ICON_FALLBACKS[slug] || LINE_ICON_FALLBACKS.default).replaceAll(
    "CURRENT",
    color
  );
  const scale = (size / 24).toFixed(4);
  return `<g transform="scale(${scale})">${fallback}</g>`;
}

function buildSampleData() {
  const today = new Date("2026-12-28T00:00:00Z");
  const rng = mulberry32(20261228);
  const weeks = [];
  const start = new Date(today);
  start.setUTCDate(start.getUTCDate() - 52 * 7 - start.getUTCDay());
  let total = 0;

  for (let w = 0; w < 53; w++) {
    const days = [];
    for (let d = 0; d < 7; d++) {
      const cur = new Date(start);
      cur.setUTCDate(start.getUTCDate() + w * 7 + d);
      if (cur > today) continue;
      const inLongest = w >= 38 && w <= 39 && d >= 1 && d <= 6;
      const inCurrent = w === 52 && d <= today.getUTCDay() && d >= Math.max(0, today.getUTCDay() - 1);
      let count = 0;
      if (inLongest) count = 2 + Math.floor(rng() * 5);
      else if (inCurrent) count = 1 + Math.floor(rng() * 3);
      else if (rng() > 0.72) count = 1 + Math.floor(rng() * 4);
      total += count;
      const level = count === 0 ? 0 : Math.min(4, Math.ceil(count / 2));
      days.push({
        date: cur.toISOString().slice(0, 10),
        count,
        level,
      });
    }
    weeks.push(days);
  }

  const flat = weeks.flat();
  let longest = { count: 0, start: null, end: null };
  let run = { count: 0, start: null, end: null };
  for (const day of flat) {
    if (day.count > 0) {
      if (run.count === 0) run.start = day.date;
      run.end = day.date;
      run.count += 1;
      if (run.count > longest.count) longest = { ...run };
    } else {
      run = { count: 0, start: null, end: null };
    }
  }
  let current = { count: 0, start: null, end: null };
  for (let i = flat.length - 1; i >= 0; i--) {
    if (flat[i].count > 0) {
      if (current.count === 0) current.end = flat[i].date;
      current.start = flat[i].date;
      current.count += 1;
    } else if (current.count > 0) {
      break;
    }
  }

  return {
    sample: true,
    stats: { commits: 128, prs: 14, issues: 9, stars: 26, repos: 8, followers: 18 },
    languages: [
      { name: "JavaScript", percent: 38, size: 38000 },
      { name: "Python", percent: 28, size: 28000 },
      { name: "Java", percent: 18, size: 18000 },
      { name: "HTML", percent: 10, size: 10000 },
      { name: "CSS", percent: 6, size: 6000 },
    ],
    calendar: { total, weeks, streaks: { current, longest } },
  };
}

async function buildPortraitGrid(photoPath, gridSize = 40) {
  const absPath = path.isAbsolute(photoPath) ? photoPath : path.join(ROOT, photoPath);
  try {
    await fs.access(absPath);
  } catch {
    return null;
  }

  const { data, info } = await sharp(absPath)
    .resize(gridSize, gridSize, {
      fit: "cover",
      position: sharp.strategy.attention,
    })
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  const ch = info.channels;
  const px = (x, y) => {
    const i = (y * gridSize + x) * ch;
    return [data[i], data[i + 1], data[i + 2], data[i + 3]];
  };

  // Sample border ring to estimate plain background colour
  const border = [];
  for (let i = 0; i < gridSize; i++) {
    border.push(px(i, 0), px(i, gridSize - 1), px(0, i), px(gridSize - 1, i));
  }
  const med = (idx) => {
    const vals = border.map((p) => p[idx]).sort((a, b) => a - b);
    return vals[Math.floor(vals.length / 2)];
  };
  const bgR = med(0);
  const bgG = med(1);
  const bgB = med(2);

  // Flood-fill plain background from border ring so AA halo pixels around hair stay clean
  const distToBg = (p) =>
    Math.hypot(p[0] - bgR, p[1] - bgG, p[2] - bgB);
  const closeCount = border.filter((p) => distToBg(p) < 36).length;
  const hasPlainBg = closeCount / border.length > 0.55;

  const bgMask = new Uint8Array(gridSize * gridSize);
  if (hasPlainBg) {
    const queue = [];
    const pushIfBg = (x, y, thresh) => {
      if (x < 0 || y < 0 || x >= gridSize || y >= gridSize) return;
      const i = y * gridSize + x;
      if (bgMask[i]) return;
      const p = px(x, y);
      if (p[3] < 32 || distToBg(p) < thresh) {
        bgMask[i] = 1;
        queue.push([x, y]);
      }
    };
    for (let i = 0; i < gridSize; i++) {
      pushIfBg(i, 0, 56);
      pushIfBg(i, gridSize - 1, 56);
      pushIfBg(0, i, 56);
      pushIfBg(gridSize - 1, i, 56);
    }
    let head = 0;
    while (head < queue.length) {
      const [x, y] = queue[head++];
      pushIfBg(x + 1, y, 48);
      pushIfBg(x - 1, y, 48);
      pushIfBg(x, y + 1, 48);
      pushIfBg(x, y - 1, 48);
    }
    // Remove 1px bright fringe pixels directly touching the flood-filled background
    const fringe = [];
    for (let y = 0; y < gridSize; y++) {
      for (let x = 0; x < gridSize; x++) {
        const i = y * gridSize + x;
        if (bgMask[i]) continue;
        const p = px(x, y);
        const lum = 0.299 * p[0] + 0.587 * p[1] + 0.114 * p[2];
        const touchesBg =
          (x > 0 && bgMask[i - 1]) ||
          (x < gridSize - 1 && bgMask[i + 1]) ||
          (y > 0 && bgMask[i - gridSize]) ||
          (y < gridSize - 1 && bgMask[i + gridSize]);
        if (touchesBg && lum > 155) fringe.push(i);
      }
    }
    for (const i of fringe) bgMask[i] = 1;
  }

  // Luminance of non-background pixels to normalize into 7 shades (1..7)
  const fgLum = [];
  const rawCells = [];
  for (let y = 0; y < gridSize; y++) {
    for (let x = 0; x < gridSize; x++) {
      const p = px(x, y);
      const isBg = p[3] < 32 || (hasPlainBg && bgMask[y * gridSize + x] === 1);
      const lum = 0.299 * p[0] + 0.587 * p[1] + 0.114 * p[2];
      rawCells.push({ x, y, isBg, lum });
      if (!isBg) fgLum.push(lum);
    }
  }

  let minL = 0;
  let maxL = 255;
  if (fgLum.length > 0) {
    fgLum.sort((a, b) => a - b);
    const p25 = fgLum[Math.floor(fgLum.length * 0.25)];
    const p75 = fgLum[Math.floor(fgLum.length * 0.75)];
    minL = fgLum[Math.floor(fgLum.length * 0.05)];
    maxL = fgLum[Math.floor(fgLum.length * 0.95)];
    if (p75 - p25 < 16) {
      // Flat foreground (e.g., GitHub identicon): snap cleanly & discard bright AA fringe
      const fgR = rawCells.reduce((s, c, idx) => s + (c.isBg ? 0 : data[idx * ch]), 0) / fgLum.length;
      const fgG = rawCells.reduce((s, c, idx) => s + (c.isBg ? 0 : data[idx * ch + 1]), 0) / fgLum.length;
      const fgB = rawCells.reduce((s, c, idx) => s + (c.isBg ? 0 : data[idx * ch + 2]), 0) / fgLum.length;
      return rawCells.map(({ x, y, isBg }, idx) => {
        if (isBg) return { x, y, shade: 0 };
        const distFg = Math.hypot(
          data[idx * ch] - fgR,
          data[idx * ch + 1] - fgG,
          data[idx * ch + 2] - fgB
        );
        return { x, y, shade: distFg < 45 ? 5 : 0 };
      });
    }
  }

  return rawCells.map(({ x, y, isBg, lum }) => {
    if (isBg) return { x, y, shade: 0 };
    const norm = Math.max(0, Math.min(1, (lum - minL) / (maxL - minL)));
    // 1..7 (darkest = 7, brightest = 1)
    const shade = 7 - Math.round(norm * 6);
    return { x, y, shade };
  });
}

function makeFontSubsetBuilder(font400Buf, font700Buf) {
  const cache = new Map();
  return async function getFontCss(chars, needsBold = true) {
    const uniq = Array.from(new Set([" ", ...chars])).sort().join("");
    const key = `${needsBold ? "B" : "R"}:${uniq}`;
    if (cache.has(key)) return cache.get(key);

    const sub400 = await subsetFont(font400Buf, uniq, { targetFormat: "woff2" });
    let css = `@font-face{font-family:'JetBrains Mono';font-style:normal;font-weight:400;font-display:swap;src:url(data:font/woff2;base64,${sub400.toString("base64")}) format('woff2');}`;
    if (needsBold) {
      const sub700 = await subsetFont(font700Buf, uniq, { targetFormat: "woff2" });
      css += `@font-face{font-family:'JetBrains Mono';font-style:normal;font-weight:700;font-display:swap;src:url(data:font/woff2;base64,${sub700.toString("base64")}) format('woff2');}`;
    }
    cache.set(key, css);
    return css;
  };
}

function wrapSvg({ width, height, title, fontCss, styles, body }) {
  const reduced = `@media (prefers-reduced-motion:reduce){*{animation:none!important;transition:none!important}}`;
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="${esc(title)}">
  <title>${esc(title)}</title>
  <style>${fontCss}${styles}${reduced}</style>
  ${body}
</svg>
`;
}

function cardFrame(width, height, p, rx = 18) {
  return `<rect x="0.75" y="0.75" width="${width - 1.5}" height="${height - 1.5}" rx="${rx}" fill="${p.bg}" stroke="${p.border}" stroke-width="1.5"/>`;
}

function sampleBadge(x, y, p) {
  return `<g>
    <rect x="${x}" y="${y}" width="92" height="22" rx="6" fill="${p.squares[1]}" stroke="${p.border}" stroke-width="1"/>
    <text x="${x + 46}" y="${y + 14.5}" text-anchor="middle" font-family="'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,Consolas,monospace" font-size="10" font-weight="700" fill="${p.text}">Sample data</text>
  </g>`;
}

// Generate staggered opacity pop-in keyframes sharing the same cycle duration
function buildPopKeyframes(prefix, buckets, buildStartPct = 2, buildEndPct = 28, holdEndPct = 86, clearEndPct = 94) {
  let css = "";
  for (let b = 0; b < buckets; b++) {
    const start = +(buildStartPct + (b / Math.max(1, buckets - 1)) * (buildEndPct - buildStartPct)).toFixed(2);
    const mid = +(start + 3.2).toFixed(2);
    css += `@keyframes ${prefix}${b}{0%,${start}%{opacity:0;transform:scale(.45)}${mid}%,${holdEndPct}%{opacity:1;transform:scale(1)}${clearEndPct}%,100%{opacity:0;transform:scale(.45)}}`;
    css += `.${prefix}${b}{opacity:1;transform-box:fill-box;transform-origin:center;animation:${prefix}${b} var(--dur) ease-out infinite}`;
  }
  return css;
}

// ------------------------------------------------------------
// 1. HEADER CARD (1280 x 420)
// ------------------------------------------------------------
async function renderHeader(config, portraitCells, mode, p, getFontCss) {
  const W = 1280;
  const H = 420;
  const dur = "12s";

  // Left: 40x40 rounded-square portrait
  const gridN = 40;
  const pSize = 344;
  const pStep = pSize / gridN;
  const pCell = +(pStep - 1.5).toFixed(2);
  const pX0 = 36;
  const pY0 = 38;

  const pBuckets = 16;
  let portraitRects = "";
  const cells =
    portraitCells ||
    Array.from({ length: gridN * gridN }, (_, i) => ({
      x: i % gridN,
      y: Math.floor(i / gridN),
      shade: 0,
    }));

  // Flip shades between light and dark so portrait always reads naturally
  for (const c of cells) {
    const rx = +(pX0 + c.x * pStep).toFixed(2);
    const ry = +(pY0 + c.y * pStep).toFixed(2);
    if (c.shade === 0) {
      portraitRects += `<rect x="${rx}" y="${ry}" width="${pCell}" height="${pCell}" rx="1.6" fill="${p.portrait[0]}"/>`;
    } else {
      const idx = mode === "dark" ? 8 - c.shade : c.shade; // flip 1..7 -> 7..1
      const fill = p.portrait[Math.max(1, Math.min(7, idx))];
      const bucket = Math.min(
        pBuckets - 1,
        Math.floor(((c.x + c.y) / (gridN * 2 - 2)) * pBuckets)
      );
      portraitRects += `<rect class="pf${bucket}" x="${rx}" y="${ry}" width="${pCell}" height="${pCell}" rx="1.6" fill="${fill}"/>`;
    }
  }

  // Right: Name in 5x7 pixel font over a contribution-style square grid
  const upperName = config.name.toUpperCase();
  const glyphs = upperName.split("").map((ch) => PIXEL_FONT[ch] || PIXEL_FONT[" "]);
  const textCols = glyphs.reduce((acc, g, i) => acc + g[0].length + (i < glyphs.length - 1 ? 1 : 0), 0);
  const padX = 2;
  const padY = 2;
  const totalCols = textCols + padX * 2;
  const totalRows = 7 + padY * 2;

  const nameBoxX = 432;
  const nameBoxW = 804;
  const nameBoxY = 66;
  const nStep = Math.min(18.5, Math.floor((nameBoxW / totalCols) * 10) / 10);
  const nCell = +(nStep - 2.4).toFixed(2);
  const gridW = totalCols * nStep;
  const gridH = totalRows * nStep;
  const gx0 = +(nameBoxX + (nameBoxW - gridW) / 2).toFixed(2);
  const gy0 = +(nameBoxY + (192 - gridH) / 2).toFixed(2);

  // Build bitmap map
  const litSet = new Set();
  let cx = padX;
  for (const g of glyphs) {
    for (let r = 0; r < 7; r++) {
      for (let c = 0; c < g[r].length; c++) {
        if (g[r][c] === "1") litSet.add(`${cx + c},${padY + r}`);
      }
    }
    cx += g[0].length + 1;
  }

  const rng = mulberry32(seedFromString(config.name));
  const nBuckets = 16;
  let nameRects = "";
  let shimmerRects = "";

  for (let r = 0; r < totalRows; r++) {
    for (let c = 0; c < totalCols; c++) {
      const x = +(gx0 + c * nStep).toFixed(2);
      const y = +(gy0 + r * nStep).toFixed(2);
      const isLit = litSet.has(`${c},${r}`);
      const randLevel = rng() > 0.62 ? 1 + Math.floor(rng() * 3) : 0;
      const bgFill = p.squares[randLevel];
      const bucket = Math.min(nBuckets - 1, Math.floor((c / totalCols) * nBuckets));

      if (isLit) {
        // Underlay random square visible briefly at start of loop, then lit name square pops over it
        nameRects += `<rect class="nb${bucket}" x="${x}" y="${y}" width="${nCell}" height="${nCell}" rx="2.6" fill="${bgFill}"/>`;
        nameRects += `<rect class="nl${bucket}" x="${x}" y="${y}" width="${nCell}" height="${nCell}" rx="2.6" fill="${p.squares[3]}"/>`;
        shimmerRects += `<rect x="${x}" y="${y}" width="${nCell}" height="${nCell}" rx="2.6" fill="${p.shimmer}"/>`;
      } else {
        nameRects += `<rect class="nd" x="${x}" y="${y}" width="${nCell}" height="${nCell}" rx="2.6" fill="${p.squares[0]}"/>`;
        if (randLevel > 0) {
          nameRects += `<rect class="nbg" x="${x}" y="${y}" width="${nCell}" height="${nCell}" rx="2.6" fill="${bgFill}"/>`;
        }
      }
    }
  }

  // Meta lines beneath name
  const roleText = (config.role || "").trim();
  const locText = (config.location || "").trim();
  const metaLine = roleText && locText ? `${roleText}  ·  ${locText}` : roleText || locText;
  const handleLine = `@${config.username}`;
  const clipId = `name-clip-${mode}`;
  const gradId = `shimmer-grad-${mode}`;

  const chars = `${config.name}${roleText}${locText}${handleLine}·_`;
  const fontCss = await getFontCss(chars, true);

  let styles = `:root{--dur:${dur}}`;
  styles += buildPopKeyframes("pf", pBuckets, 1, 24, 86, 94);
  for (let b = 0; b < nBuckets; b++) {
    const t0 = +(6 + (b / (nBuckets - 1)) * 22).toFixed(2);
    const t1 = +(t0 + 3.5).toFixed(2);
    styles += `@keyframes nl${b}{0%,${t0}%{opacity:0;transform:scale(.6)}${t1}%,86%{opacity:1;transform:scale(1)}94%,100%{opacity:0;transform:scale(.6)}}`;
    styles += `.nl${b}{opacity:1;transform-box:fill-box;transform-origin:center;animation:nl${b} var(--dur) ease-out infinite}`;
    styles += `@keyframes nb${b}{0%,${t0}%{opacity:1}${t1}%,86%{opacity:.1}94%,100%{opacity:1}}`;
    styles += `.nb${b}{opacity:.1;animation:nb${b} var(--dur) linear infinite}`;
  }
  styles += `@keyframes nbg{0%,6%{opacity:1}28%,86%{opacity:.14}94%,100%{opacity:1}}.nbg{opacity:.14;animation:nbg var(--dur) ease infinite}`;
  styles += `@keyframes sweep{0%,34%{transform:translateX(-220px);opacity:0}38%{opacity:.78}54%{opacity:.78}58%,100%{transform:translateX(${W + 160}px);opacity:0}}.shimmer-bar{opacity:0;animation:sweep var(--dur) ease-in-out infinite}`;
  styles += `@keyframes metaFade{0%,22%{opacity:0;transform:translateY(6px)}29%,86%{opacity:1;transform:translateY(0)}94%,100%{opacity:0;transform:translateY(6px)}}.meta{opacity:1;animation:metaFade var(--dur) ease-out infinite}`;

  const body = `
    <defs>
      <clipPath id="${clipId}">${shimmerRects}</clipPath>
      <linearGradient id="${gradId}" x1="0%" y1="0%" x2="100%" y2="0%">
        <stop offset="0%" stop-color="${p.shimmer}" stop-opacity="0"/>
        <stop offset="50%" stop-color="${p.shimmer}" stop-opacity="0.95"/>
        <stop offset="100%" stop-color="${p.shimmer}" stop-opacity="0"/>
      </linearGradient>
    </defs>
    ${cardFrame(W, H, p)}
    <rect x="${pX0 - 10}" y="${pY0 - 10}" width="${pSize + 20}" height="${pSize + 20}" rx="12" fill="none" stroke="${p.border}" stroke-width="1"/>
    ${portraitRects}
    <rect x="424" y="42" width="820" height="236" rx="12" fill="none" stroke="${p.border}" stroke-width="1" stroke-dasharray="3 4"/>
    ${nameRects}
    <g clip-path="url(#${clipId})">
      <rect class="shimmer-bar" x="0" y="${gy0 - 10}" width="180" height="${gridH + 20}" fill="url(#${gradId})"/>
    </g>
    <g class="meta">
      <rect x="424" y="302" width="10" height="10" rx="2.2" fill="${p.squares[3]}"/>
      <text x="446" y="311" font-family="'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,Consolas,monospace" font-size="16" font-weight="700" fill="${p.text}">${esc(handleLine)}</text>
      ${metaLine ? `<text x="424" y="346" font-family="'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,Consolas,monospace" font-size="15" font-weight="400" fill="${p.muted}">${esc(metaLine)}</text>` : ""}
      <line x1="424" y1="368" x2="1244" y2="368" stroke="${p.border}" stroke-width="1"/>
      <text x="424" y="388" font-family="'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,Consolas,monospace" font-size="11" font-weight="400" fill="${p.muted}">profile // squares</text>
      <g transform="translate(1154,377)">
        ${p.squares.map((c, i) => `<rect x="${i * 18}" y="0" width="12" height="12" rx="2.5" fill="${c}"/>`).join("")}
      </g>
    </g>
  `;

  return wrapSvg({
    width: W,
    height: H,
    title: `${config.name} (${handleLine})`,
    fontCss,
    styles,
    body,
  });
}

// ------------------------------------------------------------
// 2. ABOUT CARD — git log --graph (1280 x dynamic)
// ------------------------------------------------------------
async function renderAbout(config, p, getFontCss) {
  const W = 1280;
  const rows = config.about || [];
  const rowH = 54;
  const topY = 82;
  const H = topY + rows.length * rowH + 30;
  const dur = "11s";

  const hashes = rows.map((r) => shortHash(`${r.date}:${r.message}`));
  const chars =
    `git log --graph --oneline (HEAD -> main) ABOUT` +
    rows.map((r, i) => `${r.date}${r.message}${hashes[i]}`).join("");
  const fontCss = await getFontCss(chars, true);

  let styles = `:root{--dur:${dur}}`;
  const lineLen = Math.max(10, (rows.length - 1) * rowH);
  styles += `@keyframes branchDraw{0%,3%{stroke-dashoffset:${lineLen}}26%,86%{stroke-dashoffset:0}94%,100%{stroke-dashoffset:${lineLen}}}`;
  styles += `.branch-line{stroke-dasharray:${lineLen};stroke-dashoffset:0;animation:branchDraw var(--dur) ease-out infinite}`;

  let rowsMarkup = "";
  rows.forEach((row, i) => {
    const cy = topY + i * rowH + 22;
    const t0 = +(4 + (i / Math.max(1, rows.length)) * 18).toFixed(2);
    const t1 = +(t0 + 4.5).toFixed(2);
    styles += `@keyframes cm${i}{0%,${t0}%{opacity:0;transform:translateX(-10px)}${t1}%,86%{opacity:1;transform:translateX(0)}94%,100%{opacity:0;transform:translateX(-10px)}}`;
    styles += `.cm${i}{opacity:1;animation:cm${i} var(--dur) ease-out infinite}`;

    const isHead = i === 0;
    const hashX = 82;
    const headPillW = 148;
    const msgX = isHead ? hashX + 94 + headPillW + 14 : hashX + 94;

    rowsMarkup += `<g class="cm${i}">
      <rect x="44" y="${cy - 7}" width="14" height="14" rx="3.2" fill="${isHead ? p.squares[3] : p.squares[2]}" stroke="${p.bg}" stroke-width="2"/>
      <text x="${hashX}" y="${cy + 5}" font-family="'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,Consolas,monospace" font-size="14" font-weight="700" fill="${p.squares[3]}">${hashes[i]}</text>
      ${
        isHead
          ? `<rect x="${hashX + 90}" y="${cy - 12}" width="${headPillW}" height="24" rx="6" fill="${p.squares[1]}" stroke="${p.squares[3]}" stroke-width="1"/>
             <text x="${hashX + 90 + headPillW / 2}" y="${cy + 4.5}" text-anchor="middle" font-family="'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,Consolas,monospace" font-size="11.5" font-weight="700" fill="${p.text}">(HEAD -&gt; main)</text>`
          : ""
      }
      <text x="${msgX}" y="${cy + 5}" font-family="'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,Consolas,monospace" font-size="15" font-weight="400" fill="${p.text}">${esc(row.message)}</text>
      <text x="${W - 40}" y="${cy + 5}" text-anchor="end" font-family="'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,Consolas,monospace" font-size="13" font-weight="400" fill="${p.muted}">${esc(row.date)}</text>
    </g>`;
  });

  const body = `
    ${cardFrame(W, H, p)}
    <rect x="34" y="28" width="12" height="12" rx="2.5" fill="${p.squares[3]}"/>
    <text x="56" y="39" font-family="'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,Consolas,monospace" font-size="13" font-weight="700" letter-spacing="1.4" fill="${p.muted}">ABOUT</text>
    <text x="${W - 40}" y="39" text-anchor="end" font-family="'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,Consolas,monospace" font-size="13" font-weight="400" fill="${p.muted}">$ git log --graph --oneline</text>
    <line x1="34" y1="56" x2="${W - 34}" y2="56" stroke="${p.border}" stroke-width="1"/>
    ${
      rows.length > 1
        ? `<line class="branch-line" x1="51" y1="${topY + 22}" x2="51" y2="${topY + (rows.length - 1) * rowH + 22}" stroke="${p.squares[3]}" stroke-width="2.5" stroke-linecap="round"/>`
        : ""
    }
    ${rowsMarkup}
  `;

  return wrapSvg({
    width: W,
    height: H,
    title: "About — git log",
    fontCss,
    styles,
    body,
  });
}

// ------------------------------------------------------------
// 3. STACK CARD — 8 square tiles per row (1280 x dynamic)
// ------------------------------------------------------------
async function renderStack(config, p, getFontCss) {
  const W = 1280;
  const items = (config.stack || []).slice(0, 16);
  const cols = 8;
  const rows = Math.ceil(items.length / cols) || 1;
  const gap = 16;
  const padX = 36;
  const tileW = Math.floor((W - padX * 2 - gap * (cols - 1)) / cols);
  const tileH = 120;
  const topY = 78;
  const H = topY + rows * tileH + (rows - 1) * gap + 34;
  const dur = "12s";

  const chars = `STACK${items.length} tools` + items.map((t) => t.name).join("");
  const fontCss = await getFontCss(chars, true);

  let styles = `:root{--dur:${dur}}`;
  const count = items.length || 1;
  let tilesMarkup = "";

  items.forEach((item, i) => {
    const col = i % cols;
    const row = Math.floor(i / cols);
    const x = padX + col * (tileW + gap);
    const y = topY + row * (tileH + gap);

    const t0 = +(2 + (i / count) * 24).toFixed(2);
    const t1 = +(t0 + 4.5).toFixed(2);
    styles += `@keyframes flip${i}{0%,${t0}%{opacity:0;transform:scaleX(0)}${t1}%,86%{opacity:1;transform:scaleX(1)}94%,100%{opacity:0;transform:scaleX(0)}}`;
    styles += `.flip${i}{opacity:1;transform-box:fill-box;transform-origin:center;animation:flip${i} var(--dur) ease-out infinite}`;

    const iconSize = 36;
    const iconX = x + (tileW - iconSize) / 2;
    const iconY = y + 26;

    tilesMarkup += `<g class="flip${i}">
      <rect x="${x}" y="${y}" width="${tileW}" height="${tileH}" rx="12" fill="${p.squares[0]}" stroke="${p.border}" stroke-width="1"/>
      <rect x="${x + tileW - 14}" y="${y + 8}" width="6" height="6" rx="1.4" fill="${p.squares[(i % 3) + 2]}"/>
      <g transform="translate(${iconX}, ${iconY})">
        ${renderIconMarkup(item.slug, iconSize, p.text)}
      </g>
      <text x="${x + tileW / 2}" y="${y + tileH - 22}" text-anchor="middle" font-family="'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,Consolas,monospace" font-size="12.5" font-weight="700" fill="${p.text}">${esc(item.name)}</text>
    </g>`;
  });

  const body = `
    ${cardFrame(W, H, p)}
    <rect x="34" y="28" width="12" height="12" rx="2.5" fill="${p.squares[3]}"/>
    <text x="56" y="39" font-family="'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,Consolas,monospace" font-size="13" font-weight="700" letter-spacing="1.4" fill="${p.muted}">STACK</text>
    <text x="${W - 36}" y="39" text-anchor="end" font-family="'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,Consolas,monospace" font-size="12.5" font-weight="400" fill="${p.muted}">${items.length} tools</text>
    <line x1="34" y1="56" x2="${W - 34}" y2="56" stroke="${p.border}" stroke-width="1"/>
    ${tilesMarkup}
  `;

  return wrapSvg({
    width: W,
    height: H,
    title: "Tech Stack",
    fontCss,
    styles,
    body,
  });
}

// ------------------------------------------------------------
// 4. STATS CARD — half width (630 x 340), log-scale block towers
// ------------------------------------------------------------
async function renderStats(data, p, getFontCss) {
  const W = 630;
  const H = 340;
  const dur = "10s";
  const metrics = [
    { label: "Commits", value: data.stats.commits },
    { label: "PRs", value: data.stats.prs },
    { label: "Issues", value: data.stats.issues },
    { label: "Stars", value: data.stats.stars },
    { label: "Repos", value: data.stats.repos },
  ];

  const chars = `STATS Sample data log scale` + metrics.map((m) => `${m.label}${m.value}`).join("");
  const fontCss = await getFontCss(chars, true);

  const maxBlocks = 9;
  const maxVal = Math.max(10, ...metrics.map((m) => m.value));
  const colW = 104;
  const startX = 55;
  const baseY = 278;
  const blockW = 54;
  const blockH = 15;
  const blockGap = 4;

  let styles = `:root{--dur:${dur}}`;
  let towersMarkup = "";

  metrics.forEach((m, colIdx) => {
    const cx = startX + colIdx * colW + blockW / 2;
    const x = startX + colIdx * colW;
    const blocks =
      m.value <= 0
        ? 0
        : Math.min(
            maxBlocks,
            Math.max(1, Math.round((Math.log10(m.value + 1) / Math.log10(maxVal + 1)) * maxBlocks))
          );

    // Baseline placeholder slot
    towersMarkup += `<rect x="${x}" y="${baseY - 4}" width="${blockW}" height="4" rx="2" fill="${p.squares[0]}"/>`;

    for (let b = 0; b < blocks; b++) {
      const by = baseY - 10 - b * (blockH + blockGap) - blockH;
      const colorIdx = Math.min(4, 1 + Math.floor((b / Math.max(1, maxBlocks - 1)) * 3.9));
      const t0 = +(3 + colIdx * 3.5 + b * 1.4).toFixed(2);
      const t1 = +(t0 + 3.8).toFixed(2);
      const cls = `sb${colIdx}_${b}`;
      styles += `@keyframes ${cls}{0%,${t0}%{opacity:0;transform:translateY(-24px)}${t1}%,86%{opacity:1;transform:translateY(0)}94%,100%{opacity:0;transform:translateY(10px)}}`;
      styles += `.${cls}{opacity:1;animation:${cls} var(--dur) cubic-bezier(.2,.9,.3,1.1) infinite}`;
      towersMarkup += `<rect class="${cls}" x="${x}" y="${by}" width="${blockW}" height="${blockH}" rx="3.5" fill="${p.squares[colorIdx]}"/>`;
    }

    const numY = blocks > 0 ? baseY - 22 - blocks * (blockH + blockGap) : baseY - 18;
    const tn = +(5 + colIdx * 3.5 + blocks * 1.4).toFixed(2);
    const tn1 = +(tn + 3.8).toFixed(2);
    styles += `@keyframes sn${colIdx}{0%,${tn}%{opacity:0;transform:translateY(-6px)}${tn1}%,86%{opacity:1;transform:translateY(0)}94%,100%{opacity:0;transform:translateY(-6px)}}`;
    styles += `.sn${colIdx}{opacity:1;animation:sn${colIdx} var(--dur) ease-out infinite}`;

    towersMarkup += `<text class="sn${colIdx}" x="${cx}" y="${numY}" text-anchor="middle" font-family="'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,Consolas,monospace" font-size="16" font-weight="700" fill="${p.text}">${m.value}</text>`;
    towersMarkup += `<text x="${cx}" y="${baseY + 24}" text-anchor="middle" font-family="'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,Consolas,monospace" font-size="12" font-weight="400" fill="${p.muted}">${esc(m.label)}</text>`;
  });

  const body = `
    ${cardFrame(W, H, p)}
    <rect x="28" y="26" width="12" height="12" rx="2.5" fill="${p.squares[3]}"/>
    <text x="50" y="37" font-family="'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,Consolas,monospace" font-size="13" font-weight="700" letter-spacing="1.4" fill="${p.muted}">STATS</text>
    ${
      data.sample
        ? sampleBadge(W - 120, 20, p)
        : `<text x="${W - 28}" y="37" text-anchor="end" font-family="'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,Consolas,monospace" font-size="11" font-weight="400" fill="${p.muted}">log scale</text>`
    }
    <line x1="28" y1="54" x2="${W - 28}" y2="54" stroke="${p.border}" stroke-width="1"/>
    ${towersMarkup}
  `;

  return wrapSvg({
    width: W,
    height: H,
    title: "GitHub Stats",
    fontCss,
    styles,
    body,
  });
}

// ------------------------------------------------------------
// 5. LANGUAGES CARD — half width (630 x 340), 10x10 waffle grid
// ------------------------------------------------------------
function allocate100(languages) {
  if (!languages || languages.length === 0) return [];
  const top = languages.slice(0, 5);
  const rest = languages.slice(5);
  const list = [...top];
  if (rest.length > 0) {
    list.push({
      name: "Other",
      percent: rest.reduce((s, l) => s + l.percent, 0),
    });
  }
  const sum = list.reduce((s, l) => s + l.percent, 0) || 1;
  const raw = list.map((l) => (l.percent / sum) * 100);
  const floors = raw.map((v) => Math.floor(v));
  let remainder = 100 - floors.reduce((s, v) => s + v, 0);
  const order = raw
    .map((v, i) => ({ i, frac: v - floors[i] }))
    .sort((a, b) => b.frac - a.frac);
  for (let k = 0; k < remainder; k++) {
    floors[order[k % order.length].i] += 1;
  }
  return list
    .map((l, i) => ({
      name: l.name,
      percent: l.percent,
      cells: floors[i],
    }))
    .filter((l) => l.cells > 0);
}

async function renderLanguages(data, p, getFontCss) {
  const W = 630;
  const H = 340;
  const dur = "12s";
  const alloc = allocate100(data.languages);
  const paletteColors = p.languages;

  const chars =
    `LANGUAGES Sample data 100% each square = 1%` +
    alloc.map((l) => `${l.name}${l.percent.toFixed(1)}%`).join("");
  const fontCss = await getFontCss(chars, true);

  const cellColors = [];
  alloc.forEach((item, idx) => {
    const color = paletteColors[idx % paletteColors.length];
    for (let k = 0; k < item.cells; k++) cellColors.push(color);
  });
  while (cellColors.length < 100) cellColors.push(p.squares[0]);

  const gX0 = 32;
  const gY0 = 80;
  const gStep = 22.8;
  const gCell = 18.8;
  const buckets = 20;
  let styles = `:root{--dur:${dur}}`;
  styles += buildPopKeyframes("lg", buckets, 2, 30, 86, 94);

  let gridMarkup = "";
  for (let i = 0; i < 100; i++) {
    const col = i % 10;
    const row = Math.floor(i / 10);
    const x = +(gX0 + col * gStep).toFixed(2);
    const y = +(gY0 + row * gStep).toFixed(2);
    const b = Math.min(buckets - 1, Math.floor((i / 100) * buckets));
    gridMarkup += `<rect x="${x}" y="${y}" width="${gCell}" height="${gCell}" rx="3.5" fill="${p.squares[0]}"/>`;
    gridMarkup += `<rect class="lg${b}" x="${x}" y="${y}" width="${gCell}" height="${gCell}" rx="3.5" fill="${cellColors[i]}"/>`;
  }

  // Right legend
  let legendMarkup = "";
  const legX = 292;
  const legY0 = 92;
  const rowGap = 36;
  alloc.forEach((item, idx) => {
    const y = legY0 + idx * rowGap;
    const color = paletteColors[idx % paletteColors.length];
    const t0 = +(6 + idx * 3.8).toFixed(2);
    const t1 = +(t0 + 4).toFixed(2);
    styles += `@keyframes ll${idx}{0%,${t0}%{opacity:0;transform:translateX(8px)}${t1}%,86%{opacity:1;transform:translateX(0)}94%,100%{opacity:0;transform:translateX(8px)}}`;
    styles += `.ll${idx}{opacity:1;animation:ll${idx} var(--dur) ease-out infinite}`;

    legendMarkup += `<g class="ll${idx}">
      <rect x="${legX}" y="${y}" width="14" height="14" rx="3.2" fill="${color}"/>
      <text x="${legX + 24}" y="${y + 11.5}" font-family="'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,Consolas,monospace" font-size="13.5" font-weight="700" fill="${p.text}">${esc(item.name)}</text>
      <text x="${W - 32}" y="${y + 11.5}" text-anchor="end" font-family="'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,Consolas,monospace" font-size="13" font-weight="400" fill="${p.muted}">${item.percent.toFixed(1)}%</text>
      <line x1="${legX}" y1="${y + 24}" x2="${W - 32}" y2="${y + 24}" stroke="${p.border}" stroke-width="0.8"/>
    </g>`;
  });

  const body = `
    ${cardFrame(W, H, p)}
    <rect x="28" y="26" width="12" height="12" rx="2.5" fill="${p.squares[3]}"/>
    <text x="50" y="37" font-family="'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,Consolas,monospace" font-size="13" font-weight="700" letter-spacing="1.4" fill="${p.muted}">LANGUAGES</text>
    ${
      data.sample
        ? sampleBadge(W - 120, 20, p)
        : `<text x="${W - 28}" y="37" text-anchor="end" font-family="'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,Consolas,monospace" font-size="11" font-weight="400" fill="${p.muted}">1 square = 1%</text>`
    }
    <line x1="28" y1="54" x2="${W - 28}" y2="54" stroke="${p.border}" stroke-width="1"/>
    ${gridMarkup}
    ${legendMarkup}
  `;

  return wrapSvg({
    width: W,
    height: H,
    title: "Languages Breakdown",
    fontCss,
    styles,
    body,
  });
}

// ------------------------------------------------------------
// 6. STREAK CARD — full year graph + longest streak highlight (1280 x 264)
// ------------------------------------------------------------
async function renderStreak(data, p, getFontCss) {
  const W = 1280;
  const H = 264;
  const dur = "14s";

  const weeks = data.calendar.weeks || [];
  const total = data.calendar.total || 0;
  const current = data.calendar.streaks?.current || { count: 0, start: null, end: null };
  const longest = data.calendar.streaks?.longest || { count: 0, start: null, end: null };

  const curRange = fmtRange(current);
  const longRange = fmtRange(longest);

  const chars =
    `CONTRIBUTION STREAK Sample data Total Current Longest days Less More No active days` +
    `${total}${current.count}${longest.count}${curRange}${longRange}JanFebMarAprMayJunJulAugSepOctNovDec`;
  const fontCss = await getFontCss(chars, true);

  const gX0 = 36;
  const gY0 = 98;
  const step = 16.5;
  const cell = 13;
  const wBuckets = 22;

  let styles = `:root{--dur:${dur}}`;
  styles += buildPopKeyframes("cal", wBuckets, 2, 24, 86, 94);

  // Collect longest-streak dates in chronological order for sequential highlight sweep
  const longestDates = [];
  if (longest.start && longest.end) {
    for (const wk of weeks) {
      for (const day of wk) {
        if (day.date >= longest.start && day.date <= longest.end && day.count > 0) {
          longestDates.push(day.date);
        }
      }
    }
  }
  const streakIdxMap = new Map(longestDates.map((d, i) => [d, i]));

  let gridMarkup = "";
  let monthLabels = "";
  let lastMonth = -1;
  let lastLabelX = -999;

  weeks.forEach((wk, wi) => {
    const x = +(gX0 + wi * step).toFixed(2);
    if (wk.length > 0) {
      const m = new Date(`${wk[0].date}T00:00:00Z`).getUTCMonth();
      if (m !== lastMonth && wi < weeks.length - 2 && x - lastLabelX >= step * 3) {
        const label = new Date(`${wk[0].date}T00:00:00Z`).toLocaleDateString("en-US", {
          month: "short",
          timeZone: "UTC",
        });
        monthLabels += `<text x="${x}" y="${gY0 - 12}" font-family="'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,Consolas,monospace" font-size="11" fill="${p.muted}">${label}</text>`;
        lastMonth = m;
        lastLabelX = x;
      }
    }
    const bucket = Math.min(wBuckets - 1, Math.floor((wi / Math.max(1, weeks.length - 1)) * wBuckets));
    wk.forEach((day, di) => {
      const y = +(gY0 + di * step).toFixed(2);
      const fill = p.squares[Math.max(0, Math.min(4, day.level || 0))];
      gridMarkup += `<rect class="cal${bucket}" x="${x}" y="${y}" width="${cell}" height="${cell}" rx="2.8" fill="${fill}"/>`;

      if (streakIdxMap.has(day.date)) {
        const si = streakIdxMap.get(day.date);
        const denom = Math.max(1, longestDates.length);
        const st0 = +(28 + (si / denom) * 18).toFixed(2);
        const st1 = +(st0 + 3.2).toFixed(2);
        styles += `@keyframes sk${si}{0%,${st0}%{opacity:0;stroke-width:0}${st1}%,86%{opacity:1;stroke-width:2}94%,100%{opacity:0;stroke-width:0}}`;
        styles += `.sk${si}{opacity:1;stroke-width:2;animation:sk${si} var(--dur) ease-out infinite}`;
        gridMarkup += `<rect class="sk${si}" x="${x - 1}" y="${y - 1}" width="${cell + 2}" height="${cell + 2}" rx="3.4" fill="none" stroke="${p.highlight}"/>`;
      }
    });
  });

  // Side summary panel
  const panelX = 948;
  const statsItems = [
    { label: "Total", value: `${total}`, sub: "last 12 months" },
    { label: "Current streak", value: `${current.count} ${current.count === 1 ? "day" : "days"}`, sub: curRange },
    { label: "Longest streak", value: `${longest.count} ${longest.count === 1 ? "day" : "days"}`, sub: longRange },
  ];

  let panelMarkup = `<line x1="${panelX - 22}" y1="74" x2="${panelX - 22}" y2="${H - 28}" stroke="${p.border}" stroke-width="1"/>`;
  statsItems.forEach((s, i) => {
    const sy = 88 + i * 54;
    const t0 = +(10 + i * 5).toFixed(2);
    const t1 = +(t0 + 4).toFixed(2);
    styles += `@keyframes stp${i}{0%,${t0}%{opacity:0;transform:translateX(8px)}${t1}%,86%{opacity:1;transform:translateX(0)}94%,100%{opacity:0;transform:translateX(8px)}}`;
    styles += `.stp${i}{opacity:1;animation:stp${i} var(--dur) ease-out infinite}`;
    panelMarkup += `<g class="stp${i}">
      <rect x="${panelX}" y="${sy + 2}" width="8" height="8" rx="2" fill="${p.squares[i === 2 ? 4 : i === 1 ? 3 : 2]}"/>
      <text x="${panelX + 16}" y="${sy + 10}" font-family="'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,Consolas,monospace" font-size="11.5" font-weight="400" fill="${p.muted}">${esc(s.label)}</text>
      <text x="${W - 36}" y="${sy + 12}" text-anchor="end" font-family="'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,Consolas,monospace" font-size="18" font-weight="700" fill="${p.text}">${esc(s.value)}</text>
      <text x="${panelX + 16}" y="${sy + 29}" font-family="'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,Consolas,monospace" font-size="11" font-weight="400" fill="${p.muted}">${esc(s.sub)}</text>
    </g>`;
  });

  const body = `
    ${cardFrame(W, H, p)}
    <rect x="34" y="26" width="12" height="12" rx="2.5" fill="${p.squares[3]}"/>
    <text x="56" y="37" font-family="'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,Consolas,monospace" font-size="13" font-weight="700" letter-spacing="1.4" fill="${p.muted}">CONTRIBUTION STREAK</text>
    ${data.sample ? sampleBadge(W - 128, 20, p) : ""}
    <line x1="34" y1="54" x2="${W - 34}" y2="54" stroke="${p.border}" stroke-width="1"/>
    ${monthLabels}
    ${gridMarkup}
    <g transform="translate(${gX0}, ${H - 30})">
      <text x="0" y="9" font-family="'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,Consolas,monospace" font-size="10.5" fill="${p.muted}">Less</text>
      ${p.squares.map((c, i) => `<rect x="${36 + i * 16}" y="0" width="11" height="11" rx="2.4" fill="${c}"/>`).join("")}
      <text x="${36 + 5 * 16 + 4}" y="9" font-family="'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,Consolas,monospace" font-size="10.5" fill="${p.muted}">More</text>
    </g>
    ${panelMarkup}
  `;

  return wrapSvg({
    width: W,
    height: H,
    title: "Contribution Streak",
    fontCss,
    styles,
    body,
  });
}

// ------------------------------------------------------------
// 7. PROJECTS HEADING (1280 x 72) & 4 PROJECT CARDS (630 x 192)
// ------------------------------------------------------------
async function renderProjectsHeading(count, p, getFontCss) {
  const W = 1280;
  const H = 72;
  const dur = "10s";
  const chars = `PROJECTS 0${count} repositories`;
  const fontCss = await getFontCss(chars, true);
  let styles = `:root{--dur:${dur}}`;
  styles += buildPopKeyframes("ph", 5, 2, 16, 86, 94);

  const squares = [0, 1, 2, 3, 4]
    .map(
      (i) =>
        `<rect class="ph${i}" x="${W - 36 - (5 - i) * 16}" y="30" width="11" height="11" rx="2.4" fill="${p.squares[i]}"/>`
    )
    .join("");

  const body = `
    ${cardFrame(W, H, p, 14)}
    <rect x="34" y="30" width="12" height="12" rx="2.5" fill="${p.squares[3]}"/>
    <text x="56" y="41" font-family="'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,Consolas,monospace" font-size="13.5" font-weight="700" letter-spacing="1.6" fill="${p.text}">PROJECTS</text>
    <text x="152" y="41" font-family="'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,Consolas,monospace" font-size="12" font-weight="400" fill="${p.muted}">0${count} repositories</text>
    ${squares}
  `;

  return wrapSvg({
    width: W,
    height: H,
    title: "Projects",
    fontCss,
    styles,
    body,
  });
}

async function renderProjectCard(proj, idx, p, getFontCss) {
  const W = 630;
  const H = 192;
  const dur = "11s";
  const lines = wrapText(proj.description, 56, 2);
  const tags = (proj.tags || []).slice(0, 3);
  const numLabel = `0${idx + 1}`;
  const chars = `${numLabel}${proj.name}${lines.join("")}${proj.language}${tags.join("")}↗`;
  const fontCss = await getFontCss(chars, true);

  let styles = `:root{--dur:${dur}}`;
  const tStart = +(2 + idx * 3).toFixed(2);
  styles += buildPopKeyframes("pr", 4, tStart, tStart + 10, 86, 94);
  styles += `@keyframes pj${idx}{0%,${tStart}%{opacity:0;transform:translateY(6px)}${tStart + 6}%,86%{opacity:1;transform:translateY(0)}94%,100%{opacity:0;transform:translateY(6px)}}`;
  styles += `.pj${idx}{opacity:1;animation:pj${idx} var(--dur) ease-out infinite}`;

  // Accent corner square indicator
  const miniSquares = [0, 1, 2, 3]
    .map(
      (i) =>
        `<rect class="pr${i}" x="${W - 88 + i * 15}" y="30" width="10" height="10" rx="2.2" fill="${p.squares[i <= idx % 3 ? i + 1 : 0]}"/>`
    )
    .join("");

  // Tags pills
  let tagX = 28;
  const tagY = H - 46;
  const tagsMarkup = tags
    .map((t) => {
      const tw = Math.max(46, t.length * 7.8 + 22);
      const html = `<rect x="${tagX}" y="${tagY}" width="${tw}" height="24" rx="6" fill="${p.squares[0]}" stroke="${p.border}" stroke-width="1"/>
        <text x="${tagX + tw / 2}" y="${tagY + 15.5}" text-anchor="middle" font-family="'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,Consolas,monospace" font-size="11" font-weight="400" fill="${p.muted}">${esc(t)}</text>`;
      tagX += tw + 8;
      return html;
    })
    .join("");

  const body = `
    ${cardFrame(W, H, p, 16)}
    ${miniSquares}
    <g class="pj${idx}">
      <rect x="28" y="28" width="28" height="22" rx="5" fill="${p.squares[1]}" stroke="${p.squares[3]}" stroke-width="1"/>
      <text x="42" y="43" text-anchor="middle" font-family="'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,Consolas,monospace" font-size="11" font-weight="700" fill="${p.text}">${numLabel}</text>
      <text x="68" y="44" font-family="'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,Consolas,monospace" font-size="18" font-weight="700" fill="${p.text}">${esc(proj.name)}</text>
      ${lines
        .map(
          (ln, li) =>
            `<text x="28" y="${84 + li * 22}" font-family="'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,Consolas,monospace" font-size="13.5" font-weight="400" fill="${p.muted}">${esc(ln)}</text>`
        )
        .join("")}
      ${tagsMarkup}
      <g transform="translate(${W - 28}, ${tagY + 15.5})">
        <text x="0" y="0" text-anchor="end" font-family="'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,Consolas,monospace" font-size="12" font-weight="700" fill="${p.text}">${esc(proj.language)}</text>
        <rect x="${-(proj.language.length * 7.6 + 18)}" y="-10" width="11" height="11" rx="2.5" fill="${p.squares[3]}"/>
      </g>
    </g>
  `;

  return wrapSvg({
    width: W,
    height: H,
    title: `${proj.name} — ${proj.description}`,
    fontCss,
    styles,
    body,
  });
}

// ------------------------------------------------------------
// 8. LINK BUTTONS (296 x 92 each)
// ------------------------------------------------------------
async function renderLinkCard(link, idx, p, getFontCss) {
  const W = 296;
  const H = 92;
  const dur = "10s";
  const chars = `${link.label}↗`;
  const fontCss = await getFontCss(chars, true);

  let styles = `:root{--dur:${dur}}`;
  const t0 = +(2 + idx * 4).toFixed(2);
  styles += `@keyframes lk${idx}{0%,${t0}%{opacity:0;transform:scale(.92)}${t0 + 6}%,86%{opacity:1;transform:scale(1)}94%,100%{opacity:0;transform:scale(.92)}}`;
  styles += `.lk${idx}{opacity:1;transform-box:fill-box;transform-origin:center;animation:lk${idx} var(--dur) ease-out infinite}`;

  const body = `
    ${cardFrame(W, H, p, 14)}
    <g class="lk${idx}">
      <rect x="20" y="22" width="48" height="48" rx="11" fill="${p.squares[0]}" stroke="${p.border}" stroke-width="1"/>
      <g transform="translate(32, 34)">
        ${renderIconMarkup(link.slug, 24, p.text)}
      </g>
      <text x="84" y="52" font-family="'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,Consolas,monospace" font-size="17" font-weight="700" fill="${p.text}">${esc(link.label)}</text>
      <rect x="${W - 34}" y="22" width="10" height="10" rx="2.4" fill="${p.squares[(idx % 3) + 2]}"/>
      <text x="${W - 24}" y="66" text-anchor="end" font-family="'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,Consolas,monospace" font-size="14" font-weight="700" fill="${p.muted}">↗</text>
    </g>
  `;

  return wrapSvg({
    width: W,
    height: H,
    title: link.label,
    fontCss,
    styles,
    body,
  });
}

// ------------------------------------------------------------
// 9. FOOTER CARD (1280 x 116)
// ------------------------------------------------------------
async function renderFooter(p, getFontCss) {
  const W = 1280;
  const H = 116;
  const dur = "11s";
  const barCount = 34;
  const chars = `$ git push origin main Everything up-to-date 100%`;
  const fontCss = await getFontCss(chars, true);

  let styles = `:root{--dur:${dur}}`;
  let barMarkup = "";
  const barX0 = 36;
  const barStep = (W - 72 - 190) / barCount;
  const barCell = +(barStep - 4).toFixed(2);
  const barY = 64;

  for (let i = 0; i < barCount; i++) {
    const x = +(barX0 + i * barStep).toFixed(2);
    const t0 = +(6 + (i / barCount) * 28).toFixed(2);
    const t1 = +(t0 + 2.5).toFixed(2);
    styles += `@keyframes fb${i}{0%,${t0}%{opacity:0;transform:scale(.5)}${t1}%,86%{opacity:1;transform:scale(1)}94%,100%{opacity:0;transform:scale(.5)}}`;
    styles += `.fb${i}{opacity:1;transform-box:fill-box;transform-origin:center;animation:fb${i} var(--dur) ease-out infinite}`;
    const cIdx = 1 + Math.floor((i / (barCount - 1)) * 3.2);
    barMarkup += `<rect x="${x}" y="${barY}" width="${barCell}" height="18" rx="4" fill="${p.squares[0]}"/>`;
    barMarkup += `<rect class="fb${i}" x="${x}" y="${barY}" width="${barCell}" height="18" rx="4" fill="${p.squares[Math.min(4, cIdx)]}"/>`;
  }

  styles += `@keyframes doneTxt{0%,34%{opacity:0;transform:translateX(6px)}39%,86%{opacity:1;transform:translateX(0)}94%,100%{opacity:0;transform:translateX(6px)}}.done-txt{opacity:1;animation:doneTxt var(--dur) ease-out infinite}`;

  const body = `
    ${cardFrame(W, H, p)}
    <rect x="36" y="28" width="11" height="11" rx="2.4" fill="${p.squares[3]}"/>
    <text x="58" y="38.5" font-family="'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,Consolas,monospace" font-size="14" font-weight="700" fill="${p.text}">$ git push origin main</text>
    ${barMarkup}
    <text class="done-txt" x="${W - 36}" y="${barY + 13.5}" text-anchor="end" font-family="'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,Consolas,monospace" font-size="13" font-weight="700" fill="${p.squares[3]}">Everything up-to-date</text>
  `;

  return wrapSvg({
    width: W,
    height: H,
    title: "git push origin main — Everything up-to-date",
    fontCss,
    styles,
    body,
  });
}

// ------------------------------------------------------------
// README.md builder using <picture> + prefers-color-scheme
// ------------------------------------------------------------
function pictureTag(name, alt, width) {
  return `<picture>
  <source media="(prefers-color-scheme: dark)" srcset="profile/cards/${name}-dark.svg">
  <img alt="${esc(alt)}" src="profile/cards/${name}-light.svg" width="${width}">
</picture>`;
}

function buildReadme(config) {
  const projectPairs = [];
  for (let i = 0; i < config.projects.length; i += 2) {
    const pair = config.projects.slice(i, i + 2).map((proj, j) => {
      const idx = i + j + 1;
      return `<a href="${esc(proj.url)}">${pictureTag(
        `project-${idx}`,
        `${proj.name} — ${proj.description}`,
        "49%"
      )}</a>`;
    });
    projectPairs.push(`<p align="center">\n  ${pair.join("\n  ")}\n</p>`);
  }

  const linkButtons = config.links
    .map(
      (link, i) =>
        `<a href="${esc(link.url)}">${pictureTag(`link-${i + 1}`, link.label, "23%")}</a>`
    )
    .join("\n  ");

  return `<!-- Generated by profile/render.mjs — edit profile/config.json instead. -->
<p align="center">
  ${pictureTag("header", `${config.name} (@${config.username})`, "100%")}
</p>

<p align="center">
  ${pictureTag("about", `About ${config.name}`, "100%")}
</p>

<p align="center">
  ${pictureTag("stack", "Tech stack", "100%")}
</p>

<p align="center">
  ${pictureTag("stats", "GitHub stats", "49%")}
  ${pictureTag("languages", "Languages breakdown", "49%")}
</p>

<p align="center">
  ${pictureTag("streak", "GitHub contribution streak", "100%")}
</p>

<p align="center">
  ${pictureTag("projects-heading", "Projects", "100%")}
</p>

${projectPairs.join("\n\n")}

<p align="center">
  ${linkButtons}
</p>

<p align="center">
  ${pictureTag("footer", "git push origin main — Everything up-to-date", "100%")}
</p>
`;
}

async function main() {
  const config = JSON.parse(await fs.readFile(CONFIG_PATH, "utf8"));
  const [font400Buf, font700Buf] = await Promise.all([
    fs.readFile(FONT_400_PATH),
    fs.readFile(FONT_700_PATH),
  ]);
  const getFontCss = makeFontSubsetBuilder(font400Buf, font700Buf);

  let data;
  try {
    const raw = JSON.parse(await fs.readFile(DATA_PATH, "utf8"));
    data = { ...raw, sample: false };
    console.log(`Loaded real GitHub data from profile/data/github.json`);
  } catch {
    data = buildSampleData();
    console.log("No profile/data/github.json found — using Sample data.");
  }

  const portraitCells = await buildPortraitGrid(config.photo, 40);
  await fs.mkdir(CARDS_DIR, { recursive: true });

  const written = [];
  for (const mode of ["light", "dark"]) {
    const p = config.palette[mode];
    const cards = [
      ["header", await renderHeader(config, portraitCells, mode, p, getFontCss)],
      ["about", await renderAbout(config, p, getFontCss)],
      ["stack", await renderStack(config, p, getFontCss)],
      ["stats", await renderStats(data, p, getFontCss)],
      ["languages", await renderLanguages(data, p, getFontCss)],
      ["streak", await renderStreak(data, p, getFontCss)],
      ["projects-heading", await renderProjectsHeading(config.projects.length, p, getFontCss)],
      ...(await Promise.all(
        config.projects.map(async (proj, i) => [
          `project-${i + 1}`,
          await renderProjectCard(proj, i, p, getFontCss),
        ])
      )),
      ...(await Promise.all(
        config.links.map(async (link, i) => [
          `link-${i + 1}`,
          await renderLinkCard(link, i, p, getFontCss),
        ])
      )),
      ["footer", await renderFooter(p, getFontCss)],
    ];

    for (const [name, svg] of cards) {
      const outPath = path.join(CARDS_DIR, `${name}-${mode}.svg`);
      await fs.writeFile(outPath, svg, "utf8");
      written.push(`${name}-${mode}.svg`);
    }
  }

  const readme = buildReadme(config);
  await fs.writeFile(README_PATH, readme, "utf8");

  console.log(`Rendered ${written.length} SVG cards to profile/cards/ and updated README.md`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
