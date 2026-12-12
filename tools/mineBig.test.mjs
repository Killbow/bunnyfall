// BUNNYFALL (2026-12-12, something big wakes): deep waves wake it once a reset, its kill and its share, the wire, the
// account service's pay, and the page that stands and steers it.
import assert from 'node:assert/strict';
import test from 'node:test';
import { webcrypto } from 'node:crypto';
import { MINE_BIG, MINE_BIG_TYPES, mineBigType, mineBigPayTier } from '../src/net/mine/mineBig.js';
import { MINE_CAVERN_FROM } from '../src/net/mine/mineResets.js';
import { mineLayout } from '../src/net/mine/mineLayout.js';
import { tierOfRegion } from '../src/net/mine/mineTiers.js';
import { createMineState, stepMine, MINE_ALARM } from '../src/net/mine/mineBrain.js';
import { mineTraitKOf } from '../src/net/mine/mineTraits.js';
import { validMineIn, validMineOut, mineWireState, relaySupportsMineBig } from '../src/net/mine/mineWire.js';
import { mintFindReceipt } from '../src/net/mine/mineFindReceipt.js';
import { MINE_FIND_KINDS, MINE_FIND_PAY } from '../src/net/mine/mineSituations.js';
import { claimMineFind } from '../server-account/src/mineFind.js';
import { createMineBigStand } from '../src/systems/mine/mineBigStand.js';
import { d1Sqlite, seedPlayer } from './lib/d1Sqlite.mjs';

const R = MINE_CAVERN_FROM, NOW = 1_800_000_000, ME = 'acct-me-0001', { subtle } = webcrypto;
// a cavern with Deep and Abyss sections whose traits leave the alarm and the waves alone
const L = (() => { for (let m = 1; ; m++) { const k = mineTraitKOf(m, R); if (k.alarm !== 1 || k.ward) continue; const l = mineLayout(m, R); if (l.sections.length >= 3) return l; } })();
const tierOf = (/** @type {number} */ s) => tierOfRegion(s, L.sections.length);
const sectionAt = (/** @type {number} */ t) => L.sections.findIndex((_, s) => tierOf(s) === t);

/** One wave called in section `s`: its alarm brought to the edge, then a strike. */
function waveIn(/** @type {any} */ st, /** @type {number} */ s, dt = 1) {
  const pre = { ...st, alarm: st.alarm.map((a, i) => (i === s ? MINE_ALARM.wave - 0.5 : a)), stab: st.stab.map(() => 100) };
  return stepMine(pre, { op: 'strike', s, c: 0 }, NOW + dt);
}

test('Upper waves wake nothing; Deep waves count one, the Abyss two; it wakes once, where the last came from', () => {
  let st = createMineState(L, NOW);
  for (let i = 0; i < 10; i++) { const r = waveIn(st, sectionAt(0), i); st = r.state; assert.ok(!r.events.some((e) => e.startsWith('big:'))); }
  assert.equal(st.big, undefined);
  const deep = sectionAt(1);
  for (let i = 1; i < MINE_BIG.wakeAt; i++) { const r = waveIn(st, deep, 20 + i); st = r.state; assert.ok(!r.events.some((e) => e.startsWith('big:')), `woke at ${i}`); }
  const woke = waveIn(st, deep, 40);
  assert.ok(woke.events.includes(`big:${deep}:0:1`));
  assert.deepEqual(woke.state.big, { s: deep, c: 0, t: 1, dead: 0, took: [] });
  assert.ok(!waveIn(woke.state, deep, 41).events.some((e) => e.startsWith('big:')));
  // the Abyss counts double
  let ab = createMineState(L, NOW);
  for (let i = 0; i < MINE_BIG.wakeAt / 2; i++) ab = waveIn(ab, sectionAt(2), i).state;
  assert.equal(ab.big?.t, 2);
});

test('a page saying it is slain marks it once; each account takes one share, at the tier it woke in', () => {
  let st = createMineState(L, NOW);
  assert.equal(stepMine(st, { op: 'big', a: 'slain' }, NOW).error, 'no-big');
  st = { ...st, big: { s: 1, c: 0, t: 2, dead: 0, took: [] } };
  assert.equal(stepMine(st, { op: 'big', a: 'take', by: ME }, NOW).error, 'alive');
  const slain = stepMine(st, { op: 'big', a: 'slain' }, NOW);
  assert.deepEqual(slain.events, ['big:dead']);
  assert.deepEqual(stepMine(slain.state, { op: 'big', a: 'slain' }, NOW).events, []);
  const take = stepMine(slain.state, { op: 'big', a: 'take', by: ME }, NOW);
  assert.deepEqual(take.find, { k: MINE_FIND_KINDS.indexOf('beast'), d: mineBigPayTier(2), by: ME });
  assert.equal(stepMine(take.state, { op: 'big', a: 'take', by: ME }, NOW).error, 'took');
  assert.equal(stepMine(take.state, { op: 'big', a: 'take', by: '' }, NOW).error, 'guest');
  assert.equal(stepMine(take.state, { op: 'tick', present: false }, NOW + 8 * 86400).state.big, undefined);
});

test('what wakes is a big creature of its tier, the same for a mine\'s reset', () => {
  for (const t of [1, 2]) {
    const k = mineBigType(L.mineId, R, t);
    assert.ok(MINE_BIG_TYPES[t].includes(k));
    assert.equal(mineBigType(L.mineId, R, t), k);
  }
  assert.equal(mineBigPayTier(1), 3);
  assert.equal(mineBigPayTier(2), 5);
});

test('the wire carries the big word and its state; the page asks a world304 relay', () => {
  assert.deepEqual(validMineIn({ t: 'mn', k: 'big', a: 'slain' }), { k: 'big', a: 'slain' });
  assert.equal(validMineIn({ t: 'mn', k: 'big', a: 'revive' }), null);
  const st = { ...createMineState(L, NOW), deep: 7, big: { s: 1, c: 0, t: 1, dead: 1, took: [ME] } };
  assert.ok(validMineOut({ t: 'mn', k: 'st', st: mineWireState(st, NOW), ev: ['big:1:0:1', 'big:dead'] }));
  assert.equal(validMineOut({ t: 'mn', k: 'st', st: mineWireState({ ...st, big: { ...st.big, t: 3 } }, NOW) }), null);
  assert.ok(relaySupportsMineBig('world304') && !relaySupportsMineBig('world303'));
});

test('the account service pays a beast share in any cavern, never for a dome', async () => {
  const kp = await subtle.generateKey({ name: 'Ed25519' }, true, ['sign', 'verify']);
  const { db, sqlite } = d1Sqlite();
  seedPlayer(sqlite, ME, 'Miner');
  const ctx = { db, nowS: NOW, subtle }, env = { PROFESSIONS_OPEN: 'on' }, player = { id: ME, handle: 'Miner' }, k = MINE_FIND_KINDS.indexOf('beast');
  const a = await claimMineFind(ctx, player, env, { receipt: await mintFindReceipt({ m: L.mineId, z: R, u: ME, k, d: 5 }, kp.privateKey, { subtle, nowS: NOW }), character: 'char-0001' }, kp.publicKey);
  assert.equal(a.paid, MINE_FIND_PAY.beast.ore);
  assert.equal(a.seals, MINE_FIND_PAY.beast.seals);
  const dome = await claimMineFind(ctx, player, env, { receipt: await mintFindReceipt({ m: L.mineId, z: 3, u: ME, k, d: 5 }, kp.privateKey, { subtle, nowS: NOW }), character: 'char-0001' }, kp.publicKey);
  assert.deepEqual(dome, { error: 'receipt', why: 'kind' });
});

test('the page stands it once with more health, hunts its player, says it is slain once and asks its share once', async () => {
  const sent = [], said = [], spawned = [];
  let tNow = 0;
  const foe = { entity: { maxHealth: 100, health: 100 }, ai: { feet: [0, 0, 0], detected: false, hunted: null, makeHostileToPlayer(_, feet) { this.hunted = feet; } }, dead: false };
  const ctx = { spawnFoeNear: async (type, feet) => { spawned.push([type, feet]); return foe; } };
  const big = createMineBigStand({ ctx, layout: L, say: (x) => said.push(x), shake: () => {}, send: (k, f) => { sent.push({ k, ...f }); return true; }, me: () => ME, now: () => tNow });
  const deep = sectionAt(1);
  big.heard([`big:${deep}:0:1`]);
  big.state({ big: { s: deep, c: 0, t: 1, dead: 0, took: [] } });
  big.state({ big: { s: deep, c: 0, t: 1, dead: 0, took: [] } });
  await new Promise((go) => setTimeout(go, 5));
  assert.equal(spawned.length, 1);
  assert.equal(spawned[0][0], mineBigType(L.mineId, R, 1));
  assert.equal(foe.entity.maxHealth, 100 * MINE_BIG.hpK);
  assert.equal(said.length, 1);   // the wake line, not the "awake" one too
  big.frame([10, 0, 0]);
  assert.equal(foe.ai.detected, true);
  assert.deepEqual(foe.ai.hunted, [10, 0, 0]);
  foe.ai.hunted = null;
  tNow += 100;
  big.frame([12, 0, 0]);
  assert.equal(foe.ai.hunted, null);   // not before MINE_BIG.huntMs
  foe.dead = true; foe.entity.health = 0;
  big.frame([12, 0, 0]);
  big.frame([12, 0, 0]);
  assert.deepEqual(sent, [{ k: 'big', a: 'slain' }]);
  big.heard(['big:dead']);
  big.state({ big: { s: deep, c: 0, t: 1, dead: 1, took: [] } });
  assert.deepEqual(sent.slice(1), [{ k: 'big', a: 'take' }]);
  big.dispose();
});

test('a page that holds no foes stands nothing, and a guest asks no share', async () => {
  const sent = [];
  const big = createMineBigStand({ ctx: { spawnFoeNear: async () => null }, layout: L, say: () => {}, shake: () => {}, send: (k, f) => { sent.push({ k, ...f }); return true; }, me: () => null });
  big.state({ big: { s: 1, c: 0, t: 1, dead: 0, took: [] } });
  await new Promise((go) => setTimeout(go, 5));
  assert.equal(big.foe(), null);
  big.heard(['big:dead']);
  assert.deepEqual(sent, []);
});
