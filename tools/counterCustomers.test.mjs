import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createCounterCustomers, COUNTER_STAND_M } from '../src/trade/counter/counterCustomers.js';
import { patronOf } from '../src/systems/livingWorld/patrons.js';

const resident = (id, o = {}) => ({ id, roll: 'h', guard: false, name: `Res ${id}`, sex: 'male', archive: 385, face: 1, cls: null, ...o });
const townsfolk = [resident('L9.1'), resident('L9.2'), resident('L9.3'), resident('L9.w1', { roll: 'w' }), resident('L9.4', { guard: true })];

/** Customers over a fake sprites that records every placement it is handed. */
function rig(o = {}) {
  const placed = [];
  let cleared = 0;
  const sprites = {
    sync: (list, opts) => placed.push({ list: list.map((m) => ({ ...m, feet: [...m.feet] })), opts }),
    drawBodies: () => {}, batches: () => [], persons: () => [], clear: () => { cleared++; },
  };
  let door = [0, 0, 0], counter = [5, 0, 0];
  const residents = o.residents ?? townsfolk;
  const c = createCounterCustomers({ sprites, residents: () => residents, door: () => door, counter: () => counter, collider: () => null, ...o.deps });
  return {
    c, placed,
    get cleared() { return cleared; },
    set door(v) { door = v; }, set counter(v) { counter = v; },
    run(s) { for (let t = 0; t < s; t += 0.1) c.frame(0.1); c.draw(null, null, null, [0, 1.6, 0], 0.016); return placed.at(-1).list; },
  };
}
const flat = (a, b) => Math.hypot(a[0] - b[0], a[2] - b[2]);

test('a customer walks in from the door and stands 1.2 m in front of the counter, facing it', () => {
  const r = rig();
  r.c.arrive(7, 'commoner');
  const early = r.run(1);
  assert.equal(early.length, 1);
  assert.ok(early[0].moving, 'walking in');
  assert.ok(flat(early[0].feet, [0, 0, 0]) < 2, 'starts at the door');
  assert.equal(r.c.standing(), false);
  const list = r.run(10);
  assert.equal(list.length, 1);
  assert.ok(flat(list[0].feet, [5, 0, 0]) <= 1.3, `within 1.3 m of the counter: ${list[0].feet}`);
  assert.ok(Math.abs(flat(list[0].feet, [5, 0, 0]) - COUNTER_STAND_M) < 1e-6);
  assert.equal(list[0].moving, false);
  assert.ok(Math.abs(list[0].yaw - Math.atan2(5 - list[0].feet[0], 0 - list[0].feet[2])) < 1e-6, 'faces the counter');
  assert.equal(r.c.standing(), true);
  assert.deepEqual(r.placed.at(-1).opts.eye, [0, 1.6, 0]);
  assert.equal(r.placed.at(-1).opts.ground, true);
});

test('the customer is the resident patronOf deals for the seed', () => {
  const r = rig();
  r.c.arrive(8, 'noble');
  const list = r.run(1);
  assert.equal(list[0].res.id, patronOf(8, townsfolk).id);
  assert.equal(list[0].talk, false, 'a customer is no one to talk to in the room');
});

test('on leave the customer walks back to the door and is gone', () => {
  const r = rig();
  r.c.arrive(7, 'commoner');
  r.run(10);
  r.c.leave(true);
  const out = r.run(1);
  assert.equal(out.length, 1);
  assert.ok(out[0].moving, 'walking out');
  assert.equal(r.c.standing(), false);
  assert.deepEqual(r.run(10), []);
  assert.equal(r.c.standing(), false);
});

test('a second arrive in a row replaces the first customer', () => {
  const r = rig();
  r.c.arrive(7, 'commoner');
  r.run(10);
  r.c.arrive(8, 'scholar');
  const list = r.run(0.5);
  assert.equal(list.length, 1);
  assert.equal(list[0].res.id, patronOf(8, townsfolk).id);
  assert.ok(flat(list[0].feet, [0, 0, 0]) < 1.5, 'the new customer comes from the door');
  assert.ok(r.run(10).every((m) => m.res.id === patronOf(8, townsfolk).id));
});

test('with no residents a generic townsperson walks in', () => {
  const r = rig({ residents: [] });
  r.c.arrive(12345, 'commoner');
  const list = r.run(10);
  assert.equal(list.length, 1);
  assert.ok(Number.isFinite(list[0].res.archive) && list[0].res.archive > 0);
  assert.ok(typeof list[0].res.id === 'string' && list[0].res.id.length > 0);
});

test('a customer waits for the room: the walk begins once the door and the counter are known', () => {
  const r = rig();
  r.counter = null;
  r.c.arrive(7, 'commoner');
  assert.deepEqual(r.run(3), []);
  r.counter = [0, 0, 4];
  const list = r.run(10);
  assert.equal(list.length, 1);
  assert.ok(Math.abs(flat(list[0].feet, [0, 0, 4]) - COUNTER_STAND_M) < 1e-6);
});

test('clear takes the customer away at once', () => {
  const r = rig();
  r.c.arrive(7, 'commoner');
  r.run(2);
  r.c.clear();
  assert.ok(r.cleared >= 1);
  assert.equal(r.c.standing(), false);
  assert.deepEqual(r.run(1), []);
});

test('the walk keeps to the floor under it', () => {
  // A collider whose floor is 0.5 m below wherever it is asked.
  const collider = { raycast: (from, dir) => (dir[1] < 0 ? from[1] + 0.5 : Infinity) };
  const r = rig({ deps: { collider: () => collider } });
  r.c.arrive(7, 'commoner');
  const list = r.run(10);
  assert.ok(Math.abs(list[0].feet[1] - -0.5) < 1e-6, `on the floor: ${list[0].feet}`);
});
