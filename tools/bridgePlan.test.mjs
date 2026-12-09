// The covered bridges' planner (src/world/city/bridgePlan.js): a bridge only between two tall houses that face each
// other across open street, square in both second-floor fronts; and the bridge's mesh spans exactly that gap.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { planBridges, BRIDGE_PLAN_LAW } from '../src/world/city/bridgePlan.js';
import { bridgeShape, BRIDGE_LAW } from '../src/world/city/skybridge.js';
import { TOWNHOUSE_LAW } from '../src/world/city/townhouse.js';
import { NAV_CELL } from '../src/world/cityNavigation.js';

const W = 200, H = 200, ST = 3.2;
const openNav = () => ({ width: W, height: H, grid: new Uint8Array(W * H).fill(15 << 4) });
const spec = (o = {}) => ({ w: 4.8, d: 8, storeys: 3, gableToStreet: true, door: 0, chimney: -1, ...o });
// Two houses across a street running along x at z = 80: A south of it facing north (+z), C north facing south.
// A front faces (-sin yaw, -cos yaw): +z is yaw π, -z is yaw 0. Their second-floor fronts stand `street` apart.
const pair = ({ street = 12.3, shift = 0, yawC = 0, yC = 0, a = {}, c = {} } = {}) => {
  const out = 4 + 2 * TOWNHOUSE_LAW.jetty;
  return [
    { x: 80, y: 0, z: 80 - street / 2 - out, yaw: Math.PI, spec: spec(a), cells: [], corners: [] },
    { x: 80 + shift, y: yC, z: 80 + street / 2 + out, yaw: yawC, spec: spec(c), cells: [], corners: [] },
  ];
};
const plan = (houses, o = {}) => planBridges({ houses, storeyOf: () => ST, nav: openNav(), town: 7, rank: 4, ...o });

test('two tall houses face each other across a street: one bridge, square between their second floors', () => {
  const [b, ...rest] = plan(pair());
  assert.equal(rest.length, 0);
  assert.ok(Math.abs(b.span - 12.3) < 1e-6, `span ${b.span}`);
  assert.ok(Math.abs(b.x - 80) < 1e-6 && Math.abs(b.z - 80) < 1e-6, `middle ${b.x}, ${b.z}`);
  assert.ok(Math.abs(b.y - BRIDGE_PLAN_LAW.floor * ST) < 1e-6, `floor ${b.y}`);
  // Its local z (sin yaw, cos yaw) runs from A to C: north.
  assert.ok(Math.abs(Math.sin(b.yaw)) < 1e-6 && Math.cos(b.yaw) > 0.999, `yaw ${b.yaw}`);
  // The mesh: its span between the walls, each end sunk into one.
  const m = bridgeShape(b);
  let lo = Infinity, hi = -Infinity;
  for (let i = 2; i < m.positions.length; i += 3) { lo = Math.min(lo, m.positions[i]); hi = Math.max(hi, m.positions[i]); }
  assert.ok(lo >= -b.span / 2 - BRIDGE_LAW.sink - 0.1 && hi <= b.span / 2 + BRIDGE_LAW.sink + 0.1, `z ${lo}..${hi}`);
});

test('no bridge when the houses are short, turned, apart in level, beside each other, or the street is too wide', () => {
  assert.equal(plan(pair({ a: { storeys: 2 } })).length, 0, 'a two-storey house');
  assert.equal(plan(pair({ yawC: 0.3 })).length, 0, 'turned 17 degrees');
  assert.equal(plan(pair({ yC: 0.5 })).length, 0, 'floors half a metre apart');
  assert.equal(plan(pair({ shift: 3.5 })).length, 0, 'barely overlapping');
  assert.equal(plan(pair({ street: 14 })).length, 0, 'a 14 m street');
  assert.equal(plan(pair(), { rank: 1 }).length, 0, 'a village');
});

test('no bridge over a building or a tree', () => {
  const nav = openNav(), g = Math.floor(80 / NAV_CELL);
  nav.grid[g * W + g] = 0;
  assert.equal(plan(pair(), { nav }).length, 0, 'a blocked cell under its middle');
  assert.equal(plan(pair(), { spots: [[80.5, 82, 0.9]] }).length, 0, 'a tree under it');
});

test('one bridge to a house, and the same bridges every time', () => {
  // A third house beside C, also facing A: only one of the two may take A.
  const hs = pair();
  hs.push({ ...hs[1], x: 80 + 2.4, spec: spec() });
  const a = plan(hs), b = plan(hs);
  assert.equal(a.length, 1);
  assert.deepEqual(a, b);
});
