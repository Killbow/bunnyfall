// WILD LANDS: the land always leaves a way through. The checker (tools/wayThrough.mjs) on synthetic ground, then on
// the game's own ground per climate and on climate borders (ARENA2 only).
import test from 'node:test';
import assert from 'node:assert/strict';
import { wayThrough } from './wayThrough.mjs';
import { arena2, loadWorld, landformsOf, blockHeights, pixelsOfClimate, borderPixels } from './groundHarness.mjs';
import { CLIMATES } from '../src/formats/mapsTables.js';

const grid = (dim, f) => { const h = new Float32Array(dim * dim); for (let y = 0; y < dim; y++) for (let x = 0; x < dim; x++) h[y * dim + x] = f(x, y); return h; };

test('a wall with a ramp: no split, the detour goes round by the ramp', () => {
  const dim = 200, h = grid(dim, (x, y) => (y >= 90 && y < 96 ? 10 + 30 * Math.min(1, Math.max(0, (x - 90) / 20)) : x >= 100 ? 40 : 10));
  const r = wayThrough(h, dim, 6.4, 70, { margin: 10, samples: 40 });
  assert.ok(r.walls > 0);
  assert.equal(r.split, 0);
  assert.ok(r.worst > 6.4 && r.worst < 200 * 6.4 * 2, `worst ${r.worst}`);
});

test('a wall with no gap splits the land', () => {
  const dim = 120, h = grid(dim, (x) => (x >= 60 ? 40 : 10));
  const r = wayThrough(h, dim, 6.4, 70, { margin: 5, samples: 20 });
  assert.ok(r.split > 0);
});

test('the game\'s ground leaves a way through in every walled land and on borders', { skip: !arena2() }, () => {
  const world = loadWorld(), lf = landformsOf(world);
  const lands = [['Mountain', 8], ['MountainWoods', 6], ['Woodlands', 6], ['Desert', 6], ['Desert2', 4], ['HauntedWoodlands', 6]];
  const blocks = [];
  for (const [name, n] of lands) for (const p of pixelsOfClimate(world, CLIMATES[name], n)) blocks.push([name, p]);
  for (const p of borderPixels(world, 8)) blocks.push(['border', p]);
  for (const [name, [px, py]] of blocks) {
    const { dim, heights } = blockHeights(world, lf, px - 1, py - 1, 3);
    const r = wayThrough(heights, dim, 6.4, 70, { margin: 100, samples: 12 });
    assert.equal(r.split, 0, `${name} ${px},${py}: ${r.split} walls split the land`);
    assert.ok(r.worst <= 2000, `${name} ${px},${py}: detour ${r.worst.toFixed(0)} m`);
  }
});
