// Run: node --test tools/skinRiders.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createSkinRiders, skinSeatOrigin, ownSkinSeat, SKIN_HIP_SHARE } from '../src/net/skinRiders.js';

const close = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, `${a} != ${b}`);

function fakeRig({ ready = true } = {}) {
  const rig = {
    made: 0, released: 0, loads: 0, drawn: 0, steps: [], isReady: ready,
    load() { rig.loads++; },
    ready: () => rig.isReady,
    horse(seed) { rig.made++; return { seed, feet: [0, 0, 0] }; },
    step(h, o) { rig.steps.push(o); h.feet = [...o.feet]; return h; },
    seat(h) { return [h.feet[0], h.feet[1] + 1.5, h.feet[2]]; },
    draw() { rig.drawn++; return true; },
    release() { rig.released++; },
  };
  return rig;
}
const riding = (id, x = 0, more = {}) => ({ id, shown: { x, y: 0, z: 0, yaw: 0, rd: 1, rc: 7, ...more } });
const toScene = (s) => [s.x, s.y, s.z];

test('the doll hips sit on the seat', () => {
  assert.equal(SKIN_HIP_SHARE, 0.45);
  const o = skinSeatOrigin([0, 2, 0], 1.8, 1);
  assert.deepEqual([o[0], o[2]], [0, 0]);
  close(o[1], 2 - 0.45 * 1.8);
});

test('the lift scales with grow', () => {
  const o = skinSeatOrigin([1, 2, 3], 1.8, 2);
  assert.deepEqual([o[0], o[2]], [1, 3]);
  close(o[1], 2 - 0.45 * 1.8 * 2);
});

test('a riding peer takes a horse, and gives it back on dismount or leaving', () => {
  const rig = fakeRig();
  const sr = createSkinRiders({ renderer: {}, rig: () => rig });
  sr.sync([riding('a'), riding('b', 4)], toScene, 0.016);
  assert.equal(rig.made, 2);
  assert.equal(sr.seatOf('a')?.[1], 1.5);
  assert.equal(rig.steps[0].look, 7);
  assert.equal(rig.steps[0].gallops, true);
  sr.sync([riding('a'), riding('b', 4)], toScene, 0.016);
  assert.equal(rig.made, 2, 'a horse is kept while riding');
  sr.sync([riding('a', 0, { rd: 0 }), riding('b', 4)], toScene, 0.016);
  assert.equal(rig.released, 1, 'dismounting gives the horse back');
  assert.equal(sr.seatOf('a'), null);
  sr.sync([], toScene, 0.016);
  assert.equal(rig.released, 2, 'leaving gives the horse back');
  assert.equal(sr.seatOf('b'), null);
});

test('carts, beast forms and walking riders take no horse', () => {
  const rig = fakeRig();
  const sr = createSkinRiders({ renderer: {}, rig: () => rig });
  sr.sync([riding('c', 0, { rd: 2 }), riding('w', 0, { wb: 1 }), riding('s', 0, { hs: 1 })], toScene, 0.016);
  assert.equal(rig.made, 1);
  assert.equal(rig.steps[0].gallops, false, 'a slow rider walks the horse');
  assert.equal(sr.seatOf('c'), null);
});

test('no seat until the rig is ready, and the rig is loaded meanwhile', () => {
  const rig = fakeRig({ ready: false });
  const sr = createSkinRiders({ renderer: {}, rig: () => rig });
  sr.sync([riding('a')], toScene, 0.016);
  assert.equal(rig.loads, 1);
  assert.equal(rig.made, 0);
  assert.equal(sr.seatOf('a'), null);
  rig.isReady = true;
  sr.sync([riding('a')], toScene, 0.016);
  assert.ok(sr.seatOf('a'));
});

test('draw draws each horse, destroy gives every horse back', () => {
  const rig = fakeRig();
  const sr = createSkinRiders({ renderer: {}, rig: () => rig });
  sr.sync([riding('a'), riding('b', 3)], toScene, 0.016);
  assert.equal(sr.draw({}, { proj: [], view: [], eye: [0, 0, 0] }), 2);
  sr.destroy();
  assert.equal(rig.released, 2);
  assert.equal(sr.seatOf('a'), null);
});

test('your own horse is keyed self and let go when you stop riding', () => {
  const rig = fakeRig();
  const sr = createSkinRiders({ renderer: {}, rig: () => rig });
  const seat = ownSkinSeat(sr, { feet: [1, 0, 1], yaw: 0, horse: { look: 3, slow: false }, dt: 0.016 });
  assert.ok(seat);
  assert.deepEqual(sr.seatOf('self'), seat);
  assert.equal(rig.steps[0].look, 3);
  assert.equal(ownSkinSeat(sr, { feet: [1, 0, 1], yaw: 0, horse: null, dt: 0.016 }), null);
  assert.equal(rig.released, 1);
});

test('horses not synced in the last 250 ms are not drawn, and destroy releases them all', () => {
  const rig = fakeRig();
  let t = 1000;
  const sr = createSkinRiders({ renderer: {}, rig: () => rig, now: () => t });
  sr.sync([riding('a'), riding('b', 3)], toScene, 0.016);
  t += 100;
  assert.equal(sr.draw({}, { proj: [], view: [], eye: [0, 0, 0] }), 2);
  t += 200;
  assert.equal(sr.draw({}, { proj: [], view: [], eye: [0, 0, 0] }), 0, 'a world that stopped syncing leaves no horses');
  sr.destroy();
  assert.equal(rig.released, 2);
});

test('your own horse reports the heading it was stepped with', () => {
  const rig = fakeRig();
  const sr = createSkinRiders({ renderer: {}, rig: () => rig });
  ownSkinSeat(sr, { feet: [0, 0, 0], yaw: 1.2, horse: { look: 0 }, dt: 0.016 });
  close(/** @type {number} */ (sr.yawOf('self')), 1.2);
  assert.equal(rig.steps[0].yaw, 1.2);
});

test('the rig is not loaded while nobody in a skin rides', () => {
  const rig = fakeRig({ ready: false });
  const sr = createSkinRiders({ renderer: {}, rig: () => rig });
  sr.sync([], toScene, 0.016);
  sr.sync([riding('a', 0, { rd: 0 }), riding('c', 0, { rd: 2 })], toScene, 0.016);
  assert.equal(rig.loads, 0);
  sr.sync([riding('a')], toScene, 0.016);
  assert.equal(rig.loads, 1);
});
