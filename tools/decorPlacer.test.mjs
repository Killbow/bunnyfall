import test from 'node:test';
import assert from 'node:assert/strict';
import { createDecorPlacer } from '../src/homes/decorPlacer.js';

const chair = () => createDecorPlacer({ key: 'm41100', model: 41100, flat: null }, { radius: 0.5 });

test('setNudge clamps to the nudge limit and rounds to the millimetre', () => {
  const p = chair();
  p.setNudge([5, -0.1234]);
  assert.deepEqual(p.state().nudge, [4, -0.123]);
});

test('setYaw wraps into -180..180', () => {
  const p = chair();
  p.setYaw(200);
  assert.equal(p.state().yaw, -160);
});

test('setRaise keeps to the raise limits', () => {
  const p = chair();
  p.setRaise(9);
  assert.equal(p.state().raise, 3);
  p.setRaise(-5);
  assert.equal(p.state().raise, -1);
});

test('setScale resizes a piece but never a figure', () => {
  const p = chair();
  p.setScale(2);
  assert.equal(p.state().scale, 2);
  p.setScale(9);
  assert.equal(p.state().scale, 4);
  const figure = createDecorPlacer({ key: 'f182.1', model: null, flat: [182, 1], person: true, kind: 'people' }, { radius: 1 });
  figure.setScale(2);
  assert.equal(figure.state().scale, 1);
});
