// The rock paint law: which slopes are rock and scree, where snow holds, and which stone each land wears.
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ROCK_LAYERS, rockShareAt, screeShareAt, snowSlopeHold, rockLayerOfClimate, rockLayerOfArchive, rockPickOf,
} from '../src/world/rockPaint.js';
import { CLIMATES } from '../src/formats/mapsTables.js';

const deg = (d) => Math.cos(d * Math.PI / 180);

test('flat and gentle ground keep no rock', () => {
  assert.equal(rockShareAt(1), 0);
  assert.equal(screeShareAt(deg(20)), 0);
});
test('steep faces are rock, the band below is scree', () => {
  assert.equal(rockShareAt(deg(50)), 1);
  assert.ok(screeShareAt(deg(30)) > 0.5);
  assert.equal(screeShareAt(deg(50)), 0);
});
test('rock share rises monotonically with slope', () => {
  let last = -1;
  for (let d = 0; d <= 90; d += 1) { const s = rockShareAt(deg(d)); assert.ok(s >= last); last = s; }
});
test('snow holds on flats and slides off faces', () => {
  assert.equal(snowSlopeHold(1), 1);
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
