// The rock paint law: which slopes are rock and scree, where snow holds, and which stone each land wears.
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ROCK_LAYERS, rockShareAt, screeShareAt, snowSlopeHold, rockLayerOfClimate, rockLayerOfArchive, rockPickOf, keepOffRock,
} from '../src/world/rockPaint.js';
import { CLIMATES } from '../src/formats/mapsTables.js';
import { snowCoverAt } from '../src/render/snowCoverGlsl.js';
import { overworldTint, ringRockTint } from '../src/ui/overworldModel.js';

const deg = (d) => Math.cos(d * Math.PI / 180);

// The Iliac Bay is gentle (tools/slopeCensus.mjs: a Mountain pixel's steepest 1% starts near 32 degrees and
// lowland climates rarely pass 20), so the law is set against that land, not against real mountains.
test('flat and gentle ground keep no rock', () => {
  assert.equal(rockShareAt(1), 0);
  assert.equal(screeShareAt(deg(12)), 0);
  assert.equal(rockShareAt(deg(20)), 0);
});
test('steep faces are rock, the band below is scree', () => {
  assert.equal(rockShareAt(deg(50)), 1);
  assert.equal(rockShareAt(deg(31)), 1);
  assert.ok(screeShareAt(deg(18)) > 0.5);
  assert.equal(screeShareAt(deg(50)), 0);
});
test('a mountain\'s steeper flanks (25 degrees) are part rock', () => {
  assert.ok(rockShareAt(deg(25)) > 0.2);
  assert.ok(rockShareAt(deg(25)) < 0.8);
});
test('rock share rises monotonically with slope', () => {
  let last = -1;
  for (let d = 0; d <= 90; d += 1) { const s = rockShareAt(deg(d)); assert.ok(s >= last); last = s; }
});
test('snow holds on flats and slides off faces', () => {
  assert.equal(snowSlopeHold(1), 1);
  assert.equal(snowSlopeHold(deg(20)), 1);
  assert.ok(snowSlopeHold(deg(30)) < 0.5);
  assert.equal(snowSlopeHold(deg(60)), 0);
});
test('each climate has its rock', () => {
  assert.equal(ROCK_LAYERS[rockLayerOfClimate(CLIMATES.Mountain)], 'granite');
  assert.equal(ROCK_LAYERS[rockLayerOfClimate(CLIMATES.HauntedWoodlands)], 'basalt');
  assert.equal(ROCK_LAYERS[rockLayerOfClimate(CLIMATES.Desert)], 'sandstone');
  assert.equal(ROCK_LAYERS[rockLayerOfClimate(CLIMATES.Rainforest)], 'limestone');
});
test('a draw picks its own rock by climate and its neighbours by ground set', () => {
  assert.deepEqual([...rockPickOf(CLIMATES.HauntedWoodlands, [102, null, 2])],
    [ROCK_LAYERS.indexOf('basalt'), ROCK_LAYERS.indexOf('granite'), -1, ROCK_LAYERS.indexOf('sandstone')]);
});
test('a winter ground set wears its summer twin\'s stone', () => {
  assert.equal(rockLayerOfArchive(103), rockLayerOfArchive(102));
  assert.equal(rockLayerOfArchive(3), rockLayerOfArchive(2));
  assert.equal(rockLayerOfArchive(403), ROCK_LAYERS.indexOf('darkWet'));
});
test('the CPU snow twin lets a face shed its snow', () => {
  assert.ok(snowCoverAt(0.95, 10, 10, 0, 0) > 0.9);
  assert.equal(snowCoverAt(0.95, 10, 10, 0, 0, Math.cos(60 * Math.PI / 180)), 0);
  assert.equal(snowCoverAt(1, 10, 10, 0, 0, Math.cos(60 * Math.PI / 180)), 0);
});
test('the far ring keeps low ground and greys the heights with their stone', () => {
  const t = overworldTint(CLIMATES.Mountain, 10);
  assert.deepEqual(ringRockTint(t, CLIMATES.Mountain, 10, 1), t);
  const hi = overworldTint(CLIMATES.Mountain, 90), rock = ringRockTint(hi, CLIMATES.Mountain, 90, 1);
  const sat = (c) => Math.max(...c) - Math.min(...c);
  assert.ok(sat(rock) < sat(hi) || Math.abs(rock[0] - hi[0]) + Math.abs(rock[1] - hi[1]) > 6, 'heights move toward their stone');
  const desert = ringRockTint(overworldTint(CLIMATES.Mountain, 90), CLIMATES.Desert, 90, 1);
  assert.ok(desert[0] - desert[2] > rock[0] - rock[2], 'a desert height is redder');
});
test('a steep far slope wears its stone even under the treeline', () => {
  const t = overworldTint(CLIMATES.Woodlands, 50);
  const steep = ringRockTint(t, CLIMATES.Woodlands, 50, Math.cos(50 * Math.PI / 180));
  assert.notDeepEqual(steep, t);
});
test('grass keeps off bare rock and grows where it grew', () => {
  const keep = (x, z, extra) => (extra === 'x' ? 7 : 3);
  const up = [0, 1, 0], face = [Math.sin(50 * Math.PI / 180), Math.cos(50 * Math.PI / 180), 0];
  assert.equal(keepOffRock(keep, () => up)(1, 2), 3);
  assert.equal(keepOffRock(keep, () => face)(1, 2), null);
  assert.equal(keepOffRock(keep, () => null)(1, 2), 3);
  assert.equal(keepOffRock(keep, () => up)(1, 2, 'x'), 7);
});
