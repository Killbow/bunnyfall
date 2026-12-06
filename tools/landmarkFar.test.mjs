// WILD LANDS PART 4: landmarks seen from afar (src/world/landmarks/landmarkFar.js): which to draw (nearest first, at
// most 16, not where the pixel is built, not past the reach, not behind a hill), and the haze they wear.
import assert from 'node:assert/strict';
import { farPicks, farReach, hazeEnd, hiddenByLand, FAR_MAX } from '../src/world/landmarks/landmarkFar.js';
import { TERRAIN_SIZE } from '../src/world/terrainSampler.js';

const TS = TERRAIN_SIZE;
// Map origin (0, 0) at world (0, 0, 0): pixel (px, py) spans x in [px TS, px TS + TS], z in [-py TS, -py TS + TS].
const tr = (px, py, out = [0, 0, 0]) => { out[0] = px * TS; out[1] = 0; out[2] = -py * TS; return out; };
const site = (id, px, py, kind = 'sword') => ({ id, kind, px, py, x: TS / 2, z: TS / 2, yaw: 0, radius: 120 });
const flat = () => 100;

{
  const sites = [site('a', 10, 0), site('b', 3, 0), site('c', 1, 0), site('p', 4, 0, 'place'), site('far', 60, 0)];
  const built = new Set(['1,0']);
  const picks = farPicks({ sites, eye: [TS / 2, 200, TS / 2], built, reach: 30 * TS, translation: tr, height: flat });
  assert.deepEqual(picks.map((p) => p.site.id), ['b', 'a'], 'nearest first; no built pixel, no named place, none past the reach');
  assert.ok(Math.abs(picks[0].pos[0] - (3 * TS + TS / 2)) < 1e-6 && Math.abs(picks[0].pos[2] - TS / 2) < 1e-6, 'placed in its pixel');
  assert.equal(picks[0].pos[1], 125, 'seated on the horizon in metres (100 × 1.25)');
}
{
  const sites = Array.from({ length: 30 }, (_, i) => site(`s${i}`, 2 + i, 0));
  assert.equal(farPicks({ sites, eye: [0, 200, 0], built: new Set(), reach: 1e9, translation: tr, height: flat }).length, FAR_MAX);
  assert.equal(FAR_MAX, 16);
}
// A ridge between the eye and the landmark hides it; a low one does not.
{
  const ridge = (h) => (px) => (px === 5 ? h : 100);
  const eye = [TS / 2, 130, TS / 2], top = [10 * TS + TS / 2, 125 + 40, TS / 2];
  assert.equal(hiddenByLand(eye, top, tr, 0, 0, ridge(400)), true, 'a ridge 500 m up hides a 40 m sword');
  assert.equal(hiddenByLand(eye, top, tr, 0, 0, ridge(100)), false, 'flat land hides nothing');
  const picks = farPicks({ sites: [site('a', 10, 0)], eye, built: new Set(), reach: 1e9, translation: tr, height: ridge(400), tall: () => 40 });
  assert.equal(picks.length, 0);
}
// No horizon: nothing far.
assert.equal(farPicks({ sites: [site('a', 10, 0)], eye: [0, 200, 0], built: new Set(), reach: 1e9, translation: tr, height: () => null }).length, 0);
// The reach follows the land view distance: half at the lowest.
assert.ok(Math.abs(farReach(3) / farReach(6) - 0.5) < 1e-9 && farReach(9) === farReach(6));
// The haze holds the landmark short of the fog colour, as the far ring's land is (RING_HAZE_HOLD).
{
  const end = hazeEnd(10000, 100, 2000, 0.85);
  assert.ok(Math.abs((10000 - 100) / (end - 100) - 0.85) < 1e-9);
  assert.equal(hazeEnd(500, 100, 2000, 0.85), 2000, 'inside the fog: the fog as it is');
}
console.log('landmarkFar: ok');
