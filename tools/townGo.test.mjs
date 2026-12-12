// Click-to-go in a town (src/travel/townGo.js): the steering math and the town map menu.
import test from 'node:test';
import assert from 'node:assert/strict';
import { axesTowardPoint, routeAim, routeLength, groundLine } from '../src/travel/townGo.js';
import { townGoMenuItems, distanceWords } from '../src/ui/townGoMenu.js';

const near = (a, b, eps = 1e-6) => Math.abs(a - b) < eps;

test('axes point the motor at the aim whatever the view', () => {
  // The motor moves (sin yaw, cos yaw) * forward + (cos yaw, -sin yaw) * strafe.
  for (const yaw of [0, 0.7, Math.PI / 2, 2.5, -1.2]) {
    const { forward, strafe } = axesTowardPoint(yaw, [0, 0], [3, 4]);
    const dx = Math.sin(yaw) * forward + Math.cos(yaw) * strafe, dz = Math.cos(yaw) * forward - Math.sin(yaw) * strafe;
    assert.ok(near(dx, 0.6) && near(dz, 0.8), `yaw ${yaw}: ${dx}, ${dz}`);
  }
  assert.deepEqual(axesTowardPoint(1, [2, 2], [2, 2]), { forward: 0, strafe: 0 });
});

test('the aim runs ahead along the route and turns the corner', () => {
  const pts = [[0, 0], [10, 0], [10, 10]];
  const a = routeAim(pts, [2, 0.5], 0, 2.4);
  assert.ok(near(a.aim[0], 4.4) && near(a.aim[1], 0));
  assert.equal(a.seg, 0);
  assert.ok(near(a.off, 0.5));
  const b = routeAim(pts, [9, 0], 0, 2.4);
  assert.ok(near(b.aim[0], 10) && near(b.aim[1], 1.4));
  const end = routeAim(pts, [10, 9.5], 0, 2.4);
  assert.deepEqual(end.aim, [10, 10]);
  assert.equal(end.seg, 1);
});

test('the aim never goes back to an earlier segment', () => {
  const pts = [[0, 0], [10, 0], [10, 10], [0, 10]];
  const a = routeAim(pts, [1, 9], 2, 2.4);
  assert.equal(a.seg, 2);
});

test('route length and the line on the ground', () => {
  assert.equal(routeLength([[0, 0], [3, 4], [3, 10]]), 11);
  const line = groundLine([[0, 0], [3, 0]], (x) => x * 2, 1.5);
  assert.deepEqual(line.map((p) => p[0]), [0, 1.5, 3]);
  assert.deepEqual(line.map((p) => p[1]), [0, 3, 6]);
});

test('the map menu offers a walk and the tracking', () => {
  const calls = [];
  const items = townGoMenuItems({ name: 'The Bronze Anvil', metres: 143, tracked: false, at: null,
    walk: () => calls.push('walk'), track: () => calls.push('track'), stop: () => calls.push('stop') });
  assert.deepEqual(items.map((i) => i.label), ['Walk to The Bronze Anvil', 'Track The Bronze Anvil']);
  assert.equal(items[0].note, '140 m');
  items[1].onPress();
  const tracked = townGoMenuItems({ name: 'X', metres: null, tracked: true, at: null, walk() {}, track() {}, stop: () => calls.push('stop') });
  assert.equal(tracked[1].label, 'Stop tracking');
  assert.equal(tracked[0].note, undefined);
  tracked[1].onPress();
  assert.deepEqual(calls, ['track', 'stop']);
  assert.equal(distanceWords(7.4), '7 m');
});
