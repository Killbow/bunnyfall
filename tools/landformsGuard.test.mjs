// WILD LANDS: what the land shapes must never move (ARENA2 only). Towns, dungeon doors and every location keep their
// ground, roads keep their beds, a pixel seam reads the same from both pixels, and land at the knee is untouched;
// cliffs on must still make walls in the mountains.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import zlib from 'node:zlib';
import { decodeRivers, setRiverSource, riverNet, indexRivers, CLIFF_CLEAR } from '../src/world/riverField.js';
import { sampleKernel, HEIGHTMAP_DIMENSION, MAX_TERRAIN_HEIGHT } from '../src/world/terrainSampler.js';
import { LANDFORM_KNEE } from '../src/world/landforms.js';
import { CLIMATES } from '../src/formats/mapsTables.js';
import { arena2, loadWorld, landformsOf, pixelHeights, footprintSamples, pixelsOfClimate, SPAN, MAP_W, MAP_H } from './groundHarness.mjs';

const skip = !arena2();
const at = (world, lf, px, py, x, y) => sampleKernel(world.woods, px, py, HEIGHTMAP_DIMENSION, true, lf)(x, y) * MAX_TERRAIN_HEIGHT;
const pick = (list, n) => { const step = Math.max(1, Math.floor(list.length / n)), out = []; for (let i = 0; i < list.length && out.length < n; i += step) out.push(list[i]); return out; };

test('locations keep their ground', { skip }, () => {
  const world = loadWorld(), on = landformsOf(world), off = landformsOf(world, { cliffs: false });
  const hilly = world.rows.filter((r) => [CLIMATES.Mountain, CLIMATES.MountainWoods, CLIMATES.Desert, CLIMATES.HauntedWoodlands, CLIMATES.Woodlands].includes(world.maps.getClimateIndex(r.px, r.py)));
  for (const row of pick(hilly, 40)) {
    const f = footprintSamples(row.loc), a = pixelHeights(world, on, row.px, row.py), b = pixelHeights(world, off, row.px, row.py);
    for (let y = Math.ceil(f.y0); y <= Math.floor(f.y1) + 1 && y <= SPAN; y++) for (let x = Math.ceil(f.x0); x <= Math.floor(f.x1) + 1 && x <= SPAN; x++) {
      const i = y * (SPAN + 1) + x;
      assert.ok(Math.abs(a[i] - b[i]) < 0.01, `${row.name} (${row.px},${row.py}) at ${x},${y}: ${b[i]} -> ${a[i]}`);
    }
  }
});

test('no cliff stands anywhere in a location pull, so the way in and out stays walkable', { skip }, () => {
  const world = loadWorld(), on = landformsOf(world, { rivers: false }), off = landformsOf(world, { rivers: false, cliffs: false });
  const hilly = world.rows.filter((r) => [CLIMATES.Mountain, CLIMATES.MountainWoods, CLIMATES.Desert, CLIMATES.HauntedWoodlands].includes(world.maps.getClimateIndex(r.px, r.py)));
  let n = 0;
  for (const row of pick(hilly, 24)) {
    const f = footprintSamples(row.loc), reach = Math.min(124, 40 + (3 * Math.max(f.x1 - f.x0, f.y1 - f.y0)) / 2);
    const a = pixelHeights(world, on, row.px, row.py), b = pixelHeights(world, off, row.px, row.py);
    for (let y = 0; y <= SPAN; y += 2) for (let x = 0; x <= SPAN; x += 2) {
      const dx = x < f.x0 ? f.x0 - x : x > f.x1 ? x - f.x1 : 0, dy = y < f.y0 ? f.y0 - y : y > f.y1 ? y - f.y1 : 0;
      if (!(Math.hypot(dx, dy) < reach - 0.5)) continue;
      const i = y * (SPAN + 1) + x;
      assert.ok(Math.abs(a[i] - b[i]) < 0.01, `${row.name} (${row.px},${row.py}) at ${x},${y}: ${b[i]} -> ${a[i]} with cliffs`);
      n++;
    }
  }
  assert.ok(n > 1000, `points checked: ${n}`);
});

test('roads keep their beds', { skip }, () => {
  const world = loadWorld(), on = landformsOf(world), off = landformsOf(world, { cliffs: false });
  const list = [];
  for (let py = 3; py < MAP_H - 3; py++) for (let px = 3; px < MAP_W - 3; px++) {
    const c = world.maps.getClimateIndex(px, py);
    if (world.roads.roads[py * MAP_W + px] && (c === CLIMATES.Mountain || c === CLIMATES.MountainWoods || c === CLIMATES.Desert || c === CLIMATES.HauntedWoodlands)) list.push([px, py]);
  }
  for (const [px, py] of pick(list, 200)) {
    const a = at(world, on, px, py, SPAN / 2, SPAN / 2), b = at(world, off, px, py, SPAN / 2, SPAN / 2);
    assert.ok(Math.abs(a - b) < 0.5, `road at ${px},${py}: ${b} -> ${a}`);
  }
});

test('seams read the same from both pixels, and the knee is untouched', { skip }, () => {
  const world = loadWorld(), on = landformsOf(world), off = landformsOf(world, { cliffs: false });
  for (const [px, py] of pixelsOfClimate(world, CLIMATES.Mountain, 25).concat(pixelsOfClimate(world, CLIMATES.HauntedWoodlands, 25))) {
    const a = pixelHeights(world, on, px, py), e = pixelHeights(world, on, px + 1, py), b = pixelHeights(world, off, px, py);
    for (let y = 0; y <= SPAN; y++) assert.equal(a[y * (SPAN + 1) + SPAN], e[y * (SPAN + 1)], `seam ${px},${py} row ${y}`);
    for (let i = 0; i < a.length; i++) if (b[i] <= LANDFORM_KNEE) assert.equal(a[i], b[i], `knee ${px},${py} at ${i}`);
  }
});

test('cliffs make walls in the mountains', { skip }, () => {
  const world = loadWorld(), on = landformsOf(world), off = landformsOf(world, { cliffs: false });
  const steep = (lf) => {
    let n = 0;
    for (const [px, py] of pixelsOfClimate(world, CLIMATES.Mountain, 10)) {
      const h = pixelHeights(world, lf, px, py);
      for (let y = 0; y <= SPAN; y++) for (let x = 0; x < SPAN; x++) if (Math.abs(h[y * (SPAN + 1) + x + 1] - h[y * (SPAN + 1) + x]) * 1.25 > 6.4 * 2.747) n++;
    }
    return n;
  };
  const a = steep(on), b = steep(off);
  assert.ok(a > b * 3 + 100, `steps past 70 degrees: off ${b}, on ${a}`);
});

// Rivers in the ground (src/world/riverField.js), against a baked network: RIVERS_FILE (a spike's) or public/rivers.
const RIVERS = process.env.RIVERS_FILE ?? 'public/rivers/rivers.bin';
const riversSkip = skip || !fs.existsSync(RIVERS);
const riverNetOf = () => decodeRivers(new Uint8Array(fs.readFileSync(RIVERS)), (b) => new Uint8Array(zlib.inflateRawSync(b)));
const reachPixels = (net, n) => {
  const seen = new Set(), out = [];
  for (const r of net.reaches) for (let k = 0; k < r.pts.length; k += 5 * 7) {
    const px = Math.floor(r.pts[k] / SPAN), py = MAP_H - 1 - Math.floor(r.pts[k + 1] / SPAN) + 1;
    if (!seen.has(py * MAP_W + px)) { seen.add(py * MAP_W + px); out.push([px, py]); }
  }
  return pick(out, n);
};

test('rivers: a seam crossed by a river reads the same from both pixels', { skip: riversSkip }, () => {
  const world = loadWorld();
  setRiverSource(riverNetOf());
  try {
    const lf = landformsOf(world);
    for (const [px, py] of reachPixels(riverNet(), 50)) {
      const a = pixelHeights(world, lf, px, py), b = pixelHeights(world, lf, px + 1, py);
      for (let y = 0; y <= SPAN; y++) assert.equal(a[y * (SPAN + 1) + SPAN], b[y * (SPAN + 1)], `seam ${px}|${px + 1}, ${py} at ${y}`);
    }
  } finally { setRiverSource(null); }
});

test('rivers: towns keep their ground with the rivers cut', { skip: riversSkip }, () => {
  const world = loadWorld(), net = riverNetOf();
  const near = world.rows.filter((r) => riversNearPixelIn(net, r.px, r.py));
  assert.ok(near.length > 0, 'some town has a river near it');
  for (const row of pick(near, 30)) {
    const f = footprintSamples(row.loc);
    setRiverSource(null);
    const off = pixelHeights(world, landformsOf(world, { rivers: true }), row.px, row.py);
    setRiverSource(net);
    const on = pixelHeights(world, landformsOf(world), row.px, row.py);
    setRiverSource(null);
    for (let y = Math.ceil(f.y0); y <= Math.floor(f.y1) + 1 && y <= SPAN; y++) for (let x = Math.ceil(f.x0); x <= Math.floor(f.x1) + 1 && x <= SPAN; x++) {
      const i = y * (SPAN + 1) + x;
      assert.ok(Math.abs(on[i] - off[i]) < 0.01, `${row.name} at ${x},${y}: ${off[i]} -> ${on[i]}`);
    }
  }
});

test('rivers: the ground under a river or great river lies at least 0.8 under its water, bar a ford', { skip: riversSkip }, () => {
  const world = loadWorld(), net = riverNetOf();
  setRiverSource(net);
  try {
    const lf = landformsOf(world), big = net.reaches.filter((r) => r.cls >= 1 && r.pts.length >= 15);
    let n = 0;
    for (const r of pick(big, 200)) {
      const k = 5 * Math.floor(r.pts.length / 10), gx = r.pts[k], gy = r.pts[k + 1], surf = r.pts[k + 4];
      const px = Math.floor(gx / SPAN), row = Math.floor(gy / SPAN), py = MAP_H - row;
      const g = at(world, lf, px, py, gx - px * SPAN, gy - row * SPAN);
      if (!(g > LANDFORM_KNEE)) continue;
      // a ford keeps shallow water over its track on purpose (riverField.js riverCarve)
      if (net.crossings.some((c) => c.kind === 'ford' && Math.hypot(c.gx - gx, c.gy - gy) < c.span + 3)) continue;
      n++;
      assert.ok(g <= surf - 0.8 + 1e-3, `reach ${r.id} at ${gx}, ${gy}: ground ${g}, water ${surf}`);
    }
    assert.ok(n >= 20, `points checked: ${n}`);
  } finally { setRiverSource(null); }
});

function riversNearPixelIn(net, px, py) {
  for (const r of net.reaches) for (let k = 0; k < r.pts.length; k += 5) if (Math.abs(r.pts[k] / SPAN - px - 0.5) < 2 && Math.abs(MAP_H - r.pts[k + 1] / SPAN - py - 0.5) < 2) return true;
  return false;
}

test('rivers: cliffs stand back from a river - over its water and near banks the ground is the cliff-free ground', { skip }, () => {
  const world = loadWorld();
  const on = landformsOf(world, { rivers: false }), off = landformsOf(world, { rivers: false, cliffs: false });
  setRiverSource(null);
  // a mountain pixel whose cliffs change its ground
  let px = -1, py = -1;
  for (const [x, y] of pixelsOfClimate(world, CLIMATES.Mountain, 60)) {
    const a = pixelHeights(world, on, x, y), b = pixelHeights(world, off, x, y);
    let most = 0;
    for (let i = 0; i < a.length; i++) most = Math.max(most, Math.abs(a[i] - b[i]));
    if (most > 10) { px = x; py = y; break; }
  }
  assert.ok(px >= 0, 'a cliffed mountain pixel');
  const gy = (MAP_H - py) * SPAN + 64, half = 4, clear = CLIFF_CLEAR[1];
  const net = indexRivers({ reaches: [{ id: 0, cls: 1, pts: Float32Array.from([px * SPAN - 200, gy, 2 * half, 0, 0, px * SPAN + 328, gy, 2 * half, 0, 0]), down: -1 }], falls: [], lakes: [], crossings: [] });
  setRiverSource(net);
  try {
    const onR = landformsOf(world, { rivers: false }), offR = landformsOf(world, { rivers: false, cliffs: false });
    let n = 0;
    for (let y = 0; y <= SPAN; y++) {
      const d = Math.abs((MAP_H - py) * SPAN + y - gy);
      if (d > half + clear / 2 - 0.5) continue;
      for (let x = 0; x <= SPAN; x += 4) {
        const a = at(world, onR, px, py, x, y), b = at(world, offR, px, py, x, y);
        assert.ok(Math.abs(a - b) < 1e-3, `${px},${py} at ${x},${y} (${d} from the river): ${a} with cliffs, ${b} without`);
        n++;
      }
    }
    assert.ok(n > 100, `points checked: ${n}`);
  } finally { setRiverSource(null); }
});
