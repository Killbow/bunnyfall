// Turns generated creature art (a PNG with a transparent background) into Daggerfall-style sprite frames:
// binary transparency, a true low-resolution pixel grid, and only the ART_PAL.COL colours vanilla creature sprites use.
//
// Two layouts:
//   --grid 4x3            a sprite sheet of cells (rows: front walk, back walk, idle + eat). Each frame is placed on its
//                         column's centre and its row's ground, so a sway or a hop inside a row stays as drawn.
//   --lineup 7            a row of separate figures on one baseline, split by empty columns.
//
// One scale is used for the whole input, so every frame of a creature (front and back) keeps the same size.
//   --creature mosscap    takes its settings from CREATURES below
//   --height 112          the target height in pixels of a sheet's median frame (or the tallest figure of a lineup)
//   --names a,b,c         lineup names, left to right
//   --out dir             output folder (frames as PNG, preview.png at 4x, report.txt)
//   --strip file.png      also writes a sheet's frames side by side on its shared canvas, in ROW_NAMES order (the game's
//                         file: public/art/bunnyfall-critters/<creature>.png, read by src/world/critters/critterArt.js)
//
// Run: ARENA2_PATH=/home/claude/dfdata/arena2 node tools/critterSprites.mjs sheet.png --grid 4x3 --creature mosscap --out out/mosscap

import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { PNG } from 'pngjs';

// 0 is the transparent index. 15-31 appear on about 0.001% of the pixels of all TEXTURE files (TEXTURE.000 and a few
// stray pixels) and never on a vanilla creature, so they stay out. Every other entry is a colour the game's art uses.
const EXCLUDED = new Set([0, ...Array.from({ length: 17 }, (_, i) => 15 + i)]);
// Colour differences count twice as much as lightness when matching: the palette has no white, and with equal
// weights a cold near-white glint landed on its creams and yellows (2% of a pale-blue sheet) instead of a light grey.
const CHROMA_WEIGHT = 2;
const ALPHA_CUT = 128; // source alpha at or above this is solid
const MIN_ISLAND = 40; // source components smaller than this (in pixels) are stray specks
// Each creature's sheet settings.
//   height  output pixels, measured from the model lineup at 112px for its tallest figure, so separate sheets keep the
//           sizes the lineup drew (vanilla townsfolk are about 120-128px tall)
//   extra   colours added to the palette for this creature only, where ART_PAL.COL has nothing close. Puddle is 89%
//           muted blue and the palette's nearest are greys and saturated blues (mean OKLab error 5.6); five k-means
//           centres of her own sheet halve it (2.9). Sprites load as RGBA PNGs, so colours outside the palette draw.
//   hop     its walk rows squash, stretch and leave the ground on purpose, so their height and ground are not checked
//   mirrorBack  its back row was drawn with a one-sided feature on the wrong side (Tritail's tails curl to the viewer's
//           right from the front, so from behind they belong on the viewer's left), so the back row is mirrored
const CREATURES = Object.freeze({
  mosscap: { height: 109 },
  puddle: { height: 108, extra: [[36, 61, 96], [84, 109, 146], [119, 146, 181], [150, 176, 206], [187, 208, 232]] },
  wooly: { height: 107 },
  fledge: { height: 112 },
  dumpling: { height: 44 },
  tritail: { height: 52, mirrorBack: true },
  puddling: { height: 34, hop: true },
});
const ROW_NAMES = [['front-0', 'front-1', 'front-2', 'front-3'], ['back-0', 'back-1', 'back-2', 'back-3'], ['idle-0', 'idle-1', 'eat-0', 'eat-1']];

function parseArgs(argv) {
  const o = { input: null, grid: null, lineup: 0, height: 112, names: [], out: 'critter-out', strip: null, extra: [], hop: false, mirrorBack: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--grid') { const [c, r] = argv[++i].split('x').map(Number); o.grid = { cols: c, rows: r }; }
    else if (a === '--lineup') o.lineup = Number(argv[++i]);
    else if (a === '--height') o.height = Number(argv[++i]);
    else if (a === '--creature') {
      const name = argv[++i];
      const c = CREATURES[name];
      if (!c) throw new Error(`unknown creature ${name}: one of ${Object.keys(CREATURES).join(', ')}`);
      Object.assign(o, { height: c.height, extra: c.extra ?? [], hop: !!c.hop, mirrorBack: !!c.mirrorBack });
    }
    else if (a === '--names') o.names = argv[++i].split(',');
    else if (a === '--out') o.out = argv[++i];
    else if (a === '--strip') o.strip = argv[++i];
    else o.input = a;
  }
  if (!o.input || (!o.grid && !o.lineup)) throw new Error('usage: critterSprites.mjs <in.png> (--grid CxR | --lineup N) [--height H] [--names a,b] [--out dir]');
  return o;
}

// sRGB to OKLab, for nearest-colour matching that follows what the eye sees.
const lin = (c) => { c /= 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
function oklab(r, g, b) {
  const R = lin(r), G = lin(g), B = lin(b);
  const l = Math.cbrt(0.4122214708 * R + 0.5363325363 * G + 0.0514459929 * B);
  const m = Math.cbrt(0.2119034982 * R + 0.6806995451 * G + 0.1073969566 * B);
  const s = Math.cbrt(0.0883024619 * R + 0.2817188376 * G + 0.6299787005 * B);
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s];
}

function loadPalette(extra = []) {
  const root = process.env.ARENA2_PATH;
  if (!root) throw new Error('set ARENA2_PATH (sh tools/fetch-data.sh)');
  const bytes = readFileSync(join(root, 'ART_PAL.COL')).subarray(8);
  const entries = [];
  for (let i = 0; i < 256; i++) {
    if (EXCLUDED.has(i)) continue;
    const rgb = [bytes[i * 3], bytes[i * 3 + 1], bytes[i * 3 + 2]];
    entries.push({ index: i, rgb, lab: oklab(...rgb) });
  }
  extra.forEach((rgb, i) => entries.push({ index: 256 + i, rgb, lab: oklab(...rgb) }));
  const cache = new Map();
  return (r, g, b) => {
    const key = (r << 16) | (g << 8) | b;
    let hit = cache.get(key);
    if (hit) return hit;
    const [L, A, B] = oklab(r, g, b);
    let best = entries[0], bd = Infinity;
    for (const e of entries) {
      const d = (e.lab[0] - L) ** 2 + CHROMA_WEIGHT * ((e.lab[1] - A) ** 2 + (e.lab[2] - B) ** 2);
      if (d < bd) { bd = d; best = e; }
    }
    cache.set(key, best);
    return best;
  };
}

// 8-connected components of the solid mask; specks below MIN_ISLAND are dropped.
function components(img) {
  const { width: W, height: H, data } = img;
  const label = new Int32Array(W * H).fill(-1);
  const out = [];
  const stack = [];
  for (let p = 0; p < W * H; p++) {
    if (label[p] !== -1 || data[p * 4 + 3] < ALPHA_CUT) continue;
    const c = { id: out.length, pixels: [], x0: W, y0: H, x1: -1, y1: -1 };
    label[p] = c.id; stack.push(p);
    while (stack.length) {
      const q = stack.pop(); c.pixels.push(q);
      const x = q % W, y = (q / W) | 0;
      if (x < c.x0) c.x0 = x; if (x > c.x1) c.x1 = x; if (y < c.y0) c.y0 = y; if (y > c.y1) c.y1 = y;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const nx = x + dx, ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
        const n = ny * W + nx;
        if (label[n] === -1 && data[n * 4 + 3] >= ALPHA_CUT) { label[n] = c.id; stack.push(n); }
      }
    }
    out.push(c);
  }
  return out.filter((c) => c.pixels.length >= MIN_ISLAND);
}

// A frame: the source pixels it owns, and its anchor (centre x, baseline y) in source pixels.
function frameFrom(img, comps, name, ax, ay, cell) {
  const mask = new Uint8Array(img.width * img.height);
  let x0 = Infinity, y0 = Infinity, x1 = -1, y1 = -1;
  for (const c of comps) {
    for (const p of c.pixels) mask[p] = 1;
    x0 = Math.min(x0, c.x0); y0 = Math.min(y0, c.y0); x1 = Math.max(x1, c.x1); y1 = Math.max(y1, c.y1);
  }
  return { name, mask, ax, ay, box: { x0, y0, x1, y1 }, cell, warnings: [] };
}

function sheetFrames(img, comps, grid) {
  const cw = img.width / grid.cols, ch = img.height / grid.rows;
  const frames = [];
  const owned = Array.from({ length: grid.cols * grid.rows }, () => []);
  const crossing = [];
  for (const c of comps) {
    let cx = 0, cy = 0;
    for (const p of c.pixels) { cx += p % img.width; cy += (p / img.width) | 0; }
    cx /= c.pixels.length; cy /= c.pixels.length;
    const col = Math.min(grid.cols - 1, Math.floor(cx / cw)), row = Math.min(grid.rows - 1, Math.floor(cy / ch));
    owned[row * grid.cols + col].push(c);
    const inside = c.x0 >= col * cw && c.x1 < (col + 1) * cw && c.y0 >= row * ch && c.y1 < (row + 1) * ch;
    if (!inside) crossing.push([row, col]);
  }
  for (let row = 0; row < grid.rows; row++) for (let col = 0; col < grid.cols; col++) {
    const name = ROW_NAMES[row]?.[col] ?? `r${row}-${col}`;
    const list = owned[row * grid.cols + col];
    if (!list.length) { frames.push({ name, missing: true, warnings: ['empty cell'] }); continue; }
    const f = frameFrom(img, list, name, 0, 0, { row, col });
    if (crossing.some(([r, c]) => r === row && c === col)) f.warnings.push('art crosses the cell edge');
    if (f.box.x0 === 0 || f.box.y0 === 0 || f.box.x1 === img.width - 1 || f.box.y1 === img.height - 1) f.warnings.push('art touches the image edge and may be cut off');
    frames.push(f);
  }
  // Generated sheets keep their own spacing rather than exact cells, but hold it steady: a column's figures share a
  // centre and a row's figures share the ground. Each frame is anchored on its column's median centre and its row's
  // median bottom, so a sway or a hop inside the row survives and the sheet's own spacing does not.
  const real = frames.filter((f) => !f.missing);
  const median = (v) => { const s = [...v].sort((a, b) => a - b); return s[(s.length - 1) >> 1]; };
  const centres = Array.from({ length: grid.cols }, (_, c) => median(real.filter((f) => f.cell.col === c).map((f) => (f.box.x0 + f.box.x1 + 1) / 2)));
  const grounds = Array.from({ length: grid.rows }, (_, r) => median(real.filter((f) => f.cell.row === r).map((f) => f.box.y1 + 1)));
  for (const f of real) { f.ax = centres[f.cell.col]; f.ay = grounds[f.cell.row]; }
  frames.layout = [
    `columns centred at x ${centres.map((v) => Math.round(v)).join(', ')} (exact cells: ${centres.map((_, c) => Math.round((c + 0.5) * cw)).join(', ')})`,
    `rows grounded at y ${grounds.join(', ')} (exact cells: ${grounds.map((_, r) => Math.round((r + 1) * ch - 8 * ch / 256)).join(', ')})`,
  ];
  return frames;
}

// Splits a lineup into its N largest components (figures may overlap in columns without touching); smaller pieces
// join the figure whose box is nearest. Figures that really touch are refused rather than cut by guesswork.
function lineupFrames(img, comps, n, names) {
  const sorted = [...comps].sort((a, b) => b.pixels.length - a.pixels.length);
  if (sorted.length < n) throw new Error(`found ${sorted.length} separate figures, expected ${n}: some touch; regenerate with space between them`);
  const figures = sorted.slice(0, n).map((c) => ({ comps: [c], notes: [] }));
  const gap = (a, b) => Math.max(0, a.x0 - b.x1, b.x0 - a.x1) + Math.max(0, a.y0 - b.y1, b.y0 - a.y1);
  for (const c of sorted.slice(n)) {
    let best = figures[0], bd = Infinity;
    for (const g of figures) { const d = gap(c, g.comps[0]); if (d < bd) { bd = d; best = g; } }
    best.comps.push(c);
    best.notes.push(`${c.pixels.length}px piece at x ${c.x0}-${c.x1} joined to this figure (${bd}px away)`);
  }
  figures.sort((a, b) => a.comps[0].x0 - b.comps[0].x0);
  return figures.map((g, i) => {
    const f = frameFrom(img, g.comps, names[i] ?? `figure-${i}`, 0, 0, null);
    f.ax = (f.box.x0 + f.box.x1 + 1) / 2; f.ay = f.box.y1 + 1;
    f.warnings.push(...g.notes);
    return f;
  });
}

// Area-weighted downscale of one frame onto a target grid anchored at (ax, ay). Each target pixel is solid when at least
// half its area is solid. Its colour comes from a two-way luminance split of the solid pixels under it: the darker group
// when it covers 40% or more and is clearly darker (keeps outlines), otherwise the larger group (keeps colours clean
// instead of averaging two of them into mud).
function downscale(img, f, s, nearest) {
  const inv = 1 / s;
  const left = Math.floor((f.box.x0 - f.ax) * s), right = Math.ceil((f.box.x1 + 1 - f.ax) * s);
  const top = Math.floor((f.box.y0 - f.ay) * s), bottom = Math.ceil((f.box.y1 + 1 - f.ay) * s);
  const px = [];
  for (let ty = top; ty < bottom; ty++) for (let tx = left; tx < right; tx++) {
    const sx0 = f.ax + tx * inv, sx1 = sx0 + inv, sy0 = f.ay + ty * inv, sy1 = sy0 + inv;
    const samples = [];
    let area = 0, solid = 0;
    for (let y = Math.floor(sy0); y < Math.ceil(sy1); y++) {
      const wy = Math.min(y + 1, sy1) - Math.max(y, sy0);
      if (wy <= 0 || y < 0 || y >= img.height) { area += Math.max(0, wy) * inv; continue; }
      for (let x = Math.floor(sx0); x < Math.ceil(sx1); x++) {
        const wx = Math.min(x + 1, sx1) - Math.max(x, sx0);
        if (wx <= 0) continue;
        const w = wx * wy; area += w;
        if (x < 0 || x >= img.width) continue;
        const p = y * img.width + x;
        if (!f.mask[p]) continue;
        solid += w;
        const r = img.data[p * 4], g = img.data[p * 4 + 1], b = img.data[p * 4 + 2];
        samples.push({ w, r, g, b, l: 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b) });
      }
    }
    if (area <= 0 || solid / area < 0.5) continue;
    const mean = samples.reduce((t, q) => t + q.l * q.w, 0) / solid;
    const dark = samples.filter((q) => q.l < mean), light = samples.filter((q) => q.l >= mean);
    const wsum = (list) => list.reduce((t, q) => t + q.w, 0);
    const avg = (list) => { const t = wsum(list); return [0, 1, 2].map((k) => Math.round(list.reduce((a, q) => a + [q.r, q.g, q.b][k] * q.w, 0) / t)); };
    let pick = samples;
    if (dark.length && light.length) {
      const dl = dark.reduce((t, q) => t + q.l * q.w, 0) / wsum(dark), ll = light.reduce((t, q) => t + q.l * q.w, 0) / wsum(light);
      const clearlyDarker = ll - dl > 0.04 && dl < ll * 0.6;
      pick = clearlyDarker && wsum(dark) / solid >= 0.4 ? dark : wsum(dark) >= wsum(light) ? dark : light;
    }
    const e = nearest(...avg(pick));
    px.push({ x: tx, y: ty, e });
  }
  // Drop solid target pixels with no solid 4-neighbour (lone specks left by the grid).
  const at = new Set(px.map((p) => `${p.x},${p.y}`));
  const kept = px.filter((p) => at.has(`${p.x - 1},${p.y}`) || at.has(`${p.x + 1},${p.y}`) || at.has(`${p.x},${p.y - 1}`) || at.has(`${p.x},${p.y + 1}`));
  return { name: f.name, px: kept, dropped: px.length - kept.length };
}

function writePng(path, w, h, fill) {
  const png = new PNG({ width: w, height: h });
  png.data.fill(0);
  fill(png.data, w);
  writeFileSync(path, PNG.sync.write(png));
}

function main() {
  const o = parseArgs(process.argv.slice(2));
  const img = PNG.sync.read(readFileSync(o.input));
  const nearest = loadPalette(o.extra);
  const comps = components(img);
  const frames = (o.grid ? sheetFrames(img, comps, o.grid) : lineupFrames(img, comps, o.lineup, o.names));
  const real = frames.filter((f) => !f.missing);
  // A sheet scales by its median frame height, so one drifted or oversized frame cannot shrink the rest; a lineup by
  // its tallest figure, so the figures keep their sizes relative to each other.
  const heights = real.map((f) => f.box.y1 + 1 - f.box.y0).sort((a, b) => a - b);
  const tallest = o.grid ? heights[(heights.length - 1) >> 1] : heights[heights.length - 1];
  const s = o.height / tallest;
  const done = real.map((f) => ({ f, d: downscale(img, f, s, nearest) }));
  // Mirrored about the anchor: a pixel at x covers [x, x+1), so it lands at -x-1.
  if (o.mirrorBack) for (const { d } of done) if (d.name.startsWith('back-')) d.px = d.px.map((p) => ({ ...p, x: -p.x - 1 }));

  // One canvas per input (sheet) or per figure (lineup): centred on the anchor, baseline on the bottom row.
  const extent = (list) => {
    let half = 0, up = 0, down = 0;
    for (const { d } of list) for (const p of d.px) { half = Math.max(half, p.x < 0 ? -p.x : p.x + 1); up = Math.max(up, -p.y); down = Math.max(down, p.y + 1); }
    return { w: half * 2, h: up + down, half, up };
  };
  mkdirSync(o.out, { recursive: true });
  const report = [`input ${o.input} ${img.width}x${img.height}`, `scale ${s.toFixed(4)} (${o.grid ? 'median' : 'tallest'} source ${tallest}px -> ${o.height}px)`, ...(frames.layout ?? []),
    ...(o.hop ? ['hop: walk-row height and ground not checked'] : []), ...(o.mirrorBack ? ['back row mirrored'] : []), ''];
  // Per-frame measures in output pixels, and the sheet's medians to hold each frame against.
  const measure = (d) => {
    const ys = d.px.map((p) => p.y), xs = d.px.map((p) => p.x);
    const x0 = Math.min(...xs), x1 = Math.max(...xs) + 1, y0 = Math.min(...ys), y1 = Math.max(...ys) + 1;
    return { w: x1 - x0, h: y1 - y0, bottom: y1, centre: (x0 + x1) / 2 };
  };
  const med = (list) => { const v = [...list].sort((a, b) => a - b); return v.length ? v[(v.length - 1) >> 1] : 0; };
  const sizes = done.map(({ d }) => measure(d));
  const walk = done.map(({ d }, i) => [d.name, sizes[i]]).filter(([n]) => /^(front|back)-/.test(n)).map(([, m]) => m);
  const typical = { h: med(walk.map((m) => m.h)), w: med(walk.map((m) => m.w)) };
  const shared = o.grid ? extent(done) : null;
  const placed = [];
  for (const item of done) {
    const box = shared ?? extent([item]);
    const { f, d } = item;
    writePng(join(o.out, `${d.name}.png`), box.w, box.h, (data, w) => {
      for (const p of d.px) { const i = ((p.y + box.up) * w + p.x + box.half) * 4; data[i] = p.e.rgb[0]; data[i + 1] = p.e.rgb[1]; data[i + 2] = p.e.rgb[2]; data[i + 3] = 255; }
    });
    placed.push({ d, box });
    const m = measure(d), colours = new Set(d.px.map((p) => p.e.index)).size;
    const sign = (v) => `${v > 0 ? '+' : ''}${v}`;
    const line = [`${d.name.padEnd(12)} ${box.w}x${box.h}`, `art ${m.w}x${m.h}`, `colours ${colours}`];
    const warn = [...f.warnings];
    if (o.grid) {
      line.push(`bottom ${sign(m.bottom)}px from its row`, `centre ${sign(m.centre)}px from its column`);
      // A frame is held against its own row and column, not a fixed rule: walk frames should not change size, and
      // nothing should leave the row's ground or the column's centre unless the motion calls for it (a hop or a sway).
      const walkRow = /^(front|back)-/.test(d.name), hopping = o.hop && walkRow;
      if (!hopping && Math.abs(m.bottom) > 2) warn.push(`${sign(m.bottom)}px off its row's ground (fine only for a hop or jump)`);
      if (Math.abs(m.centre) > 4) warn.push(`${sign(m.centre)}px off its column's centre`);
      if (walkRow && !hopping && Math.abs(m.h - typical.h) > 3) warn.push(`height ${m.h}px, walk frames are typically ${typical.h}px`);
      if (walkRow && !hopping && Math.abs(m.w - typical.w) > 6) warn.push(`width ${m.w}px, walk frames are typically ${typical.w}px`);
    }
    if (d.dropped) line.push(`${d.dropped} specks removed`);
    report.push(line.join('  '), ...warn.map((w) => `  ! ${w}`));
  }
  for (const f of frames.filter((q) => q.missing)) report.push(`${f.name.padEnd(12)} ! ${f.warnings.join(', ')}`);

  // Preview: every frame side by side at 4x on a grey ground, bottoms aligned.
  const Z = 4, gap = 4;
  const PW = placed.reduce((t, q) => t + q.box.w + gap, gap), PH = Math.max(...placed.map((q) => q.box.h)) + gap * 2;
  writePng(join(o.out, 'preview.png'), PW * Z, PH * Z, (data, w) => {
    for (let i = 0; i < data.length; i += 4) { data[i] = 96; data[i + 1] = 104; data[i + 2] = 96; data[i + 3] = 255; }
    let ox = gap;
    for (const { d, box } of placed) {
      const oy = PH - gap - box.h;
      for (const p of d.px) {
        const X = ox + p.x + box.half, Y = oy + p.y + box.up;
        for (let yy = 0; yy < Z; yy++) for (let xx = 0; xx < Z; xx++) {
          const i = ((Y * Z + yy) * w + X * Z + xx) * 4; data[i] = p.e.rgb[0]; data[i + 1] = p.e.rgb[1]; data[i + 2] = p.e.rgb[2];
        }
      }
      ox += box.w + gap;
    }
  });
  if (o.strip) {
    if (!shared) throw new Error('--strip needs --grid');
    const order = ROW_NAMES.flat().map((n) => placed.find((q) => q.d.name === n));
    if (order.some((q) => !q)) throw new Error('--strip needs every frame of the sheet');
    writePng(o.strip, shared.w * order.length, shared.h, (data, w) => {
      order.forEach(({ d }, k) => {
        for (const p of d.px) { const i = ((p.y + shared.up) * w + k * shared.w + p.x + shared.half) * 4; data[i] = p.e.rgb[0]; data[i + 1] = p.e.rgb[1]; data[i + 2] = p.e.rgb[2]; data[i + 3] = 255; }
      });
    });
    report.push(`strip ${o.strip}: ${order.length} frames of ${shared.w}x${shared.h}`);
  }
  writeFileSync(join(o.out, 'report.txt'), report.join('\n') + '\n');
  console.log(report.join('\n'));
}

main();
