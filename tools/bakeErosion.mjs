// WILD LANDS: bakes the bay's erosion field (src/world/erosionField.js) into public/erosion/.
//
// The land is carved in overlapping windows: each tile of 16 x 16 map pixels is the core of a window 8 pixels wider
// on every side. In a window the shaped ground (landforms, no towns or roads) is sampled at 32 cells per map pixel and
// grown while rivers cut it (stream power, implicit, after Braun and Willett 2013): every step drains each hollow,
// gives each cell its steepest way down, adds up the area draining through it and cuts each cell toward its way down
// by K * sqrt(area). The relief is then rescaled to the land's own spread, capped under the walk limit, and the change
// is scaled by how much carving the land's climate takes (EROSION_STRENGTH). Each window keeps its core and a 4-pixel
// band around it at 16 cells per pixel; tiles are blended from the windows that reach them, so seams do not show.
// Part 2: the ground is sampled without cliffs (cliffForms.js adds them at runtime); Hazelnut's rivers and streams are
// lowered into the starting ground so drainage follows them and carves their valleys (SEED_*), and every location's
// footprint (grown by 60 m) is held where it stands, so channels bend round towns and the carving leaves them alone.
//
// Run: ARENA2_PATH=... node tools/bakeErosion.mjs [--tiles tu0,tv0,tu1,tv1] [--jobs N] [--out public/erosion]
//      [--temp <dir>]. Windows already in the temp folder are reused, so a stopped bake picks up where it was.
// Tiles are in the erosion grid: tu = floor(mapPixelX / 16), tv = floor((500 - mapPixelY) / 16).
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { fileURLToPath } from 'node:url';
import { WoodsFile } from '../src/formats/woodsFile.js';
import { MapsFile } from '../src/formats/mapsFile.js';
import { CLIMATES } from '../src/formats/mapsTables.js';
import { buildMapDict } from '../src/maps/mapDirectory.js';
import { dilateCoastalClimate, smoothLocationNeighbourhood } from '../src/world/terrainHelper.js';
import { sampleKernel, HEIGHTMAP_DIMENSION, MAX_TERRAIN_HEIGHT } from '../src/world/terrainSampler.js';
import { createLandforms, landformClimates, LANDFORM_KNEE } from '../src/world/landforms.js';
import { loadWorld } from './groundHarness.mjs';
import { hazelnutPolylines, keepOutRects } from './riverSeeds.mjs';
import { EROSION_R, EROSION_TILE, EROSION_TILE_PX, encodeErosionTile, erosionTileName, encodeHorizon, HORIZON_R } from '../src/world/erosionField.js';

const MAP_W = 1000, MAP_H = 500;
/** How much of the carving each climate keeps: full in the mountains, little in the deserts, none in the swamp. */
export const EROSION_STRENGTH = Object.freeze({
  [CLIMATES.Mountain]: 1, [CLIMATES.MountainWoods]: 0.6, [CLIMATES.HauntedWoodlands]: 0.5, [CLIMATES.Rainforest]: 0.4,
  [CLIMATES.Woodlands]: 0.35, [CLIMATES.Subtropical]: 0.3, [CLIMATES.Desert]: 0.12, [CLIMATES.Desert2]: 0.08,
  [CLIMATES.Swamp]: 0, [CLIMATES.Ocean]: 0,
});
// The carving's settings, tuned on the Wrothgarian spike (cells of 25.6 m; heights in cells, so a slope of 1 is 45 deg).
const SIM_R = 32, MARGIN = 8, BAND = 4, STEPS = 250, K = 0.05, UPLIFT_RATE = 0.6, TALUS = 1.4, RELIEF = 3, MAXSLOPE = 1.6;
const CELL = 20.48;   // scaled ground units per sim cell
const STEP = 0.5;     // stored height step, scaled units (about 0.6 m)
const TILES_U = Math.ceil(MAP_W / EROSION_TILE_PX), TILES_V = Math.ceil((MAP_H + 1) / EROSION_TILE_PX);
const EXT = (EROSION_TILE_PX + 2 * BAND) * SIM_R + 1;   // a window's kept band, in sim cells per side
const HT = EROSION_TILE_PX * HORIZON_R;   // horizon cells per tile side
// Hazelnut's courses: rivers lowered 3 cells (77 m) within 1.5 cells, streams 1.5 cells within 1 cell; towns raised 2.
export const SEED_RIVER = Object.freeze({ depth: 3, reach: 1.5 }), SEED_STREAM = Object.freeze({ depth: 1.5, reach: 1 }), KEEP_RAISE = 2;
const SAMPLES_PER_CELL = (HEIGHTMAP_DIMENSION - 1) / SIM_R;

function load(dir) {
  const read = (f) => new Uint8Array(fs.readFileSync(path.join(dir, f)));
  const woods = new WoodsFile(); woods.load(read('WOODS.WLD'));
  const maps = new MapsFile(); maps.load(read('MAPS.BSA'), read('CLIMATE.PAK'), read('POLITIC.PAK'));
  // The world's boot does both before it builds any ground (scenes/world.js), so the bake does too.
  dilateCoastalClimate(maps, 2);
  smoothLocationNeighbourhood(buildMapDict(maps), woods);
  const climates = landformClimates((x, y) => maps.getClimateIndex(x, y));
  return { woods, maps, climates };
}

/** Per map pixel, the climate's strength, softened over two pixels so a border does not show as a step. */
function strengthMap(climates) {
  const raw = new Float32Array(MAP_W * MAP_H);
  for (let i = 0; i < raw.length; i++) raw[i] = EROSION_STRENGTH[climates[i]] ?? 0.3;
  const out = new Float32Array(MAP_W * MAP_H);
  for (let y = 0; y < MAP_H; y++) for (let x = 0; x < MAP_W; x++) {
    let s = 0, n = 0;
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
      const X = x + dx, Y = y + dy;
      if (X < 0 || Y < 0 || X >= MAP_W || Y >= MAP_H) continue;
      s += raw[Y * MAP_W + X]; n++;
    }
    out[y * MAP_W + x] = raw[y * MAP_W + x] === 0 && climates[y * MAP_W + x] === CLIMATES.Ocean ? 0 : s / n;
  }
  return out;
}

/** The strength at a point of the sim grid (u east, v north, in sim cells), bilinear between pixel centres. */
function strengthAt(S, u, v) {
  const fx = u / SIM_R - 0.5, fr = v / SIM_R - 0.5;
  const at = (x, r) => { const px = Math.max(0, Math.min(MAP_W - 1, x)), py = Math.max(0, Math.min(MAP_H - 1, MAP_H - r)); return S[py * MAP_W + px]; };
  const x0 = Math.floor(fx), r0 = Math.floor(fr), tx = fx - x0, tr = fr - r0;
  return (at(x0, r0) * (1 - tx) + at(x0 + 1, r0) * tx) * (1 - tr) + (at(x0, r0 + 1) * (1 - tx) + at(x0 + 1, r0 + 1) * tx) * tr;
}

/** A box blur of radius r, edges clamped. */
function blur(src, W, H, r) {
  const a = new Float32Array(src.length), b = new Float32Array(src.length), n = 2 * r + 1;
  const line = (get, set, len) => {
    const pre = new Float64Array(len + 1);
    for (let k = 0; k < len; k++) pre[k + 1] = pre[k] + get(k);
    const at = (k) => (k < 0 ? get(0) * (k + 1) : k >= len ? pre[len] + get(len - 1) * (k - len + 1) : pre[k + 1]);
    for (let k = 0; k < len; k++) set(k, (at(k + r) - at(k - r - 1)) / n);
  };
  for (let y = 0; y < H; y++) line((k) => src[y * W + k], (k, v) => { a[y * W + k] = v; }, W);
  for (let x = 0; x < W; x++) line((k) => a[k * W + x], (k, v) => { b[k * W + x] = v; }, H);
  return b;
}

const hash = (x, y) => { let n = Math.imul(x, 374761393) + Math.imul(y, 668265263); n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
const vnoise = (x, y) => {
  const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy, sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
  const a = hash(ix, iy), b = hash(ix + 1, iy), c = hash(ix, iy + 1), d = hash(ix + 1, iy + 1);
  return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
};

/**
 * Carves one window and returns its kept band at the stored resolution, or null where nothing changes.
 * @returns {Float32Array | null}
 */
function carveWindow(ctx, tu, tv) {
  const { woods, lf, S } = ctx;
  const span = HEIGHTMAP_DIMENSION - 1, stepK = span / SIM_R;
  const side = (EROSION_TILE_PX + 2 * MARGIN) * SIM_R, W = side + 1, H = side + 1;
  const u0 = (tu * EROSION_TILE_PX - MARGIN) * SIM_R, v0 = (tv * EROSION_TILE_PX - MARGIN) * SIM_R;
  // The shaped ground, in sim cells of height.
  const h0 = new Float32Array(W * H);
  const KNEE = LANDFORM_KNEE / CELL;
  const pxs = new Map();
  const kernelOf = (px, py) => {
    const k = py * MAP_W + px;
    let f = pxs.get(k);
    if (!f) pxs.set(k, f = sampleKernel(woods, px, py, HEIGHTMAP_DIMENSION, true, lf));
    return f;
  };
  for (let y = 0; y < H; y++) {
    const v = v0 + y, r = Math.floor(v / SIM_R), py = MAP_H - r, ly = (v - r * SIM_R) * stepK;
    for (let x = 0; x < W; x++) {
      const u = u0 + x, px = Math.floor(u / SIM_R), lx = (u - px * SIM_R) * stepK;
      h0[y * W + x] = px < 0 || px >= MAP_W || py < 0 || py >= MAP_H ? 0 : (kernelOf(px, py)(lx, ly) * MAX_TERRAIN_HEIGHT) / CELL;
    }
  }
  pxs.clear();
  // Hazelnut's courses, lowered; towns, held.
  const keep = new Uint8Array(W * H);
  for (const [lines, seed] of [[ctx.rivers, SEED_RIVER], [ctx.streams, SEED_STREAM]]) {
    for (const pl of lines) for (let k = 0; k + 3 < pl.length; k += 2) {
      const ax = pl[k] / SAMPLES_PER_CELL - u0, ay = pl[k + 1] / SAMPLES_PER_CELL - v0, bx = pl[k + 2] / SAMPLES_PER_CELL - u0, by = pl[k + 3] / SAMPLES_PER_CELL - v0;
      const x0 = Math.max(0, Math.floor(Math.min(ax, bx) - seed.reach)), x1 = Math.min(W - 1, Math.ceil(Math.max(ax, bx) + seed.reach));
      const y0 = Math.max(0, Math.floor(Math.min(ay, by) - seed.reach)), y1 = Math.min(H - 1, Math.ceil(Math.max(ay, by) + seed.reach));
      if (x0 > x1 || y0 > y1) continue;
      const ux = bx - ax, uy = by - ay, L2 = ux * ux + uy * uy || 1;
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
        let t = ((x - ax) * ux + (y - ay) * uy) / L2; t = t < 0 ? 0 : t > 1 ? 1 : t;
        const dx = x - ax - ux * t, dy = y - ay - uy * t, d = Math.sqrt(dx * dx + dy * dy);
        if (!(d < seed.reach)) continue;
        const i = y * W + x, cut = seed.depth * (1 - smooth01(d / seed.reach));
        if (h0[i] > KNEE && cut > 0) h0[i] = Math.max(KNEE + 0.01, h0[i] - cut);
      }
    }
  }
  for (const r of ctx.keepOut) {
    const x0 = Math.max(0, Math.floor(r.gx0 / SAMPLES_PER_CELL - u0)), x1 = Math.min(W - 1, Math.ceil(r.gx1 / SAMPLES_PER_CELL - u0));
    const y0 = Math.max(0, Math.floor(r.gy0 / SAMPLES_PER_CELL - v0)), y1 = Math.min(H - 1, Math.ceil(r.gy1 / SAMPLES_PER_CELL - v0));
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) keep[y * W + x] = 1;
  }
  const base0 = Float32Array.from(h0);
  for (let i = 0; i < h0.length; i++) if (keep[i] && h0[i] > KNEE) h0[i] += KEEP_RAISE;
  let land = 0;
  for (let i = 0; i < h0.length; i++) if (h0[i] > KNEE) land++;
  if (land < W) return null;
  const N = W * H, h = Float32Array.from(h0);
  // Uplift: keep the broad shape (a 3 km blur) as the floor and grow the relief from it while the rivers cut,
  // fastest where the land stands above that floor, so ridges keep their places and every slope is carved by water.
  const floor = blur(blur(h0, W, H, 60), W, H, 60);
  let tSd = 0, tN = 0;
  for (let i = 0; i < N; i++) if (h0[i] > KNEE) { tSd += (h0[i] - floor[i]) * (h0[i] - floor[i]); tN++; }
  tSd = Math.sqrt(tSd / (tN || 1));
  const lift = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    if (!(h0[i] > KNEE)) continue;
    const x = i % W, y = (i / W) | 0, rel = (h0[i] - floor[i]) / (tSd || 1);
    lift[i] = Math.max(0.15, 1 + rel) * (0.7 + 0.6 * vnoise((x + u0) / 30, (y + v0) / 30));
    h[i] = Math.max(KNEE, floor[i] - 2 * tSd) + 0.01 * hash(x + u0, y + v0);
  }
  const N8x = [1, -1, 0, 0, 1, -1, 1, -1], N8y = [0, 0, 1, -1, 1, 1, -1, -1];
  const D8 = N8x.map((a, k) => Math.sqrt(a * a + N8y[k] * N8y[k]));
  const rec = new Int32Array(N), recD = new Float32Array(N), area = new Float32Array(N), order = new Int32Array(N);
  const heapI = new Int32Array(N), heapH = new Float32Array(N), seen = new Uint8Array(N);
  for (let s = 0; s < STEPS; s++) {
    for (let i = 0; i < N; i++) h[i] += lift[i] * K * UPLIFT_RATE;
    seen.fill(0);
    let hn = 0, on = 0;
    const push = (i, v) => { let k = hn++; while (k > 0) { const p = (k - 1) >> 1; if (heapH[p] <= v) break; heapI[k] = heapI[p]; heapH[k] = heapH[p]; k = p; } heapI[k] = i; heapH[k] = v; };
    const pop = () => {
      const i = heapI[0], last = --hn, li = heapI[last], lv = heapH[last];
      let k = 0;
      for (;;) { let c = 2 * k + 1; if (c >= hn) break; if (c + 1 < hn && heapH[c + 1] < heapH[c]) c++; if (heapH[c] >= lv) break; heapI[k] = heapI[c]; heapH[k] = heapH[c]; k = c; }
      heapI[k] = li; heapH[k] = lv; return i;
    };
    // Outlets: the window's rim and the sea.
    for (let i = 0; i < N; i++) { const x = i % W, y = (i / W) | 0; if (x === 0 || y === 0 || x === W - 1 || y === H - 1 || h[i] <= KNEE) { seen[i] = 1; rec[i] = -1; push(i, h[i]); } }
    // Priority flood: pops come in rising (filled) height, so `order` has every cell after the cell it drains to.
    while (hn) {
      const i = pop(); order[on++] = i;
      const x = i % W, y = (i / W) | 0;
      for (let k = 0; k < 8; k++) {
        const nx = x + N8x[k], ny = y + N8y[k];
        if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
        const j = ny * W + nx; if (seen[j]) continue; seen[j] = 1;
        if (h[j] <= h[i]) h[j] = h[i] + 1e-4 * D8[k];
        rec[j] = i; recD[j] = D8[k]; push(j, h[j]);
      }
    }
    // The steepest way down, where a lower neighbour is steeper than the flood's parent.
    for (let i = 0; i < N; i++) {
      if (rec[i] < 0) continue;
      const x = i % W, y = (i / W) | 0;
      let best = (h[i] - h[rec[i]]) / recD[i];
      for (let k = 0; k < 8; k++) {
        const nx = x + N8x[k], ny = y + N8y[k];
        if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
        const j = ny * W + nx, sl = (h[i] - h[j]) / D8[k];
        if (sl > best && h[j] < h[i]) { best = sl; rec[i] = j; recD[i] = D8[k]; }
      }
    }
    area.fill(1);
    for (let n = on - 1; n >= 0; n--) { const i = order[n]; if (rec[i] >= 0) area[rec[i]] += area[i]; }
    for (let n = 0; n < on; n++) {
      const i = order[n], r = rec[i]; if (r < 0) continue;
      const f = (K * Math.sqrt(area[i])) / recD[i];
      const nh = (h[i] + f * h[r]) / (1 + f);
      if (nh < h[i]) h[i] = Math.max(nh, KNEE);
    }
    // Talus: a light thermal pass, nothing steeper than TALUS unless freshly cut.
    for (let i = 0; i < N; i++) { const r = rec[i]; if (r >= 0 && h[i] - h[r] > TALUS * recD[i]) { const ex = (h[i] - h[r] - TALUS * recD[i]) * 0.25; h[i] -= ex; h[r] += ex; } }
    for (let i = 0; i < N; i++) if (keep[i] && h0[i] > KNEE) h[i] = h0[i] + lift[i] * K * UPLIFT_RATE * (s + 1);
  }
  // The carved relief, rescaled to RELIEF times the land's own spread around its floor.
  let mu = 0, n = 0;
  for (let i = 0; i < N; i++) if (h0[i] > KNEE) { mu += h[i] - floor[i]; n++; }
  mu /= n || 1;
  let sd = 0;
  for (let i = 0; i < N; i++) if (h0[i] > KNEE) sd += (h[i] - floor[i] - mu) * (h[i] - floor[i] - mu);
  sd = Math.sqrt(sd / (n || 1));
  const k = (RELIEF * tSd) / (sd || 1);
  for (let i = 0; i < N; i++) h[i] = h0[i] > KNEE ? Math.max(KNEE, floor[i] + (h[i] - floor[i] - mu) * k) : h0[i];
  // Slump: nothing steeper than MAXSLOPE (about 58 degrees, under the 70-degree walk limit) toward any neighbour.
  for (let pass = 0, moved = 1; pass < 50 && moved; pass++) {
    moved = 0;
    const sweep = (ya, yb, dy, xa, xb, dx) => {
      for (let y = ya; y !== yb; y += dy) for (let x = xa; x !== xb; x += dx) {
        const i = y * W + x; let lim = h[i];
        for (let q = 0; q < 8; q++) {
          const nx = x + N8x[q], ny = y + N8y[q];
          if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
          const c = h[ny * W + nx] + MAXSLOPE * D8[q]; if (c < lim) lim = c;
        }
        if (lim < h[i] - 1e-4) { h[i] = lim; moved++; }
      }
    };
    sweep(0, H, 1, 0, W, 1); sweep(H - 1, -1, -1, W - 1, -1, -1);
  }
  // The change in scaled units, scaled by the climate's strength.
  const d = new Float32Array(N);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x;
    d[i] = keep[i] ? 0 : (h[i] - base0[i]) * CELL * strengthAt(S, u0 + x, v0 + y);
  }
  // The kept band, at the sim's resolution: the stored one is chosen when the tiles are written.
  const off = (MARGIN - BAND) * SIM_R, out = new Float32Array(EXT * EXT);
  let any = false;
  for (let y = 0; y < EXT; y++) for (let x = 0; x < EXT; x++) {
    const v = d[(off + y) * W + off + x];
    out[y * EXT + x] = v;
    if (Math.abs(v) >= STEP / 2) any = true;
  }
  return any ? out : null;
}

/** The shaped ground (no carving) at the horizon's grid points of one tile, (HT + 1)^2, in scaled units. */
function horizonGround(ctx, tu, tv) {
  const { woods, lf } = ctx;
  const span = HEIGHTMAP_DIMENSION - 1, n = HT + 1, out = new Float32Array(n * n);
  const pxs = new Map();
  for (let y = 0; y < n; y++) {
    const v = tv * HT + y, r = Math.floor(v / HORIZON_R), py = MAP_H - r, ly = ((v - r * HORIZON_R) * span) / HORIZON_R;
    for (let x = 0; x < n; x++) {
      const u = tu * HT + x, px = Math.floor(u / HORIZON_R), lx = ((u - px * HORIZON_R) * span) / HORIZON_R;
      if (px < 0 || px >= MAP_W || py < 0 || py >= MAP_H) continue;
      const k = py * MAP_W + px;
      let f = pxs.get(k);
      if (!f) pxs.set(k, f = sampleKernel(woods, px, py, HEIGHTMAP_DIMENSION, true, lf));
      out[y * n + x] = f(lx, ly) * MAX_TERRAIN_HEIGHT;
    }
  }
  return out;
}

const smooth01 = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));

/** Blends one tile from the windows that reach it; a window not baked (no land, no carving) counts as no change. */
function blendTile(readWindow, tu, tv) {
  // At the sim's resolution over the tile and one cell around it, then down to the stored resolution.
  const T = EROSION_TILE_PX * SIM_R, n = T + 3, out = new Float32Array(n * n), wsum = new Float32Array(n * n);
  const ramp = BAND * SIM_R * 2;
  for (let wv = tv - 1; wv <= tv + 1; wv++) for (let wu = tu - 1; wu <= tu + 1; wu++) {
    if (wu < 0 || wv < 0 || wu >= TILES_U || wv >= TILES_V) continue;
    const win = readWindow(wu, wv);
    // The window's band, in this grid's cells (cell 0 is one sim cell west and south of the tile).
    const bx = (wu - tu) * T - BAND * SIM_R - 1, by = (wv - tv) * T - BAND * SIM_R - 1;
    for (let y = 0; y < n; y++) {
      const ly = y - by;
      if (ly < 0 || ly >= EXT) continue;
      const wy = smooth01(Math.min(ly, EXT - 1 - ly) / ramp);
      for (let x = 0; x < n; x++) {
        const lx = x - bx;
        if (lx < 0 || lx >= EXT) continue;
        const w = wy * smooth01(Math.min(lx, EXT - 1 - lx) / ramp);
        if (!(w > 0)) continue;
        wsum[y * n + x] += w;
        if (win) out[y * n + x] += w * win[ly * EXT + lx];
      }
    }
  }
  for (let i = 0; i < n * n; i++) out[i] = wsum[i] > 0 ? out[i] / wsum[i] : 0;
  const ratio = SIM_R / EROSION_R, m = EROSION_TILE + 1, tile = new Float32Array(m * m);
  let any = false;
  for (let y = 0; y < m; y++) for (let x = 0; x < m; x++) {
    const cx = 1 + x * ratio, cy = 1 + y * ratio;
    let v = out[cy * n + cx];
    if (ratio > 1) {   // tent-filtered
      v = 0;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) v += out[(cy + dy) * n + cx + dx] * (2 - Math.abs(dx)) * (2 - Math.abs(dy));
      v /= 16;
    }
    tile[y * m + x] = v;
    if (Math.abs(v) >= STEP / 2) any = true;
  }
  return any ? tile : null;
}

if (!isMainThread) {
  const world = loadWorld(workerData.dir), { woods, climates } = world;
  const ctx = {
    woods, lf: createLandforms({ woods, climates, cliffs: false }), S: strengthMap(climates),
    rivers: hazelnutPolylines(world.roads.rivers), streams: hazelnutPolylines(world.roads.streams), keepOut: keepOutRects(world),
  };
  parentPort.on('message', ({ tu, tv, kind }) => {
    const t = Date.now();
    if (kind === 'horizon') {
      fs.writeFileSync(path.join(workerData.temp, `h${tu}_${tv}.f32`), Buffer.from(horizonGround(ctx, tu, tv).buffer));
      parentPort.postMessage({ tu, tv, kind, ms: Date.now() - t });
      return;
    }
    const band = carveWindow(ctx, tu, tv);
    if (band) fs.writeFileSync(path.join(workerData.temp, `w${tu}_${tv}.f32`), Buffer.from(band.buffer));
    else fs.writeFileSync(path.join(workerData.temp, `w${tu}_${tv}.none`), '');
    parentPort.postMessage({ tu, tv, ms: Date.now() - t, kept: !!band });
  });
} else {
  const args = process.argv.slice(2);
  const opt = (name, dflt) => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : dflt; };
  const dir = process.env.ARENA2_PATH;
  if (!dir) { console.error('Set ARENA2_PATH'); process.exit(1); }
  const outDir = opt('--out', 'public/erosion');
  const temp = opt('--temp', path.join(os.tmpdir(), 'bunnyfall-erosion'));
  const jobs = Number(opt('--jobs', Math.max(1, os.cpus().length - 2)));
  const [tu0, tv0, tu1, tv1] = (opt('--tiles', `0,0,${TILES_U - 1},${TILES_V - 1}`)).split(',').map(Number);
  fs.mkdirSync(outDir, { recursive: true }); fs.mkdirSync(temp, { recursive: true });
  const { climates } = load(dir);
  const S = strengthMap(climates);
  // The windows: every tile of the asked range and its ring, where any of its band takes carving.
  const want = [];
  for (let tv = Math.max(0, tv0 - 1); tv <= Math.min(TILES_V - 1, tv1 + 1); tv++) for (let tu = Math.max(0, tu0 - 1); tu <= Math.min(TILES_U - 1, tu1 + 1); tu++) {
    let s = 0;
    for (let r = tv * EROSION_TILE_PX - BAND; r < (tv + 1) * EROSION_TILE_PX + BAND && !s; r++) for (let px = tu * EROSION_TILE_PX - BAND; px < (tu + 1) * EROSION_TILE_PX + BAND; px++) {
      const py = MAP_H - r;
      if (px >= 0 && py >= 0 && px < MAP_W && py < MAP_H && S[py * MAP_W + px] > 0) { s = 1; break; }
    }
    const done = fs.existsSync(path.join(temp, `w${tu}_${tv}.f32`)) || fs.existsSync(path.join(temp, `w${tu}_${tv}.none`));
    if (s && !done) want.push([tu, tv]);
  }
  // The horizon's ground, for every tile of the bay (the far ring reaches the sea and the flats too).
  for (let tv = 0; tv < TILES_V; tv++) for (let tu = 0; tu < TILES_U; tu++) if (!fs.existsSync(path.join(temp, `h${tu}_${tv}.f32`))) want.push([tu, tv, 'horizon']);
  console.log(`${want.length} windows to carve with ${jobs} workers (temp ${temp})`);
  const t0 = Date.now();
  let next = 0, finished = 0;
  await new Promise((resolve, reject) => {
    if (!want.length) { resolve(); return; }
    const pool = [];
    for (let j = 0; j < Math.min(jobs, want.length); j++) {
      const w = new Worker(fileURLToPath(import.meta.url), { workerData: { dir, temp } });
      pool.push(w);
      const feed = () => { if (next < want.length) { const [tu, tv, kind] = want[next++]; w.postMessage({ tu, tv, kind }); } else w.terminate(); };
      w.on('message', (m) => {
        finished++;
        const left = want.length - finished, per = (Date.now() - t0) / finished;
        if (m.kind !== 'horizon' || left % 200 === 0) console.log(`${m.kind ?? 'window'} ${m.tu},${m.tv}: ${m.kind ? 'sampled' : m.kept ? 'carved' : 'no change'} in ${(m.ms / 1000).toFixed(0)} s; ${left} left, about ${((left * per) / 60000).toFixed(0)} min`);
        if (finished === want.length) { resolve(); for (const p of pool) p.terminate(); } else feed();
      });
      w.on('error', reject);
      feed();
    }
  });
  const cache = new Map();
  const readWindow = (tu, tv) => {
    const k = `${tu}_${tv}`;
    if (!cache.has(k)) {
      const f = path.join(temp, `w${k}.f32`);
      cache.set(k, fs.existsSync(f) ? new Float32Array(new Uint8Array(fs.readFileSync(f)).buffer) : null);
      if (cache.size > 64) cache.delete(cache.keys().next().value);
    }
    return cache.get(k);
  };
  let wrote = 0, bytes = 0;
  // The horizon: the shaped ground plus the carving, box-filtered down from the tiles.
  const HW = TILES_U * HT + 1, HH = TILES_V * HT + 1, horizon = new Float32Array(HW * HH);
  const horizonTile = (tu, tv, d) => {
    const g = new Float32Array(new Uint8Array(fs.readFileSync(path.join(temp, `h${tu}_${tv}.f32`))).buffer);
    const n = HT + 1, m = EROSION_TILE + 1, k = EROSION_R / HORIZON_R;
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      let c = 0;
      if (d) {
        let w = 0;
        for (let dy = -k + 1; dy < k; dy++) for (let dx = -k + 1; dx < k; dx++) {
          const X = x * k + dx, Y = y * k + dy;
          if (X < 0 || Y < 0 || X >= m || Y >= m) continue;
          const f = (k - Math.abs(dx)) * (k - Math.abs(dy));
          c += d[Y * m + X] * f; w += f;
        }
        c /= w || 1;
      }
      horizon[(tv * HT + y) * HW + tu * HT + x] = g[y * n + x] + c;
    }
  };
  for (let tv = 0; tv < TILES_V; tv++) for (let tu = 0; tu < TILES_U; tu++) {
    const inRange = tu >= tu0 && tu <= tu1 && tv >= tv0 && tv <= tv1;
    const file = path.join(outDir, erosionTileName(tu, tv));
    const d = blendTile(readWindow, tu, tv);
    horizonTile(tu, tv, d);
    if (!inRange) continue;
    if (!d) { if (fs.existsSync(file)) fs.rmSync(file); continue; }
    const b = encodeErosionTile(d, tu, tv, STEP, (raw) => new Uint8Array(zlib.deflateRawSync(raw, { level: 9 })));
    fs.writeFileSync(file, b);
    wrote++; bytes += b.length;
  }
  const hb = encodeHorizon(horizon, HW, HH, HORIZON_R, 1, (raw) => new Uint8Array(zlib.deflateRawSync(raw, { level: 9 })));
  fs.writeFileSync(path.join(outDir, 'horizon.bin'), hb);
  console.log(`wrote the horizon, ${HW} x ${HH} cells, ${(hb.length / 1e6).toFixed(1)} MB`);
  console.log(`wrote ${wrote} tiles, ${(bytes / 1e6).toFixed(1)} MB, to ${outDir} in ${((Date.now() - t0) / 60000).toFixed(1)} min`);
}
