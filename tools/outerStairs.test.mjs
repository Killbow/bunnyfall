// The outside stairs' planner (src/world/city/outerStairs.js): a door hung over open ground gets a flight down along its
// wall, each riser within the law, landing level with the sill, its foot on the ground; and none where the ground is
// uneven, a building stands in the way, a standing door's lane would be taken, or the door is too high.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { planStairs, stairMesh, STAIR_LAW } from '../src/world/city/outerStairs.js';

const W = 100, H = 100;
const openNav = () => ({ width: W, height: H, grid: new Uint8Array(W * H).fill(15 << 4) });
// A door in a wall running along x at z = 60, facing -z (out of a building north of the wall), its sill `sill` up.
const door = (sill = 3.04, o = {}) => ({ key: 41, mid: [80, sill, 60], n: [0, 0, -1], along: [1, 0, 0], half: 0.6, ground: 0, ...o });
const plan = (doors, o = {}) => planStairs({ doors, blocked: () => false, nav: openNav(), groundAt: () => 0, ...o });

test('a hung door gets a flight down its wall: risers within the law, the landing at the sill, the foot on the ground', () => {
  const { stairs: [st, ...rest], cells } = plan([door()]);
  assert.equal(rest.length, 0);
  assert.ok(st.r <= STAIR_LAW.rise + 1e-9, `riser ${st.r}`);
  assert.ok(Math.abs(st.sill - st.ground - (st.steps + 1) * st.r) < 1e-9, 'the risers climb exactly from ground to sill');
  assert.ok(Math.abs(Math.abs(st.d[0]) - 1) < 1e-9 && st.d[2] === 0, 'the flight runs along the wall');
  assert.ok(cells.length > 0, 'the cells under it close to walkers');
  // The mesh: from under the ground to the parapet over the landing, all out on the street side of the wall.
  const m = stairMesh(st);
  let y0 = Infinity, y1 = -Infinity, z1 = -Infinity;
  for (let i = 0; i < m.positions.length; i += 3) { y0 = Math.min(y0, m.positions[i + 1]); y1 = Math.max(y1, m.positions[i + 1]); z1 = Math.max(z1, m.positions[i + 2]); }
  assert.ok(Math.abs(y0 - (st.ground - STAIR_LAW.foot)) < 1e-4, `bottom ${y0}`);
  assert.ok(Math.abs(y1 - (st.sill - 0.02 + STAIR_LAW.parapet.h)) < 1e-4, `top ${y1}`);
  assert.ok(z1 <= 60 + 1e-4, `the stone stays out of the building (z up to ${z1})`);
});

test('no stair for a door too high, over uneven ground, behind a building, or where a standing door keeps its lane', () => {
  assert.equal(plan([door(STAIR_LAW.most + 0.5)]).stairs.length, 0, 'too high');
  assert.equal(plan([door()], { groundAt: (x) => (x > 80 ? 0.5 : -0.5) }).stairs.length, 0, 'uneven ground both ways');
  assert.equal(plan([door()], { blocked: () => true }).stairs.length, 0, 'a building everywhere');
  // Standing doors 2 m either side of it, on the ground: both ways down cross a lane.
  const standing = [76.5, 83.5].map((x) => ({ key: 1, mid: [x, 0, 60], n: [0, 0, -1], along: [1, 0, 0], half: 0.6, ground: 0 }));
  assert.equal(plan([door()], { standing }).stairs.length, 0, 'a standing door each side');
});

test('the same stairs every time, and the other side where the first is closed', () => {
  const a = plan([door()]), b = plan([door()]);
  assert.deepEqual(a, b);
  const side = a.stairs[0].d[0];
  // A building on the first side: the flight turns the other way.
  const c = plan([door()], { blocked: (x) => (side > 0 ? x > 81.5 : x < 78.5) });
  assert.equal(c.stairs.length, 1);
  assert.equal(c.stairs[0].d[0], -side);
});
