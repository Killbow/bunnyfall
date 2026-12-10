// The covered bridges' planner (src/world/city/bridgePlan.js): a bridge only between two tall houses that face each
// other across open street, square in both second-floor fronts; and the bridge's mesh spans exactly that gap.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { planBridges, planBunting, BRIDGE_PLAN_LAW, BUNTING_PLAN_LAW } from '../src/world/city/bridgePlan.js';
import { SQUARE_LAW } from '../src/world/city/props/square.js';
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

// Bunting (planBunting): a string from first floor to first floor between two houses of two storeys or more that face
// each other, high enough to walk under, kept off the bridges.
const strings = (houses, o = {}) => planBunting({ houses, storeyOf: () => ST, nav: openNav(), town: 7, rank: 4, ...o });

test('bunting hangs between two facing two-storey houses, under their second floors, over open street', () => {
  const [s, ...rest] = strings(pair({ a: { storeys: 2 }, c: { storeys: 2 } }));
  assert.equal(rest.length, 0);
  const y = 2 * ST - BUNTING_PLAN_LAW.under;
  assert.ok(Math.abs(s.a[1] - y) < 1e-6 && Math.abs(s.c[1] - y) < 1e-6, `ends at ${s.a[1]}, ${s.c[1]}`);
  // From A's first-floor front to C's: across the street along z, both ends at x = 80.
  const out = 4 + TOWNHOUSE_LAW.jetty, zA = 80 - 12.3 / 2 - 2 * TOWNHOUSE_LAW.jetty - 4 + out;
  assert.ok(Math.abs(s.a[0] - 80) < 1e-6 && Math.abs(s.c[0] - 80) < 1e-6 && Math.abs(s.a[2] - zA) < 1e-6 && s.c[2] > s.a[2], `${s.a} -> ${s.c}`);
  // The lowest pennant tip clears a walker.
  assert.ok(y - SQUARE_LAW.bunting.sag * (s.c[2] - s.a[2]) - SQUARE_LAW.bunting.drop >= BUNTING_PLAN_LAW.headroom);
  assert.deepEqual(strings(pair({ a: { storeys: 2 }, c: { storeys: 2 } })), [s, ...rest], 'the same every time');
});

test('no bunting for one-storey houses, a village of rank 0, a blocked street, or by a bridge', () => {
  assert.equal(strings(pair({ a: { storeys: 1 } })).length, 0, 'a one-storey house');
  assert.equal(strings(pair(), { rank: 0 }).length, 0, 'a hamlet');
  const nav = openNav(), g = Math.floor(80 / NAV_CELL);
  nav.grid[g * W + g] = 0;
  assert.equal(strings(pair(), { nav }).length, 0, 'a building under it');
  assert.equal(strings(pair(), { bridges: [{ x: 80, y: 6.4, z: 80, yaw: 0, span: 12, look: 0, a: 0, b: 1 }] }).length, 0, 'a bridge over the same street');
});

test('a house holds two strings at most', () => {
  // A long house A facing four narrow houses across the street: two strings from A, no more.
  const [A] = pair({ a: { w: 30 } }), C = pair()[1];
  const across = [-12, -4, 4, 12].map((dx) => ({ ...C, x: 80 + dx, spec: spec({ w: 4.8 }) }));
  assert.equal(strings([A, ...across]).length, BUNTING_PLAN_LAW.perHouse);
});

// The desert's houses stand unjettied (townhouse.js jettyOf): their bridges and strings meet their fronts as built, not
// a jetty's width out in the air.
test('with no jetty, a bridge spans front to front and a string ties to the front', async () => {
  const { jettyOf } = await import('../src/world/city/townhouse.js');
  const flatPair = (street = 12.3, a = {}, c = {}) => [
    { x: 80, y: 0, z: 80 - street / 2 - 4, yaw: Math.PI, spec: spec(a), cells: [], corners: [] },
    { x: 80, y: 0, z: 80 + street / 2 + 4, yaw: 0, spec: spec(c), cells: [], corners: [] },
  ];
  const [b] = plan(flatPair(), { jetty: jettyOf('desert') });
  assert.ok(Math.abs(b.span - 12.3) < 1e-6, `span ${b.span}`);
  const [s] = strings(flatPair(12.3, { storeys: 2 }, { storeys: 2 }), { jetty: jettyOf('desert') });
  assert.ok(Math.abs(s.a[2] - (80 - 12.3 / 2)) < 1e-6 && Math.abs(s.c[2] - (80 + 12.3 / 2)) < 1e-6, `${s.a} -> ${s.c}`);
  // The masonry bridge: no oak, the same reach.
  const { PROP_TEX: T } = await import('../src/world/city/propArt.js');
  const m = bridgeShape({ ...b, style: 'desert' });
  assert.ok(!m.subMeshes.some((sm) => sm.textureRecord === T.darkWood || sm.textureRecord === T.plank), 'no timber');
  let lo = Infinity, hi = -Infinity;
  for (let i = 2; i < m.positions.length; i += 3) { lo = Math.min(lo, m.positions[i]); hi = Math.max(hi, m.positions[i]); }
  assert.ok(Math.abs(lo + b.span / 2 + BRIDGE_LAW.sink) < 1e-6 && Math.abs(hi - b.span / 2 - BRIDGE_LAW.sink) < 1e-6, `z ${lo}..${hi}`);
});
