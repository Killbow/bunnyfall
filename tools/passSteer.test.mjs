// WILD LANDS: finding the way through (src/travel/passSteer.js). Facing a wall, the way is a pass lane's centre line
// within a lane spacing along the wall, ahead; facing a river a traveller cannot cross, the way is the nearest
// crossing that takes them (a cart never a footbridge, nor water deeper than a ford).
import test from 'node:test';
import assert from 'node:assert/strict';
import { passToward, crossesWater, lineBlocked } from '../src/travel/passSteer.js';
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
