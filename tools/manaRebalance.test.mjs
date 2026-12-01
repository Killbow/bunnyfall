// Unit tests for Tuned Ramping spell costs, uncapped scribe gold, effectiveSpellLevel, schoolPotency, and magic fixes.
// Run with `node --test tools/manaRebalance.test.mjs`.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SPELL_ECONOMY } from '../src/combat/balance/spells.js';
import {
  CAST_COST_FLOOR,
  SPELL_COST_SKILL_REFERENCE,
  castSkillFactor,
  effectiveSpellLevel,
  shapeDirectGold,
  dotRoundFactor,
  regenRoundFactor,
  buffDurationSurcharge,
  scribeGoldFromRefSp,
  pricedAtLevel,
  rawCastCost,
  calculateCastCost,
} from '../src/magic/spellcost.js';
import { schoolPotency, spellPowerMult, registerSpellPowerMod } from '../src/magic/spellPower.js';
import { applySpell, tickActiveEffects, rollDuration } from '../src/magic/effects.js';
import { tryAbsorption, absorbRefund, SPELL_ABSORPTION } from '../src/magic/absorption.js';
import { buildCustomSpell } from '../src/magic/spellMaker.js';
import { SKILLS } from '../src/characters/skills.js';

function makeCaster(level = 30, skill = 100, extra = {}) {
  const skills = Array(35).fill(skill);
  return {
    isPlayer: true,
    level,
    skills,
    career: {},
    activeEffects: [],
    health: 500,
    maxHealth: 500,
    magicka: 450,
    maxMagicka: 450,
    ...extra,
  };
}

const dhSlot = (bLo, bHi, pLo, pHi, per = 1) => ({
  type: 4,
  subType: 0,
  settings: {
    magnitudeBaseLow: bLo,
    magnitudeBaseHigh: bHi,
    magnitudeLevelBase: pLo,
    magnitudeLevelHigh: pHi,
    magnitudePerLevel: per,
  },
});

const dotSlot = (dB, dM, dPer, bLo, bHi, pLo, pHi, mPer = 1) => ({
  type: 1,
  subType: 0,
  settings: {
    durationBase: dB,
    durationMod: dM,
    durationPerLevel: dPer,
    magnitudeBaseLow: bLo,
    magnitudeBaseHigh: bHi,
    magnitudeLevelBase: pLo,
    magnitudeLevelHigh: pHi,
    magnitudePerLevel: mPer,
  },
});

const regenSlot = (dB, dM, dPer, bLo, bHi, pLo, pHi, mPer = 1) => ({
  type: 18,
  subType: 255,
  settings: {
    durationBase: dB,
    durationMod: dM,
    durationPerLevel: dPer,
    magnitudeBaseLow: bLo,
    magnitudeBaseHigh: bHi,
    magnitudeLevelBase: pLo,
    magnitudeLevelHigh: pHi,
    magnitudePerLevel: mPer,
  },
});

const shieldSlot = (dB, dM, dPer, bLo, bHi, pLo, pHi, mPer = 1) => ({
  type: 35,
  subType: 255,
  settings: {
    durationBase: dB,
    durationMod: dM,
    durationPerLevel: dPer,
    magnitudeBaseLow: bLo,
    magnitudeBaseHigh: bHi,
    magnitudeLevelBase: pLo,
    magnitudeLevelHigh: pHi,
    magnitudePerLevel: mPer,
  },
});

test('tuned ramping direct damage, DoT, Regenerate, Shield, and uncapped scribe gold benchmarks', () => {
  assert.equal(SPELL_ECONOMY.LEVEL_PRICE_REF, 30);
  assert.equal(SPELL_COST_SKILL_REFERENCE, 100);
  assert.equal(castSkillFactor(100), 0.025);
  assert.equal(castSkillFactor(160), 0.025);

  const starterLowSkill = calculateCastCost(
    buildCustomSpell({ slots: [dhSlot(5, 5, 5, 5)], rangeType: 2, name: 'starter', index: -1 }),
    makeCaster(1, 60),
    { online: true },
  );
  assert.equal(starterLowSkill.gold, 200);

  const boltTouch = calculateCastCost(
    buildCustomSpell({ slots: [dhSlot(1, 1, 10, 10)], rangeType: 1, name: 'bolt-t', index: -2 }),
    makeCaster(37, 100),
    { online: true },
  );
  assert.deepEqual(boltTouch, { sp: 8, gold: 200 });

  const boltRange = calculateCastCost(
    buildCustomSpell({ slots: [dhSlot(1, 1, 10, 10)], rangeType: 2, name: 'bolt-r', index: -3 }),
    makeCaster(37, 100),
    { online: true },
  );
  assert.deepEqual(boltRange, { sp: 12, gold: 290 });

  const heavyBolt = calculateCastCost(
    buildCustomSpell({ slots: [dhSlot(1, 1, 20, 20)], rangeType: 2, name: 'heavy', index: -4 }),
    makeCaster(30, 100),
    { online: true },
  );
  assert.deepEqual(heavyBolt, { sp: 30, gold: 880 });

  const roomClear = calculateCastCost(
    buildCustomSpell({ slots: [dhSlot(1, 1, 30, 30)], rangeType: 4, name: 'aoe', index: -5 }),
    makeCaster(30, 100),
    { online: true },
  );
  assert.deepEqual(roomClear, { sp: 91, gold: 3800 });

  const nuke1 = calculateCastCost(
    buildCustomSpell({ slots: [dhSlot(1, 1, 100, 100)], rangeType: 4, name: 'nuke1', index: -6 }),
    makeCaster(42, 100),
    { online: true },
  );
  assert.deepEqual(nuke1, { sp: 259, gold: 17400 });

  const nuke3 = calculateCastCost(
    buildCustomSpell({
      slots: [dhSlot(1, 1, 100, 100), dhSlot(1, 1, 100, 100), dhSlot(1, 1, 100, 100)],
      rangeType: 4,
      name: 'nuke3',
      index: -7,
    }),
    makeCaster(42, 100),
    { online: true },
  );
  assert.deepEqual(nuke3, { sp: 416, gold: 33280 });

  const dot30s = calculateCastCost(
    buildCustomSpell({ slots: [dotSlot(6, 0, 1, 1, 1, 10, 10)], rangeType: 2, name: 'dot30', index: -8 }),
    makeCaster(37, 100),
    { online: true },
  );
  assert.deepEqual(dot30s, { sp: 36, gold: 1110 });

  const dot60s = calculateCastCost(
    buildCustomSpell({ slots: [dotSlot(12, 0, 1, 1, 1, 10, 10)], rangeType: 2, name: 'dot60', index: -9 }),
    makeCaster(37, 100),
    { online: true },
  );
  assert.deepEqual(dot60s, { sp: 58, gold: 2060 });

  const dotLongSpell = buildCustomSpell({ slots: [dotSlot(1, 3, 1, 1, 1, 10, 10)], rangeType: 1, name: 'dot112', index: -10 });
  const dotLong = calculateCastCost(dotLongSpell, makeCaster(37, 100), { online: true });
  assert.deepEqual(dotLong, { sp: 167, gold: 9030 });
  assert.equal(rollDuration(dotLongSpell.effects[0], 37), 112);

  const regen30 = calculateCastCost(
    buildCustomSpell({ slots: [regenSlot(6, 0, 1, 10, 10, 3, 3)], rangeType: 0, name: 'reg30', index: -11 }),
    makeCaster(30, 100),
    { online: true },
  );
  assert.deepEqual(regen30, { sp: 13, gold: 320 });

  const regen60 = calculateCastCost(
    buildCustomSpell({ slots: [regenSlot(12, 0, 1, 10, 10, 3, 3)], rangeType: 0, name: 'reg60', index: -12 }),
    makeCaster(30, 100),
    { online: true },
  );
  assert.deepEqual(regen60, { sp: 28, gold: 810 });

  const regen2m = calculateCastCost(
    buildCustomSpell({ slots: [regenSlot(24, 0, 1, 10, 10, 3, 3)], rangeType: 0, name: 'reg2m', index: -13 }),
    makeCaster(30, 100),
    { online: true },
  );
  assert.deepEqual(regen2m, { sp: 84, gold: 3400 });

  const regen5m = calculateCastCost(
    buildCustomSpell({ slots: [regenSlot(1, 2, 1, 1, 2, 9, 10)], rangeType: 0, name: 'reg5m', index: -14 }),
    makeCaster(30, 100),
    { online: true },
  );
  assert.deepEqual(regen5m, { sp: 242, gold: 15700 });

  const regen25h = calculateCastCost(
    buildCustomSpell({ slots: [regenSlot(1, 59, 1, 1, 2, 9, 10)], rangeType: 0, name: 'reg25h', index: -15 }),
    makeCaster(30, 100),
    { online: true },
  );
  assert.deepEqual(regen25h, { sp: 682, gold: 54560 });

  const shield5m = calculateCastCost(
    buildCustomSpell({ slots: [shieldSlot(60, 0, 1, 20, 20, 19, 20)], rangeType: 0, name: 'sh5m', index: -16 }),
    makeCaster(30, 100),
    { online: true },
  );
  assert.deepEqual(shield5m, { sp: 74, gold: 2860 });

  const shield10m = calculateCastCost(
    buildCustomSpell({ slots: [shieldSlot(120, 0, 1, 20, 20, 19, 20)], rangeType: 0, name: 'sh10m', index: -17 }),
    makeCaster(30, 100),
    { online: true },
  );
  assert.deepEqual(shield10m, { sp: 89, gold: 3680 });

  const shield15m = calculateCastCost(
    buildCustomSpell({ slots: [shieldSlot(120, 2, 1, 20, 20, 19, 20)], rangeType: 0, name: 'sh15m', index: -18 }),
    makeCaster(30, 100),
    { online: true },
  );
  assert.deepEqual(shield15m, { sp: 135, gold: 6630 });

  const shield30m = calculateCastCost(
    buildCustomSpell({ slots: [shieldSlot(120, 8, 1, 20, 20, 19, 20)], rangeType: 0, name: 'sh30m', index: -19 }),
    makeCaster(30, 100),
    { online: true },
  );
  assert.deepEqual(shield30m, { sp: 357, gold: 28520 });

  const shield25h = calculateCastCost(
    buildCustomSpell({ slots: [shieldSlot(1, 59, 1, 20, 20, 19, 20)], rangeType: 0, name: 'sh25h', index: -20 }),
    makeCaster(30, 100),
    { online: true },
  );
  assert.deepEqual(shield25h, { sp: 758, gold: 60640 });
});

test('strict monotonicity across 1..10000 magnitude and 1..2000 rounds', () => {
  let prevDirect = 0;
  for (let g = 1; g <= 10000; g += 7) {
    const next = shapeDirectGold(g);
    assert.ok(next > prevDirect);
    prevDirect = next;
  }

  let prevDot = 0, prevRegen = 0, prevBuff = -1;
  for (let r = 1; r <= 2000; r++) {
    const d = dotRoundFactor(r);
    const h = regenRoundFactor(r);
    const b = buffDurationSurcharge(r, 2344);
    assert.ok(d >= prevDot && (r === 1 || d > prevDot));
    assert.ok(h >= prevRegen && (r === 1 || h > prevRegen));
    assert.ok(b >= prevBuff && (r <= 120 ? b === 0 : b > prevBuff));
    prevDot = d;
    prevRegen = h;
    prevBuff = b;
  }

  let prevGold = 0;
  for (let sp = CAST_COST_FLOOR; sp <= 2000; sp++) {
    const g = scribeGoldFromRefSp(sp);
    assert.ok(g >= prevGold);
    prevGold = g;
  }
  assert.ok(scribeGoldFromRefSp(1000) > 50000);
});

test('effectiveSpellLevel caps both MP cost and landed duration and magnitude', () => {
  assert.equal(effectiveSpellLevel(null, 30), 30);
  assert.equal(effectiveSpellLevel({ maxScalingLevel: null }, 30), 30);
  assert.equal(effectiveSpellLevel({ maxScalingLevel: 2 }, 30), 2);
  assert.equal(effectiveSpellLevel({ maxScalingLevel: 40 }, 15), 15);

  const caster = makeCaster(30, 100);
  const shield = buildCustomSpell({ slots: [shieldSlot(1, 59, 1, 20, 20, 20, 20)], rangeType: 0, name: 'cap-sh', index: -20 });
  const uncappedSp = calculateCastCost(shield, caster, { online: true }).sp;
  shield.maxScalingLevel = 2;
  const cappedSp = calculateCastCost(shield, caster, { online: true }).sp;
  const atLv2Sp = calculateCastCost({ ...shield, maxScalingLevel: null }, makeCaster(2, 100), { online: true }).sp;
  assert.equal(cappedSp, atLv2Sp);
  assert.ok(cappedSp < uncappedSp);

  applySpell(shield, 30, caster, {}, () => 0, { entity: caster, cast: { cost: cappedSp, raw: cappedSp } });
  const shEntry = caster.activeEffects.find((a) => a.kind === 'shield');
  assert.ok(shEntry);
  assert.equal(shEntry.roundsRemaining, 118);
  assert.equal(shEntry.startingShield, 60);
});

test('schoolPotency reads curved skillValue so gear bonuses past 100 apply online', () => {
  const unmasteredWithGear = makeCaster(30, 100, {
    _enchantMods: { skillMods: { [SKILLS.Destruction]: 30 } },
  });
  assert.equal(schoolPotency(unmasteredWithGear, { online: false, school: SKILLS.Destruction }), 1);
  assert.equal(schoolPotency(unmasteredWithGear, { online: true, school: SKILLS.Destruction }), 1.3);

  const extreme = makeCaster(45, 200, {
    masterSkills: true,
    masteredSkills: [SKILLS.Destruction],
    _enchantMods: { skillMods: { [SKILLS.Destruction]: 120 } },
  });
  registerSpellPowerMod('test-cap', () => 80);
  try {
    const mult = spellPowerMult(extreme, { isPlayer: false }, { online: true, school: SKILLS.Destruction, eff: 1 });
    assert.ok(mult > 1.5 && mult <= 2.0);
  } finally {
    registerSpellPowerMod('test-cap', null);
  }
});

test('pricedAtLevel leaves renamed stock SPELLS.STD and RRI spells on stock pricing', () => {
  const caster = makeCaster(29, 100);
  const editedStd = {
    index: 51,
    custom: true,
    rangeType: 2,
    element: 4,
    effects: [{
      type: 0, subType: 255,
      durationBase: 1, durationMod: 1, durationPerLevel: 1,
      chanceBase: 4, chanceMod: 4, chancePerLevel: 1,
      magnitudeBaseLow: 0, magnitudeBaseHigh: 0, magnitudeLevelBase: 0, magnitudeLevelHigh: 0, magnitudePerLevel: 1,
    }],
  };
  assert.equal(pricedAtLevel(editedStd, caster), false);
  const rriEdited = { ...editedStd, index: -30001, rri: true };
  assert.equal(pricedAtLevel(rriEdited, caster), false);

  const made = buildCustomSpell({ slots: [dhSlot(1, 1, 10, 10)], rangeType: 2, name: 'made', index: -1 });
  const readyMade = { ...made, index: -47001 };
  const signature = { ...made, index: -46101, path: 'soulbinder' };
  assert.equal(pricedAtLevel(made, caster), true);
  assert.equal(pricedAtLevel(readyMade, caster), true);
  assert.equal(pricedAtLevel(signature, caster), true);
  assert.equal(rawCastCost(editedStd, caster, { online: true }).sp, rawCastCost({ ...editedStd, custom: false }, caster, { online: true }).sp);
});

test('MANA-BUG-01: weaker discounted Continuous Damage does not overwrite stronger DoT', () => {
  const player = makeCaster(30, 100);
  const foe = { isPlayer: false, health: 1000, maxHealth: 1000, career: {}, stats: { willpower: 50 }, activeEffects: [] };
  const strongDot = buildCustomSpell({ slots: [dotSlot(5, 0, 1, 100, 100, 0, 0)], rangeType: 1, name: 'strong', index: -30 });
  const weakCutDot = buildCustomSpell({ slots: [dotSlot(5, 0, 1, 80, 80, 0, 0)], rangeType: 1, name: 'weak', index: -31 });

  applySpell(strongDot, 30, foe, {}, () => 0.99, { entity: player, cast: { cost: 40, raw: 40 } });
  const inc = foe.activeEffects.find((a) => a.kind === 'continuousDamage');
  assert.equal(inc.effect.magnitudeBaseLow, 100);

  applySpell(weakCutDot, 30, foe, {}, () => 0.99, { entity: player, cast: { cost: 15, raw: 30 } });
  assert.equal(inc.effect.magnitudeBaseLow, 100);
  assert.equal(inc.castEff, undefined);
});

test('MANA-BUG-02: SpellAbsorption allows partial headroom fill and rejects only full magicka', () => {
  const boltEffect = dhSlot(40, 40, 0, 0);
  const spell = buildCustomSpell({ slots: [boltEffect], rangeType: 2, element: 0, name: 'enemy-bolt', index: 10 });
  const hybrid = makeCaster(20, 50, {
    magicka: 35,
    maxMagicka: 60,
    career: { spellAbsorptionFlags: SPELL_ABSORPTION.Always },
  });

  const absorbedMid = tryAbsorption(spell.effects[0], 2, hybrid);
  assert.ok(absorbedMid > 0);
  assert.ok(absorbRefund(absorbedMid) <= 25);

  const nearFull = { ...hybrid, magicka: 50, maxMagicka: 60, activeEffects: [] };
  const rNear = applySpell(spell, 20, nearFull, { hurt: () => { throw new Error('should absorb'); } }, () => 0.99, { entity: { isPlayer: false } });
  assert.ok(rNear.absorbed > 0);
  assert.equal(nearFull.magicka, 60);

  const atFull = { ...hybrid, magicka: 60, maxMagicka: 60 };
  assert.equal(tryAbsorption(spell.effects[0], 2, atFull), 0);
});

test('MANA-BUG-03: 3-slot Regenerate ticks at 1.75x matching duplicateWeights', () => {
  const caster = makeCaster(30, 100);
  const slot = regenSlot(4, 0, 1, 40, 40, 0, 0);
  const single = buildCustomSpell({ slots: [slot], rangeType: 0, name: 'reg1', index: -40 });
  const triple = buildCustomSpell({ slots: [slot, slot, slot], rangeType: 0, name: 'reg3', index: -41 });

  let singleHeal = 0;
  const t1 = makeCaster(30, 100);
  applySpell(single, 30, t1, { heal: (n) => { singleHeal += n; } }, () => 0, { entity: caster });
  assert.equal(singleHeal, 40);

  let tripleHealInitial = 0;
  const t3 = makeCaster(30, 100);
  applySpell(triple, 30, t3, { heal: (n) => { tripleHealInitial += n; } }, () => 0, { entity: caster });
  assert.equal(tripleHealInitial, 70);

  let tripleHealTick = 0;
  tickActiveEffects(t3, { heal: (n) => { tripleHealTick += n; } }, () => 0);
  assert.equal(tripleHealTick, 70);

  applySpell(triple, 30, t3, { heal: () => {} }, () => 0, { entity: caster });
  assert.equal(t3.activeEffects.filter((a) => a.kind === 'regenerate').length, 3);
});
