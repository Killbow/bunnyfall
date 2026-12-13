// BUNNYFALL (2026-12-03, deep caverns): rock walls (broken with melee) and reached caverns, in the mine's brain and on
// the wire.
import assert from 'node:assert/strict';
import test from 'node:test';
import { mineLayout } from '../src/net/mine/mineLayout.js';
import { MINE_CAVERN_FROM } from '../src/net/mine/mineResets.js';
import { createMineState, stepMine } from '../src/net/mine/mineBrain.js';
import { mineTraitKOf } from '../src/net/mine/mineTraits.js';
import { ROCK_DAMAGE, rockDamage, ROCK_STAB_COST, ROCK_NOISE, ROCK_SWING_MS } from '../src/net/mine/mineRocks.js';
import { validMineIn, validMineOut, MINE_CAVERN_RELAY_MIN, relaySupportsCaverns, MINE_CAVERN_PLAN, mineWireState } from '../src/net/mine/mineWire.js';

const NOW = 1_800_000_000;
// a cavern whose traits leave the alarm alone (mineTraits.js: Echoing and Orc-held change it)
const plainAlarm = (/** @type {number} */ id) => { const k = mineTraitKOf(id, MINE_CAVERN_FROM); return k.alarm === 1 && k.alarm0 === 0; };
const cavern = () => { for (let id = 101; ; id += 7) { const L = mineLayout(id, MINE_CAVERN_FROM); if (L.rocks.length >= 2 && L.halls.length >= 2 && plainAlarm(id)) return L; } };
const L = cavern();

test('the law\'s numbers', () => {
  assert.deepEqual([...ROCK_DAMAGE], [6, 7, 8, 9, 10, 11, 12, 13, 14, 15]);
  assert.ok(Object.isFrozen(ROCK_DAMAGE));
  assert.equal(rockDamage(0), 6);
  assert.equal(rockDamage(9), 15);
  assert.equal(rockDamage(-3), 6);
  assert.equal(rockDamage(42), 15);
  assert.equal(rockDamage(NaN), 6);
  assert.equal(ROCK_STAB_COST, 0.3);
  assert.equal(ROCK_NOISE, 1);
  assert.equal(ROCK_SWING_MS, 350);
});

test('a new cavern state holds every rock at full hp and nothing reached', () => {
  const st = createMineState(L, NOW);
  assert.deepEqual(st.rocks, L.rocks.map((r) => r.hp));
  assert.deepEqual(st.reached, []);
});

test('a smash wears the rock, the region and the alarm', () => {
  const st = createMineState(L, NOW), rock = L.rocks[0];
  const r = stepMine(st, { op: 'smash', r: 0, m: 4, by: 'a' }, NOW + 1);
  assert.equal(r.error, undefined);
  assert.equal(r.state.rocks[0], rock.hp - rockDamage(4));
  assert.ok(r.state.stab[rock.s] <= 100 - ROCK_STAB_COST + 1e-9 && r.state.stab[rock.s] >= 100 - ROCK_STAB_COST * 1.5 ** 6);
  assert.ok(r.state.alarm[rock.s] === ROCK_NOISE);
  assert.deepEqual(st.rocks, L.rocks.map((q) => q.hp));   // the old state is untouched
});

test('the last smash breaks it once', () => {
  // a plain rock past the first (a Society seal opens another way: tools/mineTiers.test.mjs)
  const R = L.rocks.findIndex((q, i) => i > 0 && !q.seal);
  let st = createMineState(L, NOW), events = [], n = 0;
  while (st.rocks[R] > 0 && n++ < 100) { const r = stepMine(st, { op: 'smash', r: R, m: 9, by: 'a' }, NOW + n); assert.equal(r.error, undefined); st = r.state; events.push(...r.events); }
  assert.equal(st.rocks[R], 0);
  assert.equal(events.filter((e) => e === `rock:${R}`).length, 1);
  assert.equal(stepMine(st, { op: 'smash', r: R, m: 9, by: 'a' }, NOW + 200).error, 'broken');
  assert.equal(stepMine(st, { op: 'smash', r: L.rocks.length, m: 9, by: 'a' }, NOW + 200).error, 'no-rock');
});

test('a dome state refuses smash and reach and does not throw, even one stored without the fields', () => {
  const dome = createMineState(mineLayout(4242, 3), NOW);
  assert.deepEqual(dome.rocks, []);
  const old = { ...dome };
  delete old.rocks; delete old.reached;
  for (const st of [dome, old]) {
    assert.equal(stepMine(st, { op: 'smash', r: 0, m: 0, by: 'a' }, NOW).error, 'no-rock');
    assert.equal(stepMine(st, { op: 'reach', h: 0 }, NOW).error, 'no-hall');
    assert.equal(stepMine(st, { op: 'strike', s: 0, c: 0 }, NOW).error, undefined);
  }
});

test('reach records a hall once', () => {
  const st = createMineState(L, NOW);
  const a = stepMine(st, { op: 'reach', h: 1 }, NOW);
  assert.deepEqual(a.state.reached, [1]);
  assert.deepEqual(a.events, ['hall:1']);
  const b = stepMine(a.state, { op: 'reach', h: 1 }, NOW);
  assert.deepEqual(b.state.reached, [1]);
  assert.deepEqual(b.events, []);
  assert.equal(b.error, undefined);
  const c = stepMine(b.state, { op: 'reach', h: 0 }, NOW);
  assert.deepEqual(c.state.reached, [0, 1]);
  assert.equal(stepMine(st, { op: 'reach', h: L.halls.length }, NOW).error, 'no-hall');
  assert.equal(stepMine(st, { op: 'reach', h: -1 }, NOW).error, 'no-hall');
});

test('a sealed mine refuses both', () => {
  const st = { ...createMineState(L, NOW), sealedUntil: NOW + 10 };
  assert.equal(stepMine(st, { op: 'smash', r: 0, m: 0 }, NOW).error, 'sealed');
  assert.equal(stepMine(st, { op: 'reach', h: 0 }, NOW).error, 'sealed');
});

test('a turnover resets rocks and reached', () => {
  let st = createMineState(L, NOW);
  st = stepMine(st, { op: 'smash', r: 0, m: 9 }, NOW).state;
  st = stepMine(st, { op: 'reach', h: 0 }, NOW).state;
  const r = stepMine(st, { op: 'tick' }, NOW + 8 * 86400);
  assert.deepEqual(r.events, ['reset']);
  const next = mineLayout(L.mineId, r.state.reset);
  assert.deepEqual(r.state.rocks, (next.rocks ?? []).map((q) => q.hp));
  assert.deepEqual(r.state.reached, []);
});

test('the wire takes the new words and refuses out-of-range ones', () => {
  assert.deepEqual(validMineIn({ t: 'mn', k: 'smash', r: 31, m: 9, s: 99 }), { k: 'smash', r: 31, m: 9 });
  assert.deepEqual(validMineIn({ t: 'mn', k: 'reach', h: 29 }), { k: 'reach', h: 29 });
  for (const bad of [{ t: 'mn', k: 'smash', r: 32, m: 0 }, { t: 'mn', k: 'smash', r: 0, m: 10 }, { t: 'mn', k: 'smash', r: 0 }, { t: 'mn', k: 'reach', h: 30 }, { t: 'mn', k: 'reach', h: 1.5 }, { t: 'mn', k: 'reach' }]) assert.equal(validMineIn(bad), null);
  const st = createMineState(L, NOW), wire = (/** @type {any} */ s) => mineWireState(s, NOW * 1000);   // as the relay sends it
  assert.ok(validMineOut({ t: 'mn', k: 'st', st: wire(st) }));
  assert.ok(validMineOut({ t: 'mn', k: 'st', st: wire(stepMine(st, { op: 'reach', h: 0 }, NOW).state), ev: ['hall:0'] }));
  const dome = createMineState(mineLayout(4242, 3), NOW), bare = { ...dome };
  delete bare.rocks; delete bare.reached;
  assert.ok(validMineOut({ t: 'mn', k: 'st', st: dome }));
  assert.ok(validMineOut({ t: 'mn', k: 'st', st: bare }));
  for (const bad of [{ rocks: Array(33).fill(1) }, { rocks: [1001] }, { rocks: [-1] }, { rocks: 'x' }, { reached: [30] }, { reached: Array(31).fill(0) }, { reached: [0.5] }]) assert.equal(validMineOut({ t: 'mn', k: 'st', st: { ...wire(st), ...bad } }), null);
  assert.ok(relaySupportsCaverns(`world${MINE_CAVERN_RELAY_MIN}`) && !relaySupportsCaverns(`world${MINE_CAVERN_RELAY_MIN - 1}`) && !relaySupportsCaverns(null));
});

test('the relay routes smash and reach, one swing per socket each ROCK_SWING_MS', async () => {
  const { MinePart } = await import('../server/src/world/mine.js');
  const { mineRoomKey } = await import('../src/net/mine/mineSites.js');
  // any mine pixel will do: the room's mine is made from its key
  const px = 120, py = 140;
  const store = new Map(), sent = [], fanned = [], meters = new Map(), atts = new Map();
  const room = Object.assign(Object.create(MinePart.prototype), {
    state: { storage: { get: async (k) => store.get(k), put: async (k, v) => { store.set(k, v); }, getAlarm: async () => null, setAlarm: async () => {} } },
    _send: (ws, f) => sent.push(JSON.parse(f)), _junk: () => sent.push('junk'), _spend: () => true,
    _meterOf: (ws) => { let m = meters.get(ws); if (!m) meters.set(ws, m = {}); return m; },
    _attach: (ws) => atts.get(ws) ?? {}, _setAttach: (ws, at) => { atts.set(ws, at); return true; },
    _fanFrames: (frames) => fanned.push(...frames.map((f) => JSON.parse(f))), _all: () => [],
  });
  const a = { id: 'p1', sub: 'acct1', key: mineRoomKey(px, py) };
  // a cavern mine: seed the room with one (the switch may still be off)
  const { mineRoomOf } = await import('../src/net/mine/mineWire.js');
  const id = mineRoomOf(a.key).id, Lc = mineLayout(id, MINE_CAVERN_FROM);
  store.set('mine', createMineState(Lc, Math.floor(Date.now() / 1000)));
  if (!Lc.rocks.length) return;   // a cavern without rocks has nothing to smash
  // each page says hello with the cavern plan it builds first (review I5, tools/mineOldTab.test.mjs)
  for (const [ws, id] of [['ws1', 'p1'], ['ws2', 'p2'], ['ws3', 'p3']]) await room._mnFrameIn(ws, { ...a, id }, { t: 'mn', k: 'hi', r: MINE_CAVERN_FROM, cv: MINE_CAVERN_PLAN });
  await room._mnFrameIn('ws1', a, { t: 'mn', k: 'smash', r: 0, m: 3 });
  assert.equal(fanned.at(-1).st.rocks[0], Lc.rocks[0].hp - rockDamage(3));
  await room._mnFrameIn('ws1', a, { t: 'mn', k: 'smash', r: 0, m: 3 });
  assert.deepEqual(sent.at(-1), { t: 'mn', k: 'no', e: 'slow' });
  await room._mnFrameIn('ws2', { ...a, id: 'p2' }, { t: 'mn', k: 'smash', r: 0, m: 3 });
  assert.equal(fanned.at(-1).st.rocks[0], Lc.rocks[0].hp - 2 * rockDamage(3));
  await room._mnFrameIn('ws1', a, { t: 'mn', k: 'reach', h: 0 });
  assert.deepEqual(fanned.at(-1).st.reached, [0]);
  assert.deepEqual(fanned.at(-1).ev, ['hall:0']);
  await room._mnFrameIn('ws3', { ...a, id: 'p3' }, { t: 'mn', k: 'smash', r: 31, m: 3 });
  assert.deepEqual(sent.at(-1), { t: 'mn', k: 'no', e: 'no-rock' });
});

test('a page sends smash and reach only to a relay that keeps caverns', async () => {
  const { OnlineSession } = await import('../src/net/online.js');
  const { mineRoomKey } = await import('../src/net/mine/mineSites.js');
  const s = new OnlineSession({ url: 'ws://127.0.0.1:1', name: 'a', look: { race: 'Nord', gender: 'male', faceIndex: 0, items: [] }, WebSocketImpl: class { } });
  const out = [], ws = { send: (f) => out.push(JSON.parse(f)) };
  Object.assign(s, { status: 'open', _ws: ws, room: mineRoomKey(120, 140), mnOk: true, cavernOk: false });
  s._welcomed.add(ws);
  assert.equal(s.sendMine('smash', { r: 0, m: 1 }), false);
  assert.equal(s.sendMine('reach', { h: 0 }), false);
  assert.equal(s.sendMine('strike', { s: 0, c: 0 }), true);
  s.cavernOk = true;
  assert.equal(s.sendMine('smash', { r: 0, m: 1 }), true);
  assert.equal(s.sendMine('reach', { h: 0 }), true);
  assert.deepEqual(out.map((f) => f.k), ['strike', 'smash', 'reach']);
});
