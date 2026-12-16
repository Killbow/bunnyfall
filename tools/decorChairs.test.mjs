// RP6: a chair placed with the decorator is sat on as the room's own are. decorChair names the pieces (homes/decorUse.js),
// the decor room answers one as the chair list holds one (homes/decorRoom.js chairOf), and the seat law finds a seat
// on it (world/chairSeat.js). The press itself is wired in scenes/worldModes.js activateDecor.
import test from 'node:test';
import assert from 'node:assert/strict';
import { decorChair, decorBed } from '../src/homes/decorUse.js';
import { createDecorRoom } from '../src/homes/decorRoom.js';
import { chairSeatOf } from '../src/world/chairSeat.js';

const piece = (id, model, o = {}) => ({ id, model, pos: [2, 0, 3], rot: [0, 0, 0], scale: 1, ...o });

test('decorChair: the classic chairs, benches and thrones; not storage, stations, beds or flats', () => {
  for (const m of [41100, 41105, 41106, 41122, 41123, 43307]) assert.equal(decorChair(piece('a', m)), true, String(m));
  assert.equal(decorChair(piece('a', 41100, { storage: true })), false);
  assert.equal(decorChair(piece('a', 41100, { station: 'cooking' })), false);
  assert.equal(decorChair({ id: 'f', flat: [200, 1], pos: [0, 0, 0] }), false);
  assert.equal(decorChair(piece('a', 41000)), false);
  assert.equal(decorBed(piece('a', 41100)), false, 'a chair is no bed');
});

test('chairOf: a placed chair stands where it was put, with a seat on it; anything else is no chair', async () => {
  // A chair-sized box: half a metre wide and deep, a metre high, from the floor.
  const positions = new Float32Array([-0.25, 0, -0.25, 0.25, 1, 0.25]);
  const meshes = { getGpuMesh: async () => ({ id: 'gpu' }), cpuModels: new Map([[41100, { positions }], [41000, { positions }]]) };
  const room = createDecorRoom({ meshes, renderer: {}, origin: () => [0, 0, 0], collider: () => null });
  room.put(piece('c1', 41100));
  room.put(piece('t1', 41000));
  room.put(piece('s1', 41100, { storage: true }));
  await new Promise((r) => { setTimeout(r, 20); });
  const ch = room.chairOf('c1');
  assert.ok(ch, 'the chair is a chair');
  assert.equal(ch.modelId, 41100);
  assert.deepEqual(ch.aabb.min.map((v) => +v.toFixed(3)), [1.75, 0, 2.75]);
  assert.deepEqual(ch.aabb.max.map((v) => +v.toFixed(3)), [2.25, 1, 3.25]);
  assert.equal(room.chairOf('t1'), null, 'a table is not');
  assert.equal(room.chairOf('s1'), null, 'a chest that looks like a chair is not');
  assert.equal(room.chairOf('nope'), null);
  const seat = chairSeatOf(ch.aabb, ch.matrix, () => null, [2, 0, 4]);
  assert.ok(seat, 'a seat is found on it');
  assert.ok(Math.hypot(seat.feet[0] - 2, seat.feet[2] - 3) < 0.6, `the seat is at the chair (${seat.feet})`);
  room.remove('c1');
  assert.equal(room.chairOf('c1'), null, 'a chair taken out is gone, which stands its sitter up');
});
