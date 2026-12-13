// BUNNYFALL (2026-12-12, mine traits batch B): the climate table and its weights, Gassy pockets and their blast,
// Lava-veined vents, an Abandoned dig's rotten shoring, the trait piles, and the page's side of them.
import assert from 'node:assert/strict';
import test from 'node:test';
import { mineClimateOf, mineClimateIds, MINE_CLIMATE_COUNT } from '../src/net/mine/mineClimates.js';
import { mineTraits, mineTraitKOf, MINE_TRAIT_ROLL, mineTraitWeight, mineTraitsClash } from '../src/net/mine/mineTraits.js';
import { MINE_CAVERN_FROM } from '../src/net/mine/mineResets.js';
import { mineLayout } from '../src/net/mine/mineLayout.js';
import { tierOfRegion } from '../src/net/mine/mineTiers.js';
import { mineGasPockets, mineLavaVents, mineTraitPiles, lavaStage, MINE_GAS, MINE_LAVA } from '../src/net/mine/mineHazards.js';
import { createMineState, stepMine, MINE_ROT, MINE_ROT_WOOD } from '../src/net/mine/mineBrain.js';
import { validMineIn, validMineOut, mineWireState, MINE_WIRE_ROT } from '../src/net/mine/mineWire.js';
import { onSpellBurst, spellBurst } from '../src/magic/spellBursts.js';
import { createMineTraitStand } from '../src/systems/mine/mineTraitStand.js';
import { createMineClient, mineKey } from '../src/systems/mine/mineClient.js';

const R = MINE_CAVERN_FROM, NOW = 1_800_000_000;
const withTrait = (/** @type {string} */ id, from = 1, step = 1) => {
  for (let m = from; m < from + 200000 * step; m += step) if (mineTraits(m, R).includes(id)) return m;
  throw new Error(`no ${id} mine`);
};
const desert = mineClimateIds('desert');

test('the climate table knows every mine climate, and its kinds', () => {
  assert.ok(MINE_CLIMATE_COUNT > 4000);
  assert.ok(desert.length > 500 && mineClimateIds('haunted').length > 50);
  for (const id of desert.slice(0, 50)) assert.equal(mineClimateOf(id), 'desert');
  assert.equal(mineClimateOf(-1), null);
});

test('Lava-veined rolls in desert mines alone; the Haunted Woodlands lean to the dead', () => {
  const lava = MINE_TRAIT_ROLL.find((r) => r[0] === 'lavaVeined'), haunted = MINE_TRAIT_ROLL.find((r) => r[0] === 'haunted');
  assert.equal(mineTraitWeight(lava, null), 0);
  assert.equal(mineTraitWeight(lava, 'mountain'), 0);
  assert.ok(mineTraitWeight(lava, 'desert') > 0);
  assert.ok(mineTraitWeight(haunted, 'haunted') > mineTraitWeight(haunted, null));
  for (const id of mineClimateIds('mountain').slice(0, 600)) assert.ok(!mineTraits(id, R).includes('lavaVeined'), `${id}`);
  assert.ok(desert.slice(0, 400).some((id) => mineTraits(id, R).includes('lavaVeined')));
  assert.ok(mineTraitsClash('gassy', 'lavaVeined'));
});

test('a Gassy cavern holds pockets in its Deep and Abyss chambers only, the same every time', () => {
  const id = withTrait('gassy'), L = mineLayout(id, R), P = mineGasPockets(L);
  assert.ok(P.length >= 1);
  assert.deepEqual(mineGasPockets(mineLayout(id, R)), P);
  for (const p of P) {
    assert.ok(tierOfRegion(p.s, L.sections.length) >= 1);
    assert.ok(p.r >= MINE_GAS.rMin && p.r <= MINE_GAS.rMax);
    assert.ok(!(L.den && L.den.s === p.s && L.den.c === p.c));
  }
  assert.deepEqual(mineGasPockets(mineLayout(withTrait('settled'), R)), []);
});

test('a pocket goes up once: stability lost, then spent; a chamber without gas refuses', () => {
  const id = withTrait('gassy'), L = mineLayout(id, R), p = mineGasPockets(L)[0];
  const st = createMineState(L, NOW);
  const a = stepMine(st, { op: 'blast', s: p.s, c: p.c }, NOW + 1);
  assert.equal(a.error, undefined);
  assert.ok(a.events.includes(`blast:${p.s}:${p.c}`));
  assert.ok(a.state.stab[p.s] <= 100 - MINE_GAS.stab + 1e-9);
  assert.equal(stepMine(a.state, { op: 'blast', s: p.s, c: p.c }, NOW + 2).error, 'spent');
  const other = L.sections.flatMap((sec, s) => sec.chambers.map((_, c) => ({ s, c }))).find((q) => !mineGasPockets(L).some((x) => x.s === q.s && x.c === q.c));
  assert.equal(stepMine(st, { op: 'blast', s: other.s, c: other.c }, NOW + 1).error, 'no-gas');
  assert.deepEqual(validMineIn({ t: 'mn', k: 'blast', s: 1, c: 2 }), { k: 'blast', s: 1, c: 2 });
  assert.equal(validMineIn({ t: 'mn', k: 'blast', s: -1, c: 2 }), null);
});

test('a Lava-veined cavern\'s vents stand in its deep halls and surge on the clock', () => {
  const id = desert.find((m) => mineTraits(m, R).includes('lavaVeined')), L = mineLayout(id, R), V = mineLavaVents(L);
  assert.ok(V.length >= MINE_LAVA.perHall);
  for (const v of V) { assert.ok(tierOfRegion(v.s, L.sections.length) >= 1); assert.equal(L.sections[v.s].chambers[v.c].kind, 'hall'); }
  const v = { phase: 0 };
  assert.equal(lavaStage(v, 0), 'tell');
  assert.equal(lavaStage(v, MINE_LAVA.tellMs + 1), 'live');
  assert.equal(lavaStage(v, MINE_LAVA.tellMs + MINE_LAVA.liveMs + 1), 'calm');
  assert.equal(lavaStage(v, MINE_LAVA.periodMs), 'tell');
});

test('an Abandoned dig starts with rotten shoring that gives way under half stability, and costs more when it does', () => {
  let id = 0, L = null;
  for (let m = 1; !L; m++) { if (!mineTraits(m, R).includes('abandoned')) continue; const l = mineLayout(m, R); if (createMineState(l, NOW).props.length) { id = m; L = l; } }
  let st = createMineState(L, NOW);
  const rot = st.props.filter((p) => p.wood === MINE_ROT_WOOD);
  assert.ok(rot.length > 0 && rot.length === st.props.length);
  const s = rot[0].s, c = L.sections[s].chambers.findIndex(() => true);
  // a rotten wall takes a sound plank in its place
  const fix = stepMine(st, { op: 'prop', s: rot[0].s, c: rot[0].c, w: rot[0].w, wood: 'oak', by: 'a' }, NOW + 1);
  assert.equal(fix.error, undefined);
  assert.ok(fix.state.props.some((p) => p.s === rot[0].s && p.c === rot[0].c && p.w === rot[0].w && p.wood === 'oak'));
  let gaveWay = null;
  for (let i = 0; i < 400 && !gaveWay; i++) {
    const r = stepMine(st, { op: 'strike', s, c }, NOW + 2 + i);
    if (r.error) break;
    if (r.events.includes(`rot:${s}`)) gaveWay = r;
    st = r.state;
  }
  assert.ok(gaveWay, 'the rot gave way');
  assert.ok(!gaveWay.state.props.some((p) => p.s === s && p.wood === MINE_ROT_WOOD));
  assert.ok(gaveWay.state.stab[s] < MINE_ROT.under);
  assert.ok(mineTraitKOf(id, R).rot);
  // the page takes a state with rotten shoring and spent pockets
  assert.equal(MINE_WIRE_ROT, MINE_ROT_WOOD);
  const sent = (/** @type {any} */ x) => validMineOut({ t: 'mn', k: 'st', st: mineWireState(x, NOW) });
  assert.ok(sent(createMineState(L, NOW)));
  assert.ok(sent({ ...createMineState(L, NOW), blasts: ['2:1'] }));
  assert.equal(sent({ ...createMineState(L, NOW), blasts: ['x'] }), null);
});

test('an Abandoned dig lays dead miners\' piles; an Orc-held cavern its camp chest in the Deep', () => {
  const ab = mineLayout(withTrait('abandoned'), R), piles = mineTraitPiles(ab);
  assert.equal(piles.filter((p) => p.kind === 'miner').length, 3);
  for (const p of piles) assert.ok(tierOfRegion(p.s, ab.sections.length) <= 1);
  const orc = mineLayout(withTrait('orcHeld'), R), camp = mineTraitPiles(orc).filter((p) => p.kind === 'camp');
  assert.equal(camp.length, 1);
  assert.equal(tierOfRegion(camp[0].s, orc.sections.length), 1);
  assert.equal(camp[0].rolls, 2);
});

test('spell bursts reach their listeners until they stop listening', () => {
  const heard = [];
  const off = onSpellBurst((pos, el) => heard.push([pos, el]));
  spellBurst([1, 2, 3], 0);
  spellBurst([1, 2, 3], undefined);
  off();
  spellBurst([4, 5, 6], 3);
  assert.deepEqual(heard, [[[1, 2, 3], 0]]);
});

/** A page's trait stand over a plan, with a flat floor and its calls recorded. */
function standOver(L, k, extra = {}) {
  const calls = { sent: [], hurt: [], said: [] };
  const ctx = { collider: null, dynamicDraws: [], layRemains: (items, at, icon, key) => { calls.laid = (calls.laid ?? 0) + 1; return { key }; }, rollLootPile: () => [{ group: 'Currency', stackCount: 5 }] };
  const stand = createMineTraitStand({ ctx, layout: L, k, say: (x) => calls.said.push(x), shake: () => {}, send: (kk, f) => { calls.sent.push([kk, f]); return true; }, hurt: (share, dir, kind) => calls.hurt.push([share, kind]), openFlame: () => false, ...extra });
  return { stand, calls };
}

test('the page: fire in a pocket asks once; a blast hurts a player in it and nobody far off', () => {
  const id = withTrait('gassy'), L = mineLayout(id, R), p = mineGasPockets(L)[0], k = mineTraitKOf(id, R);
  const { stand, calls } = standOver(L, k);
  spellBurst(p.at, 1);   // frost does nothing
  spellBurst(p.at, 0);
  spellBurst(p.at, 3);
  assert.deepEqual(calls.sent, [['blast', { s: p.s, c: p.c }]]);
  stand.frame([p.at[0], p.at[1], p.at[2]]);
  assert.equal(calls.said.length, 1);   // the smell
  stand.heard([`blast:${p.s}:${p.c}`]);
  assert.deepEqual(calls.hurt, [[MINE_GAS.hurt, 'gas']]);
  stand.frame([p.at[0] + 200, p.at[1], p.at[2]]);
  stand.heard([`blast:${p.s}:${p.c}`]);
  assert.equal(calls.hurt.length, 1);
  stand.dispose();
  spellBurst(p.at, 0);
  assert.equal(calls.sent.length, 1);
});

test('the page: an open torch carried into a pocket sets it off', () => {
  const id = withTrait('gassy'), L = mineLayout(id, R), p = mineGasPockets(L)[0];
  const { stand, calls } = standOver(L, mineTraitKOf(id, R), { openFlame: () => true });
  stand.frame([p.at[0], p.at[1], p.at[2]]);
  assert.deepEqual(calls.sent, [['blast', { s: p.s, c: p.c }]]);
  stand.dispose();
});

test('the page: a vent burns a player on it once a surge', () => {
  const id = desert.find((m) => mineTraits(m, R).includes('lavaVeined')), L = mineLayout(id, R), v = mineLavaVents(L)[0];
  let t = MINE_LAVA.periodMs * 10 - v.phase + MINE_LAVA.tellMs + 10;
  const { stand, calls } = standOver(L, mineTraitKOf(id, R), { now: () => t });
  stand.frame(v.at.slice());
  stand.frame(v.at.slice());
  assert.deepEqual(calls.hurt, [[MINE_LAVA.hurt, 'lava']]);
  t += MINE_LAVA.liveMs + 100;   // calm
  stand.frame(v.at.slice());
  assert.equal(calls.hurt.length, 1);
  assert.ok(stand.lights(v.at).length >= 1);
  stand.dispose();
});

test('the page: an Abandoned dig\'s piles are laid once per reset', () => {
  const store = new Map();
  globalThis.localStorage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v) };
  try {
    const id = withTrait('abandoned'), L = mineLayout(id, R), k = mineTraitKOf(id, R);
    const a = standOver(L, k);
    assert.equal(a.calls.laid, 3);
    a.stand.dispose();
    const b = standOver(L, k);
    assert.equal(b.calls.laid, undefined);
    b.stand.dispose();
  } finally { delete globalThis.localStorage; }
});

test('the client names rotten shoring and lets a plank replace it', () => {
  const id = withTrait('abandoned'), L = mineLayout(id, R), st = createMineState(L, NOW), rot = st.props[0];
  const client = createMineClient({ layout: L, say: () => {}, send: () => true, planks: (m) => (m === 'plank:oak' ? 1 : 0), spend: async () => true, shake: () => {}, fade: () => {}, closeWindows: () => {}, leave: () => {} });
  client.heard({ k: 'st', st });
  const named = client.name(mineKey('wall', rot.s, rot.c, rot.w));
  assert.equal(named.title, 'Rotten shoring');
  assert.ok(named.subs?.[0]?.includes('Oak'));
});
