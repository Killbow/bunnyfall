// The haggling crowd at a market stall (src/trade/counter/counterStreet.js): a townsperson walks up the street from 15 to
// 20 m away on the side the counter faces, stands 1.5 m in front of it facing it, and walks back out the way they came.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createCounterStreet, STREET_STAND_M } from '../src/trade/counter/counterStreet.js';

/** A street over a fake sprites that records what it is handed, at a stall standing at `pos` turned by `yaw`. */
function rig({ pos = [100, 4, -40], yaw = 0.7, ground = (x, z) => 4 + 0.01 * x, residents = [] } = {}) {
  const placed = [];
  let cleared = 0;
  const sprites = {
    sync: (list, opts) => placed.push({ list: list.map((m) => ({ ...m, feet: [...m.feet] })), opts }),
    drawBodies: () => {}, batches: () => [], clear: () => { cleared++; },
  };
  const pose = { pos, yaw };
  const s = createCounterStreet({ sprites, stall: () => pose, groundY: ground, residents: () => residents });
  return {
    s, placed, pose,
    get cleared() { return cleared; },
    run(secs) { for (let t = 0; t < secs; t += 0.1) s.update(0.1); s.draw(null, null, null, [0, 1.6, 0], 0.016); return placed.at(-1).list; },
  };
}
const flat = (a, b) => Math.hypot(a[0] - b[0], a[2] - b[2]);
// The counter's front faces local -z (counterStallArt.js), turned by the stall's yaw about y.
const frontOf = ({ pos, yaw }) => [pos[0] - Math.sin(yaw) * STREET_STAND_M, pos[1], pos[2] - Math.cos(yaw) * STREET_STAND_M];

test('a customer walks up and leaves', () => {
  const r = rig();
  const spot = frontOf(r.pose);
  r.s.arrive('commoner', 4242);
  const start = r.run(0);
  assert.equal(start.length, 1, 'one billboard');
  assert.ok(flat(start[0].feet, r.pose.pos) >= 15, `starts at least 15 m away: ${flat(start[0].feet, r.pose.pos)}`);
  assert.ok(flat(start[0].feet, r.pose.pos) <= 21.5, 'and not much further than 20 m');
  // On the street side: in front of the counter, not behind the keeper.
  const fx = -Math.sin(r.pose.yaw), fz = -Math.cos(r.pose.yaw);
  assert.ok((start[0].feet[0] - r.pose.pos[0]) * fx + (start[0].feet[2] - r.pose.pos[2]) * fz > 0, 'on the side the counter faces');
  assert.ok(Math.abs(start[0].feet[1] - (4 + 0.01 * start[0].feet[0])) < 1e-6, 'feet on the ground');
  assert.equal(start[0].moving, true);
  assert.equal(r.placed.at(-1).opts.ground, true);
  const there = r.run(30);
  assert.equal(there.length, 1);
  assert.ok(flat(there[0].feet, spot) < 2, `stands within 2 m of the front spot: ${flat(there[0].feet, spot)}`);
  assert.equal(there[0].moving, false);
  assert.ok(Math.abs(there[0].yaw - Math.atan2(r.pose.pos[0] - there[0].feet[0], r.pose.pos[2] - there[0].feet[2])) < 1e-6, 'faces the stall');
  assert.equal(r.s.standing(), true);
  r.s.leave(true);
  const going = r.run(1);
  assert.equal(going[0].moving, true);
  const out = r.run(30);
  assert.ok(out.length === 0 || flat(out[0].feet, r.pose.pos) >= 15, 'walks back out of 15 m');
  r.s.arrive('noble', 7);
  assert.equal(r.run(2).length, 1);
  r.s.dispose();
  assert.ok(r.cleared >= 1, 'dispose takes the billboards down');
  const n = r.placed.length;
  r.run(1);
  assert.ok(r.placed.slice(n).every((p) => p.list.length === 0), 'nothing is drawn after dispose');
  assert.deepEqual(r.s.batches(), []);
});

test('the walk follows the stall when the scene moves under it', () => {
  const r = rig({ yaw: 0 });
  r.s.arrive('commoner', 11);
  r.run(30);
  // The world's origin moves: the stall is placed somewhere else in the scene, the customer with it.
  r.pose.pos = [r.pose.pos[0] + 500, r.pose.pos[1], r.pose.pos[2] - 300];
  const moved = r.run(0.1);
  assert.ok(flat(moved[0].feet, frontOf(r.pose)) < 2);
});

test('a second customer walks up while the last is still leaving', () => {
  const r = rig();
  r.s.arrive('commoner', 1);
  r.run(30);
  r.s.leave(false);
  r.run(2);
  r.s.arrive('rogue', 2);
  const both = r.run(0.1);
  assert.equal(both.length, 2, 'the leaving one and the new one');
  assert.notEqual(both[0].key, both[1].key);
  r.s.clear();
  const n = r.placed.length;
  r.run(0.1);
  assert.ok(r.placed.slice(n).every((p) => p.list.length === 0), 'clear takes both away at once');
  assert.ok(r.cleared >= 1);
});

test('without a stall to walk to, nobody is drawn', () => {
  const placed = [];
  const s = createCounterStreet({ sprites: { sync: (l) => placed.push([...l]), batches: () => [], clear() {} }, stall: () => null, groundY: () => 0 });
  s.arrive('commoner', 3);
  s.update(0.5);
  s.draw(null, null, null, [0, 0, 0], 0.016);
  assert.ok(placed.every((l) => l.length === 0));
});
