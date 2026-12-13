// WILD LANDS: finding the way through (src/travel/passSteer.js). Facing a wall, the way is a pass lane's centre line
// within a lane spacing along the wall, ahead; facing a river a traveller cannot cross, the way is the nearest
// crossing that takes them (a cart never a footbridge, nor water deeper than a ford).
import test from 'node:test';
import assert from 'node:assert/strict';
import { passToward, crossesWater, lineBlocked, passSteerTarget, passSteerStop } from '../src/travel/passSteer.js';
import { createTravelSteer, steerDrive, createColliderProbe } from '../src/travel/travelSteer.js';
import { Collider } from '../src/player/collider.js';
import { passLane, CLIFF_DIALS } from '../src/world/cliffForms.js';
import { setRiverSource, indexRivers } from '../src/world/riverField.js';

const { spacing, width } = CLIFF_DIALS.lane;

test('facing a wall: a point on a lane, ahead, within a spacing along the wall', () => {
  setRiverSource(null);
  for (const [gx, gy, hx, hy] of [[38400.5, 25600.5, 0, 1], [38411, 25633, 1, 0], [39000, 26000, -1, 0], [39100.3, 26111, 0, -1], [39250, 26020, 0.6, 0.8]]) {
    const p = passToward(gx, gy, hx, hy, { cart: false });
    assert.equal(p.why, 'lane');
    assert.ok(passLane(p.gx, p.gy, spacing, width) < 0.5, `on a lane: ${passLane(p.gx, p.gy, spacing, width)}`);
    const ahead = (p.gx - gx) * hx + (p.gy - gy) * hy, across = Math.abs((p.gx - gx) * -hy + (p.gy - gy) * hx);
    assert.ok(ahead > 0, 'ahead');
    assert.ok(across <= spacing, `along the wall ${across.toFixed(1)}`);
    assert.deepEqual(passToward(gx, gy, hx, hy, { cart: false }), p, 'the same twice');
  }
});

test('a great river: a rider and a cart are sent to a crossing that takes them', () => {
  const gx0 = 40000, gy0 = 30000;
  const reach = { id: 0, cls: 2, down: -1, pts: Float32Array.from([gx0 - 300, gy0, 24, 50, 54, gx0 + 300, gy0, 24, 50, 54]) };
  const crossings = [
    { gx: gx0 + 40, gy: gy0, dirX: 0, dirY: 1, kind: 'footbridge', span: 35, deck: 66 },
    { gx: gx0 - 120, gy: gy0, dirX: 0, dirY: 1, kind: 'bridge-high', span: 35, deck: 66 },
  ];
  setRiverSource(indexRivers({ reaches: [reach], falls: [], lakes: [], crossings }));
  const rider = passToward(gx0, gy0 - 20, 0, 1, { cart: false }), cart = passToward(gx0, gy0 - 20, 0, 1, { cart: true });
  assert.equal(rider.why, 'crossing');
  assert.ok(Math.abs(rider.gx - (gx0 + 40)) < 1, 'the rider takes the nearer footbridge');
  assert.ok(rider.gy < gy0 - 12, 'its near end');
  assert.equal(cart.why, 'crossing');
  assert.ok(Math.abs(cart.gx - (gx0 - 120)) < 1, 'the cart takes the high bridge');
  // at the near end, the way on is the far end
  const on = passToward(cart.gx, cart.gy, 0, 1, { cart: true });
  assert.ok(on.gy > gy0 + 12, `over to the far end ${on.gy - gy0}`);
  assert.equal(crossesWater({ kind: 'river', cls: 2 }, false), false);
  assert.equal(crossesWater({ kind: 'river', cls: 1 }, false), true, 'a rider swims a river');
  assert.equal(crossesWater({ kind: 'river', cls: 1 }, true), false, 'a cart does not');
  assert.equal(crossesWater({ kind: 'lake', cls: 1 }, false), false);
  assert.ok(lineBlocked(gx0, gy0 - 20, gx0, gy0 + 20, () => 50, { cart: false }), 'the great river blocks the line');
  setRiverSource(null);
});

test('ground steeper than the walk limit blocks a line, gentle ground does not', () => {
  setRiverSource(null);
  const wall = (gx, gy) => (gy > 1000 ? 80 : 20);
  assert.ok(lineBlocked(500, 990, 500, 1010, wall, { cart: false }));
  assert.ok(!lineBlocked(500, 990, 500, 1010, (gx, gy) => gy * 0.5, { cart: false }));
});

/** A cart walked straight at passSteerTarget's target: where it ends, and the most visits to one pass point. */
function walk(from, to, steps = 6000) {
  const steer = { reset() {} }, key = {}, visits = new Map();
  let [gx, gy] = from, last = null;
  for (let k = 0; k < steps && Math.hypot(to[0] - gx, to[1] - gy) >= 3; k++) {
    const t = passSteerTarget(steer, key, gx * 256, (gy - 128) * 256, { x: to[0] * 256, z: (to[1] - 128) * 256 }, true);
    if (steer._pass && steer._pass !== last) { const id = `${steer._pass.gx},${steer._pass.gy}`; visits.set(id, (visits.get(id) ?? 0) + 1); }
    last = steer._pass;
    const dx = t.x / 256 - gx, dy = t.z / 256 + 128 - gy, L = Math.hypot(dx, dy);
    if (L > 0) { const m = Math.min(0.5, L); gx += (dx / L) * m; gy += (dy / L) * m; }
  }
  return { at: [gx, gy], most: Math.max(0, ...visits.values()) };
}

test('a cart crosses a bridge once and goes on, even where the river bends back across its way', () => {
  const gx0 = 40000, gy0 = 30000, pt = (x, y) => [x, y, 24, 50, 54];
  // A U: west to east along gy0, north, then back west along gy0 + 60.
  const reach = { id: 0, cls: 2, down: -1, pts: Float32Array.from([pt(gx0 - 300, gy0), pt(gx0 + 100, gy0), pt(gx0 + 100, gy0 + 60), pt(gx0 - 300, gy0 + 60)].flat()) };
  const crossings = [
    { gx: gx0 - 120, gy: gy0, dirX: 0, dirY: 1, kind: 'bridge-high', span: 35, deck: 66 },
    { gx: gx0 - 200, gy: gy0 + 60, dirX: 0, dirY: 1, kind: 'bridge-high', span: 35, deck: 66 },
  ];
  setRiverSource(indexRivers({ reaches: [reach], falls: [], lakes: [], crossings }));
  const one = walk([gx0 - 120, gy0 - 40], [gx0 - 120, gy0 + 30]);
  assert.ok(Math.hypot(one.at[0] - (gx0 - 120), one.at[1] - (gy0 + 30)) < 3, `arrives past one crossing: ${one.at}`);
  assert.equal(one.most, 1, 'each end of the bridge once');
  const two = walk([gx0 - 120, gy0 - 40], [gx0 - 120, gy0 + 100]);
  assert.ok(Math.hypot(two.at[0] - (gx0 - 120), two.at[1] - (gy0 + 100)) < 3, `arrives past both arms: ${two.at}`);
  assert.equal(two.most, 1, 'the first bridge is not taken back');
  setRiverSource(null);
});

test('passSteerStop skips already-used crossings and lakes do not divert to river bridges', () => {
  const gx0 = 40000, gy0 = 30000;
  const reach = { id: 0, cls: 2, down: -1, pts: Float32Array.from([gx0 - 300, gy0, 24, 50, 54, gx0 + 300, gy0, 24, 50, 54]) };
  const crossings = [
    { gx: gx0, gy: gy0, dirX: 0, dirY: 1, kind: 'bridge-high', span: 35, deck: 66 },
    { gx: gx0 + 80, gy: gy0, dirX: 0, dirY: 1, kind: 'bridge-high', span: 35, deck: 66 },
  ];
  const lx = gx0 + 200, ly = gy0 + 200;
  const lake = { gx: lx, gy: ly, r: 20, level: 54, outline: Float32Array.from([lx - 20, ly - 20, lx + 20, ly - 20, lx + 20, ly + 20, lx - 20, ly + 20]) };
  setRiverSource(indexRivers({ reaches: [reach], falls: [], lakes: [lake], crossings }));
  const steer = { reset() {}, _usedCrossings: new Set([crossings[0]]), _passTries: 0 };
  const kept = passSteerStop(steer, 'blocked', gx0 * 256, (gy0 - 15 - 128) * 256, { x: gx0 * 256, z: (gy0 + 30 - 128) * 256 }, true);
  assert.equal(kept, null);
  assert.equal(steer._pass?.c, crossings[1], 'recovery skips the already-used bridge');
  const lakeSteer = { reset() {} }, lakeKey = {}, to = { x: lx * 256, z: (ly + 40 - 128) * 256 };
  const lakeTarget = passSteerTarget(lakeSteer, lakeKey, lx * 256, (ly - 25 - 128) * 256, to, false);
  assert.equal(lakeTarget, to, 'lake ahead does not divert to a river bridge');
  assert.equal(lakeSteer._pass, null);
  setRiverSource(null);
});

test('steerDrive turns toward a river crossing on frame 1 in both free and pathed travel', () => {
  const gx0 = 40000, gy0 = 30000;
  const reach = { id: 0, cls: 2, down: -1, pts: Float32Array.from([gx0 - 300, gy0, 24, 50, 54, gx0 + 300, gy0, 24, 50, 54]) };
  const crossings = [{ gx: gx0 + 80, gy: gy0, dirX: 0, dirY: 1, kind: 'bridge-high', span: 35, deck: 66 }];
  setRiverSource(indexRivers({ reaches: [reach], falls: [], lakes: [], crossings }));
  const worldX = gx0 * 256, worldZ = (gy0 - 20 - 128) * 256;
  const dest = { x: gx0 * 256, z: (gy0 + 80 - 128) * 256 };
  const rect = { xMin: dest.x - 1024, xMax: dest.x + 1024, zMin: dest.z - 1024, zMax: dest.z + 1024 };
  const frame = { ratio: 40, speed: 6, dt: 1 / 60, scale: 60, asked: 6, cart: false, strafe: false };
  const clearProbe = () => Infinity;

  for (const path of [null, [[worldX, worldZ], [dest.x, dest.z]]]) {
    const steer = createTravelSteer();
    const autopilot = { destinationCentre: dest, destinationWorldRect: rect, steerTarget: dest, path, runYaw: 0 };
    const drive = { yaw: 0, forward: 1 };
    const stop = steerDrive(steer, drive, worldX, worldZ, autopilot, frame, clearProbe);
    assert.equal(stop, null);
    // Crossing lies east (+90 deg); frame 1 must turn east instead of keeping yaw = 0 straight over the river.
    assert.ok(drive.yaw > 45 && drive.yaw < 120, `expected east turn toward bridge, got yaw=${drive.yaw}`);
  }
  setRiverSource(null);
});

test('crossingToward prefers a forward crossing and clears detours if already across the river', () => {
  const gx0 = 40000, gy0 = 30000;
  const reach = { id: 0, cls: 2, down: -1, pts: Float32Array.from([gx0 - 300, gy0, 24, 50, 54, gx0 + 300, gy0, 24, 50, 54]) };
  const back = { gx: gx0, gy: gy0 - 60, dirX: 0, dirY: 1, kind: 'bridge-high', span: 35, deck: 66 };
  const ahead = { gx: gx0 + 60, gy: gy0 + 10, dirX: 0, dirY: 1, kind: 'bridge-high', span: 35, deck: 66 };
  setRiverSource(indexRivers({ reaches: [reach], falls: [], lakes: [], crossings: [back, ahead] }));
  const picked = passToward(gx0, gy0 - 20, 0, 1, { cart: false });
  assert.equal(picked.c, ahead, 'forward crossing beats a closer crossing behind the traveler');

  // A traveler already past the river with clear ground ahead drops the crossing detour instead of turning back.
  const steer = { reset() {} }, key = {};
  const to = { x: gx0 * 256, z: (gy0 + 80 - 128) * 256 };
  passSteerTarget(steer, key, gx0 * 256, (gy0 - 20 - 128) * 256, to, false);
  assert.equal(steer._pass?.why, 'crossing');
  const after = passSteerTarget(steer, key, gx0 * 256, (gy0 + 18 - 128) * 256, to, false);
  assert.equal(after, to, 'clears stale crossing detour once past the river');
  assert.equal(steer._pass, null);
  setRiverSource(null);
});

test('steerDrive refreshes autopilot yaw when a river detour ends in free travel', () => {
  const gx0 = 40000, gy0 = 30000;
  const reach = { id: 0, cls: 2, down: -1, pts: Float32Array.from([gx0 - 300, gy0, 24, 50, 54, gx0 + 300, gy0, 24, 50, 54]) };
  const crossings = [{ gx: gx0 + 80, gy: gy0, dirX: 0, dirY: 1, kind: 'bridge-high', span: 35, deck: 66 }];
  setRiverSource(indexRivers({ reaches: [reach], falls: [], lakes: [], crossings }));
  const dest = { x: gx0 * 256, z: (gy0 + 80 - 128) * 256 };
  const rect = { xMin: dest.x - 1024, xMax: dest.x + 1024, zMin: dest.z - 1024, zMax: dest.z + 1024 };
  const frame = { ratio: 40, speed: 6, dt: 1 / 60, scale: 60, asked: 6, cart: false, strafe: false };
  const steer = createTravelSteer();
  let refreshed = 0;
  const autopilot = {
    destinationCentre: dest, destinationWorldRect: rect, steerTarget: dest, path: null, yaw: 0,
    setNewYaw(wx, wz) { refreshed++; this.yaw = (Math.atan2(dest.x - wx, dest.z - wz) * 180) / Math.PI; },
  };
  const drive = { yaw: 0, forward: 1 };
  // Frame 1 starts the detour to the near end, reaching it moves on to the far end, and reaching that ends the detour.
  steerDrive(steer, drive, gx0 * 256, (gy0 - 20 - 128) * 256, autopilot, frame, () => Infinity);
  assert.equal(refreshed, 0, 'no refresh while detour starts');
  steerDrive(steer, drive, (gx0 + 80) * 256, (gy0 - 19 - 128) * 256, autopilot, frame, () => Infinity);
  assert.equal(refreshed, 0, 'no refresh at near end before crossing');
  steerDrive(steer, drive, (gx0 + 80) * 256, (gy0 + 19 - 128) * 256, autopilot, frame, () => Infinity);
  assert.equal(refreshed, 1, 'autopilot.setNewYaw called on detour exit');
  assert.ok(drive.yaw < -20, `refreshed drive yaw points west toward dest, got ${drive.yaw}`);
  setRiverSource(null);
});

// A deck over a gorge that climbs 9 degrees in 0.17 m risers, with a wall across it at x = 40.
function stairDeck() {
  const pos = [], idx = [];
  const quad = (a, b, c, d) => { const n = pos.length / 3; pos.push(...a, ...b, ...c, ...d); idx.push(n, n + 1, n + 2, n, n + 2, n + 3); };
  const run = 1.1, rise = 0.17, W = 3;
  for (let i = 0; i < 40; i++) {
    const x0 = i * run, x1 = x0 + run, y = (i + 1) * rise;
    quad([x0, y, -W], [x0, y, W], [x1, y, W], [x1, y, -W]);
    quad([x0, y - rise, -W], [x0, y - rise, W], [x0, y, W], [x0, y, -W]);
  }
  quad([40, 0, -W], [40, 40, -W], [40, 40, W], [40, 0, W]);
  quad([0, 0, W], [60, 0, W], [60, 12, W], [0, 12, W]);
  return { pos: new Float32Array(pos), idx: new Uint16Array(idx) };
}

test('feelers climb a deck as the traveller does: a stepped 9 degree rise reads clear, a wall reads a wall', () => {
  const { pos, idx } = stairDeck();
  const collider = new Collider(() => -Infinity);
  collider.addMesh('deck', pos, idx, new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]));
  let feet = [2, 0.17 * 2, 0];
  const probe = createColliderProbe({ collider, feet: () => feet });
  assert.equal(probe(1, 0, 0, 24), Infinity, 'clear deck ahead');
  feet = [20, 0.17 * 19, 0];
  assert.ok(Math.abs(probe(1, 0, 0, 24) - 20) < 0.5, 'the wall at x = 40 is still seen');
  assert.ok(probe(0, 1, 0, 24) < 4, 'the parapet beside the deck is still seen');
});

test('feelers on a structure meet a wall whose top lies under a stride end or at the probe end', () => {
  const W = 3, F = 1, T = 0.3;
  const wallScene = (wx, h) => {
    const pos = [], idx = [];
    const quad = (a, b, c, d) => { const n = pos.length / 3; pos.push(...a, ...b, ...c, ...d); idx.push(n, n + 1, n + 2, n, n + 2, n + 3); };
    quad([-5, F, -W], [-5, F, W], [60, F, W], [60, F, -W]);
    quad([wx, F, -W], [wx, F + h, -W], [wx, F + h, W], [wx, F, W]);
    quad([wx + T, F, -W], [wx + T, F, W], [wx + T, F + h, W], [wx + T, F + h, -W]);
    quad([wx, F + h, -W], [wx, F + h, W], [wx + T, F + h, W], [wx + T, F + h, -W]);
    return { pos: new Float32Array(pos), idx };
  };
  for (const h of [0.6, 1, 1.5, 2, 3]) {
    for (const maxDist of [6, 12, 24]) {
      for (let wx = 2; wx < maxDist; wx += 0.25) {
        const { pos, idx } = wallScene(wx, h);
        const collider = new Collider(() => -Infinity);
        collider.addMesh('s', pos, idx, new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]));
        const probe = createColliderProbe({ collider, feet: () => [0, F, 0] });
        assert.ok(probe(1, 0, 0, maxDist) < maxDist, `a ${h} m wall at x = ${wx} within ${maxDist} m is seen`);
      }
    }
  }
});
