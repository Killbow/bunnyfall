// GRAND CITIES, Part 1: the towers on a town's ground and walls (src/world/city/groundTowers.js). The wall pieces'
// shapes the law builds on are measured from ARENA2; on real capitals every gate gets its pair, every corner its
// crown, the towers stay outside the wall walk, clear of the ground models, the low flats (people, signs, quest and
// arrival markers), the yards and each other, and the plan is the same every time. Real towns need ARENA2_PATH.
import test from 'node:test';
import assert from 'node:assert/strict';
import { groundTowers, carveTowerFeet, blockFlats, WALL_PIECES, WALL_SHAPE, GROUND_LAW } from '../src/world/city/groundTowers.js';
import { RUN_445 } from '../src/world/city/wallWalk.js';
import { CityNavigation, NAV_CELL, HALF_CELL } from '../src/world/cityNavigation.js';
import { towerMesh } from '../src/world/city/towerKit.js';
import { RANK } from '../src/world/city/towerLaw.js';

test('carving a tower foot closes the cells under it and only those', () => {
  const nav = new CityNavigation(1, 1);
  nav.grid.fill(7 << 4);
  const t = { kind: 'gateTower', key: 1, x: 40, y: 0, z: 40, opts: {}, foot: 4 };
  const n = carveTowerFeet(nav, [t, { ...t, x: 80, foot: 0 }]);
  assert.ok(n > 0);
  let closed = 0;
  for (let gy = 0; gy < nav.height; gy++) for (let gx = 0; gx < nav.width; gx++) {
    const d = Math.hypot(gx * NAV_CELL + HALF_CELL - t.x, gy * NAV_CELL + HALF_CELL - t.z), shut = nav.grid[gy * nav.width + gx] === 0;
    if (d <= t.foot) assert.ok(shut, `a cell ${d.toFixed(2)} m inside the foot is open`);
    if (d > t.foot + HALF_CELL + 1e-9) assert.ok(!shut, `a cell ${d.toFixed(2)} m out is closed`);
    closed += shut;
  }
  assert.equal(closed, n);
  assert.equal(carveTowerFeet(nav, [t]), 0, 'carving twice closes nothing new');
});

test('no town, no towers', () => {
  assert.deepEqual(groundTowers({ width: 0, height: 0, blocks: [] }, { rank: RANK.capital, modelBox: () => null }), []);
});

test('a bare gate gets its pair just outside the passage, and a blocked one slides away from it', () => {
  // One block, a lone open gate at (50, 50) facing +z; the town's middle is past it, so outside is -z.
  const T = (x, z) => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, 0, z, 1];
  const gate = { modelIdNum: WALL_PIECES.gate[0], matrix: T(50, 50), recordIndex: 0 };
  const town = (extra = []) => ({ width: 1, height: 1, blocks: [{ x: 0, y: 0, originX: 0, originZ: 0, blockName: 'WALLAA00.RMB', dfBlock: null, layout: { models: [gate, ...extra] } }] });
  const o = { rank: RANK.town, modelBox: (id) => (id === 1 ? [-0.5, 0, -0.5, 0.5, 2, 0.5] : null), keyOf: () => 9 };
  const r = GROUND_LAW.gate.r[RANK.town], [p0, p1] = WALL_SHAPE.gate.passage, z = 50 - (WALL_SHAPE.run.walk + r);
  const bare = groundTowers(town(), o).map((t) => [t.kind, +t.x.toFixed(3), +t.z.toFixed(3), t.key]);
  assert.deepEqual(bare, [['gateTower', +(50 + p0 - r - GROUND_LAW.gate.gap).toFixed(3), +z.toFixed(3), 9], ['gateTower', +(50 + p1 + r + GROUND_LAW.gate.gap).toFixed(3), +z.toFixed(3), 9]]);
  // A barrel where the left tower would stand: it moves left, off the passage, and stays clear of the barrel.
  const left = 50 + p0 - r - GROUND_LAW.gate.gap;
  const blocked = groundTowers(town([{ modelIdNum: 1, matrix: T(left, z) }]), o);
  assert.equal(blocked.length, 2);
  assert.ok(blocked[0].x < left - r - 0.5 - GROUND_LAW.modelClear + 1e-6, `slid to ${blocked[0].x.toFixed(2)}`);
  assert.equal(blocked[1].x, bare[1][1]);
  // Hemmed in for longer than the slide: no tower rather than one in the way.
  const wall = Array.from({ length: 20 }, (_, i) => ({ modelIdNum: 1, matrix: T(left - i, z) }));
  assert.equal(groundTowers(town(wall), o).length, 1);
  assert.deepEqual(groundTowers(town(), { ...o, rank: RANK.town - 1 }), [], 'villages raise none');
});

const A = process.env.ARENA2_PATH;
const mul = (a, b) => { const o = new Array(16).fill(0); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) o[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k]; return o; };
const at = (M, x, y, z) => [M[0] * x + M[4] * y + M[8] * z + M[12], M[1] * x + M[5] * y + M[9] * z + M[13], M[2] * x + M[6] * y + M[10] * z + M[14]];
/** A point in a piece's model space (the pieces are turned about y only, unscaled). */
const into = (M, x, z) => { const dx = x - M[12], dz = z - M[14]; return [dx * M[0] + dz * M[2], dx * M[8] + dz * M[10]]; };

test('the wall pieces are shaped as the law reads them', { skip: !A && 'set ARENA2_PATH' }, async () => {
  const { openWorld } = await import('./lib/townModel.mjs');
  const { localAabb } = await import('../src/render/frustum.js');
  const world = await openWorld(A), near = (a, b, m) => assert.ok(Math.abs(a - b) < 0.15, `${m}: ${a.toFixed(2)} vs ${b}`);
  const corner = localAabb(world.modelOf(WALL_PIECES.corner).positions), run = world.modelOf(WALL_PIECES.run).positions, rb = localAabb(run);
  const R = WALL_SHAPE.corner.ring;
  near(corner[0], R[0], 'corner ring x0'); near(corner[5], R[3], 'corner ring z1'); near(corner[4], WALL_SHAPE.corner.top, 'corner top');
  near(rb[5], WALL_SHAPE.run.half, 'run half'); near(-rb[2], WALL_SHAPE.run.half, 'run half'); near(rb[4], WALL_SHAPE.run.top, 'run top');
  // The walk: its floor, the run's level triangles at 6.4 m, reaches out to `walk` on either side.
  const I = world.modelOf(WALL_PIECES.run).indices;
  let walk = 0;
  for (let i = 0; i < I.length; i += 3) {
    const v = [0, 1, 2].map((k) => I[i + k] * 3);
    if (v.every((j) => Math.abs(run[j + 1] - 6.4) < 0.05)) for (const j of v) walk = Math.max(walk, Math.abs(run[j + 2]));
  }
  near(walk, WALL_SHAPE.run.walk, 'run walk');
  // The covered walk's reading (wallWalk.js): the walk's floor, the parapets' faces and top, and the turret over the walk
  // from x 6.4 (nothing above the parapets' top over the walk's open stretch).
  let floor = -1, parapet = 0;
  for (let i = 0; i < run.length; i += 3) {
    const [x, y, z] = [run[i], run[i + 1], run[i + 2]];
    if (Math.abs(Math.abs(z) - RUN_445.outer) < 0.01 && y > 7) parapet = Math.max(parapet, y);
    if (Math.abs(Math.abs(z) - RUN_445.inner) < 0.01 && Math.abs(y - RUN_445.walk) < 0.1) floor = y;
    assert.ok(!(y > RUN_445.parapet + 0.05 && x < RUN_445.open[1] - 0.01), `the open stretch has something over it at ${[x, y, z].map((v) => v.toFixed(1))}`);
  }
  near(floor, RUN_445.walk, 'the walk at the parapet'); near(parapet, RUN_445.parapet, 'the parapet top');
  // The open gate (446): jambs at the passage's ends, and nothing but its door ribs (1.2 m deep) within.
  const g = world.modelOf(WALL_PIECES.gate[0]).positions, [p0, p1] = WALL_SHAPE.gate.passage, jamb = [false, false];
  for (let i = 0; i < g.length; i += 3) {
    const [x, y, z] = [g[i], g[i + 1], g[i + 2]];
    if (y < 1 && Math.abs(z) <= WALL_SHAPE.run.half + 0.01) { if (Math.abs(x - p0) < 0.15) jamb[0] = true; if (Math.abs(x - p1) < 0.15) jamb[1] = true; }
    const inside = x > p0 + 1.2 && x < p1 - 1.2 && y > 0.2 && y < 4.5 && Math.abs(z) < WALL_SHAPE.run.half - 0.5;
    assert.ok(!inside, `a corner in the open gate's passage at ${[x, y, z].map((v) => v.toFixed(1))}`);
  }
  assert.deepEqual(jamb, [true, true], 'the passage ends at its jambs');
});

test('real towns: gates, corners and walls get their towers, clear of everything', { skip: !A && 'set ARENA2_PATH' }, async () => {
  const { openWorld } = await import('./lib/townModel.mjs');
  const { localAabb } = await import('../src/render/frustum.js');
  const { makeBuildingKey } = await import('../src/talk/talkTopics.js');
  const { townRank, towerStyle } = await import('../src/world/city/towerLaw.js');
  const world = await openWorld(A);
  const modelBox = (id) => { const m = world.modelOf(id); return m?.positions?.length ? localAabb(m.positions) : null; };
  // The capitals, a city with houses against its walls outside (Charing: some gates keep one tower) and a desert city.
  for (const [region, name, pairs] of [['Daggerfall', 'Daggerfall', true], ['Wayrest', 'Wayrest', true], ['Sentinel', 'Sentinel', true], ['Daggerfall', 'Charing', false], ['Sentinel', 'Bubissidata', true]]) {
    const town = world.openTown(region, name), loc = town.layout, rank = townRank({ buildings: town.frames.size }), desert = towerStyle(town.climate) === 'desert';
    const o = { rank, desert, modelBox, keyOf: (b, r) => makeBuildingKey(b.x, b.y, r) };
    const g = groundTowers(loc, o);
    assert.deepEqual(groundTowers({ ...loc, blocks: [...loc.blocks].reverse() }, o), g, `${name}: the same plan in any block order`);
    // The town's pieces and the rest of its ground, measured here on their own.
    const pieces = [], boxes = [], flats = [];
    for (const b of loc.blocks) {
      const origin = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, b.originX, 0, b.originZ, 1];
      for (const [x, z] of blockFlats(b.dfBlock)) flats.push([b.originX + x, b.originZ + z]);
      for (const p of b.layout.models) {
        const M = mul(origin, p.matrix), id = p.modelIdNum;
        if (id === WALL_PIECES.corner || id === WALL_PIECES.run || WALL_PIECES.gate.includes(id)) { pieces.push({ id, M }); continue; }
        const bx = modelBox(id);
        if (!bx) continue;
        const c = [];
        for (const x of [bx[0], bx[3]]) for (const y of [bx[1], bx[4]]) for (const z of [bx[2], bx[5]]) c.push(at(M, x, y, z));
        if (Math.min(...c.map((v) => v[1])) < GROUND_LAW.modelY) boxes.push([Math.min(...c.map((v) => v[0])), Math.min(...c.map((v) => v[2])), Math.max(...c.map((v) => v[0])), Math.max(...c.map((v) => v[2]))]);
      }
    }
    const count = (k) => g.filter((t) => t.kind === k).length;
    assert.equal(count('crown'), pieces.filter((p) => p.id === WALL_PIECES.corner).length, `${name}: a crown on every corner`);
    const gateCount = pieces.filter((p) => WALL_PIECES.gate.includes(p.id)).length;
    if (pairs) assert.equal(count('gateTower'), 2 * gateCount, `${name}: a pair at every gate`);
    else assert.ok(count('gateTower') >= gateCount / 2 && count('gateTower') < 2 * gateCount, `${name}: some gates hemmed in (${count('gateTower')})`);
    assert.ok(count('wallTower') >= 8, `${name}: wall towers (${count('wallTower')})`);
    assert.equal(count('wallWalk'), pieces.filter((p) => p.id === WALL_PIECES.run).length, `${name}: a covered walk (a canvas shade in the desert) on every run`);
    assert.equal(count('clockTower'), desert ? 0 : 1, `${name}: a clock tower in the north, none in the desert`);
    for (const t of g) {
      assert.ok(towerMesh(t)?.positions.length > 0, `${name}: ${t.kind} builds`);
      if (t.kind === 'crown') { assert.equal(t.opts.style, desert ? 'dome' : 'spire'); assert.equal(t.foot, 0); continue; }
      if (t.kind === 'wallWalk') {
        // On its run's walk, its roof's high side (the hoarding) out of the town, every post on the walk.
        const p = pieces.find((q) => q.id === WALL_PIECES.run && Math.hypot(at(q.M, 0, 0, 0)[0] - t.x, at(q.M, 0, 0, 0)[2] - t.z) < 1e-3);
        assert.ok(p, `${name}: a wall walk on a run`);
        assert.ok(Math.abs(t.y - RUN_445.walk) < 1e-6, `${name}: on the walk (${t.y})`);
        const m = towerMesh(t), P = m.positions, mid = [(loc.width * 102.4) / 2, (loc.height * 102.4) / 2];
        let far = 0, near = Infinity;
        for (let i = 0; i < P.length; i += 3) {
          const [lx, lz] = into(p.M, t.x + P[i], t.z + P[i + 2]), out = Math.sign((t.x - mid[0]) * (p.M[8]) + (t.z - mid[1]) * (p.M[10])) * lz;
          far = Math.max(far, out); near = Math.min(near, out);
          assert.ok(Math.abs(lx) <= 12.8 + 1e-3, `${name}: a wall walk past its run (${lx.toFixed(2)})`);
        }
        assert.equal(t.opts.desert, desert);
        // The north's roof out over the outer parapet; the desert's canvas to the middle of the parapet's slope.
        assert.ok(far > (desert ? RUN_445.inner : RUN_445.outer) && near > 0, `${name}: the walk's roof out over the parapet, in over the walk (${near.toFixed(2)}..${far.toFixed(2)})`);
        continue;
      }
      const r = t.foot;
      for (const q of boxes) {
        const gap = Math.hypot(Math.max(q[0] - t.x, 0, t.x - q[2]), Math.max(q[1] - t.z, 0, t.z - q[3]));
        assert.ok(gap >= r + GROUND_LAW.modelClear - 1e-6, `${name}: ${t.kind} at ${t.x.toFixed(1)}, ${t.z.toFixed(1)} is ${gap.toFixed(2)} m from a model`);
      }
      for (const [fx, fz] of flats) assert.ok(Math.hypot(fx - t.x, fz - t.z) >= r + GROUND_LAW.flatClear - 1e-6, `${name}: ${t.kind} on a flat`);
      for (const u of g) if (u !== t && u.foot) assert.ok(Math.hypot(u.x - t.x, u.z - t.z) >= r + u.foot + GROUND_LAW.towerClear - 1e-6, `${name}: towers overlap`);
      if (t.kind === 'clockTower') continue;
      assert.equal(t.opts.desert, desert);
      // Off the wall walk and out of every piece: past a run's walk, past a corner's ring, out of a gate's passage.
      for (const p of pieces) {
        const [lx, lz] = into(p.M, t.x, t.z);
        if (p.id === WALL_PIECES.corner) {
          const R = WALL_SHAPE.corner.ring, gap = Math.hypot(Math.max(R[0] - lx, 0, lx - R[2]), Math.max(R[1] - lz, 0, lz - R[3]));
          assert.ok(gap >= r - 1e-6, `${name}: ${t.kind} cuts a corner tower (${gap.toFixed(2)})`);
        } else if (Math.abs(lx) <= 12.8 + r) {
          const along = Math.max(0, Math.abs(lx) - 12.8), dz = Math.abs(lz) - WALL_SHAPE.run.walk;
          assert.ok(along > 0 || dz >= r - 1e-6, `${name}: ${t.kind} on the walk of a piece (${dz.toFixed(2)} m out)`);
          if (WALL_PIECES.gate.includes(p.id)) {
            const [p0, p1] = WALL_SHAPE.gate.passage;
            assert.ok(lx + r <= p0 - GROUND_LAW.gate.gap + 1e-6 || lx - r >= p1 + GROUND_LAW.gate.gap - 1e-6 || Math.abs(lz) - r > WALL_SHAPE.run.half + 2, `${name}: ${t.kind} before a gate's passage`);
          }
        }
      }
    }
    // A yard on the clock tower's spot sends it elsewhere, or away (Charing has no other square wide enough).
    const clock = g.find((t) => t.kind === 'clockTower');
    if (!clock) continue;
    const cell = { gx: Math.floor(clock.x / NAV_CELL) - 2, gy: Math.floor(clock.z / NAV_CELL) - 2, nx: 5, nz: 5 };
    const moved = groundTowers(loc, { ...o, avoidCells: [cell] }).find((t) => t.kind === 'clockTower');
    assert.ok(!moved || Math.hypot(moved.x - clock.x, moved.z - clock.z) > clock.foot, `${name}: the clock tower leaves a yard (or the town goes without)`);
  }
});
