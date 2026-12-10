// One Shield effect a spell, the classic first duration step, and prices held to what a spell delivers.
// Also gifts kept as cast and the Shield drain's guards.
import test from 'node:test';
import assert from 'node:assert/strict';
import { applySpell, rollDuration } from '../src/magic/effects.js';
import { calculateCastCost, customEffectCost } from '../src/magic/spellcost.js';
import { buildCustomSpell, validateSpellPurchase, oneShieldText, SPELLBOOK_TEMPLATE_INDEX } from '../src/magic/spellMaker.js';
import { giftEffectWithinSpellmaker } from '../src/magic/allyCast.js';
import { damageShieldPool } from '../src/characters/playerEntity.js';
import { applyPlayerDamage } from '../src/combat/core/playerDoor.js';

const settings = (o) => ({ durationBase: 0, durationMod: 0, durationPerLevel: 1, chanceBase: 0, chanceMod: 0, chancePerLevel: 1,
  magnitudeBaseLow: 0, magnitudeBaseHigh: 0, magnitudeLevelBase: 0, magnitudeLevelHigh: 0, magnitudePerLevel: 1, ...o });
const slot = (type, subType, o) => ({ type, subType, settings: settings(o) });
const caster = (level, skill = 100) => ({ isPlayer: true, level, skills: Array(35).fill(skill), stats: { intelligence: 50, willpower: 50 }, career: {},
  activeEffects: [], health: 100, maxHealth: 100, magicka: 1e6, maxMagicka: 1e6, items: [{ group: 'MiscItems', templateIndex: SPELLBOOK_TEMPLATE_INDEX }] });
const shield = slot(35, 255, { durationBase: 10, magnitudeBaseLow: 100, magnitudeBaseHigh: 100 });

test('a spell\'s second and later Shield effects add nothing and cost nothing', () => {
  const one = buildCustomSpell({ slots: [shield], rangeType: 0, index: -71 });
  const three = buildCustomSpell({ slots: [shield, shield, shield], rangeType: 0, index: -72 });
  const t1 = caster(30), t3 = caster(30);
  applySpell(one, 30, t1, {}, () => 0, { entity: t1 });
  applySpell(three, 30, t3, {}, () => 0, { entity: t3 });
  const pool = (t) => t.activeEffects.filter((a) => a.kind === 'shield').reduce((n, a) => n + a.startingShield, 0);
  assert.equal(pool(t3), pool(t1));
  assert.deepEqual(calculateCastCost(three, caster(30)), calculateCastCost(one, caster(30)));
});

test('the Spellmaker sells a new spell with one Shield effect at most', () => {
  const entity = { ...caster(30), gold: 1e9 };
  const two = validateSpellPurchase({ entity, slots: [shield, shield], goldCost: 1, name: 'Twin' });
  assert.deepEqual([two.ok, two.text], [false, oneShieldText()]);
  const mixed = validateSpellPurchase({ entity, slots: [shield, slot(4, 0, { magnitudeBaseLow: 5, magnitudeBaseHigh: 5 })], goldCost: 1, name: 'Ward and bolt' });
  assert.notEqual(mixed.text, oneShieldText());
});

test('every spell gets at least one per-level duration step, as in classic', () => {
  const e = settings({ type: 52, subType: 255, durationBase: 1, durationMod: 20, durationPerLevel: 10 });
  assert.equal(rollDuration(e, 5), 21);
  assert.equal(rollDuration(e, 25), 41);
  const madeLow = buildCustomSpell({ slots: [slot(52, 255, { durationBase: 1, durationMod: 20, durationPerLevel: 10 })], rangeType: 0, index: -73 });
  const t = caster(5);
  applySpell(madeLow, 5, t, {}, () => 0, { entity: t });
  assert.ok(t.activeEffects.every((a) => !(a.roundsRemaining < 20)), 'a made spell at level 5 lasts the first step');
});

test('Paralyze and Silence never price above a flat spell of the rounds they last', () => {
  for (const [type, sub] of [[0, 255], [19, 255]]) {
    for (const lv of [5, 20, 40]) {
      for (const [base, mod, per] of [[12, 15, 2], [3, 1, 1], [1, 5, 1]]) {
        const e = { type, subType: sub, ...settings({ durationBase: base, durationMod: mod, durationPerLevel: per }) };
        const rounds = Math.min(24, rollDuration(e, lv));
        const flat = { type, subType: sub, ...settings({ durationBase: rounds }) };
        const skill = () => 100;
        assert.ok(customEffectCost(e, skill, lv).castGold <= customEffectCost(flat, skill, lv).castGold + 1e-6, `${type} ${base}+${mod}/${per} at ${lv}`);
      }
    }
  }
});

test('a made spell never gets cheaper when its caster gains a level', () => {
  for (const per of [1, 2, 3, 5, 7]) {
    const spell = buildCustomSpell({ slots: [slot(4, 0, { magnitudeBaseLow: 5, magnitudeBaseHigh: 5, magnitudeLevelBase: 3, magnitudeLevelHigh: 6, magnitudePerLevel: per })], rangeType: 2, element: 0, index: -74 });
    let was = 0;
    for (let lv = 1; lv <= 60; lv++) {
      const gold = calculateCastCost(spell, caster(lv)).gold;
      assert.ok(gold >= was, `per ${per}: level ${lv} costs ${gold}, level ${lv - 1} cost ${was}`);
      was = gold;
    }
  }
});

test('a gifted Regenerate keeps its saved rounds; the 5-round floor is the Spellmaker\'s', () => {
  const regen = { type: 18, subType: 255, ...settings({ durationBase: 2, magnitudeBaseLow: 3, magnitudeBaseHigh: 3 }) };
  assert.equal(giftEffectWithinSpellmaker(regen).durationBase, 2);
  assert.equal(giftEffectWithinSpellmaker({ ...regen, durationBase: 500 }).durationBase < 500, true, 'the top still holds');
});

test('the Shield drain passes zero, negative, and NaN damage through untouched', () => {
  for (const dmg of [0, -5, NaN]) {
    const e = { activeEffects: [{ kind: 'shield', startingShield: 40, shieldRemaining: 40, roundsRemaining: 5 }] };
    const out = damageShieldPool(e, dmg);
    assert.ok(Object.is(out, dmg), `returns ${dmg} as given`);
    assert.equal(e.activeEffects[0].shieldRemaining, 40);
  }
});

test('an enemy blow meets evasion before an invulnerability gate, as on main', () => {
  const order = [];
  const deps = { foeBlow: () => true, gateVetoed: () => { order.push('gate'); return true; }, evaded: () => { order.push('evade'); return false; },
    mods: (_e, d) => d };
  assert.equal(applyPlayerDamage({ isPlayer: true, health: 50 }, 10, { kind: 'blow' }, deps), null);
  assert.deepEqual(order, ['evade', 'gate']);
});

test('a made DoT or Regenerate below its duration step pays for the step it lasts', () => {
  for (const [type, sub, mag] of [[1, 0, 20], [18, 255, 4]]) {
    const stepped = buildCustomSpell({ slots: [slot(type, sub, { durationBase: 5, durationMod: 55, durationPerLevel: 20, magnitudeBaseLow: mag, magnitudeBaseHigh: mag })], rangeType: 2, element: 0, index: -75 });
    const flat = buildCustomSpell({ slots: [slot(type, sub, { durationBase: 60, magnitudeBaseLow: mag, magnitudeBaseHigh: mag })], rangeType: 2, element: 0, index: -76 });
    for (const lv of [1, 10, 19, 20]) {
      assert.equal(rollDuration(stepped.effects[0], lv), 60);
      assert.deepEqual(calculateCastCost(stepped, caster(lv)), calculateCastCost(flat, caster(lv)), `${type},${sub} at level ${lv}`);
    }
  }
});

const shieldOf = (base, plus, per = 1, rounds = {}) => slot(35, 255, { durationBase: 10, magnitudeBaseLow: base, magnitudeBaseHigh: base,
  magnitudeLevelBase: plus, magnitudeLevelHigh: plus, magnitudePerLevel: per, ...rounds });
const madeShield = (s, extra = {}) => buildCustomSpell({ slots: [].concat(s), rangeType: 0, index: -77, ...extra });
const shieldCosts = (s) => [1, 10, 20, 30].map((lv) => [50, 100].map((skill) => calculateCastCost(madeShield(s), caster(lv, skill))));
const sameAtEveryLevel = (at50, at100) => [1, 10, 20, 30].map(() => [at50, at100]);

test('a made Shield pays 3.6 gold a flat point and the delivered rate for per-level points', () => {
  assert.deepEqual(shieldCosts(shieldOf(50, 0)), sameAtEveryLevel({ gold: 185, sp: 28 }, { gold: 185, sp: 5 }));
  assert.deepEqual(shieldCosts(shieldOf(100, 0)), sameAtEveryLevel({ gold: 365, sp: 55 }, { gold: 365, sp: 10 }));
  assert.deepEqual(shieldCosts(shieldOf(200, 0)), sameAtEveryLevel({ gold: 725, sp: 109 }, { gold: 725, sp: 19 }));
  assert.deepEqual(shieldCosts(shieldOf(1, 10)), [
    [{ gold: 155, sp: 24 }, { gold: 155, sp: 5 }],
    [{ gold: 549, sp: 83 }, { gold: 549, sp: 14 }],
    [{ gold: 729, sp: 110 }, { gold: 729, sp: 19 }],
    [{ gold: 1089, sp: 164 }, { gold: 1089, sp: 28 }],
  ]);
  const oneRound = { durationBase: 0 };
  const flatPoint = { type: 35, subType: 255, ...settings({ ...oneRound, magnitudeBaseLow: 1, magnitudeBaseHigh: 1 }) };
  const perLevelPoint = { type: 35, subType: 255, ...settings({ ...oneRound, magnitudeLevelBase: 1, magnitudeLevelHigh: 1 }) };
  const rate = (lv) => customEffectCost(perLevelPoint, () => 100, lv).castGold / lv;
  for (const [lv, gold] of [[1, 6.8 * 60 / 28], [10, 5.4], [15, 3.6], [30, 3.6], [60, 3.6]]) {
    assert.ok(Math.abs(rate(lv) - gold) < 1e-9, `per-level Shield point at level ${lv}`);
  }
  for (let lv = 1; lv <= 60; lv++) {
    assert.ok(Math.abs(customEffectCost(flatPoint, () => 100, lv).castGold - 3.6) < 1e-9, `flat Shield point at level ${lv}`);
    assert.ok(rate(lv) >= 3.6 - 1e-9, `a per-level point at level ${lv} costs no less than a flat one`);
  }
});

test('a made Shield pays for the rounds it lasts at the caster\'s level', () => {
  assert.deepEqual(shieldCosts(shieldOf(100, 0, 1, { durationBase: 10 })), sameAtEveryLevel({ gold: 365, sp: 55 }, { gold: 365, sp: 10 }));
  assert.deepEqual(shieldCosts(shieldOf(100, 0, 1, { durationBase: 60 })), sameAtEveryLevel({ gold: 389, sp: 59 }, { gold: 389, sp: 10 }));
  assert.deepEqual(shieldCosts(shieldOf(100, 0, 1, { durationBase: 1, durationMod: 1, durationPerLevel: 1 })), [
    [{ gold: 363, sp: 55 }, { gold: 363, sp: 10 }],
    [{ gold: 368, sp: 56 }, { gold: 368, sp: 10 }],
    [{ gold: 371, sp: 56 }, { gold: 371, sp: 10 }],
    [{ gold: 375, sp: 57 }, { gold: 375, sp: 10 }],
  ]);
  const noPoints = { magnitudeBaseLow: 0, magnitudeBaseHigh: 0 };
  const flatRound = { type: 35, subType: 255, ...settings({ ...noPoints, durationBase: 1 }) };
  const perLevelRound = { type: 35, subType: 255, ...settings({ ...noPoints, durationBase: 0, durationMod: 1, durationPerLevel: 1 }) };
  const rate = (lv) => customEffectCost(perLevelRound, () => 100, lv).castGold / lv;
  for (const [lv, gold] of [[1, 6.8 * 8 / 28], [10, 0.72], [15, 0.48], [30, 0.48], [60, 0.48]]) {
    assert.ok(Math.abs(rate(lv) - gold) < 1e-9, `per-level Shield round at level ${lv}`);
    assert.ok(Math.abs(customEffectCost(flatRound, () => 100, lv).castGold - 0.48) < 1e-9, `flat Shield round at level ${lv}`);
  }
  const everyFive = shieldOf(100, 0, 1, { durationBase: 1, durationMod: 10, durationPerLevel: 5 });
  assert.deepEqual([1, 4, 5, 9, 10].map((lv) => rollDuration({ type: 35, subType: 255, ...everyFive.settings }, lv)), [11, 11, 11, 11, 21]);
  const golds = [1, 4, 5, 9, 10].map((lv) => calculateCastCost(madeShield(everyFive), caster(lv)).gold);
  assert.deepEqual(golds, [370, 370, 370, 370, 375]);
});

test('a spellbook cap prices a made Shield as a fixed Shield of the capped strength', () => {
  const sp = (s, cap, lv = 30) => calculateCastCost(madeShield(s, cap ? { maxScalingLevel: cap } : {}), caster(lv)).sp;
  assert.deepEqual([null, 20, 10, 1].map((cap) => sp(shieldOf(1, 10), cap)), [28, 19, 10, 5]);
  assert.deepEqual([null, 20, 10, 1].map((cap) => sp(shieldOf(1, 100), cap)), [271, 181, 91, 10]);
  assert.equal(sp(shieldOf(1, 10), 1), sp(shieldOf(11, 0)));
  assert.equal(sp(shieldOf(1, 100), 1), sp(shieldOf(101, 0)));
  assert.equal(sp(shieldOf(1, 10), 20, 10), sp(shieldOf(1, 10), null, 10), 'a cap the caster has not reached takes nothing off');
  assert.equal(calculateCastCost(madeShield(shieldOf(1, 100), { maxScalingLevel: 1 }), caster(30)).gold, 10809);
});

test('a second Shield effect of any size leaves a made Shield\'s price alone', () => {
  const one = madeShield(shieldOf(1, 10));
  const two = madeShield([shieldOf(1, 10), shieldOf(300, 50)]);
  for (const lv of [1, 10, 30]) assert.deepEqual(calculateCastCost(two, caster(lv, 50)), calculateCastCost(one, caster(lv, 50)));
  assert.equal(customEffectCost(two.effects[1], () => 50, 30, { weight: 0 }).castGold, 0);
});

test('a ready-made Shield keeps its level-scaled price', () => {
  const readyMade = { ...madeShield(shieldOf(1, 10)), builtIn: true };
  assert.deepEqual(calculateCastCost(readyMade, caster(30)), { gold: 1162, sp: 30 });
});
