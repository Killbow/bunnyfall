// BUNNYFALL (2026-12-03, cavern boss): Vaskarra's fight in the mine's state (src/net/mine/mineWidowOps.js through
// src/net/mine/mineBrain.js) - woken, stepped and mined by the relay's words, paid once, reset with the mine.
import assert from 'node:assert/strict';
import test from 'node:test';
import { mineLayout } from '../src/net/mine/mineLayout.js';
import { MINE_CAVERN_FROM } from '../src/net/mine/mineResets.js';
import { createMineState, stepMine, MINE_SEAL_S } from '../src/net/mine/mineBrain.js';
import { mineWidowFor } from '../src/net/mine/mineWidowOps.js';
import { WIDOW, WIDOW_PARTS, widowDen } from '../src/net/mine/mineWidowLaw.js';
import { CONTENT } from '../src/mods/contentOff.js';

const NOW = 1_800_000_000, MS = NOW * 1000;
const L = mineLayout(101, MINE_CAVERN_FROM);
const den = /** @type {any} */ (widowDen(L));
const DS = L.den.s, DC = L.den.c;
const at = (/** @type {string} */ by, dx = 3) => ({ by, x: den.c[0] + dx, z: den.c[2] - 2 });

/** A state whose Vaskarra is stuck in the wall, with `present` in the den. */
function stuck(present = [at('A')]) {
  let st = createMineState(L, NOW), ms = MS;
  st = stepMine(st, { op: 'den', by: present[0].by, x: present[0].x, z: present[0].z, ms }, NOW).state;
  for (let i = 0; i < 200 && st.boss?.ph !== 'stuck'; i++) {
    ms = Math.max(ms, /** @type {any} */ (st.boss).u);
    st = stepMine(st, { op: 'widow', ms, present, anyone: true }, Math.floor(ms / 1000)).state;
  }
  assert.equal(st.boss?.ph, 'stuck');
  return st;
}
const mid = (/** @type {any} */ st) => st.boss.a + 100;
const strayPick = () => {
  const slots = createMineState(L, NOW).walls.flatMap((cs, s) => cs.map((_, c) => [s, c]));
  const i = slots.findIndex(([s, c]) => s === DS && c === DC);
  return (i + 0.5) / slots.length;
};

test('a cavern mine carries a sleeping Vaskarra; a dome mine and a switched-off one do not', () => {
  assert.equal(CONTENT.cavernBoss, true);
  const st = createMineState(L, NOW);
  assert.equal(st.boss?.ph, 'sleep');
  assert.deepEqual(st.boss?.hp, WIDOW_PARTS.map((p) => p.hp));
  assert.equal(createMineState(mineLayout(101, 0), NOW).boss, undefined);
  assert.equal(mineWidowFor(L, false), undefined);
  assert.equal(mineWidowFor(mineLayout(101, 0), true), undefined);
  assert.equal(mineWidowFor(L, true)?.ph, 'sleep');
});

test('a state from before her gets her at its next tick', () => {
  const st = createMineState(L, NOW);
  delete st.boss;
  const r = stepMine(st, { op: 'tick' }, NOW + 5);
  assert.equal(r.state.boss?.ph, 'sleep');
  // a dome's tick adds nothing
  assert.equal(stepMine(createMineState(mineLayout(101, 0), NOW), { op: 'tick' }, NOW + 5).state.boss, undefined);
});

test('a player in the den wakes her; the relay\'s beat moves her on', () => {
  let st = createMineState(L, NOW);
  const r = stepMine(st, { op: 'den', by: 'A', x: den.c[0], z: den.c[2], ms: MS }, NOW);
  assert.deepEqual(r.events, ['w:wake']);
  st = r.state;
  assert.equal(st.boss?.ph, 'wake');
  const b = stepMine(st, { op: 'widow', ms: MS + WIDOW.wakeMs, present: [at('A')], anyone: true }, NOW + 3);
  assert.equal(b.state.boss?.ph, 'roam');
  // the same beat gives the same fight (the roll comes from the mine, not the relay's dice)
  assert.deepEqual(stepMine(st, { op: 'widow', ms: MS + WIDOW.wakeMs, present: [at('A')], anyone: true }, NOW + 3).state.boss, b.state.boss);
});

test('mining her costs no stability and makes no noise', () => {
  const st = stuck(), r = stepMine(st, { op: 'bp', by: 'A', p: 0, n: 7, ms: mid(st), present: ['A'] }, NOW + 60);
  assert.equal(r.error, undefined);
  assert.deepEqual(r.state.stab, st.stab);
  assert.deepEqual(r.state.alarm, st.alarm);
  assert.equal(r.state.boss?.hp[0], WIDOW_PARTS[0].hp - 7);
  assert.ok(!r.events.some((e) => e.startsWith('wave:') || e.startsWith('warn:')));
  // her law's refusals come back as the op's
  assert.equal(stepMine(st, { op: 'bp', by: 'A', p: 4, n: 7, ms: mid(st), present: ['A'] }, NOW + 60).error, 'core-shut');
  assert.equal(stepMine(st, { op: 'bp', by: 'A', p: 9, n: 7, ms: mid(st), present: ['A'] }, NOW + 60).error, 'bad');
});

test('no stray is called into the den while she is awake, and no wave', () => {
  const pick = strayPick(), tick = { op: 'tick', present: true, roll: 0, pick };
  const asleep = createMineState(L, NOW);
  assert.ok(stepMine(asleep, tick, NOW + 1).events.some((e) => e.startsWith(`stray:${DS}:${DC}:`)), 'asleep: strays come as before');
  const st = stuck();
  assert.ok(!stepMine(st, tick, NOW + 60).events.some((e) => e.startsWith(`stray:${DS}:${DC}:`)));
  // a strike on one of the den's wall slots, with the alarm about to call a wave there
  const loud = { ...st, alarm: st.alarm?.map((a, s) => (s === DS ? 23.5 : a)) };
  const r = stepMine(loud, { op: 'strike', s: DS, c: DC, by: 'A' }, NOW + 60);
  assert.equal(r.error, undefined);
  assert.ok(!r.events.some((e) => e.startsWith(`wave:${DS}:${DC}:`)), r.events.join());
});

test('a sealed mine refuses her words', () => {
  const st = { ...stuck(), sealedUntil: NOW + 100 };
  for (const op of [{ op: 'den', by: 'A', x: 0, z: 0, ms: MS }, { op: 'bp', by: 'A', p: 0, n: 7, ms: mid(st), present: ['A'] }, { op: 'widow', ms: MS, present: [], anyone: false }]) {
    assert.equal(stepMine(st, op, NOW + 60).error, 'sealed', op.op);
  }
});

test('a collapse ends the fight: the turnover brings her back whole and asleep', () => {
  let st = stuck();
  st = stepMine(st, { op: 'bp', by: 'A', p: 0, n: 7, ms: mid(st), present: ['A'] }, NOW + 60).state;
  const sealed = { ...st, sealedUntil: NOW + MINE_SEAL_S };
  const r = stepMine(sealed, { op: 'tick' }, NOW + MINE_SEAL_S);
  assert.deepEqual(r.events, ['reset']);
  assert.equal(r.state.boss?.ph, 'sleep');
  assert.deepEqual(r.state.boss?.hp, WIDOW_PARTS.map((p) => p.hp));
  assert.deepEqual(r.state.boss?.hit, []);
});

/** A stuck Vaskarra with only `core` hit points left on her core. */
const lastBlow = (/** @type {any} */ st, core = 5, hit = /** @type {string[]} */ ([])) => ({ ...st, boss: { ...st.boss, hp: [0, 0, 0, 0, core], hit } });

test('two miners passing the core at once: one kill, each paid once', () => {
  const st = lastBlow(stuck([at('A'), at('B', -3)]), 5, ['A', 'B']);
  const one = stepMine(st, { op: 'bp', by: 'A', p: 4, n: 7, ms: mid(st), present: ['A', 'B', 'A'] }, NOW + 60);
  assert.deepEqual(one.events.filter((e) => e === 'w:dead'), ['w:dead']);
  assert.deepEqual([...(one.paid ?? [])].sort(), ['A', 'B']);
  const two = stepMine(one.state, { op: 'bp', by: 'B', p: 4, n: 7, ms: mid(st), present: ['A', 'B'] }, NOW + 60);
  assert.equal(two.error, 'dead');
  assert.equal(two.paid, undefined);
});

test('a breaker who left before the kill and a bystander in the den at the kill are both paid', () => {
  const st = lastBlow(stuck([at('B'), at('C', -3)]), 5, ['A']);
  const r = stepMine(st, { op: 'bp', by: 'B', p: 4, n: 7, ms: mid(st), present: ['B', 'C'] }, NOW + 60);
  assert.deepEqual([...(r.paid ?? [])].sort(), ['A', 'B', 'C']);
});

test('after the kill her words are refused and the den stays empty until the reset', () => {
  const st = lastBlow(stuck(), 5, ['A']);
  const dead = stepMine(st, { op: 'bp', by: 'A', p: 4, n: 7, ms: mid(st), present: ['A'] }, NOW + 60).state;
  assert.equal(dead.boss?.ph, 'dead');
  assert.equal(stepMine(dead, { op: 'den', by: 'A', x: den.c[0], z: den.c[2], ms: MS + 1e6 }, NOW + 61).error, 'dead');
  assert.equal(stepMine(dead, { op: 'bp', by: 'A', p: 0, n: 7, ms: MS + 1e6, present: ['A'] }, NOW + 61).error, 'dead');
  const later = stepMine(dead, { op: 'widow', ms: MS + 1e7, present: [at('A')], anyone: true }, NOW + 1e4);
  assert.equal(later.state.boss?.ph, 'dead');
  assert.deepEqual(later.events, []);
  // ten minutes with nobody in the mine does not raise her: only the reset does
  const empty = stepMine(dead, { op: 'widow', ms: MS + 1e7, present: [], anyone: false }, NOW + 1e4);
  assert.equal(empty.state.boss?.ph, 'dead');
});

// BUNNYFALL (2026-12-03, cavern boss, final review): a den word is judged against the den - one from another hall wakes
// nothing - and the switch turned off stops a boss already in a state, which the next tick drops.
test('a den word from outside the den is refused and wakes nothing', () => {
  const st = createMineState(L, NOW);
  for (const [dx, dz] of [[den.r + 3, 0], [0, -(den.r + 3)], [40, 40]]) {
    const r = stepMine(st, { op: 'den', by: 'A', x: den.c[0] + dx, z: den.c[2] + dz, ms: MS }, NOW);
    assert.equal(r.error, 'away');
    assert.equal(r.state.boss?.ph, 'sleep');
  }
  // the den's edge (a player against her wall) still counts
  assert.equal(stepMine(st, { op: 'den', by: 'A', x: den.c[0] + den.r + 0.5, z: den.c[2], ms: MS }, NOW).state.boss?.ph, 'wake');
});

test('switched off, a boss already in the state is stopped, and the next tick drops her', async () => {
  const { widowOp, mineWidowKept } = await import('../src/net/mine/mineWidowOps.js');
  const none = (/** @type {string} */ e) => ({ state: null, events: [], error: e });
  const st = stuck();
  assert.equal(widowOp(st, { op: 'bp', by: 'A', p: 0, n: 7, ms: mid(st), present: ['A'] }, none, false).error, 'no-boss');
  assert.equal(widowOp(st, { op: 'widow', ms: mid(st), present: [], anyone: true }, none, false).error, 'no-boss');
  assert.equal(widowOp(st, { op: 'bp', by: 'A', p: 0, n: 7, ms: mid(st), present: ['A'] }, none, true).error, undefined);
  assert.equal(mineWidowKept(st, L, false), undefined);
  assert.equal(mineWidowKept(st, L, true), st.boss);
  const bare = { ...st };
  delete bare.boss;
  assert.equal(mineWidowKept(bare, L, true)?.ph, 'sleep');
});
