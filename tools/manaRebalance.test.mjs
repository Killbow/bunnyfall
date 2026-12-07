// Unit tests for Rebalance spell pricing, Option B Shield, ExtraSpellPts caps, Method D bounds, and magic fixes.
// Run with `node --test tools/manaRebalance.test.mjs`.
import { test } from 'node:test';
import { shieldGateTakes } from '../src/combat/shieldGate.js';
import assert from 'node:assert/strict';
import { SPELL_ECONOMY } from '../src/combat/balance/spells.js';
import { extraSpellPointsCap } from '../src/combat/balance/items.js';
import {
  CAST_COST_FLOOR,
  SPELL_COST_SKILL_REFERENCE,
  castSkillFactor,
  effectiveSpellLevel,
  scribeGoldFromCastGold,
  scribeGoldFromRefSp,
  pricedAtLevel,
  rawCastCost,
  calculateCastCost,
  registerSpellCostMod,
} from '../src/magic/spellcost.js';
import { schoolPotency, spellPowerMult, registerSpellPowerMod } from '../src/magic/spellPower.js';
import { applySpell, tickActiveEffects, rollDuration, MARKED_PARALYZE_ROUNDS } from '../src/magic/effects.js';
import { tryAbsorption, effectCastingCost, SPELL_ABSORPTION } from '../src/magic/absorption.js';
import {
  buildCustomSpell, validateCustomEffectMethodD, validateCustomSpellMethodD, clampCustomEffectMethodD, spinnerRange,
} from '../src/magic/spellMaker.js';
import { damageSpellShieldPool, damageAbilityShieldPool } from '../src/characters/playerEntity.js';
import { applyPlayerDamage, notePreShieldKeep, noteTailGuard } from '../src/combat/core/playerDoor.js';
import { ENCHANTMENT_TYPES, computeEnchantmentMods } from '../src/magic/enchantments.js';
import { SKILLS } from '../src/characters/skills.js';
import { CAST_LEVEL_MAX, withinSpellmaker } from '../src/net/wire.js';
import { SKY_TAG } from '../src/net/firmament/firmamentLaw.js';
import { FIRM_NODES } from '../src/net/firmament/firmamentTree.js';
import { SpellbookWindow, _setSpellbookArtForTests } from '../src/ui/spellbookWindow.js';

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
    items: [],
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

test('Rebalance direct damage, DoT, Regenerate, Shield, and unified Wizard Fire benchmarks', () => {
  assert.equal(SPELL_ECONOMY.LEVEL_PRICE_REF, 20);
  assert.equal(SPELL_ECONOMY.POST_30_TAPER, 0.35);
  assert.equal(SPELL_ECONOMY.FLAT_POINT_SHARE, 0.50);
  assert.equal(SPELL_ECONOMY.REGEN_DUR_EXP, 0.85);
  assert.equal(SPELL_ECONOMY.REGEN_DELAY_MULT, 8 / 28);
  assert.equal(SPELL_ECONOMY.REGEN_MIN_ROUNDS, 5);
  assert.equal(SPELL_ECONOMY.DOT_DUR_EXP, 0.45);
  assert.equal(SPELL_ECONOMY.DOT_DELAY_MULT, 0.80);
  assert.equal(SPELL_ECONOMY.HARD_CC_MAX_ROUNDS, 24);
  assert.equal(SPELL_ECONOMY.COST_CUT_MOST, 50);
  assert.equal(SPELL_COST_SKILL_REFERENCE, 100);
  assert.equal(castSkillFactor(100), 0.025);
  assert.equal(castSkillFactor(160), 0.025);

  const starterLowSkill = calculateCastCost(
    buildCustomSpell({ slots: [dhSlot(5, 5, 5, 5)], rangeType: 2, name: 'starter', index: -1 }),
    makeCaster(1, 60),
    { online: true },
  );
  assert.deepEqual(starterLowSkill, { sp: 16, gold: 126 });

  const boltTouch = calculateCastCost(
    buildCustomSpell({ slots: [dhSlot(1, 1, 10, 10)], rangeType: 1, name: 'bolt-t', index: -2 }),
    makeCaster(37, 100),
    { online: true },
  );
  assert.deepEqual(boltTouch, { sp: 16, gold: 632 });

  const boltRange = calculateCastCost(
    buildCustomSpell({ slots: [dhSlot(1, 1, 10, 10)], rangeType: 2, name: 'bolt-r', index: -3 }),
    makeCaster(37, 100),
    { online: true },
  );
  assert.deepEqual(boltRange, { sp: 24, gold: 948 });

  const heavyBolt = calculateCastCost(
    buildCustomSpell({ slots: [dhSlot(1, 1, 20, 20)], rangeType: 2, name: 'heavy', index: -4 }),
    makeCaster(30, 100),
    { online: true },
  );
  assert.deepEqual(heavyBolt, { sp: 39, gold: 1527 });

  const roomClear = calculateCastCost(
    buildCustomSpell({ slots: [dhSlot(1, 1, 30, 30)], rangeType: 4, name: 'aoe', index: -5 }),
    makeCaster(30, 100),
    { online: true },
  );
  assert.deepEqual(roomClear, { sp: 96, gold: 3805 });

  const nuke1 = calculateCastCost(
    buildCustomSpell({ slots: [dhSlot(1, 1, 100, 100)], rangeType: 4, name: 'nuke1', index: -6 }),
    makeCaster(42, 100),
    { online: true },
  );
  assert.deepEqual(nuke1, { sp: 442, gold: 17665 });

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
  assert.deepEqual(nuke3, { sp: 773, gold: 30914 });

  const dot30s = calculateCastCost(
    buildCustomSpell({ slots: [dotSlot(6, 0, 1, 1, 1, 10, 10)], rangeType: 2, name: 'dot30', index: -8 }),
    makeCaster(37, 100),
    { online: true },
  );
  assert.deepEqual(dot30s, { sp: 43, gold: 1698 });

  const dot60s = calculateCastCost(
    buildCustomSpell({ slots: [dotSlot(12, 0, 1, 1, 1, 10, 10)], rangeType: 2, name: 'dot60', index: -9 }),
    makeCaster(37, 100),
    { online: true },
  );
  assert.deepEqual(dot60s, { sp: 58, gold: 2319 });

  const dotLongSpell = buildCustomSpell({ slots: [dotSlot(1, 3, 1, 1, 1, 10, 10)], rangeType: 1, name: 'dotLong', index: -10 });
  const dotLong = calculateCastCost(dotLongSpell, makeCaster(37, 100), { online: true });
  assert.deepEqual(dotLong, { sp: 80, gold: 3190 });
  assert.equal(rollDuration(dotLongSpell.effects[0], 37), 60);

  const regen30 = calculateCastCost(
    buildCustomSpell({ slots: [regenSlot(6, 0, 1, 10, 10, 3, 3)], rangeType: 0, name: 'reg30', index: -11 }),
    makeCaster(30, 100),
    { online: true },
  );
  assert.deepEqual(regen30, { sp: 9, gold: 330 });

  const regen60 = calculateCastCost(
    buildCustomSpell({ slots: [regenSlot(12, 0, 1, 10, 10, 3, 3)], rangeType: 0, name: 'reg60', index: -12 }),
    makeCaster(30, 100),
    { online: true },
  );
  assert.deepEqual(regen60, { sp: 15, gold: 594 });

  const regen2m = calculateCastCost(
    buildCustomSpell({ slots: [regenSlot(24, 0, 1, 10, 10, 3, 3)], rangeType: 0, name: 'reg2m', index: -13 }),
    makeCaster(30, 100),
    { online: true },
  );
  assert.deepEqual(regen2m, { sp: 27, gold: 1070 });

  const regen5m = calculateCastCost(
    buildCustomSpell({ slots: [regenSlot(60, 0, 1, 1, 2, 9, 10)], rangeType: 0, name: 'reg5m', index: -14 }),
    makeCaster(30, 100),
    { online: true },
  );
  assert.deepEqual(regen5m, { sp: 115, gold: 4581 });

  // 5-minute 5 + 1/lv Regenerate at Lv 30.
  const regen5mMod = calculateCastCost(
    buildCustomSpell({ slots: [regenSlot(60, 0, 1, 5, 5, 1, 1)], rangeType: 0, name: 'reg5m-mod', index: -21 }),
    makeCaster(30, 100),
    { online: true },
  );
  assert.deepEqual(regen5mMod, { sp: 24, gold: 932 });

  const shield5m = calculateCastCost(
    buildCustomSpell({ slots: [shieldSlot(60, 0, 1, 20, 20, 19, 20)], rangeType: 0, name: 'sh5m', index: -16 }),
    makeCaster(30, 100),
    { online: true },
  );
  assert.deepEqual(shield5m, { sp: 118, gold: 4700 });

  const shield10m = calculateCastCost(
    buildCustomSpell({ slots: [shieldSlot(120, 0, 1, 20, 20, 19, 20)], rangeType: 0, name: 'sh10m', index: -17 }),
    makeCaster(30, 100),
    { online: true },
  );
  assert.deepEqual(shield10m, { sp: 160, gold: 6380 });
  assert.equal(scribeGoldFromRefSp(CAST_COST_FLOOR), 200);
  assert.ok(scribeGoldFromRefSp(0) === 0);
  assert.equal(scribeGoldFromCastGold(200), 200);
});

test('Wizard Fire: stock stays classic uncapped with 4*classic.sp buy gold and proportional cap scaling', () => {
  const wfCustom = buildCustomSpell({ slots: [dotSlot(1, 3, 1, 1, 15, 1, 5)], rangeType: 2, element: 0, name: "Wizard's Fire Custom", index: -50 });
  const wfStock = { ...wfCustom, index: 33, custom: false, name: "Wizard's Fire" };
  for (const [lv, sk, customSp, customGold] of [[12, 65, 107, 949], [30, 100, 44, 1752], [45, 100, 59, 2324]]) {
    const c = makeCaster(lv, sk);
    assert.equal(pricedAtLevel(wfStock, c), true);
    assert.equal(pricedAtLevel(wfCustom, c), true);
    const a = calculateCastCost(wfStock, c, { online: true });
    const b = calculateCastCost(wfCustom, c, { online: true });
    const classic = rawCastCost(wfStock, c, { online: true, classic: true });
    assert.equal(a.sp, classic.sp);
    assert.equal(a.gold, Math.max(CAST_COST_FLOOR, classic.sp) * 4);
    assert.equal(b.sp, customSp);
    assert.equal(b.gold, customGold);
  }
  const cappedStock = calculateCastCost({ ...wfStock, maxScalingLevel: 10 }, makeCaster(30, 100), { online: true });
  assert.ok(cappedStock.sp >= CAST_COST_FLOOR && cappedStock.sp < 16);
  assert.equal(pricedAtLevel({ ...wfStock, minimumCastingCost: true }, makeCaster(30, 100)), false);

  registerSpellCostMod('test-overcap-cut', () => 0.1);
  try {
    const cut = calculateCastCost(wfCustom, makeCaster(30, 100), { online: true });
    assert.equal(cut.sp, 22);
  } finally {
    registerSpellCostMod('test-overcap-cut', null);
  }

  _setSpellbookArtForTests({ base: { w: 259, h: 164 }, buy: { w: 259, h: 164 } });
  const buyer = makeCaster(12, 65);
  const shop = new SpellbookWindow({
    entity: buyer,
    offered: () => [wfStock],
    skills: () => ({ mercantile: 50, personality: 50 }),
    buildingQuality: () => 10,
    classicMinutes: () => 0,
    priceFactor: () => 1.5,
  }, { buyMode: true });
  shop._updatePresentedCost();
  assert.equal(shop.presentedCost, 304);
  assert.ok(shop.tradePrice() > 0);
  const witchShop = new SpellbookWindow({
    entity: buyer,
    offered: () => [wfStock],
    skills: () => ({ mercantile: 50, personality: 50 }),
    buildingQuality: () => 10,
    classicMinutes: () => 12 * 30 * 1440,
    priceFactor: () => 1,
  }, { buyMode: true });
  witchShop._updatePresentedCost();
  assert.ok(witchShop.presentedCost <= 304);
});

test('Zero downrank inversions across Lv 1..60 and strict scribe gold monotonicity', () => {
  const spells = [
    buildCustomSpell({ slots: [dhSlot(10, 20, 10, 20)], rangeType: 2, name: 'dh', index: -60 }),
    buildCustomSpell({ slots: [dotSlot(6, 0, 1, 5, 10, 5, 10)], rangeType: 2, name: 'dot', index: -61 }),
    buildCustomSpell({ slots: [regenSlot(12, 0, 1, 5, 10, 2, 5)], rangeType: 0, name: 'reg', index: -62 }),
    buildCustomSpell({ slots: [shieldSlot(10, 2, 1, 20, 20, 10, 10)], rangeType: 0, name: 'sh', index: -63 }),
  ];
  // Damage, damage over time, and Regenerate pay per delivered point, so their price per point never rises with level.
  for (const sp of spells) {
    let prev = sp.name === 'sh' ? 0 : Infinity;
    for (let lv = 1; lv <= 60; lv++) {
      const spCost = rawCastCost(sp, makeCaster(lv, 100), { online: true }).sp;
      if (sp.name === 'sh') {
        assert.ok(spCost >= prev, `downrank inversion at lv ${lv} for ${sp.name}`);
        prev = spCost;
        continue;
      }
      const e = sp.effects[0];
      const points = (e.magnitudeBaseLow + e.magnitudeBaseHigh) / 2 + ((e.magnitudeLevelBase + e.magnitudeLevelHigh) / 2) * lv;
      assert.ok((spCost - 1) / points <= prev, `price per point rose at lv ${lv} for ${sp.name}`);
      prev = spCost / points;
    }
  }
  let prevGold = 0;
  for (let sp = CAST_COST_FLOOR; sp <= 2000; sp++) {
    const g = scribeGoldFromRefSp(sp);
    assert.ok(g >= prevGold);
    prevGold = g;
  }
});

test('effectiveSpellLevel, 24-rd Hard CC cap, and Lv 1..3 rolled magnitude clamp', () => {
  assert.equal(effectiveSpellLevel(null, 45), 45);
  assert.equal(effectiveSpellLevel({ maxScalingLevel: null }, 45), 45);
  assert.equal(effectiveSpellLevel({ maxScalingLevel: 2 }, 45), 2);
  assert.equal(effectiveSpellLevel({ maxScalingLevel: 80 }, 45), 45);

  const caster = makeCaster(45, 100);
  const shield = buildCustomSpell({ slots: [shieldSlot(1, 59, 1, 20, 20, 20, 20)], rangeType: 0, name: 'cap-sh', index: -20 });
  const uncappedSp = calculateCastCost(shield, caster, { online: true }).sp;
  shield.maxScalingLevel = 1;
  const cappedSp = calculateCastCost(shield, caster, { online: true }).sp;
  assert.ok(cappedSp < uncappedSp);
  const caps = [1, 5, 10, 15, 20, 30].map((cap) => calculateCastCost({ ...shield, maxScalingLevel: cap }, caster, { online: true }).sp);
  // A capped effect never falls below its equivalent flat cost and never rises as the cap drops.
  for (let i = 1; i < caps.length; i++) assert.ok(caps[i] >= caps[i - 1]);

  const lv30 = makeCaster(30, 100);
  applySpell(shield, 30, lv30, {}, () => 0, { entity: lv30, cast: { cost: cappedSp, raw: cappedSp } });
  const shEntry = lv30.activeEffects.find((a) => a.kind === 'shield');
  assert.ok(shEntry);
  assert.equal(shEntry.roundsRemaining, 59);
  assert.equal(shEntry.startingShield, 40);

  // Hard CC (Paralyze 0,255 and Silence 19,255) cap at 24 rounds, while marked enemies keep MARKED_PARALYZE_ROUNDS.
  const para = buildCustomSpell({ slots: [{ type: 0, subType: 255, settings: { durationBase: 60, durationMod: 60, durationPerLevel: 1, chanceBase: 100 } }], rangeType: 2, index: -70 });
  const sil = buildCustomSpell({ slots: [{ type: 19, subType: 255, settings: { durationBase: 60, durationMod: 60, durationPerLevel: 1, chanceBase: 100 } }], rangeType: 2, index: -71 });
  assert.equal(rollDuration(para.effects[0], 45), 24);
  assert.equal(rollDuration(sil.effects[0], 45), 24);
  const plainFoe = { isPlayer: false, activeEffects: [], career: {}, stats: { willpower: 1 } };
  const bossFoe = { isPlayer: false, staffBoss: true, activeEffects: [], career: {}, stats: { willpower: 1 } };
  applySpell(sil, 45, plainFoe, {}, () => 0.99, { entity: caster });
  assert.equal(plainFoe.activeEffects.find((a) => a.kind === 'silenced').roundsRemaining, 23);
  assert.equal(MARKED_PARALYZE_ROUNDS, 2);
  applySpell(para, 45, { ...bossFoe, staffBoss: false, eliteFoe: true }, {}, () => 0.99, { entity: caster });
  // Normal paralyze uses rolled <= 24; marked elite enemy takes min(2, 24) = 2 (1 remaining after round 0).
  const eliteTarget = { isPlayer: false, eliteFoe: true, activeEffects: [], career: {}, stats: { willpower: 1 } };
  applySpell(para, 45, eliteTarget, {}, () => 0.99, { entity: caster });
  assert.equal(eliteTarget.activeEffects.find((a) => a.kind === 'paralyze').roundsRemaining, 1);

  // Lv 1..3 rolled magnitude clamp caps custom 500-base burst/shield to 100 + 100*L before save/weighing.
  const maxBurst = buildCustomSpell({ slots: [dhSlot(500, 500, 0, 0)], rangeType: 1, element: 4, index: -72 });
  let dealtLv1 = 0;
  applySpell(maxBurst, 1, { isPlayer: false, activeEffects: [], career: {}, stats: { willpower: 10 } }, { hurt: (n) => { dealtLv1 = n; } }, () => 0.99, { entity: makeCaster(1, 50) });
  assert.equal(dealtLv1, 200);
  let dealtLv3 = 0;
  applySpell(maxBurst, 3, { isPlayer: false, activeEffects: [], career: {}, stats: { willpower: 10 } }, { hurt: (n) => { dealtLv3 = n; } }, () => 0.99, { entity: makeCaster(3, 50) });
  assert.equal(dealtLv3, 400);
});

test('schoolPotency reads the trained skill, so gear bonuses past 100 add no potency', () => {
  const unmasteredWithGear = makeCaster(30, 100, {
    _enchantMods: { skillMods: { [SKILLS.Destruction]: 30 } },
  });
  assert.equal(schoolPotency(unmasteredWithGear, { online: false, school: SKILLS.Destruction }), 1);
  assert.equal(schoolPotency(unmasteredWithGear, { online: true, school: SKILLS.Destruction }), 1);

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

test('MANA-BUG-01, 02, 03 and 1-point-tweak DoT/Regen + 3x Shield pooled fixes', () => {
  const player = makeCaster(30, 100);
  const foe = { isPlayer: false, health: 1000, maxHealth: 1000, career: {}, stats: { willpower: 50 }, activeEffects: [] };
  const strongDot = buildCustomSpell({ slots: [dotSlot(5, 0, 1, 100, 100, 0, 0)], rangeType: 1, name: 'strong', index: -30 });
  const tweakDot = buildCustomSpell({ slots: [dotSlot(5, 0, 1, 99, 99, 0, 0)], rangeType: 1, name: 'tweak', index: -31 });

  applySpell(strongDot, 30, foe, {}, () => 0.99, { entity: player, cast: { cost: 40, raw: 40 } });
  applySpell(tweakDot, 30, foe, {}, () => 0.99, { entity: player, cast: { cost: 39, raw: 39 } });
  const dots = foe.activeEffects.filter((a) => a.kind === 'continuousDamage');
  assert.equal(dots.length, 1);
  assert.equal(dots[0].effect.magnitudeBaseLow, 100);

  // 3-slot DoT delays tick 0 on cast and ticks at 1.0 + 0.5 + 0.25 = 1.75x over 4 magic rounds.
  const f3 = { isPlayer: false, health: 1000, maxHealth: 1000, career: {}, stats: { willpower: 1 }, activeEffects: [] };
  const dSlot = dotSlot(4, 0, 1, 40, 40, 0, 0);
  const d3 = buildCustomSpell({ slots: [dSlot, dSlot, dSlot], rangeType: 1, index: -32 });
  let d3Dmg = 0;
  applySpell(d3, 30, f3, { hurt: (n) => { d3Dmg += n; } }, () => 0.99, { entity: player });
  assert.equal(d3Dmg, 0);
  for (let r = 0; r < 5; r++) tickActiveEffects(f3, { hurt: (n) => { d3Dmg += n; } }, () => 0.99);
  assert.equal(d3Dmg, 280);

  // 1-point-tweaked Regen does not bypass incumbent merge across separate casts and delays tick 0.
  const r1a = buildCustomSpell({ slots: [regenSlot(4, 0, 1, 40, 40, 0, 0)], rangeType: 0, index: -42 });
  const r1b = buildCustomSpell({ slots: [regenSlot(4, 0, 1, 39, 39, 0, 0)], rangeType: 0, index: -43 });
  const rTarget = makeCaster(30, 100);
  let rHeal0 = 0;
  applySpell(r1a, 30, rTarget, { heal: (n) => { rHeal0 += n; } }, () => 0, { entity: player });
  assert.equal(rHeal0, 0);
  applySpell(r1b, 30, rTarget, { heal: (n) => { rHeal0 += n; } }, () => 0, { entity: player });
  assert.equal(rTarget.activeEffects.filter((a) => a.kind === 'regenerate').length, 1);

  // 3-slot Shield combines weighted pool (500 + 125 + 31 = 656 with 0.25^i decay) with shieldPooled.
  const sSlot = shieldSlot(10, 0, 1, 500, 500, 0, 0);
  const s3 = buildCustomSpell({ slots: [sSlot, sSlot, sSlot], rangeType: 0, index: -44 });
  const shTarget = makeCaster(30, 100);
  applySpell(s3, 30, shTarget, {}, () => 0, { entity: player });
  const spellSh = shTarget.activeEffects.find((a) => a.kind === 'shield' && a.abilityPool == null);
  assert.ok(spellSh);
  assert.equal(spellSh.shieldPooled, true);
  assert.equal(spellSh.startingShield, 656);
  assert.equal(spellSh.shieldRemaining, 656);

  // Absorption needs room for the whole cost, as in DFU: a 60 sp bolt is absorbed with 60 room and lands with 59.
  const bolt = buildCustomSpell({ slots: [dhSlot(80, 80, 0, 0)], rangeType: 2, element: 0, name: 'ebolt', index: 10 });
  const absorber = (magicka) => makeCaster(20, 100, { magicka, maxMagicka: 200, career: { spellAbsorptionFlags: SPELL_ABSORPTION.Always } });
  assert.equal(effectCastingCost(bolt.effects[0], 2, absorber(140)), 60);
  assert.equal(tryAbsorption(bolt.effects[0], 2, absorber(140)), 60);
  assert.equal(tryAbsorption(bolt.effects[0], 2, absorber(141)), 0);
  assert.equal(tryAbsorption(bolt.effects[0], 2, absorber(199)), 0, 'a target 1 sp below max takes the spell');
});

test('a Shield spell takes the guarded blow but at least half the unguarded one, apart from the ability shield', () => {
  const caster = makeCaster(30, 100, { health: 200, maxHealth: 200 });
  applySpell(buildCustomSpell({ slots: [shieldSlot(10, 0, 1, 100, 100, 0, 0)], rangeType: 0, index: -80 }), 30, caster, {}, () => 0, { entity: caster });
  // Simulate an active martial ability shield alongside the spell shield.
  caster.activeEffects.push({ kind: 'shield', startingShield: 50, shieldRemaining: 50, abilityPool: 50, roundsRemaining: 5 });

  let modCalls = 0;
  let finalDamage = 0;
  const deps = {
    foeBlow: () => true,
    evaded: () => false,
    evadeChance: () => 0,
    gateVetoed: (e) => !!e._veto,
    spellShield: (e, n) => damageSpellShieldPool(e, n),
    abilityShield: (e, n) => damageAbilityShieldPool(e, n),
    mods: (_e, n) => { modCalls++; return Math.round(n * 0.5); },
    cap: (_e, n) => n,
    oneShot: () => false,
  };

  // Gate veto returns null before touching Shield or mutating mods.
  caster._veto = true;
  assert.equal(applyPlayerDamage(caster, 40, { kind: 'blow' }, deps), null);
  assert.equal(modCalls, 0);
  assert.equal(caster.activeEffects.find((a) => a.abilityPool == null).shieldRemaining, 100);
  caster._veto = false;

  // Armor kept 0.5 of raw 240, so the door receives 120 and mods x0.5 leave 60. The Shield costs max(60, half of 240) =
  // 120 and holds 100. With the Shield gate resting, the uncovered 20 of 120 lets 60 x 20/120 = 10 on, which the
  // ability shield absorbs.
  shieldGateTakes(caster, 1);
  notePreShieldKeep(caster, 0.5);
  noteTailGuard(caster, 1);
  const res = applyPlayerDamage(caster, 120, { kind: 'blow' }, deps);
  assert.equal(res, null);
  assert.equal(modCalls, 1);
  assert.equal(caster.activeEffects.find((a) => a.abilityPool == null).ended, true);
  assert.equal(caster.activeEffects.find((a) => a.abilityPool != null).shieldRemaining, 40);

  // A follow-up 100 is guarded to 50; the ability shield takes 40 and 10 reaches health.
  finalDamage = applyPlayerDamage(caster, 100, { kind: 'blow' }, deps)?.dmg ?? 0;
  assert.equal(finalDamage, 10);
});

test('E1 ExtraSpellPts cap; a max-magicka drop keeps paid buffs and clamps magicka', () => {
  assert.equal(extraSpellPointsCap(1), 160);
  assert.equal(extraSpellPointsCap(30), 450);
  assert.equal(extraSpellPointsCap(45), 600);
  assert.equal(extraSpellPointsCap(60), 600);

  const player = makeCaster(10, 100, { maxMagicka: 500, magicka: 500 });
  // Four distinct ExtraSpellPts nearby-affinity items (param 7..10 -> 300 raw -> capped at 250 at Lv 10).
  player.items = [7, 8, 9, 10].map((param, idx) => ({
    equipSlot: idx,
    currentCondition: 100,
    enchantments: [{ type: ENCHANTMENT_TYPES.ExtraSpellPts, param }],
  }));
  const mods = computeEnchantmentMods(player, { nearbyFoes: () => [15, 25, 128, 0].map((mobileType) => ({ mobileType })) });
  assert.equal(mods.extraSpellPoints, 300);
  assert.equal(mods.maxMagicka, 250);

  // Self-cast buff paid 200 SP while maxMagicka was 500.
  const shield = buildCustomSpell({ slots: [shieldSlot(10, 0, 1, 50, 50, 0, 0)], rangeType: 0, index: -90 });
  applySpell(shield, 10, player, {}, () => 0, { entity: player, cast: { cost: 200, raw: 200 } });
  const sh = player.activeEffects.find((a) => a.kind === 'shield');
  const pool = sh.shieldRemaining;

  // Max magicka falls below what the buff cost: the buff keeps running, magicka comes down to the new max.
  player.maxMagicka = 150;
  player.magicka = 300;
  computeEnchantmentMods(player, { nearbyFoes: () => [] });
  assert.equal(sh.ended, undefined);
  assert.equal(sh.shieldRemaining, pool);
  assert.equal(player.magicka, 150);
});

test('Method D validation, CAST_LEVEL_MAX = 45, and Firmament mpRegen bumps', () => {
  assert.equal(CAST_LEVEL_MAX, 45);
  assert.equal(SKY_TAG, '4f4f');
  assert.equal(FIRM_NODES.get('mg.c1.2').stats.mpRegen, 3);
  assert.equal(FIRM_NODES.get('rt.c5.6').stats.mpRegen, 3);

  const legal = buildCustomSpell({
    slots: [dhSlot(100, 100, 100, 100)], rangeType: 2, index: -95,
  });
  assert.equal(validateCustomSpellMethodD(legal), true);
  assert.equal(validateCustomEffectMethodD({
    ...legal.effects[0], magnitudeBaseHigh: 500, magnitudeLevelHigh: 1,
  }), false);
  const clamped = clampCustomEffectMethodD({
    type: 4, subType: 0, durationBase: 100, durationMod: 50, durationPerLevel: 1,
    chanceBase: 100, chanceMod: 0, chancePerLevel: 1,
    magnitudeBaseLow: 500, magnitudeBaseHigh: 500, magnitudeLevelBase: 10, magnitudeLevelHigh: 10, magnitudePerLevel: 1,
  });
  assert.equal(clamped.durationMod, 20);
  assert.equal(clamped.magnitudeLevelHigh, 0);
  assert.equal(withinSpellmaker({ effects: [clamped] }), true);
});

test('DoT and Regenerate last at most 60 rounds, the Spell Maker stops there, and longer saved spells pay only for the limit', () => {
  assert.equal(SPELL_ECONOMY.DOT_MAX_ROUNDS, 60);
  for (const sub of [0, 1, 2]) {
    const e = { ...dotSlot(1, 3, 1, 1, 1, 10, 10).settings, type: 1, subType: sub };
    assert.equal(rollDuration(e, 45), 60);
    assert.equal(rollDuration(e, 10), 31);
    assert.deepEqual(spinnerRange('durationBase', `1,${sub}`), [1, 60]);
  }
  assert.deepEqual(spinnerRange('durationBase', '18,255'), [5, 60]);
  assert.deepEqual(spinnerRange('durationBase', '4,0'), [1, 120]);
  assert.equal(buildCustomSpell({ slots: [dotSlot(120, 0, 1, 5, 5, 0, 0)], rangeType: 2, index: -80 }).effects[0].durationBase, 60);
  assert.equal(buildCustomSpell({ slots: [regenSlot(120, 0, 1, 5, 5, 0, 0)], rangeType: 0, index: -81 }).effects[0].durationBase, 60);
  assert.equal(buildCustomSpell({ slots: [regenSlot(1, 0, 1, 5, 5, 0, 0)], rangeType: 0, index: -83 }).effects[0].durationBase, 5);
  const saved = (type, subType, durationBase) => ({
    custom: true, index: -82, rangeType: 2, element: 0,
    effects: [{ type, subType, durationBase, durationMod: 0, durationPerLevel: 1, chanceBase: 100, chanceMod: 0, chancePerLevel: 1,
      magnitudeBaseLow: 5, magnitudeBaseHigh: 5, magnitudeLevelBase: 2, magnitudeLevelHigh: 2, magnitudePerLevel: 1 }],
  });
  for (const [type, subType, limit] of [[1, 0, 60], [18, 255, 60], [0, 255, 24]]) {
    const atLimit = calculateCastCost(saved(type, subType, limit), makeCaster(30, 100), { online: true });
    assert.deepEqual(calculateCastCost(saved(type, subType, 120), makeCaster(30, 100), { online: true }), atLimit);
  }
});

test('Audit regression guards: cap flat floor, monotonic Lv 1..5, 5r->60r ramp clamp, shield drain, absorption renew', () => {
  // 1. Equivalent-flat cap floor holds across Lv 5..45, Cap 1/2/5, Shield Cap 1, and multi-effect combos.
  const boltScale = buildCustomSpell({ slots: [dhSlot(1, 1, 100, 100)], rangeType: 2, index: -101 });
  for (const lv of [5, 10, 15, 20, 30, 45]) {
    for (const cap of [1, 2, 5]) {
      if (cap >= lv) continue;
      const uncapSp = calculateCastCost(boltScale, makeCaster(lv, 100)).sp;
      const capped = calculateCastCost({ ...boltScale, maxScalingLevel: cap }, makeCaster(lv, 100)).sp;
      const flatOut = 1 + 100 * cap;
      const flatSp = calculateCastCost(buildCustomSpell({ slots: [dhSlot(flatOut, flatOut, 0, 0)], rangeType: 2, index: -102 }), makeCaster(lv, 100)).sp;
      assert.ok(capped >= Math.min(uncapSp, flatSp) && capped <= uncapSp, `Lv ${lv} Cap ${cap}: ${capped} in [${Math.min(uncapSp, flatSp)}, ${uncapSp}]`);
    }
  }
  const healSlot = { type: 10, subType: 8, settings: { magnitudeBaseLow: 500, magnitudeBaseHigh: 500, magnitudeLevelBase: 0, magnitudeLevelHigh: 0, magnitudePerLevel: 1 } };
  const combo = buildCustomSpell({ slots: [dhSlot(1, 1, 100, 100), healSlot], rangeType: 2, maxScalingLevel: 1, index: -103 });
  const soloBoltCap1 = calculateCastCost({ ...boltScale, maxScalingLevel: 1 }, makeCaster(30, 100)).sp;
  const soloHeal500 = calculateCastCost(buildCustomSpell({ slots: [healSlot], rangeType: 2, index: -104 }), makeCaster(30, 100)).sp;
  assert.equal(calculateCastCost(combo, makeCaster(30, 100)).sp, soloBoltCap1 + soloHeal500);

  const shScale = buildCustomSpell({ slots: [shieldSlot(10, 0, 1, 1, 1, 100, 100)], rangeType: 0, maxScalingLevel: 1, index: -105 });
  const shFlat100 = buildCustomSpell({ slots: [shieldSlot(10, 0, 1, 100, 100, 0, 0)], rangeType: 0, index: -106 });
  assert.ok(calculateCastCost(shScale, makeCaster(30, 100)).sp >= calculateCastCost(shFlat100, makeCaster(30, 100)).sp);

  // 2. Lv 1..5 scaling Bolt is non-decreasing and Flat 100 Heal Fatigue stays constant.
  const bolt20 = buildCustomSpell({ slots: [dhSlot(1, 1, 20, 20)], rangeType: 2, index: -107 });
  let prevBolt = 0;
  for (let lv = 1; lv <= 5; lv++) {
    const spNow = calculateCastCost(bolt20, makeCaster(lv, 100)).sp;
    assert.ok(spNow >= prevBolt, `Bolt 1+20/lv Lv ${lv}: ${spNow} >= ${prevBolt}`);
    prevBolt = spNow;
  }
  const fatFlat = buildCustomSpell({ slots: [{ type: 10, subType: 9, settings: { magnitudeBaseLow: 100, magnitudeBaseHigh: 100, magnitudeLevelBase: 0, magnitudeLevelHigh: 0, magnitudePerLevel: 1 } }], rangeType: 0, index: -108 });
  for (const lv of [1, 2, 3, 4, 15, 30]) assert.equal(calculateCastCost(fatFlat, makeCaster(lv, 100)).sp, 10);

  // 3. 5r -> 60r ramped upgrade clamps rampDone <= totalRunRounds.
  const rTarget = { isPlayer: false, activeEffects: [], career: {}, stats: { willpower: 1 } };
  const r5 = buildCustomSpell({ slots: [{ ...dotSlot(5, 0, 1, 100, 100, 0, 0), ramp: true }], rangeType: 1, index: -109 });
  const r60 = buildCustomSpell({ slots: [{ ...dotSlot(60, 0, 1, 101, 101, 0, 0), ramp: true }], rangeType: 1, index: -110 });
  const rMe = makeCaster(30, 100);
  applySpell(r5, 30, rTarget, {}, () => 0.99, { entity: rMe });
  for (let i = 0; i < 3; i++) tickActiveEffects(rTarget, {}, () => 0.99);
  applySpell(r60, 30, rTarget, {}, () => 0.99, { entity: rMe });
  const rInc = rTarget.activeEffects.find((a) => a.kind === 'continuousDamage');
  assert.ok(rInc.rampDone <= 3, `expected rampDone <= 3, got ${rInc.rampDone}`);

  // 4. drainShieldList drains across multiple ability shields and ignores zero-startingShield gates.
  const abEnt = makeCaster(30, 100);
  abEnt.activeEffects.push(
    { kind: 'shield', abilityPool: 'a1', shieldRemaining: 30, roundsRemaining: 5 },
    { kind: 'shield', abilityPool: 'a2', shieldRemaining: 25, roundsRemaining: 5 },
  );
  assert.equal(damageAbilityShieldPool(abEnt, 50), 0);
  assert.equal(abEnt.activeEffects[0].shieldRemaining, 0);
  assert.equal(abEnt.activeEffects[1].shieldRemaining, 5);
  const zeroShEnt = makeCaster(30, 100);
  zeroShEnt.activeEffects.push({ kind: 'shield', startingShield: 0, shieldRemaining: 10, roundsRemaining: 5 });
  assert.equal(damageSpellShieldPool(zeroShEnt, 25), 15);
  assert.equal(shieldGateTakes(zeroShEnt, 1, 0), true);

  // 5. Cap 1 Spell Absorption cannot renew a stronger Cap 5 incumbent.
  const absEnt = makeCaster(30, 100);
  const abs5 = buildCustomSpell({ slots: [{ type: 20, subType: 255, settings: { durationBase: 20, durationMod: 0, durationPerLevel: 1, chanceBase: 10, chanceMod: 10, chancePerLevel: 1 } }], rangeType: 0, maxScalingLevel: 5, index: -111 });
  const abs1 = { ...abs5, maxScalingLevel: 1, index: -112 };
  applySpell(abs5, 30, absEnt, {}, () => 0, { entity: absEnt });
  const absEntry = absEnt.activeEffects.find((a) => a.kind === 'spellAbsorption');
  absEntry.roundsRemaining = 2;
  applySpell(abs1, 30, absEnt, {}, () => 0, { entity: absEnt });
  assert.equal(absEntry.roundsRemaining, 2);
});
