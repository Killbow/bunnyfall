// Mine traits (src/net/mine/mineTraits.js): the roll, the relay's numbers, the creatures, the early warning and the pay.
import assert from 'node:assert/strict';
import test from 'node:test';
import { webcrypto } from 'node:crypto';
import {
  mineTraits, mineTraitK, mineTraitKOf, mineTraitQty, mineTraitsClash, MINE_TRAITS, MINE_TRAIT_NONE, MINE_TRAIT_ROLL, MINE_TRAIT_SECOND,
} from '../src/net/mine/mineTraits.js';
import { mineIsRich } from '../src/net/mine/mineDepthOres.js';
import { mineClimateIds } from '../src/net/mine/mineClimates.js';
import { mineLayout } from '../src/net/mine/mineLayout.js';
import { createMineState, stepMine, MINE_ALARM, MINE_COST, MINE_WAVE_MAX } from '../src/net/mine/mineBrain.js';
import { mineFoesOf, MINE_FOE_BANDS, MINE_TRAIT_FOE_BANDS } from '../src/systems/mine/mineFoes.js';
import { createMineClient } from '../src/systems/mine/mineClient.js';
import { MINE_TRAIT_TEXT, mineTraitArrival, mineTraitNames } from '../src/systems/mine/mineTraitText.js';
import { d1Sqlite, seedPlayer } from './lib/d1Sqlite.mjs';
import { mintMineReceipt } from '../src/net/mine/mineReceipt.js';
import { claimMineHaul } from '../server-account/src/mineHaul.js';

const NOW = 1_800_000_000;
const CAVERN = 1000;

/** The first cavern mine (id from 1) whose traits are exactly `want`, in order, with a plain Upper chamber. */
function mineWith(/** @type {string[]} */ want) {
  for (let id = 1; id < 20000; id++) if (JSON.stringify(mineTraits(id, CAVERN)) === JSON.stringify(want) && plainOrNull(mineLayout(id, CAVERN))) return id;
  throw new Error(`no mine with ${want}`);
}

test('every cavern has one or two traits that never clash, the same on every reading; a dome has none', () => {
  let two = 0, n = 0;
  const seen = new Set();
  for (let id = 1; id <= 3000; id++) {
    const t = mineTraits(id, CAVERN);
    assert.deepEqual(mineTraits(id, CAVERN), t);
    assert.ok(t.length === 1 || t.length === 2, `${id}: ${t}`);
    for (const x of t) { assert.ok(MINE_TRAITS[x], x); seen.add(x); }
    if (t.length === 2) { two++; assert.ok(!mineTraitsClash(t[0], t[1]), `${id}: ${t}`); }
    assert.equal(t[0] === 'motherlode', mineIsRich(id, CAVERN));
    assert.deepEqual(mineTraits(id, 3), []);
    n++;
  }
  // BUNNYFALL (2026-12-12, batch B): Lava-veined rolls in desert mines alone
  for (const id of mineClimateIds('desert').slice(0, 400)) for (const x of mineTraits(id, CAVERN)) seen.add(x);
  for (const id of Object.keys(MINE_TRAITS)) assert.ok(seen.has(id), `${id} never rolled`);
  assert.ok(Math.abs(two / n - MINE_TRAIT_SECOND) < 0.05, `a second trait ${two / n}`);
  assert.equal(MINE_TRAIT_ROLL.some(([id]) => id === 'motherlode'), false);
});

test('a turnover rolls the traits again', () => {
  let changed = 0;
  for (let id = 1; id <= 200; id++) if (JSON.stringify(mineTraits(id, CAVERN)) !== JSON.stringify(mineTraits(id, CAVERN + 2))) changed++;
  assert.ok(changed > 100, `${changed} of 200`);
});

test('the traits clash by creature kind, and Settled with Brittle or Echoing', () => {
  assert.ok(mineTraitsClash('infested', 'haunted'));
  assert.ok(mineTraitsClash('orcHeld', 'infested'));
  assert.ok(mineTraitsClash('settled', 'brittle'));
  assert.ok(mineTraitsClash('echoing', 'settled'));
  assert.ok(!mineTraitsClash('brittle', 'echoing'));
  assert.ok(!mineTraitsClash('settled', 'haunted'));
});

test('the numbers together: factors multiply, extra creatures add, and none leaves every number as it was', () => {
  assert.deepEqual(mineTraitK([]), { ...MINE_TRAIT_NONE });
  assert.deepEqual(mineTraitK(['motherlode']), { ...MINE_TRAIT_NONE });
  const k = mineTraitK(['brittle', 'echoing']);
  assert.equal(k.wear, 1.75);
  assert.equal(k.alarm, 1.6);
  assert.equal(k.wave, 1);
  assert.ok(Math.abs(k.yield - 1.25 * 1.2) < 1e-9);
  const h = mineTraitK(['haunted', 'settled']);
  assert.equal(h.foes, 'undead');
  assert.equal(h.ward, true);
});

/** The first chamber of a layout with no weak wall, in the Upper tier (whose numbers add nothing: mineTiers.js). */
function plainOrNull(/** @type {any} */ L) {
  for (let s = 0; s < 2; s++) for (let c = 0; c < L.sections[s].chambers.length; c++) if (L.sections[s].chambers[c].walls.every((/** @type {any} */ w) => !w.weak)) return { s, c };
  return null;
}
function plain(/** @type {any} */ L) { const p = plainOrNull(L); if (!p) throw new Error('no plain chamber'); return p; }

test('the relay: a Brittle mine wears 1.75x a strike, a Settled one 0.6x', () => {
  for (const [trait, k] of [['brittle', 1.75], ['settled', 0.6]]) {
    const L = mineLayout(mineWith([trait]), CAVERN), { s, c } = plain(L);
    const st = createMineState(L, NOW);
    const r = stepMine(st, { op: 'strike', s, c }, NOW);
    assert.ok(Math.abs((100 - r.state.stab[s]) - MINE_COST.strike * k) < 1e-9, `${trait}: ${100 - r.state.stab[s]}`);
  }
});

test('the relay: a plank shores less in a Brittle mine', () => {
  const plainMine = mineLayout(mineWith(['motherlode']), CAVERN), brittle = mineLayout(mineWith(['brittle']), CAVERN);
  const capAfter = (/** @type {any} */ L) => {
    const { s, c } = plain(L);
    return stepMine(createMineState(L, NOW), { op: 'prop', s, c, w: 0, wood: 'oak', by: 'a' }, NOW).state.cap[s];
  };
  assert.ok(Math.abs((capAfter(brittle) - 100) - (capAfter(plainMine) - 100) * 0.75) < 1e-9);
});

test('the relay: an Echoing mine calls a wave sooner and one creature bigger', () => {
  const calm = mineLayout(mineWith(['motherlode']), CAVERN), loud = mineLayout(mineWith(['echoing']), CAVERN);
  const strikesToWave = (/** @type {any} */ L) => {
    const { s, c } = plain(L);
    let st = createMineState(L, NOW);
    for (let i = 1; i < 100; i++) {
      const r = stepMine(st, { op: 'strike', s, c }, NOW);
      st = r.state;
      const w = r.events.find((e) => e.startsWith('wave:'));
      if (w) return { i, n: Number(w.split(':')[3]) };
    }
    throw new Error('no wave');
  };
  const a = strikesToWave(calm), b = strikesToWave(loud);
  assert.equal(a.i, MINE_ALARM.wave);
  assert.equal(b.i, Math.ceil(MINE_ALARM.wave / 1.6));
  assert.equal(b.n, a.n + 1);
  assert.ok(b.n <= MINE_WAVE_MAX);
});

test('the relay: an Orc-held mine starts its alarm at 30% and forgets it at half speed', () => {
  const L = mineLayout(mineWith(['orcHeld']), CAVERN);
  const st = createMineState(L, NOW);
  assert.ok(st.alarm?.every((a) => Math.abs(a - MINE_ALARM.wave * 0.3) < 1e-9));
  const r = stepMine(st, { op: 'tick' }, NOW + 60);
  assert.ok(Math.abs((/** @type {number[]} */ (r.state.alarm))[0] - (MINE_ALARM.wave * 0.3 - MINE_ALARM.forgetPerMin * 0.5)) < 1e-9);
});

test('the relay: in a Haunted mine a lit chamber gets no wave; an unlit one does', () => {
  const L = mineLayout(mineWith(['haunted']), CAVERN), { s, c } = plain(L);
  const run = (/** @type {boolean} */ lit) => {
    let st = createMineState(L, NOW);
    if (lit) st = stepMine(st, { op: 'lamp', s, c }, NOW).state;
    const waves = [];
    for (let i = 0; i < MINE_ALARM.wave; i++) { const r = stepMine(st, { op: 'strike', s, c }, NOW); st = r.state; waves.push(...r.events.filter((e) => e.startsWith('wave:'))); }
    return waves.length;
  };
  assert.equal(run(false), 1);
  assert.equal(run(true), 0);
});

test('the relay: an Infested mine sends strays twice as often', () => {
  const L = mineLayout(mineWith(['infested']), CAVERN);
  const st = createMineState(L, NOW);
  const r = stepMine(st, { op: 'tick', present: true, roll: 0.5, pick: 0 }, NOW + 60);
  assert.ok(r.events.some((e) => e.startsWith('stray:')), r.events.join());
  const calm = createMineState(mineLayout(mineWith(['motherlode']), CAVERN), NOW);
  assert.ok(!stepMine(calm, { op: 'tick', present: true, roll: 0.5, pick: 0 }, NOW + 60).events.some((e) => e.startsWith('stray:')));
});

test('a trait mine stands its own creatures, harder the deeper; others keep the usual bands', () => {
  assert.equal(mineFoesOf(0), MINE_FOE_BANDS[0]);
  assert.equal(mineFoesOf(0, 'undead'), MINE_TRAIT_FOE_BANDS.undead[0]);
  assert.equal(mineFoesOf(5, 'orcs'), MINE_TRAIT_FOE_BANDS.orcs[2]);
  for (const bands of Object.values(MINE_TRAIT_FOE_BANDS)) assert.equal(bands.length, MINE_FOE_BANDS.length);
});

test('an Echoing wave is heard first and comes warnS seconds later; an ordinary wave comes at once', async () => {
  const L = mineLayout(mineWith(['echoing']), CAVERN);
  const make = (/** @type {number} */ warnS) => {
    const said = [], foes = [];
    const client = createMineClient({ layout: L, say: (x) => said.push(x), send: () => true, planks: () => 0, spend: async () => false, shake: () => {}, fade: () => {}, closeWindows: () => {}, leave: () => {}, foes: (...a) => foes.push(a), warnS });
    client.heard({ k: 'st', st: createMineState(L, NOW), ev: ['wave:0:0:3'] });
    return { said, foes };
  };
  const now = make(0);
  assert.equal(now.foes.length, 1);
  const early = make(0.05);
  assert.equal(early.foes.length, 0);
  assert.equal(early.said.length, 1);
  await new Promise((r) => setTimeout(r, 120));
  assert.deepEqual(early.foes, [['wave', 0, 0, 3]]);
});

test('every trait has a name and an arrival line', () => {
  for (const id of Object.keys(MINE_TRAITS)) assert.ok(MINE_TRAIT_TEXT[id]?.name() && MINE_TRAIT_TEXT[id]?.line(), id);
  assert.equal(mineTraitNames(['brittle', 'echoing']), 'Brittle, Echoing');
  assert.equal(mineTraitArrival(['haunted']).length, 1);
});

test('ore by a yield factor: whole units, the fraction by the roll, never below one', () => {
  assert.equal(mineTraitQty(10, 1, 0.5), 10);
  assert.equal(mineTraitQty(10, 1.25, 0.9), 12);
  assert.equal(mineTraitQty(10, 1.25, 0.1), 13);
  assert.equal(mineTraitQty(1, 0.85, 0.99), 1);
  assert.equal(mineTraitQty(0, 1.5, 0), 0);
});

test('a drill haul from a Brittle cavern pays a quarter more ore, and the same XP', async () => {
  const { subtle } = webcrypto, CHAR = 'char-0001';
  const pay = async (/** @type {number} */ mine) => {
    const { db, sqlite } = d1Sqlite();
    seedPlayer(sqlite, 'acct-me-0001', 'Miner');
    const kp = await subtle.generateKey({ name: 'Ed25519' }, true, ['sign', 'verify']);
    const r = await mintMineReceipt({ mine, reset: CAVERN, s: 0, c: 0, k: 0, ore: 'metal:iron', n: 40, by: 'acct-me-0001', seq: 1 }, kp.privateKey, { subtle, nowS: NOW });
    return claimMineHaul({ db, nowS: NOW, subtle }, { id: 'acct-me-0001', handle: 'Miner' }, { PROFESSIONS_OPEN: 'on' }, { receipt: r, character: CHAR }, kp.publicKey);
  };
  const a = await pay(mineWith(['motherlode'])), b = await pay(mineWith(['brittle']));
  assert.equal(a.paid, 40);
  assert.equal(b.paid, 50);
  assert.equal(b.xp, a.xp);
});

test('the relay keeps the numbers for a mine it asks about often', () => {
  const id = mineWith(['brittle']);
  assert.equal(mineTraitKOf(id, CAVERN), mineTraitKOf(id, CAVERN));
  assert.equal(mineTraitKOf(id, CAVERN).wear, 1.75);
});
