// WILD LANDS: the journey probe. A walker over the finished ground (ARENA2, with the erosion tiles and the river file
// when they are there) follows straight routes as a Travel Options journey does: at the target, round what blocks it, and,
// when nothing near gets round, to the way through (src/travel/passSteer.js passToward). It walks in half-sample steps, never up or down a step steeper than the
// motor's walk limit, never into water it cannot cross (a cart: any river or lake; a rider: a great river or a lake).
// Each hop of 24 samples is walked by the shortest way within its box (the steering's feelers stand in for that in the
// game); a hop with none goes to passToward's lane or crossing. Per route it reports the distance, the detour ratio (walked over straight) and any stall (no 8 m
// of progress in 400 m of walking). Named routes plus 50 town-to-town journeys in mountain and haunted land.
//   ARENA2_PATH=... node tools/journeyProbe.mjs [--random 50] [--ero public/erosion] [--rivers public/rivers/rivers.bin]
// Exits 1 on any stall or detour ratio above 3.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { arena2, loadWorld, landformsOf, SPAN, MAP_W, MAP_H } from './groundHarness.mjs';
import { sampleKernel, HEIGHTMAP_DIMENSION, MAX_TERRAIN_HEIGHT } from '../src/world/terrainSampler.js';
import { setErosionSource, erosionTileName } from '../src/world/erosionField.js';
import { decodeRivers, setRiverSource, riverAt, riversOnField } from '../src/world/riverField.js';
import { passToward, crossesWater, WALK_RISE } from '../src/travel/passSteer.js';
import { CLIMATES, REGION_NAMES } from '../src/formats/mapsTables.js';

const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
if (!arena2()) { console.error('journeyProbe: set ARENA2_PATH'); process.exit(2); }
const ERO = arg('--ero', 'public/erosion'), RIV = arg('--rivers', 'public/rivers/rivers.bin'), RANDOM = Number(arg('--random', 50));
if (fs.existsSync(ERO)) setErosionSource((tu, tv) => { const f = path.join(ERO, erosionTileName(tu, tv)); return fs.existsSync(f) ? new Uint8Array(fs.readFileSync(f)) : null; });
if (fs.existsSync(RIV)) setRiverSource(decodeRivers(new Uint8Array(fs.readFileSync(RIV)), (b) => new Uint8Array(zlib.inflateRawSync(b))));
const world = loadWorld(), lf = landformsOf(world, { rivers: riversOnField() }), kernels = new Map();
const ground = (gx, gy) => {
  const px = Math.floor(gx / SPAN), r = Math.floor(gy / SPAN), py = MAP_H - r;
  if (px < 0 || py < 0 || px >= MAP_W || py >= MAP_H) return 0;
  let f = kernels.get(py * MAP_W + px);
  if (!f) { f = sampleKernel(world.woods, px, py, HEIGHTMAP_DIMENSION, true, lf); kernels.set(py * MAP_W + px, f); }
  return f(gx - px * SPAN, gy - r * SPAN) * MAX_TERRAIN_HEIGHT;
};
const STEP = 0.5, STALL_WALK = 400 / 6.4, STALL_GAIN = 8 / 6.4;

/**
 * The shortest walk (half-sample steps, 8 ways, never steeper than the walk limit, never into water the traveller
 * cannot cross) from (x, y) to within 2 samples of (tx, ty), inside their box grown by 12 samples. @returns {number[][] | null}
 */
function localPath(x, y, tx, ty, cart) {
  const pad = 12, x0 = Math.min(x, tx) - pad, y0 = Math.min(y, ty) - pad, W = Math.ceil((Math.max(x, tx) + pad - x0) / STEP) + 1, H = Math.ceil((Math.max(y, ty) + pad - y0) / STEP) + 1;
  const hs = new Float32Array(W * H), wet = new Uint8Array(W * H);
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const gx = x0 + i * STEP, gy = y0 + j * STEP; hs[j * W + i] = ground(gx, gy); const w = riverAt(gx, gy); wet[j * W + i] = w && !crossesWater(w, cart) ? 1 : 0; }
  const si = Math.round((x - x0) / STEP), sj = Math.round((y - y0) / STEP), cost = new Float32Array(W * H).fill(Infinity), from = new Int32Array(W * H).fill(-1);
  const open = [[0, sj * W + si]];
  cost[sj * W + si] = 0;
  const push = (f, k) => { open.push([f, k]); let c = open.length - 1; while (c > 0) { const pr = (c - 1) >> 1; if (open[pr][0] <= open[c][0]) break; [open[pr], open[c]] = [open[c], open[pr]]; c = pr; } };
  const pop = () => { const top = open[0], e = open.pop(); if (open.length) { open[0] = e; let c = 0; for (;;) { const l = 2 * c + 1, r = l + 1; let m = c; if (l < open.length && open[l][0] < open[m][0]) m = l; if (r < open.length && open[r][0] < open[m][0]) m = r; if (m === c) break; [open[m], open[c]] = [open[c], open[m]]; c = m; } } return top; };
  while (open.length) {
    const [, k] = pop(), i = k % W, j = (k - i) / W, gx = x0 + i * STEP, gy = y0 + j * STEP;
    if (Math.hypot(gx - tx, gy - ty) <= 2) {
      const out = [];
      for (let q = k; q >= 0; q = from[q]) out.push([x0 + (q % W) * STEP, y0 + Math.floor(q / W) * STEP]);
      return out.reverse();
    }
    for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
      if (!di && !dj) continue;
      const ni = i + di, nj = j + dj;
      if (ni < 0 || nj < 0 || ni >= W || nj >= H) continue;
      const n = nj * W + ni, len = Math.hypot(di, dj) * STEP;
      if (wet[n] || Math.abs(hs[n] - hs[k]) > WALK_RISE * len) continue;
      const c = cost[k] + len;
      if (c < cost[n]) { cost[n] = c; from[n] = k; push(c + Math.hypot(x0 + ni * STEP - tx, y0 + nj * STEP - ty), n); }
    }
  }
  return null;
}

const HOP = 24;
/** Walks from a to b in hops of HOP samples, by the way through when a hop finds none; @returns {{ walked: number, straight: number, stall: boolean, passes: number }} */
function walk(a, b, cart) {
  let x = a[0], y = a[1], walked = 0, passes = 0, best = Math.hypot(b[0] - x, b[1] - y), sinceGain = 0;
  /** @type {null | { gx: number, gy: number }} */
  let via = null;
  const straight = best;
  while (Math.hypot(b[0] - x, b[1] - y) > 2) {
    const t = via ?? { gx: b[0], gy: b[1] }, L = Math.hypot(t.gx - x, t.gy - y);
    if (via && L <= 2) { via = null; continue; }
    const k = Math.min(1, HOP / L), ax = x + (t.gx - x) * k, ay = y + (t.gy - y) * k;
    const path = localPath(x, y, ax, ay, cart);
    if (!path) {
      const p = passToward(x, y, t.gx - x, t.gy - y, { cart });
      if (process.env.PROBE_DEBUG) console.log(`  at ${x.toFixed(1)},${y.toFixed(1)} h ${ground(x, y).toFixed(1)} -> ${p.why} ${p.gx.toFixed(1)},${p.gy.toFixed(1)}`);
      if (p.why === 'none' || passes > 40 || (via && Math.hypot(p.gx - via.gx, p.gy - via.gy) < 2)) return { walked, straight, stall: true, passes };
      via = p; passes++;
      continue;
    }
    for (let i = 1; i < path.length; i++) walked += Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]);
    sinceGain += Math.hypot(path[path.length - 1][0] - x, path[path.length - 1][1] - y);
    [x, y] = path[path.length - 1];
    const d = Math.hypot(b[0] - x, b[1] - y);
    if (d < best - STALL_GAIN) { best = d; sinceGain = 0; }
    if (sinceGain > STALL_WALK || walked > straight * 6) return { walked, straight, stall: true, passes };
  }
  return { walked, straight, stall: false, passes };
}

const centre = (row) => [row.px * 128 + 64, (500 - row.py) * 128 + 64];
const climateOf = (row) => world.maps.getClimateIndex(row.px, row.py);
const regionRows = (name, climates) => world.rows.filter((r) => REGION_NAMES[r.region] === name && climates.includes(climateOf(r)));
const climateRows = (climates) => world.rows.filter((r) => climates.includes(climateOf(r)));
const crossesRiver = (a, b, cls) => { for (let t = 0; t <= 1; t += 0.002) { const w = riverAt(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t); if (w && w.kind === 'river' && w.cls >= cls) return true; } return false; };
/** The first pair 3 to 7 pixels apart (and over a river of class `cls` when asked). */
function pairIn(rows, cls = -1) {
  for (let i = 0; i < rows.length; i++) for (let j = i + 1; j < rows.length; j++) {
    const d = Math.hypot(rows[i].px - rows[j].px, rows[i].py - rows[j].py);
    if (d < 3 || d > 7) continue;
    if (cls >= 0 && !crossesRiver(centre(rows[i]), centre(rows[j]), cls)) continue;
    return [rows[i], rows[j]];
  }
  return null;
}

const M = [CLIMATES.Mountain], D = [CLIMATES.Desert, CLIMATES.Desert2], H = [CLIMATES.HauntedWoodlands], W = [CLIMATES.Woodlands, CLIMATES.MountainWoods];
const routes = [
  ['wroth-bands', pairIn(regionRows('Wrothgarian Mountains', M)), false],
  ['dragontail-crest', pairIn(regionRows('Dragontail Mountains', M)), false],
  ['alikr-canyon', pairIn(regionRows("Alik'r Desert", D)), false],
  ['alikr-river-cart', riversOnField() ? pairIn(regionRows("Alik'r Desert", D), 1) : null, true],
  ['haunted-sinkholes', pairIn(climateRows(H)), false],
  ['escarpment', pairIn(climateRows(W)), false],
  ['great-river-rider', riversOnField() ? pairIn(world.rows, 2) : null, false],
];
// A fixed sequence of town-to-town journeys in mountain and haunted land.
const pool = climateRows([...M, ...H]);
let s = 20261205;
const rand = () => ((s = Math.imul(s, 1103515245) + 12345) >>> 0) / 4294967296;
for (let k = 0, tries = 0; k < RANDOM && tries < RANDOM * 200; tries++) {
  const a = pool[Math.floor(rand() * pool.length)], near = pool.filter((r) => { const d = Math.hypot(r.px - a.px, r.py - a.py); return d >= 2 && d <= 6; });
  if (!near.length) continue;
  routes.push([`random-${++k}`, [a, near[Math.floor(rand() * near.length)]], false]);
}

let bad = 0;
console.log(`journeyProbe: erosion ${fs.existsSync(ERO) ? 'on' : 'off'}, rivers ${riversOnField() ? 'on' : 'off'}`);
for (const [name, pair, cart] of routes) {
  if (!pair) { console.log(`${name.padEnd(20)} skipped (no such pair${riversOnField() ? '' : ' without the river file'})`); continue; }
  const [a, b] = pair, r = walk(centre(a), centre(b), cart), ratio = r.walked / r.straight;
  const fail = r.stall || ratio > 3;
  if (fail) bad++;
  console.log(`${name.padEnd(20)} ${a.name} (${a.px},${a.py}) -> ${b.name} (${b.px},${b.py})${cart ? ' (cart)' : ''}: ${(r.straight * 6.4 / 1000).toFixed(2)} km, x${ratio.toFixed(2)}, ${r.passes} pass(es)${r.stall ? ', STALLED' : ''}${fail ? '  <-- FAIL' : ''}`);
}
console.log(bad ? `journeyProbe: ${bad} route(s) failed` : 'journeyProbe: every route reached its end');
process.exit(bad ? 1 : 0);
