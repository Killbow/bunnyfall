import { test } from 'node:test';
import assert from 'node:assert/strict';
import { stepWalkAxes } from '../src/player/autorunCancel.js';

function axes(vertical = 0.25, horizontal = -0.5) {
  const calls = [];
  return {
    vertical, horizontal, calls,
    update(dt, held) { calls.push({ dt, held }); return { forward: 7, strafe: 8 }; },
  };
}

// The press edge lives in module state, so each test starts from a frame with no forward key.
const settle = () => stepWalkAxes(axes(), {}, { forwards: false }, 0);

test('a held overlay reads the axes as they are and leaves the latch', () => {
  settle();
  const a = axes(0.25, -0.5), player = { toggleAutorun: true };
  const out = stepWalkAxes(a, player, { forwards: true }, 0.016, true);
  assert.deepEqual(out, { forward: 0.25, strafe: -0.5 });
  assert.equal(a.calls.length, 0);
  assert.equal(player.toggleAutorun, true);
});

test('a held frame does not count as having seen the forward key', () => {
  settle();
  stepWalkAxes(axes(), { toggleAutorun: true }, { forwards: true }, 0.016, true);
  const player = { toggleAutorun: true };
  stepWalkAxes(axes(), player, { forwards: true }, 0.016);
  assert.equal(player.toggleAutorun, false);
});

test('a fresh forward press drops the latch before the axes update', () => {
  settle();
  const a = axes(), player = { toggleAutorun: true }, mv = { forwards: true, left: true };
  const out = stepWalkAxes(a, player, mv, 0.02);
  assert.deepEqual(out, { forward: 7, strafe: 8 });
  assert.equal(player.toggleAutorun, false);
  assert.deepEqual(a.calls, [{ dt: 0.02, held: { forwards: true, left: true, autorun: false } }]);
  assert.notEqual(a.calls[0].held, mv);
  assert.deepEqual(mv, { forwards: true, left: true });
});

test('a forward key already down keeps the latch and passes it on', () => {
  settle();
  stepWalkAxes(axes(), {}, { forwards: true }, 0.016);
  const a = axes(), player = { toggleAutorun: true };
  stepWalkAxes(a, player, { forwards: true }, 0.016);
  assert.equal(player.toggleAutorun, true);
  assert.equal(a.calls[0].held.autorun, true);
});

test('held defaults to false and a falsy hold steps the axes', () => {
  for (const held of [undefined, false, 0, null]) {
    settle();
    const a = axes();
    const out = held === undefined ? stepWalkAxes(a, {}, {}, 0.5) : stepWalkAxes(a, {}, {}, 0.5, held);
    assert.deepEqual(out, { forward: 7, strafe: 8 });
    assert.equal(a.calls.length, 1);
    assert.equal(a.calls[0].dt, 0.5);
  }
});

test('the axes update runs as a method of the axes', () => {
  settle();
  const a = axes();
  let self = null;
  a.update = function update() { self = this; return { forward: 0, strafe: 0 }; };
  stepWalkAxes(a, {}, {}, 0.016);
  assert.equal(self, a);
});

test('a truthy hold of any type reads the axes and leaves the latch', () => {
  for (const held of [1, 'x', {}]) {
    settle();
    const a = axes(0.25, -0.5), player = { toggleAutorun: true };
    const out = stepWalkAxes(a, player, { forwards: true }, 0.016, held);
    assert.deepEqual(out, { forward: 0.25, strafe: -0.5 });
    assert.equal(a.calls.length, 0);
    assert.equal(player.toggleAutorun, true);
  }
});

test('a held frame returns a fresh object the caller may change', () => {
  settle();
  const a = axes(0.25, -0.5);
  const one = stepWalkAxes(a, {}, {}, 0.016, true);
  const two = stepWalkAxes(a, {}, {}, 0.016, true);
  assert.notEqual(one, two);
  one.forward = 0;
  one.strafe *= 0.5;
  assert.equal(a.vertical, 0.25);
  assert.equal(a.horizontal, -0.5);
  assert.deepEqual(two, { forward: 0.25, strafe: -0.5 });
});
