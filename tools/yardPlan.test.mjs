// The yards' planner (src/world/city/yardPlan.js) on a made-up block: lots only on open ground between houses, never on
// a road, a door's way or out in a field; a fence round each garden and yard with one gate; the same lots every time.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { planYards, YARD_PLAN_LAW } from '../src/world/city/yardPlan.js';
import { keptGround } from '../src/world/city/keptGround.js';
import { YARD_LAW } from '../src/world/city/props/yard.js';
import { NAV_CELL } from '../src/world/cityNavigation.js';

const N = 64, GRASS = 7 << 4, ROAD = 15 << 4;
// One block: a road down the middle (x 30-33), rows of houses either side of it with gardens behind them.
function town({ houses = true } = {}) {
  const grid = new Uint8Array(N * N).fill(GRASS);
  for (let y = 0; y < N; y++) for (let x = 30; x < 34; x++) grid[y * N + x] = ROAD;
  if (houses) for (let y = 2; y < N - 2; y += 9) for (const x0 of [22, 34]) for (let yy = y; yy < y + 6; yy++) for (let x = x0; x < x0 + 8; x++) grid[yy * N + x] = 0;
  return { nav: { grid, width: N, height: N }, loc: { width: 1, height: 1, blocks: [{ x: 0, y: 0, blockName: 'TVRNAA01.RMB' }] } };
}
const doors = [{ x: 30 * NAV_CELL - 0.1, z: 5 * NAV_CELL, nx: 1, nz: 0 }, { x: 22 * NAV_CELL + 0.1, z: 14 * NAV_CELL, nx: -1, nz: 0 }];
const plan = (t, o = {}) => planYards({ ...t, rank: 2, town: 11, doors, ...o });
const cellsOf = (l) => {
  const out = [];
  for (let gy = Math.round((l.z - l.d / 2) / NAV_CELL); gy < Math.round((l.z + l.d / 2) / NAV_CELL); gy++) for (let gx = Math.round((l.x - l.w / 2) / NAV_CELL); gx < Math.round((l.x + l.w / 2) / NAV_CELL); gx++) out.push([gx, gy]);
  return out;
};

test('lots stand on open ground between houses: never a road, a house, a door way, nor beside a road', () => {
  const t = town(), { lots, cells } = plan(t), { state } = keptGround({ ...t, doors });
  // One block: as many lots as a block may hold, no more.
  assert.equal(lots.length, YARD_PLAN_LAW.perBlock, `${lots.length} lots`);
  assert.equal(cells.length, lots.reduce((n, l) => n + cellsOf(l).length, 0));
  for (const l of lots) {
    let built = 0;
    for (const [gx, gy] of cellsOf(l)) {
      const i = gy * N + gx;
      assert.equal(t.nav.grid[i], GRASS, `lot cell ${gx},${gy} is grass`);
      assert.equal(state[i], 0, `lot cell ${gx},${gy} is not kept free`);
      for (let y = gy - 1; y <= gy + 1; y++) for (let x = gx - 1; x <= gx + 1; x++) assert.notEqual(t.nav.grid[y * N + x], ROAD, `no road beside ${gx},${gy}`);
      for (let y = gy - 2; y <= gy + 2; y++) for (let x = gx - 2; x <= gx + 2; x++) if (x >= 0 && y >= 0 && x < N && y < N && t.nav.grid[y * N + x] === 0) built++;
    }
    assert.ok(built > 0, `lot at ${l.x}, ${l.z} stands by a house`);
  }
});

test('no lots out in a field, and none in a village that has none to give', () => {
  assert.equal(plan(town({ houses: false })).lots.length, 0);
  assert.equal(plan(town(), { rank: -1 }).lots.length, 0);
});

test('a garden or a yard is fenced all round but for one gate, every piece inside its lot', () => {
  // Every rank and a few towns, so both a wall (with its piers) and a fence are laid.
  const seen = new Set();
  for (const rank of [0, 1, 2, 3, 4]) for (const townId of [11, 12, 13, 14]) {
  const { lots, pieces } = plan(town(), { rank, town: townId });
  const fenced = lots.filter((l) => l.kind !== 'well');
  assert.ok(fenced.length > 0);
  for (const l of lots) {
    const mine = pieces.filter((p) => Math.abs(p.x - l.x) <= l.w / 2 && Math.abs(p.z - l.z) <= l.d / 2);
    const fences = mine.filter((p) => /Fence|Wall$/.test(p.name));
    if (l.kind === 'well') { assert.equal(fences.length, 0); assert.ok(mine.some((p) => p.name === 'well')); continue; }
    const nu = Math.floor((l.w - 2 * YARD_PLAN_LAW.inset) / YARD_LAW.run), nv = Math.floor((l.d - 2 * YARD_PLAN_LAW.inset) / YARD_LAW.run);
    assert.equal(fences.length, 2 * (nu + nv) - 1, `${l.kind} at ${l.x}, ${l.z}: ${fences.length} lengths of fence`);
    assert.equal(new Set(fences.map((p) => p.name)).size, 1, 'one kind of fence a lot');
    seen.add(fences[0].name);
    assert.ok(l.gate, 'a gate');
    // A wall's ends meet in piers: one on each corner of its run, one either side of the gate; a fence has none.
    const piers = mine.filter((p) => p.name === 'wallPier'), hu = (nu * YARD_LAW.run) / 2, hv = (nv * YARD_LAW.run) / 2;
    if (fences[0].name !== 'drystoneWall') assert.equal(piers.length, 0);
    else {
      assert.ok(piers.length >= 5 && piers.length <= 6, `${piers.length} piers`);
      assert.ok(piers.every((p, i) => piers.slice(0, i).every((q) => Math.hypot(q.x - p.x, q.z - p.z) > 0.5)), 'no two piers in one place');
      const has = (x, z) => piers.some((p) => Math.hypot(p.x - x, p.z - z) < 1e-6);
      for (const [a, c] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) assert.ok(has(l.x + a * hu, l.z + c * hv), 'a pier on every corner');
      const g = l.gate ?? [0, 0];
      for (const k of [-1, 1]) assert.ok(piers.some((p) => Math.abs(Math.hypot(p.x - g[0], p.z - g[1]) - YARD_LAW.run / 2) < 1e-6 && Math.sign((p.x - g[0]) + (p.z - g[1])) === k), 'a pier either side of the gate');
    }
    assert.ok(mine.length > fences.length, `${l.kind} holds something`);
  }
  // Every piece belongs to a lot.
  for (const p of pieces) assert.ok(lots.some((l) => Math.abs(p.x - l.x) <= l.w / 2 + 0.01 && Math.abs(p.z - l.z) <= l.d / 2 + 0.01), `${p.name} at ${p.x}, ${p.z} in a lot`);
  }
  assert.ok(seen.has('drystoneWall') && seen.size > 1, `walls and fences both laid (${[...seen]})`);
});

test('the same lots every time; another town lays them out otherwise', () => {
  assert.deepEqual(plan(town()), plan(town()));
  assert.notDeepEqual(plan(town()).lots, plan(town(), { town: 12 }).lots);
});

test('the desert walls its yards in stone: the same lots and what they hold, no timber fence', () => {
  const t = town(), green = plan(t), dry = plan(t, { style: 'desert' });
  assert.deepEqual(dry.lots, green.lots);
  const fences = new Set(['wattleFence', 'picketFence', 'drystoneWall', 'wallPier']);
  assert.ok(!dry.pieces.some((p) => p.name === 'wattleFence' || p.name === 'picketFence'), 'no timber fence');
  assert.ok(dry.pieces.some((p) => p.name === 'drystoneWall') && dry.pieces.some((p) => p.name === 'wallPier'), 'walls and their piers');
  assert.deepEqual(dry.pieces.filter((p) => !fences.has(p.name)), green.pieces.filter((p) => !fences.has(p.name)), 'what the lots hold');
});
