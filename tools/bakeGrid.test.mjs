// WILD LANDS: the bakes' grid (tools/bakeGrid.mjs). A cell past the map's edge reads the nearest edge of the map, so
// the edge is never a cliff into nothing that drains the land beside it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mapCell } from './bakeGrid.mjs';

const R = 32, SPAN = 128;
test('inside the map: its own pixel and place', () => {
  assert.deepEqual(mapCell(5 * R + 8, 3 * R + 16, R, SPAN), { px: 5, py: 497, lx: 32, ly: 64 });
});
test('past every edge: the nearest edge of the map', () => {
  assert.deepEqual(mapCell(-40, 100, R, SPAN), { px: 0, py: 497, lx: 0, ly: 16 });
  assert.deepEqual(mapCell(1000 * R + 50, 100, R, SPAN), { px: 999, py: 497, lx: SPAN, ly: 16 });
  const north = mapCell(100, 501 * R + 70, R, SPAN), south = mapCell(100, -9, R, SPAN);
  assert.deepEqual(north, { px: 3, py: 0, lx: 16, ly: SPAN });
  assert.deepEqual(south, { px: 3, py: 499, lx: 16, ly: 0 });
});
