// WILD LANDS PART 4: the landmarks' moods (src/world/landmarks/landmarkMoods.js): the Beacon burns by night and in
// foul weather; the Crown's ravens wheel round its keep by day, the same flight for the same moment on every client.
import assert from 'node:assert/strict';
import { beaconLit, ravenPositions, ravensOut, ravenArt, RAVEN_ARCHIVE, createLandmarkMoods } from '../src/world/landmarks/landmarkMoods.js';

assert.equal(beaconLit(5 * 60 + 59, 'clear'), true, '05:59');
assert.equal(beaconLit(6 * 60, 'sunny'), false, '06:00 in sun');
assert.equal(beaconLit(12 * 60, 'storm'), true, 'noon in a storm');
assert.equal(beaconLit(12 * 60, 'rain'), true);
assert.equal(beaconLit(19 * 60, 'clear'), true, '19:00');
assert.equal(beaconLit(18 * 60 + 59, 'clear'), false);

const roost = { x: 10, y: 58, z: -4, r: 34 };
const a = ravenPositions(12.5, roost, 16), b = ravenPositions(12.5, roost, 16);
assert.equal(a.length, 16);
assert.deepEqual(a, b, 'the same for the same t');
for (const [x, y, z] of a) {
  const d = Math.hypot(x - roost.x, z - roost.z);
  assert.ok(d >= roost.r - 5 && d <= roost.r + 5, `on the ring (${d})`);
  assert.ok(y > roost.y - 10 && y < roost.y + 15);
}
assert.notDeepEqual(ravenPositions(13.5, roost, 16), a, 'they fly');
assert.equal(ravensOut(12 * 60), true); assert.equal(ravensOut(22 * 60), false);

const art = ravenArt();
assert.equal(art.length, 2, 'two wing frames');
for (const p of art) {
  let opaque = 0, dark = 0;
  for (let i = 0; i < p.data.length; i += 4) if (p.data[i + 3] > 0) { opaque++; if (p.data[i] < 60) dark++; }
  assert.ok(opaque > 20 && opaque === dark, 'a small black bird on a clear ground');
}

// The Beacon in a built pixel: a fire and a light while lit, none by day.
{
  let minutes = 23 * 60;
  const made = [], moved = [], gone = [];
  const renderer = {
    createBillboardBatch: (archive, record, size, centers, o) => { const b = { archive, record, size, centers, o }; made.push(b); return b; },
    moveBillboardBatch: (b, c) => moved.push(c), destroyBillboardBatch: (b) => gone.push(b), uploadTexture: () => {},
  };
  const beacon = { id: 'beacon', kind: 'beacon', px: 1, py: 2, x: 100, z: 200, yaw: 0, radius: 120 };
  const built = new Map([['1,2', { landmarks: [{ site: beacon, y: 50, meta: { flame: { x: 0, y: 80, z: 0 } } }] }]]);
  const state = { pixelTranslation: (px, py, out = [0, 0, 0]) => { out[0] = 1000; out[1] = 0; out[2] = 2000; return out; } };
  const moods = createLandmarkMoods({ renderer, built, state, minutes: () => minutes, weather: () => 'clear', eye: () => [1100, 100, 2200] });
  moods.tick(0.1);
  assert.equal(moods.batches().length, 1);
  const L = moods.lights();
  assert.equal(L.length, 1);
  assert.deepEqual([L[0].x, L[0].z], [1100, 2200]);
  assert.ok(L[0].y > 50 + 80);
  minutes = 12 * 60;
  moods.tick(0.1);
  assert.equal(moods.batches().length, 0, 'out by day');
  assert.equal(moods.lights().length, 0);
  assert.equal(gone.length, 1);
}
// The fire's sprite comes from the game's archive: it is loaded before its frames are uploaded or the batch is made,
// or the batch draws nothing (the Beacon dark at night).
{
  const made = [], ups = [];
  let loaded = false, release;
  const tex = { getFrameCount: () => 3, getSize: () => ({ width: 20, height: 30 }) };
  const getTexture = () => new Promise((res) => { release = () => { loaded = true; res(tex); }; });
  const uploadRecordFrame = (a, r, f) => { assert.ok(loaded, 'uploaded only once the archive is in'); ups.push(f); };
  const renderer = { createBillboardBatch: (archive, record, size, centers) => { assert.ok(loaded); const b = { size }; made.push(b); return b; },
    moveBillboardBatch() {}, destroyBillboardBatch() {}, uploadTexture() {} };
  const beacon = { id: 'beacon', kind: 'beacon', px: 1, py: 2, x: 0, z: 0, yaw: 0, radius: 120 };
  const built = new Map([['1,2', { landmarks: [{ site: beacon, y: 0, meta: { flame: { x: 0, y: 80, z: 0 } } }] }]]);
  const state = { pixelTranslation: (px, py, out = [0, 0, 0]) => { out[0] = 0; out[1] = 0; out[2] = 0; return out; } };
  const moods = createLandmarkMoods({ renderer, built, state, minutes: () => 23 * 60, weather: () => 'clear', eye: () => [0, 0, 0], getTexture, uploadRecordFrame });
  moods.tick(0.1);
  assert.equal(made.length, 0, 'no batch before the art is in');
  assert.equal(moods.lights().length, 1, 'the light burns meanwhile');
  release(); await new Promise((r) => setTimeout(r, 0));
  moods.tick(0.1);
  assert.equal(made.length, 1);
  assert.deepEqual(ups, [0, 1, 2], 'every frame uploaded');
  assert.ok(made[0].size.h > 9, 'a beacon fire, bigger than a camp fire');
}
console.log('landmarkMoods: ok');
