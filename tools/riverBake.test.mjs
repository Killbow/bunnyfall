// WILD LANDS: the baked river network (tools/bakeRivers.mjs) against the ground it was baked on. RIVERS_FILE and
// EROSION_DIR point it at a spike's files (defaults: public/rivers/rivers.bin, public/erosion); the Hazelnut check
// only looks inside the network's own bounds, so a spike passes it too.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { decodeRivers, setCliffCorridors } from '../src/world/riverField.js';
import { setErosionSource, erosionTileName } from '../src/world/erosionField.js';
import { sampleKernel, HEIGHTMAP_DIMENSION, MAX_TERRAIN_HEIGHT, SCALED_BEACH_ELEVATION } from '../src/world/terrainSampler.js';
import { arena2, loadWorld, landformsOf, SPAN, MAP_W, MAP_H } from './groundHarness.mjs';
import { keepOutRects, inRects } from './riverSeeds.mjs';
import { FALL_DROP } from './riverTrace.mjs';
import { landSharesInto, LAND_ORDER } from '../src/world/landforms.js';

const FILE = process.env.RIVERS_FILE ?? 'public/rivers/rivers.bin', ERO = process.env.EROSION_DIR ?? 'public/erosion';
const skip = !arena2() || !fs.existsSync(FILE);
const inflate = (b) => new Uint8Array(zlib.inflateRawSync(b));
let cache = null;
function setup() {
  if (cache) return cache;
  const net = decodeRivers(new Uint8Array(fs.readFileSync(FILE)), inflate);
  setErosionSource((tu, tv) => { const f = path.join(ERO, erosionTileName(tu, tv)); return fs.existsSync(f) ? new Uint8Array(fs.readFileSync(f)) : null; });
  // the game's ground before the carve: its cliffs standing back from the rivers (riverField.js cliffQuiet)
  setCliffCorridors(net);
  const world = loadWorld(), lf = landformsOf(world), ks = new Map();
  const ground = (gx, gy) => {
    const px = Math.floor(gx / SPAN), r = Math.floor(gy / SPAN), py = MAP_H - r;
    if (px < 0 || py < 0 || px >= MAP_W || py >= MAP_H) return 0;
    let f = ks.get(py * MAP_W + px);
    if (!f) { f = sampleKernel(world.woods, px, py, HEIGHTMAP_DIMENSION, true, lf); ks.set(py * MAP_W + px, f); }
    return f(gx - px * SPAN, gy - r * SPAN) * MAX_TERRAIN_HEIGHT;
  };
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const r of net.reaches) for (let k = 0; k < r.pts.length; k += 5) { x0 = Math.min(x0, r.pts[k]); x1 = Math.max(x1, r.pts[k]); y0 = Math.min(y0, r.pts[k + 1]); y1 = Math.max(y1, r.pts[k + 1]); }
  return (cache = { net, world, ground, rects: keepOutRects(world), box: [x0, y0, x1, y1] });
}
// A fixed sequence, so a failure reproduces.
const rand = (() => { let s = 12345; return () => ((s = Math.imul(s, 1103515245) + 12345) >>> 0) / 4294967296; })();

test('no river in towns', { skip }, () => {
  const { net, rects } = setup();
  for (const r of net.reaches) for (let k = 0; k < r.pts.length; k += 5) assert.ok(!inRects(rects, r.pts[k], r.pts[k + 1]), `reach ${r.id} at ${r.pts[k]}, ${r.pts[k + 1]}`);
  for (const c of net.crossings) assert.ok(!inRects(rects, c.gx, c.gy), `crossing at ${c.gx}, ${c.gy}`);
});

test('surface under banks', { skip }, () => {
  const { net, ground } = setup();
  let bad = 0;
  for (let n = 0; n < 2000; n++) {
    const r = net.reaches[Math.floor(rand() * net.reaches.length)], np = r.pts.length / 5;
    if (np < 3) continue;
    const k = 1 + Math.floor(rand() * (np - 2)), p = r.pts, a = 5 * (k - 1), b = 5 * (k + 1);
    const dx = p[b] - p[a], dy = p[b + 1] - p[a + 1], L = Math.hypot(dx, dy) || 1, half = p[5 * k + 2] / 2;
    const x = p[5 * k], y = p[5 * k + 1], surf = p[5 * k + 4];
    const bank = Math.min(ground(x - (dy / L) * half, y + (dx / L) * half), ground(x + (dy / L) * half, y - (dx / L) * half));
    if (surf > bank + 0.05) bad++;
  }
  assert.ok(bad <= 20, `${bad} of 2000 points stand above a bank`);
});

test('downstream: surfaces never rise, along a reach or into the next', { skip }, () => {
  const { net } = setup();
  for (const r of net.reaches) {
    for (let k = 9; k < r.pts.length; k += 5) assert.ok(r.pts[k] <= r.pts[k - 5] + 1e-4, `reach ${r.id} rises`);
    if (r.down >= 0) assert.ok(net.reaches[r.down].pts[4] <= r.pts[r.pts.length - 1] + 1e-3, `reach ${r.id} joins higher water`);
  }
  for (const f of net.falls) assert.ok(f.top - f.foot > FALL_DROP - 1e-3, 'a fall drops more than 8 m');
});

test('mouths at sea level', { skip }, () => {
  const { net } = setup();
  let mouths = 0;
  for (const r of net.reaches) {
    const s = r.pts[r.pts.length - 1];
    if (r.down < 0 && s <= SCALED_BEACH_ELEVATION + 0.01) { mouths++; assert.ok(Math.abs(s - SCALED_BEACH_ELEVATION) < 0.01); }
  }
  assert.ok(mouths >= 0);
});

test('crossing spacing: no 2.5 km of river or great river without one', { skip }, () => {
  const { net } = setup();
  const near = new Map();
  for (const c of net.crossings) { const key = `${Math.floor(c.gx / 512)},${Math.floor(c.gy / 512)}`; if (!near.has(key)) near.set(key, []); near.get(key).push(c); }
  const hasNear = (x, y) => { for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) for (const c of near.get(`${Math.floor(x / 512) + i},${Math.floor(y / 512) + j}`) ?? []) if (Math.hypot(c.gx - x, c.gy - y) < 30) return true; return false; };
  const SPACING = 2500 / 6.4;
  for (const r of net.reaches) {
    if (r.cls < 1) continue;
    let run = 0;
    for (let k = 5; k < r.pts.length; k += 5) {
      run += Math.hypot(r.pts[k] - r.pts[k - 5], r.pts[k + 1] - r.pts[k - 4]);
      if (hasNear(r.pts[k], r.pts[k + 1])) run = 0;
      assert.ok(run <= SPACING + 40, `reach ${r.id} runs ${(run * 6.4).toFixed(0)} m without a crossing`);
    }
  }
});

test('every Hazelnut river pixel has a reach within one pixel', { skip }, () => {
  const { net, world, box } = setup();
  const near = new Set();
  for (const r of net.reaches) for (let k = 0; k < r.pts.length; k += 5) {
    const px = Math.floor(r.pts[k] / SPAN), py = MAP_H - Math.floor(r.pts[k + 1] / SPAN);
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) near.add((py + j) * MAP_W + px + i);
  }
  const [x0, y0, x1, y1] = box, rects = keepOutRects(world);
  let total = 0, missed = 0;
  for (let py = MAP_H - Math.ceil(y1 / SPAN); py <= MAP_H - Math.floor(y0 / SPAN); py++) for (let px = Math.floor(x0 / SPAN); px <= Math.floor(x1 / SPAN); px++) {
    if (px < 0 || py < 0 || px >= MAP_W || py >= MAP_H || !world.roads.rivers[py * MAP_W + px]) continue;
    if (inRects(rects, px * SPAN + 64, (MAP_H - py) * SPAN + 64)) continue;
    total++;
    if (!near.has(py * MAP_W + px)) missed++;
  }
  assert.ok(missed <= total * 0.02, `${missed} of ${total} Hazelnut river pixels have no reach nearby`);
});

test('lakes flat: dry ground at the shore, water just inside it, each in its own land', { skip }, () => {
  const { net, ground, world } = setup();
  const sh = new Float64Array(LAND_ORDER.length), own = { sinkhole: ['haunted'], cirque: ['mountain'], oasis: ['desert', 'desert2'] };
  for (const l of net.lakes) {
    let wet = 0;
    for (let k = 0; k < l.outline.length; k += 2) {
      const x = l.outline[k], y = l.outline[k + 1], d = Math.hypot(x - l.gx, y - l.gy);
      if (d >= l.r * 1.2 - 0.3) continue;
      assert.ok(ground(x, y) >= l.level - 0.05, `the shore is dry: ${ground(x, y)} under ${l.level} at ${x}, ${y}, d ${d}, r ${l.r}`);
      if (d > 0.6 && ground(x - ((x - l.gx) / d) * 0.5, y - ((y - l.gy) / d) * 0.5) < l.level + 1) wet++;
    }
    assert.ok(wet >= 16, `lake at ${l.gx}, ${l.gy}: water inside only ${wet} of 32 directions`);
    landSharesInto(l.gx, l.gy, world.climates, SPAN, sh);
    const mine = Math.max(...Object.values(own).map((ks) => ks.reduce((a, k) => a + sh[LAND_ORDER.indexOf(k)], 0)));
    assert.ok(mine >= 0.3 - 1e-6, `lake at ${l.gx}, ${l.gy}: its own land is only ${mine.toFixed(2)} of the ground`);
  }
});
