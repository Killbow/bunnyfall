// Redrawn walking townsfolk for the classic walker archives (381-398, 451-456), in two steps.
//
// 1. pose: draws the classic archive as a pose sheet, 4 columns by 6 rows of 256-pixel cells (1024x1536, the image
//    tool's portrait canvas) on a light grey ground. Rows: front, front three-quarter, side (walking left), back
//    three-quarter, back (4 walk frames each), then the 2 idle frames. Each frame is drawn at twice its size (the idle
//    row at the size it has in the world), its centre on the cell's centre and its feet on the cell's foot line.
//
// 2. slice: the image tool repaints that sheet cell by cell in a new style, keeping every pose and place (a
//    trace-over: an invented walk cycle does not alternate its legs). Each repainted cell is mapped back onto its
//    classic frame through the same placement, at SCALE times the classic resolution, so the new frames keep the
//    classic motion exactly. Specks and the soft glow the tool paints around figures are dropped.
//
// Output: one sheet per archive, public/art/bunnyfall-walkers/<archive>.png (a row per record, its frames side by
// side), and the frames' rectangles in src/characters/walkerSheets.json; src/characters/walkerArt.js reads both, so a
// walker costs one download. --frames <dir> also writes each frame as <archive>_<record>-<frame>.png.
// Run:
//   ARENA2_PATH=<arena2> node tools/walkerSprites.mjs pose  --archive 453 --out pose453.png
//   ARENA2_PATH=<arena2> node tools/walkerSprites.mjs slice repainted.png --archive 453 [--frames dir] [--preview file.png]

import { existsSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { PNG } from 'pngjs';
import { TextureFile } from '../src/formats/textureFile.js';
import { DFPalette } from '../src/formats/dfPalette.js';

export const WALKER_ROWS = Object.freeze([4, 4, 4, 4, 4, 2]);
const CELL = 256;
const FOOT_LINE = 244;
const POSE_SCALE = 2;
const SCALE = 2;
const ALPHA_CUT = 128;
const MIN_ISLAND = 60;

function args(argv) {
  const o = { mode: argv[0], sheet: null, archive: null, out: null, frames: null, preview: null };
  for (let i = 1; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--archive') o.archive = Number(argv[++i]);
    else if (a === '--out') o.out = argv[++i];
    else if (a === '--preview') o.preview = argv[++i];
    else if (a === '--frames') o.frames = argv[++i];
    else o.sheet = a;
  }
  if (!['pose', 'slice'].includes(o.mode) || !Number.isInteger(o.archive) || (o.mode === 'slice' && !o.sheet)) {
    throw new Error('usage: walkerSprites.mjs pose --archive N --out pose.png | slice sheet.png --archive N [--frames dir] [--preview file]');
  }
  return o;
}

function loadArchive(archive) {
  const root = process.env.ARENA2_PATH;
  if (!root) throw new Error('set ARENA2_PATH');
  const pal = new DFPalette();
  pal.load(readFileSync(join(root, 'ART_PAL.COL')), 'ART_PAL.COL');
  const t = new TextureFile();
  t.load(readFileSync(join(root, `TEXTURE.${archive}`)), `TEXTURE.${archive}`, pal);
  return { t, pal };
}

// Where each classic frame sits on the pose sheet: sheet = (ox, oy) + classic * k.
export function placements(t) {
  const walkWorld = 1 + t.getScale(0).height / 256;
  const out = [];
  WALKER_ROWS.forEach((frames, r) => {
    const w = t.getWidth(r), h = t.getHeight(r), k = POSE_SCALE * (1 + t.getScale(r).height / 256) / walkWorld;
    for (let f = 0; f < Math.min(frames, t.getFrameCount(r)); f++) {
      const b = t.getDFBitmap(r, f);
      let x0 = w, x1 = 0, y1 = 0;
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (b.data[y * w + x]) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
      out.push({ record: r, frame: f, w, h, k, bitmap: b, ox: f * CELL + CELL / 2 - ((x0 + x1 + 1) / 2) * k, oy: r * CELL + FOOT_LINE - (y1 + 1) * k });
    }
  });
  return out;
}

export function poseSheet(t, pal) {
  const o = new PNG({ width: CELL * 4, height: CELL * WALKER_ROWS.length });
  for (let i = 0; i < o.data.length; i += 4) { o.data[i] = o.data[i + 1] = o.data[i + 2] = 232; o.data[i + 3] = 255; }
  for (const p of placements(t)) {
    const x0 = p.frame * CELL, y0 = p.record * CELL;
    for (let Y = y0; Y < y0 + CELL; Y++) for (let X = x0; X < x0 + CELL; X++) {
      const sx = Math.floor((X - p.ox) / p.k), sy = Math.floor((Y - p.oy) / p.k);
      if (sx < 0 || sy < 0 || sx >= p.w || sy >= p.h) continue;
      const c = p.bitmap.data[sy * p.w + sx];
      if (!c) continue;
      const d = (Y * o.width + X) * 4;
      o.data[d] = pal.getRed(c); o.data[d + 1] = pal.getGreen(c); o.data[d + 2] = pal.getBlue(c);
    }
  }
  return o;
}

// Solid pixels that belong to an island of at least MIN_ISLAND pixels inside their own cell.
function solidMask(img) {
  const { width: W, height: H, data } = img;
  const cell = (i) => Math.floor((i % W) / (W / 4)) + 4 * Math.floor(Math.floor(i / W) / (H / WALKER_ROWS.length));
  const seen = new Uint8Array(W * H), keep = new Uint8Array(W * H);
  for (let i = 0; i < W * H; i++) {
    if (seen[i] || data[i * 4 + 3] < ALPHA_CUT) continue;
    const stack = [i], px = [], c = cell(i);
    seen[i] = 1;
    while (stack.length) {
      const p = stack.pop(); px.push(p);
      const x = p % W, y = (p / W) | 0;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx, ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
        const q = ny * W + nx;
        if (!seen[q] && data[q * 4 + 3] >= ALPHA_CUT && cell(q) === c) { seen[q] = 1; stack.push(q); }
      }
    }
    if (px.length >= MIN_ISLAND) for (const p of px) keep[p] = 1;
  }
  return keep;
}

export function sliceWalkerSheet(img, t) {
  // The tool may answer at another size than the pose sheet; placements are in pose-sheet pixels.
  const fx = img.width / (CELL * 4), fy = img.height / (CELL * WALKER_ROWS.length);
  const mask = solidMask(img), { data } = img, S = 4;
  return placements(t).map((p) => {
    const canvas = new PNG({ width: p.w * SCALE, height: p.h * SCALE });
    const cx0 = p.frame * CELL, cy0 = p.record * CELL;
    for (let y = 0; y < canvas.height; y++) for (let x = 0; x < canvas.width; x++) {
      let r = 0, g = 0, b = 0, a = 0;
      for (let sy = 0; sy < S; sy++) for (let sx = 0; sx < S; sx++) {
        const px = p.ox + ((x + (sx + 0.5) / S) / SCALE) * p.k, py = p.oy + ((y + (sy + 0.5) / S) / SCALE) * p.k;
        if (px < cx0 || py < cy0 || px >= cx0 + CELL || py >= cy0 + CELL) continue;
        const ix = Math.floor(px * fx), iy = Math.floor(py * fy), q = iy * img.width + ix;
        if (!mask[q]) continue;
        const al = data[q * 4 + 3] / 255;
        r += data[q * 4] * al; g += data[q * 4 + 1] * al; b += data[q * 4 + 2] * al; a += al;
      }
      if (a / (S * S) < 0.5) continue;
      const d = (y * canvas.width + x) * 4;
      canvas.data[d] = Math.round(r / a); canvas.data[d + 1] = Math.round(g / a); canvas.data[d + 2] = Math.round(b / a); canvas.data[d + 3] = 255;
    }
    return { record: p.record, frame: p.frame, png: canvas };
  });
}

// Rows by record, frames side by side; returns the sheet and each frame's [x, y, w, h] by "record-frame".
export function packFrames(frames) {
  const rows = WALKER_ROWS.map((_, r) => frames.filter((f) => f.record === r));
  const width = Math.max(...rows.map((row) => row.reduce((s, f) => s + f.png.width, 0)));
  const height = rows.reduce((s, row) => s + Math.max(0, ...row.map((f) => f.png.height)), 0);
  const sheet = new PNG({ width, height }), rects = {};
  let y = 0;
  for (const row of rows) {
    let x = 0;
    for (const f of row) {
      PNG.bitblt(f.png, sheet, 0, 0, f.png.width, f.png.height, x, y);
      rects[`${f.record}-${f.frame}`] = [x, y, f.png.width, f.png.height];
      x += f.png.width;
    }
    y += Math.max(0, ...row.map((f) => f.png.height));
  }
  return { sheet, rects };
}

function preview(frames, file) {
  const cw = Math.max(...frames.map((f) => f.png.width)), ch = Math.max(...frames.map((f) => f.png.height));
  const out = new PNG({ width: 4 * cw, height: WALKER_ROWS.length * ch });
  for (let i = 0; i < out.data.length; i += 4) { out.data[i] = 60; out.data[i + 1] = 70; out.data[i + 2] = 60; out.data[i + 3] = 255; }
  for (const f of frames) for (let y = 0; y < f.png.height; y++) for (let x = 0; x < f.png.width; x++) {
    const s = (y * f.png.width + x) * 4;
    if (!f.png.data[s + 3]) continue;
    out.data.set(f.png.data.subarray(s, s + 4), ((f.record * ch + ch - f.png.height + y) * out.width + f.frame * cw + x) * 4);
  }
  writeFileSync(file, PNG.sync.write(out));
}

if (process.argv[1]?.endsWith('walkerSprites.mjs')) {
  const o = args(process.argv.slice(2));
  const { t, pal } = loadArchive(o.archive);
  if (o.mode === 'pose') {
    writeFileSync(o.out ?? `pose${o.archive}.png`, PNG.sync.write(poseSheet(t, pal)));
  } else {
    const frames = sliceWalkerSheet(PNG.sync.read(readFileSync(o.sheet)), t);
    if (o.frames) {
      mkdirSync(o.frames, { recursive: true });
      for (const f of frames) writeFileSync(join(o.frames, `${o.archive}_${f.record}-${f.frame}.png`), PNG.sync.write(f.png));
    }
    const { sheet, rects } = packFrames(frames);
    const dir = o.out ?? 'public/art/bunnyfall-walkers';
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, `${o.archive}.png`), PNG.sync.write(sheet));
    const indexFile = 'src/characters/walkerSheets.json';
    const index = existsSync(indexFile) ? JSON.parse(readFileSync(indexFile, 'utf8')) : {};
    index[o.archive] = rects;
    const sorted = Object.fromEntries(Object.keys(index).sort((a, b) => a - b).map((k) => [k, index[k]]));
    writeFileSync(indexFile, `${JSON.stringify(sorted)}\n`);
    if (o.preview) preview(frames, o.preview);
    console.log(`${o.archive}: ${frames.length} frames -> ${join(dir, `${o.archive}.png`)}`);
  }
}
