// WILD LANDS: wading and swimming in rivers and lakes (src/world/riverSwim.js): shallow water is waded (slower, a light
// push), deep water with the body under it is swum (the current carries the swimmer), a lake has no current; and the
// frame step floats a swimmer at the surface and lets a wader walk the bed.
import test from 'node:test';
import assert from 'node:assert/strict';
import { riverSwimState, createRiverSwim, RIVER_FLOAT, WADE_SPEED } from '../src/world/riverSwim.js';

const river = (depth, y = 10, flow = [1, 0]) => ({ y, depth, flowX: flow[0], flowZ: flow[1], kind: 'river' });

test('shallow water is waded, not swum', () => {
  const s = riverSwimState({ feetY: 9.6, height: 1.8, top: river(0.5), groundY: 9.5 });
  assert.equal(s.swimming, false);
  assert.equal(s.wading, true);
  assert.deepEqual(s.push, [0.2, 0]);
});

test('deep water with the body under it is swum, carried by the current', () => {
  const s = riverSwimState({ feetY: 8, height: 1.8, top: river(2.5, 10, [1.5, -0.5]), groundY: 7.5 });
  assert.equal(s.swimming, true);
  assert.equal(s.wading, false);
  assert.ok(Math.abs(s.push[0] - 0.9) < 1e-9 && Math.abs(s.push[1] + 0.3) < 1e-9);
});

test('a lake has no current; dry ground and a body above the water are neither', () => {
  assert.deepEqual(riverSwimState({ feetY: 8, height: 1.8, top: { y: 10, depth: 3, flowX: 0, flowZ: 0, kind: 'lake' }, groundY: 6 }).push, [0, 0]);
  const dry = riverSwimState({ feetY: 8, height: 1.8, top: null, groundY: 8 });
  assert.equal(dry.swimming || dry.wading, false);
  const above = riverSwimState({ feetY: 10.5, height: 1.8, top: river(2.5), groundY: 7.5 });
  assert.equal(above.swimming, false);
});

test('the channel is only as deep as the ground under the feet says', () => {
  // a river's middle is 2.5 m deep, but at its edge the bed is 0.6 m under the surface: waded
  const s = riverSwimState({ feetY: 9.4, height: 1.8, top: river(2.5), groundY: 9.4 });
  assert.equal(s.swimming, false);
  assert.equal(s.wading, true);
});

test('the frame floats a swimmer at the surface, pushes them and slows a wader', () => {
  const moves = [];
  const player = { pos: [0, 7.6, 0], height: 1.8, velY: -3, falling: true, fallStart: 9, grounded: false, collider: { move: (p, dx, dy, dz) => { moves.push([dx, dy, dz]); p[0] += dx; p[2] += dz; return {}; } } };
  const swim = createRiverSwim({ waterAt: () => river(2.5, 10, [1, 0]), groundAt: () => 7.5 });
  const s = swim.frame(player, 0.5);
  assert.equal(s.swimming, true);
  assert.ok(Math.abs(player.pos[1] - (10 - RIVER_FLOAT)) < 1e-9, `floated to ${player.pos[1]}`);
  assert.equal(player.velY, 0); assert.equal(player.falling, false); assert.equal(player.grounded, true);
  assert.ok(Math.abs(player.pos[0] - 0.3) < 1e-9, 'pushed 0.6 m/s for half a second');
  assert.equal(player.riverSpeedScale, 1);
  const wader = { pos: [0, 9.5, 0], height: 1.8, velY: 0, collider: player.collider };
  createRiverSwim({ waterAt: () => river(0.5, 10), groundAt: () => 9.5 }).frame(wader, 0.1);
  assert.equal(wader.riverSpeedScale, WADE_SPEED);
  const walker = { pos: [0, 12, 0], height: 1.8, velY: 0, riverSpeedScale: WADE_SPEED, collider: player.collider };
  createRiverSwim({ waterAt: () => null, groundAt: () => 12 }).frame(walker, 0.1);
  assert.equal(walker.riverSpeedScale, 1);
});
