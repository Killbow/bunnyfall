// WILD LANDS: what the land shapes must never move (ARENA2 only). Towns, dungeon doors and every location keep their
// ground, roads keep their beds, a pixel seam reads the same from both pixels, and land at the knee is untouched;
// cliffs on must still make walls in the mountains.
import test from 'node:test';
import assert from 'node:assert/strict';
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
