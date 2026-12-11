// WILD LANDS: the river bake. Reads the erosion tiles (tools/bakeErosion.mjs), finds where the bay's water runs and
// writes public/rivers/rivers.bin (src/world/riverField.js), then cuts the rivers into the far ring
// (public/erosion/horizon.bin, which it adds to: run tools/bakeErosion.mjs first, or the far ring takes the cliffs
// twice). The pure steps live in tools/riverTrace.mjs; this file samples the ground and joins them.
//
//   ARENA2_PATH=... node tools/bakeRivers.mjs [--tiles tu0,tv0,tu1,tv1] [--ero public/erosion] [--out public/rivers]
//                                             [--horizon <folder>|none] [--jobs n]
//
// 1. A grid at 8 cells a map pixel (102 m) of the carved ground with cliffs off (workers, one erosion tile each), with
//    Hazelnut's rivers and streams lowered and every town raised, as the erosion bake does; the same workers sample
//    how much the cliffs move the far ring's points.
// 2. Drainage over the grid; cells that gather enough water become streams, rivers and great rivers; Hazelnut's own
//    courses stay at least what Hazelnut drew. Water inside a town's keep-out is dropped.
// 3. Each reach smoothed, resampled every 2 samples and moved to the lowest finished ground (cliffs and erosion on,
//    the cliffs standing back from the courses: riverField.js cliffQuiet) across its flow, then its water settled
//    upstream first, so water below a join starts no higher than the water that joins it. Drops of more than 8 m at
//    once become falls.
// 4. Lakes in pooled bowls, crossings where roads and tracks meet the water and wherever a river runs 2.5 km without.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { fileURLToPath } from 'node:url';
import { sampleKernel, HEIGHTMAP_DIMENSION, MAX_TERRAIN_HEIGHT, SCALED_BEACH_ELEVATION } from '../src/world/terrainSampler.js';
import { LANDFORM_KNEE, landSharesInto, LAND_ORDER } from '../src/world/landforms.js';
import { bowlsIn } from '../src/world/cliffForms.js';
import { setErosionSource, erosionTileName, EROSION_TILE_PX, HORIZON_R, decodeHorizon, encodeHorizon } from '../src/world/erosionField.js';
import { encodeRivers, decodeRivers, setRiverSource, riverCarve, setCliffCorridors, indexRivers, cliffQuiet } from '../src/world/riverField.js';
import { loadWorld, landformsOf, SPAN, MAP_W, MAP_H } from './groundHarness.mjs';
import { mapCell } from './bakeGrid.mjs';
import { hazelnutPolylines, keepOutRects, SEED_RIVER, SEED_STREAM, KEEP_RAISE } from './riverSeeds.mjs';
import { boundedDrainage, traceNetwork, settleSurfaces, crossingsOf, dedupeCrossings, lakesOf } from './riverTrace.mjs';

/** Grid cells per map pixel, and samples per cell. */
const G = 8, CS = SPAN / G;
/** The erosion bake's height unit per sim cell (its seeds and raises are in it). */
const SIM_CELL = 20.48;
/** Cells of water (102 m squares) that make a stream, a river, a great river. */
export const RIVER_THRESHOLDS = Object.freeze({ stream: 2000, river: 15000, great: 80000 });
/** A Hazelnut cell keeps its class only where this much water (cells) gathers: the line, not its seed band. */
const FORCED_AREA = 30;
const BOWL_SHARE = 0.3;
/** Where a mouth's water meets the sea (scaled units). */
export const SEA_LEVEL = SCALED_BEACH_ELEVATION;
/** Bridges or fords at most every 2.5 km along a river. */
const SPACING = 2500 / 6.4;
const TB = EROSION_TILE_PX * G;           // grid cells per tile side
const HB = EROSION_TILE_PX * HORIZON_R;   // horizon cells per tile side
const TILES_U = Math.ceil(MAP_W / EROSION_TILE_PX), TILES_V = Math.ceil((MAP_H + 1) / EROSION_TILE_PX);
const KNEE = LANDFORM_KNEE;

const readF32 = (file) => {
  const buf = fs.readFileSync(file);
  return new Float32Array(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength));
};

function erosionFrom(dir) {
  setErosionSource((tu, tv) => {
    const f = path.join(dir, erosionTileName(tu, tv));
    return fs.existsSync(f) ? new Uint8Array(fs.readFileSync(f)) : null;
  });
}

/** A ground sampler over many pixels: kernels made once per pixel, clamping past the map edge via mapCell. */
function groundSampler(world, lf, max = 4096) {
  const ks = new Map();
  return (gx, gy) => {
    const { px, py, lx, ly } = mapCell(gx, gy, SPAN, SPAN);
    const key = py * MAP_W + px;
    let f = ks.get(key);
    if (!f) {
      f = sampleKernel(world.woods, px, py, HEIGHTMAP_DIMENSION, true, lf);
      ks.set(key, f);
      if (ks.size > max) ks.delete(/** @type {number} */ (ks.keys().next().value));
    }
    return f(lx, ly) * MAX_TERRAIN_HEIGHT;
  };
}

if (!isMainThread) {
  erosionFrom(workerData.ero);
  const world = loadWorld(workerData.dir);
  const off = groundSampler(world, landformsOf(world, { cliffs: false }), 64), on = groundSampler(world, landformsOf(world), 64);
  parentPort.on('message', ({ tu, tv }) => {
    const t = Date.now(), g = new Float32Array(TB * TB), base = new Float32Array(HB * HB), d = new Float32Array(HB * HB);
    for (let y = 0; y < TB; y++) for (let x = 0; x < TB; x++) g[y * TB + x] = off((tu * TB + x) * CS, (tv * TB + y) * CS);
    const hs = SPAN / HORIZON_R;
    for (let y = 0; y < HB; y++) for (let x = 0; x < HB; x++) {
      const gx = (tu * HB + x) * hs, gy = (tv * HB + y) * hs, h0 = off(gx, gy);
      base[y * HB + x] = h0;
      d[y * HB + x] = on(gx, gy) - h0;
    }
    fs.writeFileSync(path.join(workerData.temp, `g${tu}_${tv}.f32`), Buffer.from(g.buffer));
    fs.writeFileSync(path.join(workerData.temp, `b${tu}_${tv}.f32`), Buffer.from(base.buffer));
    fs.writeFileSync(path.join(workerData.temp, `c${tu}_${tv}.f32`), Buffer.from(d.buffer));
    parentPort.postMessage({ tu, tv, ms: Date.now() - t });
  });
} else {
  const args = process.argv.slice(2);
  const opt = (name, dflt) => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : dflt; };
  const dir = process.env.ARENA2_PATH;
  if (!dir) { console.error('Set ARENA2_PATH'); process.exit(1); }
  const ero = opt('--ero', 'public/erosion'), outDir = opt('--out', 'public/rivers'), hzDir = opt('--horizon', ero);
  const temp = opt('--temp', path.join(os.tmpdir(), 'bunnyfall-rivers'));
  const maxBreach = Number(opt('--max-breach', '0'));
  const jobs = Number(opt('--jobs', Math.max(1, os.cpus().length - 2)));
  const [tu0, tv0, tu1, tv1] = opt('--tiles', `0,0,${TILES_U - 1},${TILES_V - 1}`).split(',').map(Number);
  fs.mkdirSync(outDir, { recursive: true }); fs.mkdirSync(temp, { recursive: true });
  const T0 = Date.now(), secs = () => `${((Date.now() - T0) / 1000).toFixed(0)} s`;

  // 1. The grid, in workers.
  const want = [];
  for (let tv = tv0; tv <= tv1; tv++) for (let tu = tu0; tu <= tu1; tu++) {
    if (!fs.existsSync(path.join(temp, `c${tu}_${tv}.f32`)) || !fs.existsSync(path.join(temp, `b${tu}_${tv}.f32`))) want.push([tu, tv]);
  }
  if (want.length) await new Promise((done, fail) => {
    let left = want.length, live = 0;
    for (let j = 0; j < Math.min(jobs, want.length); j++) {
      const w = new Worker(fileURLToPath(import.meta.url), { workerData: { dir, ero, temp } });
      live++;
      const next = () => { const job = want.shift(); if (job) w.postMessage({ tu: job[0], tv: job[1] }); else { w.terminate(); if (--live === 0) done(); } };
      w.on('message', (m) => { left--; if (left % 50 === 0) console.log(`grid ${m.tu},${m.tv} in ${(m.ms / 1000).toFixed(1)} s; ${left} left (${secs()})`); next(); });
      w.on('error', fail);
      next();
    }
  });
  const world = loadWorld(dir);
  const GW = (tu1 - tu0 + 1) * TB, GH = (tv1 - tv0 + 1) * TB, u0 = tu0 * TB, v0 = tv0 * TB;
  const h = new Float32Array(GW * GH);
  for (let tv = tv0; tv <= tv1; tv++) for (let tu = tu0; tu <= tu1; tu++) {
    const g = readF32(path.join(temp, `g${tu}_${tv}.f32`));
    for (let y = 0; y < TB; y++) h.set(g.subarray(y * TB, (y + 1) * TB), ((tv - tv0) * TB + y) * GW + (tu - tu0) * TB);
  }
  console.log(`grid ${GW} x ${GH} (${secs()})`);

  // Seeds: Hazelnut's courses lowered and given their least class; towns raised.
  const floor = new Int8Array(GW * GH).fill(-1);
  const rivers = hazelnutPolylines(world.roads.rivers), streams = hazelnutPolylines(world.roads.streams), rects = keepOutRects(world);
  const smooth01 = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));
  for (const [lines, seed, cls] of [[streams, SEED_STREAM, 0], [rivers, SEED_RIVER, 1]]) {
    const reach = Math.max(1.5, seed.reach), depth = seed.depth * SIM_CELL;
    for (const pl of lines) for (let k = 0; k + 3 < pl.length; k += 2) {
      const ax = pl[k] / CS - u0, ay = pl[k + 1] / CS - v0, bx = pl[k + 2] / CS - u0, by = pl[k + 3] / CS - v0;
      const x0 = Math.max(0, Math.floor(Math.min(ax, bx) - reach)), x1 = Math.min(GW - 1, Math.ceil(Math.max(ax, bx) + reach));
      const y0 = Math.max(0, Math.floor(Math.min(ay, by) - reach)), y1 = Math.min(GH - 1, Math.ceil(Math.max(ay, by) + reach));
      if (x0 > x1 || y0 > y1) continue;
      const ux = bx - ax, uy = by - ay, L2 = ux * ux + uy * uy || 1;
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
        let t = ((x - ax) * ux + (y - ay) * uy) / L2; t = t < 0 ? 0 : t > 1 ? 1 : t;
        const d = Math.hypot(x - ax - ux * t, y - ay - uy * t), i = y * GW + x;
        if (!(d < reach) || !(h[i] > KNEE)) continue;
        h[i] = Math.max(KNEE + 0.01, h[i] - depth * (1 - smooth01(d / reach)));
        if (d < 0.75 && floor[i] < cls) floor[i] = cls;
      }
    }
  }
  const keep = new Uint8Array(GW * GH);
  for (const r of rects) {
    const x0 = Math.max(0, Math.floor(r.gx0 / CS - u0)), x1 = Math.min(GW - 1, Math.ceil(r.gx1 / CS - u0));
    const y0 = Math.max(0, Math.floor(r.gy0 / CS - v0)), y1 = Math.min(GH - 1, Math.ceil(r.gy1 / CS - v0));
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const i = y * GW + x; keep[i] = 1; floor[i] = -1; if (h[i] > KNEE) h[i] += KEEP_RAISE * SIM_CELL; }
  }

  // 2. Drainage and the trace.
  const sea = (i) => !(h[i] > KNEE);
  const outlet = (i) => sea(i) || i < GW || i >= GW * (GH - 1) || i % GW === 0 || i % GW === GW - 1;
  const protectedCells = new Uint8Array(GW * GH);
  for (let i = 0; i < GW * GH; i++) if (floor[i] >= 1) protectedCells[i] = 1;
  const drain = boundedDrainage(h, GW, GH, outlet, maxBreach, protectedCells);
  console.log(`drained (maxBreach ${maxBreach}, ${secs()})`);
  const at = (i) => [(u0 + (i % GW)) * CS, (v0 + Math.floor(i / GW)) * CS];
  // Hazelnut's class holds only on the cells its water runs through (the seed band is wider), and carries downstream.
  for (let i = 0; i < GW * GH; i++) if (floor[i] >= 0 && drain.area[i] < FORCED_AREA) floor[i] = -1;
  for (let k = GW * GH - 1; k >= 0; k--) { const i = drain.order[k], r = drain.rec[i]; if (r >= 0 && floor[i] > floor[r] && !keep[r]) floor[r] = floor[i]; }
  const traced = traceNetwork(drain, GW, GH, at, RIVER_THRESHOLDS, floor);
  if (process.env.RIVER_DEBUG) { let f = 0, a = 0, s = 0; for (let i = 0; i < GW * GH; i++) { if (floor[i] >= 0) f++; if (drain.area[i] >= RIVER_THRESHOLDS.stream) a++; if (sea(i)) s++; } console.log(`forced ${f}, by water ${a}, sea ${s} of ${GW * GH}`); }
  const cellOf = (gx, gy) => Math.round(gy / CS - v0) * GW + Math.round(gx / CS - u0);
  console.log(`traced ${traced.length} reaches (${secs()})`);

  // Water inside a keep-out is dropped: the reach splits around it. Sea cells past the first are dropped too.
  /** @type {Array<{ id: number, cls: number, pts: Float32Array, down: number, sea: boolean, src: number }>} */
  const parts = [];
  const firstPart = new Int32Array(traced.length).fill(-1);
  for (const r of traced) {
    const n = r.pts.length / 5;
    let run = [], seaEnd = false;
    const flush = (last) => {
      if (run.length >= 10) parts.push({ id: parts.length, cls: r.cls, pts: Float32Array.from(run), down: last ? r.down : -1, sea: last && seaEnd, src: r.id });
      run = [];
    };
    for (let k = 0; k < n; k++) {
      const x = r.pts[5 * k], y = r.pts[5 * k + 1], i = cellOf(x, y);
      if (keep[i]) { flush(false); continue; }
      run.push(r.pts[5 * k], y, r.pts[5 * k + 2], 0, 0);
      if (sea(i)) { seaEnd = true; break; }
    }
    if (firstPart[r.id] < 0 && parts.length && parts[parts.length - 1].src === r.id) firstPart[r.id] = parts.length - 1;
    const before = parts.length;
    flush(true);
    if (firstPart[r.id] < 0 && parts.length > before) firstPart[r.id] = parts.length - 1;
    if (parts.length > before && seaEnd) parts[parts.length - 1].down = -1;
  }
  // The first part of each traced reach is where water joining it arrives.
  for (const p of parts) if (p.down >= 0) p.down = firstPart[p.down];

  // 3. Refine on the finished ground and settle, upstream first.
  erosionFrom(ero);
  // The cliffs stand back from the courses as in the game (riverField.js cliffQuiet): the lines are refined on ground
  // with the traced courses' corridors, the water settles on ground with the refined ones, and lakes and crossings
  // are found on ground with the settled reaches' (the game's own).
  const corridorsOf = (lines) => indexRivers({ reaches: parts.map((p, i) => ({ id: i, cls: p.cls, pts: lines[i], down: -1 })), falls: [], lakes: [], crossings: [] });
  setCliffCorridors(corridorsOf(parts.map((p) => p.pts)));
  let ground = groundSampler(world, landformsOf(world));
  const refine = (p) => {
    let pts = [];
    for (let k = 0; k < p.length; k += 5) pts.push([p[k], p[k + 1], p[k + 2]]);
    for (let pass = 0; pass < 2; pass++) {
      if (pts.length < 3) break;
      const out = [pts[0]];
      for (let i = 0; i + 1 < pts.length; i++) {
        const a = pts[i], b = pts[i + 1];
        out.push(a.map((v, j) => 0.75 * v + 0.25 * b[j]), a.map((v, j) => 0.25 * v + 0.75 * b[j]));
      }
      out.push(pts[pts.length - 1]); pts = out;
    }
    // Every 2 samples along the line.
    const res = [pts[0]];
    let carry = 0;
    for (let i = 0; i + 1 < pts.length; i++) {
      const a = pts[i], b = pts[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
      let s = 2 - carry;
      while (s <= L) { const t = s / L; res.push(a.map((v, j) => v + (b[j] - v) * t)); s += 2; }
      carry = L - (s - 2);
    }
    const last = pts[pts.length - 1], tail = res[res.length - 1];
    if (Math.hypot(last[0] - tail[0], last[1] - tail[1]) > 0.5) res.push(last);
    // The lowest finished ground across the flow, within the river's width (at least 3 samples), sampled every sample.
    const moved = res.map((q, i) => {
      if (i === 0 || i === res.length - 1) return q;
      const a = res[i - 1], b = res[i + 1], dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L;
      const reach = Math.min(24, Math.max(3, q[2]));
      let best = 0, low = Infinity;
      for (let o = -reach; o <= reach; o += 1) { const g = ground(q[0] + nx * o, q[1] + ny * o) + Math.abs(o) * 0.02; if (g < low) { low = g; best = o; } }
      return [q[0] + nx * best, q[1] + ny * best, q[2]];
    });
    // A light smoothing so the line does not zigzag between snaps.
    const sm = moved.map((q, i) => (i === 0 || i === moved.length - 1 ? q : [(moved[i - 1][0] + 2 * q[0] + moved[i + 1][0]) / 4, (moved[i - 1][1] + 2 * q[1] + moved[i + 1][1]) / 4, q[2]]));
    const flat = [];
    for (const q of sm) flat.push(q[0], q[1], q[2], 0, 0);
    return Float32Array.from(flat);
  };
  // Upstream first: a part's depth is how many parts lie below it.
  const depthOf = new Int32Array(parts.length).fill(-1);
  const dep = (i) => { if (depthOf[i] >= 0) return depthOf[i]; depthOf[i] = 0; const d = parts[i].down >= 0 ? dep(parts[i].down) + 1 : 0; return (depthOf[i] = d); };
  parts.forEach((_, i) => dep(i));
  const byUp = parts.map((_, i) => i).sort((a, b) => depthOf[b] - depthOf[a] || a - b);
  const refined = parts.map((p) => refine(p.pts));
  setCliffCorridors(corridorsOf(refined));
  ground = groundSampler(world, landformsOf(world));
  console.log(`refined, corridors set (${secs()})`);
  const startMax = new Float64Array(parts.length).fill(Infinity);
  const settled = new Array(parts.length);
  let done = 0;
  for (const i of byUp) {
    const p = parts[i], s = settleSurfaces({ id: i, cls: p.cls, pts: refined[i], down: p.down }, ground, SEA_LEVEL, p.sea, startMax[i]);
    settled[i] = s;
    const endSurf = s.reaches.length ? s.reaches[s.reaches.length - 1].pts[s.reaches[s.reaches.length - 1].pts.length - 1] : s.endSurf;
    if (p.down >= 0) startMax[p.down] = Math.min(startMax[p.down], endSurf);
    if (++done % 2000 === 0) console.log(`settled ${done} / ${parts.length} (${secs()})`);
  }
  // Ids: every piece in order; skip empty settled parts cleanly when wiring downstream links.
  const reaches = [], falls = [], firstId = new Int32Array(parts.length).fill(-1);
  for (let i = 0; i < parts.length; i++) {
    if (!settled[i].reaches.length) continue;
    firstId[i] = reaches.length;
    reaches.length += settled[i].reaches.length;
  }
  const downOf = (pIdx) => {
    let cur = pIdx;
    while (cur >= 0) { if (firstId[cur] >= 0) return firstId[cur]; cur = parts[cur].down; }
    return -1;
  };
  for (let i = 0; i < parts.length; i++) {
    const s = settled[i], base = firstId[i];
    if (base < 0) continue;
    const nextDown = downOf(parts[i].down);
    s.reaches.forEach((r, k) => { reaches[base + k] = { id: base + k, cls: r.cls, pts: r.pts, down: k + 1 < s.reaches.length ? base + k + 1 : nextDown }; });
    for (const f of s.falls) falls.push({ ...f, reach: base + f.reach });
  }
  console.log(`settled ${reaches.length} reaches, ${falls.length} falls (${secs()})`);
  // Lakes and crossings on the ground the game will have: the cliffs standing back from the settled reaches.
  setCliffCorridors(indexRivers({ reaches, falls: [], lakes: [], crossings: [] }));
  ground = groundSampler(world, landformsOf(world));

  // 4. Lakes and crossings.
  const gx0 = u0 * CS, gy0 = v0 * CS, gx1 = (u0 + GW) * CS, gy1 = (v0 + GH) * CS;
  // A bowl holds a lake only in its own land (a sinkhole in the haunted woods, a cirque in the mountains, an oasis in
  // the desert), where at least BOWL_SHARE of the land is that.
  const shares = new Float64Array(LAND_ORDER.length), OWN = { sinkhole: ['haunted'], cirque: ['mountain'], oasis: ['desert', 'desert2'] };
  const ownShare = (b) => { landSharesInto(b.gx, b.gy, world.climates, SPAN, shares); return OWN[b.kind].reduce((a, k) => a + shares[LAND_ORDER.indexOf(k)], 0); };
  const bowls = bowlsIn(gx0, gy0, gx1, gy1).filter((b) => b.pool && ground(b.gx, b.gy) > KNEE + 2 && !keep[cellOf(b.gx, b.gy)] && ownShare(b) >= BOWL_SHARE);
  const lakes = lakesOf(bowls, ground);
  const roads = hazelnutPolylines(world.roads.roads, { smooth: 0 }), tracks = hazelnutPolylines(world.roads.tracks, { smooth: 0 });
  const box = (pts, step) => { let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity; for (let k = 0; k < pts.length; k += step) { x0 = Math.min(x0, pts[k]); x1 = Math.max(x1, pts[k]); y0 = Math.min(y0, pts[k + 1]); y1 = Math.max(y1, pts[k + 1]); } return [x0, y0, x1, y1]; };
  const roadBoxes = roads.map((l) => box(l, 2)), trackBoxes = tracks.map((l) => box(l, 2));
  const meets = (a, b) => a[0] <= b[2] && b[0] <= a[2] && a[1] <= b[3] && b[1] <= a[3];
  const rawCrossings = [];
  for (const r of reaches) {
    const b = box(r.pts, 5);
    rawCrossings.push(...crossingsOf([r], roads.filter((_, i) => meets(b, roadBoxes[i])), tracks.filter((_, i) => meets(b, trackBoxes[i])), SPACING, ground));
  }
  const crossings = dedupeCrossings(rawCrossings, 12);
  const net = { reaches, falls, lakes, crossings };
  const bytes = encodeRivers(net, (raw) => new Uint8Array(zlib.deflateRawSync(raw, { level: 9 })));
  fs.writeFileSync(path.join(outDir, 'rivers.bin'), bytes);
  const per = [0, 0, 0];
  for (const r of reaches) per[r.cls]++;
  const kinds = {};
  for (const c of crossings) kinds[c.kind] = (kinds[c.kind] ?? 0) + 1;
  console.log(`wrote ${path.join(outDir, 'rivers.bin')}, ${(bytes.length / 1e6).toFixed(2)} MB: reaches ${per.join(' / ')} (stream / river / great), ${falls.length} falls, ${lakes.length} lakes, crossings ${JSON.stringify(kinds)} (${secs()})`);

  // 5. The far ring: rebuilt idempotently from pre-cliff base tiles plus river-quieted cliffs and river carving.
  if (hzDir !== 'none') {
    const file = path.join(hzDir, 'horizon.bin');
    const existing = fs.existsSync(file) ? decodeHorizon(new Uint8Array(fs.readFileSync(file))) : null;
    const hw = existing?.w ?? (TILES_U * HB + 1), hh = existing?.h ?? (TILES_V * HB + 1), hr = existing?.r ?? HORIZON_R;
    const hd = existing ? Float32Array.from(existing.d) : new Float32Array(hw * hh);
    setRiverSource(decodeRivers(bytes, (b) => new Uint8Array(zlib.inflateRawSync(b))));
    setCliffCorridors(null);
    const hs = SPAN / hr;
    for (let tv = tv0; tv <= tv1; tv++) for (let tu = tu0; tu <= tu1; tu++) {
      const base = readF32(path.join(temp, `b${tu}_${tv}.f32`));
      const d = readF32(path.join(temp, `c${tu}_${tv}.f32`));
      for (let y = 0; y < HB; y++) for (let x = 0; x < HB; x++) {
        const u = tu * HB + x, v = tv * HB + y;
        if (u >= hw || v >= hh) continue;
        const g = base[y * HB + x] + d[y * HB + x] * cliffQuiet(u * hs, v * hs);
        hd[v * hw + u] = riverCarve(u * hs, v * hs, g);
      }
    }
    // Fill the trailing 1-cell border column and row from their adjacent cells when baking the full map.
    if (tu1 === TILES_U - 1 && TILES_U * HB < hw) {
      for (let v = 0; v < hh; v++) hd[v * hw + (hw - 1)] = hd[v * hw + (hw - 2)];
    }
    if (tv1 === TILES_V - 1 && TILES_V * HB < hh) {
      for (let u = 0; u < hw; u++) hd[(hh - 1) * hw + u] = hd[(hh - 2) * hw + u];
    }
    const hb = encodeHorizon(hd, hw, hh, hr, 1, (raw) => new Uint8Array(zlib.deflateRawSync(raw, { level: 9 })));
    fs.writeFileSync(file, hb);
    console.log(`rewrote ${file} idempotently with cliffs and rivers (${secs()})`);
  }
}
