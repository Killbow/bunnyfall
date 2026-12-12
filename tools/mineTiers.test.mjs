// Depth tiers (src/net/mine/mineTiers.js): thirds of a cavern's regions, Society seals, the den shaft, tier numbers.
import assert from 'node:assert/strict';
import test from 'node:test';
import { tierOfRegion, mineTierOf, mineDenShaft, sealOpensFor, MINE_TIER_RUNG, MINE_TIER_LAW } from '../src/net/mine/mineTiers.js';
import { cavernLayout, cavernZoneOres } from '../src/net/mine/cavernLayout.js';
import { mineLayout } from '../src/net/mine/mineLayout.js';
import { createMineState, stepMine, MINE_ALARM, MINE_COST } from '../src/net/mine/mineBrain.js';
import { mineTraits } from '../src/net/mine/mineTraits.js';
import { contentOn } from '../src/mods/contentOff.js';

const NOW = 1_800_000_000, CAVERN = 1000;
const layouts = Array.from({ length: 40 }, (_, k) => cavernLayout(101 + k * 37, CAVERN));

test('tiers are thirds of the regions: always all three, at least two Upper regions, the last region Abyss', () => {
  for (const n of [4, 5, 6]) {
    const tiers = Array.from({ length: n }, (_, i) => tierOfRegion(i, n));
    assert.deepEqual([...new Set(tiers)], [0, 1, 2], `${n}: ${tiers}`);
    assert.ok(tiers.filter((t) => t === 0).length >= 2);
    assert.equal(tiers.at(-1), 2);
    assert.deepEqual(tiers, [...tiers].sort((a, b) => a - b));
  }
  assert.equal(mineTierOf(mineLayout(4242, 3), 5), 0);   // a dome is all Upper
});

test('every cavern has a Deep seal, an Abyss seal and the den\'s seal', () => {
  for (const L of layouts) {
    const seals = L.rocks.filter((r) => r.seal);
    assert.equal(seals.filter((r) => r.seal === 1).length, 1, `${L.mineId}`);
    assert.equal(seals.filter((r) => r.seal === 2).length, 2, `${L.mineId}`);
    for (const r of seals) assert.equal(r.side, false);
  }
});

test('the old Society shaft runs from the last Upper hall to the den', () => {
  for (const L of layouts) {
    const sh = mineDenShaft(L);
    assert.ok(sh, `${L.mineId}`);
    assert.ok(L.halls[sh.to].den);
    assert.equal(mineTierOf(L, L.halls[sh.from].s), 0);
    assert.ok(L.halls.every((h, i) => h.den || i <= sh.from || mineTierOf(L, h.s) > 0));
  }
});

test('the Abyss always holds platinum; a rich mine\'s last region holds its rich ore alone', () => {
  for (const L of layouts) {
    const n = L.sections.length;
    for (let i = 0; i < n; i++) if (tierOfRegion(i, n) === 2 && !(i === n - 1 && L.rich)) {
      const ores = cavernZoneOres(L.mineId, L.reset, i, n);
      assert.ok(ores.includes('metal:platinum') || ores.length === 1, `${L.mineId} ${i}: ${ores}`);
    }
  }
});

test('a seal: refused without the rung (worn not at all), opened at once with it, then open for everyone', () => {
  const L = layouts[0], deep = L.rocks.find((r) => r.seal === 1), abyss = L.rocks.find((r) => r.seal === 2);
  const st = createMineState(L, NOW);
  if (contentOn('kitLadder')) {
    const no = stepMine(st, { op: 'smash', r: deep.i, m: 9, by: 'a', mk: 0 }, NOW);
    assert.equal(no.error, 'seal');
    assert.equal(stepMine(st, { op: 'smash', r: abyss.i, m: 9, by: 'a', mk: MINE_TIER_RUNG[2] - 1 }, NOW).error, 'seal');
  }
  const yes = stepMine(st, { op: 'smash', r: deep.i, m: 0, by: 'b', mk: MINE_TIER_RUNG[1] }, NOW);
  assert.equal(yes.error, undefined);
  assert.equal(yes.state.rocks[deep.i], 0);
  assert.deepEqual(yes.events, [`rock:${deep.i}`, `seal:${deep.i}:1`]);
  assert.equal(yes.state.stab[deep.s], 100);   // opening a seal costs no stability and makes no noise
  assert.equal(stepMine(yes.state, { op: 'smash', r: deep.i, m: 9, by: 'c', mk: 0 }, NOW).error, 'broken');
  assert.ok(sealOpensFor(2, 0, false) && !sealOpensFor(1, 0, true) && sealOpensFor(2, 3, true));
});

test('a state saved under an older plan answers for the den\'s seal at full strength', () => {
  const L = layouts[1], st = createMineState(L, NOW), den = L.rocks.length - 1;
  const old = { ...st, rocks: st.rocks.slice(0, den) };
  const r = stepMine(old, { op: 'smash', r: den, m: 0, by: 'b', mk: MINE_TIER_RUNG[2] }, NOW);
  assert.equal(r.error, undefined);
  assert.equal(r.state.rocks.length, L.rocks.length);
  assert.equal(r.state.rocks[den], 0);
});

/** A plain chamber (no weak wall) in tier `t` of a cavern whose traits change no number, and that cavern. */
function chamberIn(/** @type {number} */ t) {
  for (let id = 1; id < 4000; id++) {
    if (JSON.stringify(mineTraits(id, CAVERN)) !== '["motherlode"]') continue;
    const L = cavernLayout(id, CAVERN);
    for (let s = 0; s < L.sections.length; s++) if (tierOfRegion(s, L.sections.length) === t) {
      const c = L.sections[s].chambers.findIndex((ch) => ch.walls.every((w) => !w.weak));
      if (c >= 0) return { L, s, c };
    }
  }
  throw new Error(`no plain chamber in tier ${t}`);
}

test('deeper tiers wear faster, call bigger waves and send more strays', () => {
  for (const t of [0, 1, 2]) {
    const { L, s, c } = chamberIn(t), law = MINE_TIER_LAW[t];
    let st = createMineState(L, NOW), wave = null;
    const first = stepMine(st, { op: 'strike', s, c }, NOW);
    assert.ok(Math.abs((100 - first.state.stab[s]) - MINE_COST.strike * law.wear) < 1e-9, `tier ${t}`);
    for (let i = 0; i < MINE_ALARM.wave && !wave; i++) { const r = stepMine(st, { op: 'strike', s, c }, NOW); st = r.state; wave = r.events.find((e) => e.startsWith('wave:')); }
    assert.equal(Number(wave.split(':')[3]), MINE_ALARM.first + law.wave, `tier ${t}: ${wave}`);
  }
});
