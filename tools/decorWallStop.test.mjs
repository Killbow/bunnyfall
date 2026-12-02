import test from 'node:test';
import assert from 'node:assert/strict';
import { decorRoomAhead } from '../src/homes/decorWallStop.js';
import { DECOR_WALL_CLIP } from '../src/homes/decorPlacer.js';

// A collider whose wall stands `wall` metres ahead of every ray; it keeps each ray it was asked.
function wallAhead(wall) {
  const rays = [];
  return { rays, raycastHit: (at, d, max, opts) => { rays.push({ at: [...at], d: [...d], max, opts }); return { dist: wall }; } };
}
const placer = (nudge = [0, 0], frame = null) => ({ state: () => ({ nudge }), reachToward: () => 0.3, mountFrame: () => frame });

test('a floor piece may slide until its side meets the wall', () => {
  const col = wallAhead(2);
  const room = decorRoomAhead({ piece: { pos: [1, 0, 1] }, entry: {}, placer: placer(), origin: [10, 0, 10], collider: col, dir: [1, 0] });
  assert.equal(room, 2 - 0.3 + DECOR_WALL_CLIP);
  assert.deepEqual(col.rays[0].at, [11, 0.3, 11]);
  assert.deepEqual(col.rays[0].d, [1, 0, 0]);
});

test('a drag measures from where the piece stood when it began', () => {
  const col = wallAhead(2);
  decorRoomAhead({ piece: { pos: [1, 0, 1] }, entry: {}, placer: placer([0.5, 0]), origin: [0, 0, 0], collider: col, dir: [1, 0], from: [0.2, 0] });
  assert.deepEqual(col.rays[0].at, [0.7, 0.3, 1]);
});

test('a wall piece stops at a side wall too, measured off the wall it hangs on', () => {
  const frame = { right: [1, 0, 0], up: [0, 1, 0], n: [0, 0, -1] };
  const col = wallAhead(1);
  const room = decorRoomAhead({ piece: { pos: [0, 1.5, 0] }, entry: { mount: true }, placer: placer([0, 0], frame), origin: [0, 0, 0], collider: col, dir: [1, 0] });
  assert.equal(room, 1 - 0.3 + DECOR_WALL_CLIP);
  const at = col.rays[0].at;
  assert.equal(at[1], 1.5, 'at its own height');
  assert.ok(at[2] < -0.05, 'cast from in front of its wall, not inside it');
});

test('a wall piece measures back only its share along the wall', () => {
  const frame = { right: [1, 0, 0], up: [0, 1, 0], n: [0, 0, -1] };
  const col = wallAhead(1);
  decorRoomAhead({ piece: { pos: [0.4, 1.5, 0] }, entry: { mount: true }, placer: placer([0.4, 0.3], frame), origin: [0, 0, 0], collider: col, dir: [1, 0], from: [0, 0] });
  assert.ok(Math.abs(col.rays[0].at[0]) < 1e-9 && Math.abs(col.rays[0].at[2] - -0.1) < 1e-9, JSON.stringify(col.rays[0].at));
});

test('no collider, no piece or no wall in reach leaves the slide free', () => {
  const free = (o) => decorRoomAhead({ piece: { pos: [0, 0, 0] }, entry: {}, placer: placer(), origin: [0, 0, 0], dir: [1, 0], ...o });
  assert.equal(free({ collider: null }), Infinity);
  assert.equal(free({ collider: wallAhead(2), piece: null }), Infinity);
  assert.equal(free({ collider: { raycastHit: () => null } }), Infinity);
  assert.equal(free({ collider: { raycastHit: () => { throw new Error('bvh'); } } }), Infinity);
});
