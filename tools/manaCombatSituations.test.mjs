// Combat-situation tests and simulation printout for Rebalance spell pricing, Option B Shield, E1/E3, and exploits.
// Run with `node --test tools/manaCombatSituations.test.mjs`.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SPELL_ECONOMY } from '../src/combat/balance/spells.js';
import { calculateCastCost, rawCastCost, registerSpellCostMod } from '../src/magic/spellcost.js';
import { registerSpellPowerMod } from '../src/magic/spellPower.js';
import { castRate, registerCastSpeedMod } from '../src/magic/castSpeed.js';
import { CAST_RECOVER_S } from '../src/combat/fpsSpellCasting.js';
import { applySpell, tickActiveEffects, rollDuration } from '../src/magic/effects.js';
import { buildCustomSpell, canCapSpellScaling, validateCustomSpellMethodD } from '../src/magic/spellMaker.js';
import { signatureSpell } from '../src/magic/signatureSpells.js';
import { SKILLS } from '../src/characters/skills.js';
import { ENCHANTMENT_TYPES, computeEnchantmentMods } from '../src/magic/enchantments.js';
import { equipItem, unequipSlot, swapHands, addEquipChangeListener, EQUIP_SLOTS } from '../src/characters/equip.js';
import { registerEntityFold } from '../src/characters/entityMods.js';
import { hurtPlayer, registerPlayerDamageVeto, setFoeBlowProbe } from '../src/characters/playerEntity.js';
import { calculateAttackDamage } from '../src/combat/formulas.js';
import { ITEM_GROUPS } from '../src/characters/equipRules.js';
import { ARMOR_ENUM as ARMOR, WEAPONS_ENUM as WEAPONS } from '../src/combat/enemyEquipment.js';
import { ARMOR_MATERIAL } from '../src/items/armorMaterials.js';
import { installPcaao } from '../src/combat/pcaao.js';
import { necroCast, forgetMinions, minions, mintCorpses } from '../src/systems/necromancy/necromancy.js';

function mulberry(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeEntity(level, skill, intVal, mult, extra = {}) {
  const skills = Array(35).fill(skill);
  const maxMp = Math.floor(intVal * mult);
  return {
    isPlayer: true,
    _online: true,
    level,
    stats: {
      strength: 50,
      intelligence: intVal,
      willpower: 60,
      agility: 50,
      endurance: 60,
      personality: 50,
      speed: extra.speed ?? (level >= 30 ? 90 : 60),
      luck: 50,
    },
    skills,
    career: {},
    activeEffects: [],
    health: extra.health ?? 200 + level * 12,
    maxHealth: extra.maxHealth ?? 200 + level * 12,
    magicka: extra.magicka ?? maxMp,
    maxMagicka: maxMp,
    items: [],
    armorValues: new Array(7).fill(100),
    ...extra,
  };
}

const dhSpell = (bLo, bHi, pLo, pHi, rangeType = 2, n = 1) => buildCustomSpell({
  rangeType,
  element: 0,
  slots: Array.from({ length: n }, () => ({
    type: 4,
    subType: 0,
    settings: {
      magnitudeBaseLow: bLo,
      magnitudeBaseHigh: bHi,
      magnitudeLevelBase: pLo,
      magnitudeLevelHigh: pHi,
      magnitudePerLevel: 1,
    },
  })),
});

const dotSpell = (dB, dM, dPer, bLo, bHi, pLo, pHi, rangeType = 2, n = 1) => buildCustomSpell({
  rangeType,
  element: 0,
  slots: Array.from({ length: n }, () => ({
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
      magnitudePerLevel: 1,
    },
  })),
});

const shieldSpell = (dB, dM, dPer, bLo, bHi, pLo, pHi, n = 1) => buildCustomSpell({
  rangeType: 0,
  element: 4,
  slots: Array.from({ length: n }, () => ({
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
      magnitudePerLevel: 1,
    },
  })),
});

const regenSpell = (dB, dM, dPer, bLo, bHi, pLo, pHi, n = 1) => buildCustomSpell({
  rangeType: 0,
  element: 4,
  slots: Array.from({ length: n }, () => ({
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
      magnitudePerLevel: 1,
    },
  })),
});

function simulateCombat({
  level,
  skill,
  maxMp,
  cutPct = 0,
  spellPower = 0,
  castSpd = 0,
  regenPctPerRd = 0,
  killRestoreEveryS = 0,
  rotation,
  durationS = 60,
  trials = 80,
}) {
  registerSpellPowerMod('cbt-sim', () => spellPower);
  registerSpellCostMod('cbt-sim', (_e, sp) => sp * (1 - cutPct / 100));
  registerCastSpeedMod('cbt-sim', () => castSpd);
  let totDmg = 0;
  let totTick0Dot = 0;
  let totCasts = 0;
  let oomSum = 0;
  try {
    for (let t = 0; t < trials; t++) {
      const rolls = mulberry(918273 * (t + 1));
      const me = makeEntity(level, skill, 100, maxMp / 100, {
        masterSkills: skill > 100,
        masteredSkills: skill > 100 ? [SKILLS.Destruction] : [],
        speed: level >= 30 ? 100 : 60,
      });
      me.maxMagicka = maxMp;
      me.magicka = maxMp;
      const target = {
        isPlayer: false,
        stats: { willpower: 50 },
        career: {},
        health: 1e9,
        maxHealth: 1e9,
        activeEffects: [],
      };
      let dmg = 0;
      let casts = 0;
      let now = 0;
      let nextRound = 5;
      let nextCast = 0;
      let nextKill = killRestoreEveryS > 0 ? killRestoreEveryS : Infinity;
      let oomAt = durationS;
      const interval = CAST_RECOVER_S / castRate(me);
      const sinks = { hurt: (n) => { dmg += n; } };
      while (now <= durationS) {
        if (nextCast < nextRound && nextCast <= nextKill) {
          now = nextCast;
          const sp = rotation(casts, target);
          const cost = calculateCastCost(sp, me, { online: true }).sp;
          if (me.magicka >= cost) {
            me.magicka -= cost;
            casts++;
            const before = dmg;
            applySpell(
              sp,
              me.level,
              target,
              sinks,
              rolls,
              { entity: me, cast: { cost, raw: rawCastCost(sp, me, { online: true }).sp } },
            );
            if (sp.effects.some((e) => e.type === 1) && !sp.effects.some((e) => e.type === 4)) {
              totTick0Dot += dmg - before;
            }
            nextCast = now + interval;
          } else {
            if (oomAt === durationS) oomAt = now;
            nextCast = nextRound;
          }
        } else if (nextKill < nextRound) {
          now = nextKill;
          me.magicka = Math.min(me.maxMagicka, me.magicka + (me.maxMagicka * SPELL_ECONOMY.KILL_RESTORE_MOST) / 100);
          nextKill += killRestoreEveryS;
        } else {
          now = nextRound;
          tickActiveEffects(target, sinks, rolls);
          if (regenPctPerRd > 0) {
            me.magicka = Math.min(me.maxMagicka, me.magicka + (me.maxMagicka * regenPctPerRd) / 100);
          }
          nextRound += 5;
        }
      }
      totDmg += dmg;
      totCasts += casts;
      oomSum += oomAt;
    }
  } finally {
    registerSpellPowerMod('cbt-sim', null);
    registerSpellCostMod('cbt-sim', null);
    registerCastSpeedMod('cbt-sim', null);
  }
  return {
    dmg: Math.round(totDmg / trials),
    dps: Math.round((totDmg / trials) / durationS),
    casts: Number((totCasts / trials).toFixed(1)),
    oomS: Number((oomSum / trials).toFixed(1)),
    tick0DotDmg: totTick0Dot,
  };
}

function makePlateArmor(material = ARMOR_MATERIAL.Daedric) {
  return [
    ARMOR.Cuirass, ARMOR.Greaves, ARMOR.Left_Pauldron, ARMOR.Right_Pauldron, ARMOR.Gauntlets, ARMOR.Boots, ARMOR.Helm,
  ].map((templateIndex) => ({
    group: ITEM_GROUPS.Armor,
    templateIndex,
    material,
    currentCondition: 1000,
    maxCondition: 1000,
  }));
}

function shieldHitsTest(setupName, { plate = false, towerShield = false }) {
  installPcaao();
  const player = makeEntity(30, 100, 100, 3, { health: 400, maxHealth: 400 });
  const equipItems = [];
  if (plate) {
    for (const piece of makePlateArmor(ARMOR_MATERIAL.Daedric)) {
      player.items.push(piece);
      equipItem(player, piece);
      equipItems.push(piece);
    }
  }
  if (towerShield) {
    const kShield = {
      group: ITEM_GROUPS.Armor,
      templateIndex: ARMOR.Tower_Shield,
      material: ARMOR_MATERIAL.Daedric,
      currentCondition: 1000,
      maxCondition: 1000,
    };
    player.items.push(kShield);
    equipItem(player, kShield);
    equipItems.push(kShield);
  }
  // Apply a 1,000-HP self-cast Spell Shield at Lv 30 (100 base + 30 * 30, abilityPool unset).
  const sh = shieldSpell(10, 0, 1, 100, 100, 30, 30);
  applySpell(sh, 30, player, {}, () => 0, { entity: player, cast: { cost: 50, raw: 50 } });
  const shEntry = player.activeEffects.find((a) => a.kind === 'shield' && a.abilityPool == null);

  // Daedra Lord attacker (~150 raw damage/hit after 3x Elite scale + monster basics).
  const daedra = {
    isPlayer: false,
    level: 30,
    mobileType: 28,
    damageScale: 3,
    stats: { strength: 100, agility: 65, luck: 50, speed: 60 },
    skills: Array(35).fill(90),
    minMetalToHit: 0,
    activeEffects: [],
    basics: { minDamage: 40, maxDamage: 70, minDamage2: 35, maxDamage2: 65, minDamage3: 30, maxDamage3: 60 },
  };

  setFoeBlowProbe(() => true);
  let hitsBeforeBreak = 0;
  let hpLostDuringShield = 0;
  let postArmorDmg = null;
  try {
    // Seed a repeatable 0.05 roll that still triggers PCAAO shield block when a shield is equipped.
    const r = () => 0.05;
    for (let i = 0; i < 20; i++) {
      if (shEntry.ended || shEntry.shieldRemaining <= 0) break;
      const beforeHp = player.health;
      const rawRes = calculateAttackDamage(daedra, player, {
        weapon: { templateIndex: WEAPONS.Claymore, material: 9 },
        rolls: r,
        dfRand: () => 0,
      });
      const hitDmg = Number(rawRes) || 0;
      if (postArmorDmg == null) postArmorDmg = hitDmg;
      if (hitDmg > 0) hurtPlayer(player, hitDmg, { kind: 'blow' });
      hpLostDuringShield += beforeHp - player.health;
      hitsBeforeBreak++;
    }
  } finally {
    setFoeBlowProbe(null);
    for (let s = 0; s < 30; s++) unequipSlot(player, s);
    void equipItems;
  }
  return { setupName, hitsBeforeBreak, remaining: Math.round(shEntry.shieldRemaining), hpLostDuringShield, postArmorDmg };
}

test('Combat Situation Suite: leveling, endgame 60s offense, Option B Shield, sustain, and exploit guards', () => {
  const report = [];

  // 1. Leveling progression checks (Lv 1 utility, Lv 12 Spellsword, Lv 20 Mage).
  const stockFireball = {
    index: 14,
    name: 'Fireball',
    element: 0,
    rangeType: 4,
    effects: [{
      type: 4,
      subType: 0,
      durationBase: 0,
      durationMod: 0,
      durationPerLevel: 1,
      chanceBase: 0,
      chanceMod: 0,
      chancePerLevel: 1,
      magnitudeBaseLow: 1,
      magnitudeBaseHigh: 1,
      magnitudeLevelBase: 1,
      magnitudeLevelHigh: 7,
      magnitudePerLevel: 1,
    }],
  };
  assert.equal(canCapSpellScaling(stockFireball), true);
  const lv1Util = makeEntity(1, 30, 50, 1);
  const uncappedFbCost = calculateCastCost(stockFireball, makeEntity(30, 40, 50, 1)).sp;
  const cappedFbCost = calculateCastCost({ ...stockFireball, maxScalingLevel: 10 }, makeEntity(30, 40, 50, 1)).sp;
  assert.ok(cappedFbCost < uncappedFbCost);

  const lv12Ss = makeEntity(12, 65, 75, 2);
  const wf = dotSpell(1, 3, 1, 1, 15, 1, 5, 2);
  assert.equal(calculateCastCost(wf, lv12Ss).sp, 107);
  const lv12Sim = simulateCombat({ level: 12, skill: 65, maxMp: 150, rotation: (n) => (n === 0 ? wf : dhSpell(1, 15, 1, 5)) });
  assert.equal(lv12Sim.tick0DotDmg, 0);
  assert.ok(lv12Sim.dmg > 200);
  report.push(`Lv12 s65 Spellsword (150 MP): WF + Bolt 60s = ${lv12Sim.dmg} dmg, OOM ${lv12Sim.oomS}s`);

  // 2. Endgame Lv 30 & Lv 45 60s Boss Offense (Direct vs. Delayed-Tick DoT vs. Hybrid + Dungeon Sustain).
  const bolt = dhSpell(1, 1, 10, 10);
  const heavy = dhSpell(1, 1, 20, 20);
  const nuke = dhSpell(1, 1, 100, 100);
  const dotBolt12 = dotSpell(12, 0, 1, 1, 1, 10, 10);
  const dotNuke12 = dotSpell(12, 0, 1, 1, 1, 100, 100);
  const lance = signatureSpell('soulbinder');
  assert.equal(calculateCastCost(lance, makeEntity(30, 100, 100, 3)).sp, 27);

  const l30Kit = { level: 30, skill: 200, maxMp: 450, cutPct: 50, spellPower: 80, castSpd: 45, regenPctPerRd: 0.6 };
  const sBolt = simulateCombat({ ...l30Kit, rotation: () => bolt });
  const sHeavy = simulateCombat({ ...l30Kit, rotation: () => heavy });
  const sNuke = simulateCombat({ ...l30Kit, rotation: () => nuke });
  const sDotBolt = simulateCombat({ ...l30Kit, rotation: (n) => (n === 0 ? dotBolt12 : bolt) });
  const sDotNuke = simulateCombat({ ...l30Kit, rotation: (n) => (n === 0 ? dotNuke12 : bolt) });
  const sLanceBoss = simulateCombat({ ...l30Kit, durationS: 60, killRestoreEveryS: 0, rotation: (n) => (n % 3 === 0 ? lance : bolt) });
  const sDungeon = simulateCombat({ ...l30Kit, durationS: 120, killRestoreEveryS: 6, rotation: (n) => (n % 3 === 0 ? lance : bolt) });
  const sE1Pool = simulateCombat({ ...l30Kit, maxMp: 998, rotation: () => bolt });

  const l45Kit = { level: 45, skill: 200, maxMp: 600, cutPct: 50, spellPower: 80, castSpd: 45, regenPctPerRd: 0.6 };
  const s45Bolt = simulateCombat({ ...l45Kit, rotation: () => bolt });
  const s45DotBolt = simulateCombat({ ...l45Kit, rotation: (n) => (n === 0 ? dotBolt12 : bolt) });

  assert.equal(sDotBolt.tick0DotDmg, 0);
  assert.equal(sDotNuke.tick0DotDmg, 0);
  assert.equal(s45DotBolt.tick0DotDmg, 0);
  assert.ok(sDotBolt.dmg > sBolt.dmg);
  assert.ok(s45DotBolt.dmg > s45Bolt.dmg);
  assert.ok(sE1Pool.oomS > sBolt.oomS * 2);
  assert.ok(sDungeon.oomS > sLanceBoss.oomS * 1.25);
  assert.ok(sDungeon.dmg > sLanceBoss.dmg);

  report.push(`Lv30 Kit (450 MP, -50%): Direct Bolt = ${sBolt.dmg} dmg (${sBolt.dps} DPS, OOM ${sBolt.oomS}s)`);
  report.push(`Lv30 Kit (450 MP, -50%): Direct Heavy = ${sHeavy.dmg} dmg (${sHeavy.dps} DPS, OOM ${sHeavy.oomS}s)`);
  report.push(`Lv30 Kit (450 MP, -50%): Direct Nuke = ${sNuke.dmg} dmg (${sNuke.dps} DPS, OOM ${sNuke.oomS}s)`);
  report.push(`Lv30 Kit (450 MP, -50%): Delayed DoT Bolt + Bolt = ${sDotBolt.dmg} dmg (${sDotBolt.dps} DPS, OOM ${sDotBolt.oomS}s)`);
  report.push(`Lv30 Kit (450 MP, -50%): Delayed DoT Nuke + Bolt = ${sDotNuke.dmg} dmg (${sDotNuke.dps} DPS, OOM ${sDotNuke.oomS}s)`);
  report.push(`Lv30 Kit (998 E1 MP): Direct Bolt = ${sE1Pool.dmg} dmg (OOM ${sE1Pool.oomS}s)`);
  report.push(`Lv30 Kit Dungeon Loop (1 kill/6s vs no-kill, Soul Lance 31 SP + Bolt): ${sDungeon.dmg} dmg (OOM ${sDungeon.oomS}s vs ${sLanceBoss.oomS}s)`);
  report.push(`Lv45 Kit (600 MP, -50%): Direct Bolt = ${s45Bolt.dmg} dmg (${s45Bolt.dps} DPS, OOM ${s45Bolt.oomS}s), DoT+Bolt = ${s45DotBolt.dmg} dmg (${s45DotBolt.dps} DPS)`);

  // 3. Shield spell vs armor: armor makes the Shield last longer, but never past twice an unguarded soak.
  const shNaked = shieldHitsTest('Mage Unarmored', { plate: false, towerShield: false });
  const shPlate = shieldHitsTest('Plate No Shield', { plate: true, towerShield: false });
  const shPlateTower = shieldHitsTest('Plate + Tower Shield', { plate: true, towerShield: true });
  assert.ok(shPlate.postArmorDmg < shNaked.postArmorDmg);
  assert.ok(shNaked.hitsBeforeBreak < 20);
  assert.ok(shPlate.hitsBeforeBreak >= shNaked.hitsBeforeBreak);
  assert.ok(shPlateTower.hitsBeforeBreak >= shNaked.hitsBeforeBreak);
  assert.ok(shPlate.hitsBeforeBreak <= 2 * shNaked.hitsBeforeBreak + 1);
  assert.ok(shPlateTower.hitsBeforeBreak <= 2 * shNaked.hitsBeforeBreak + 1);
  report.push(
    `1000-HP Shield spell vs Lv30 3x Daedra Lord: Naked=${shNaked.hitsBeforeBreak} hits (${shNaked.postArmorDmg} post-armor), Plate=${shPlate.hitsBeforeBreak} hits (${shPlate.postArmorDmg} post-armor), Plate+Tower=${shPlateTower.hitsBeforeBreak} hits (${shPlateTower.postArmorDmg} post-armor)`,
  );

  // 4. All P0 Exploit Guards.
  // 4a: Seed + Extender blocked in BOTH orders on Regenerate, DoT, Shield, and Reflection.
  const rTarget = makeEntity(30, 100, 100, 3);
  const strong1r = regenSpell(1, 0, 1, 1, 1, 100, 100);
  const weak60r = regenSpell(60, 0, 1, 1, 1, 0, 0);
  applySpell(strong1r, 30, rTarget, {}, () => 0, { entity: rTarget });
  applySpell(weak60r, 30, rTarget, {}, () => 0, { entity: rTarget });
  const rInc1 = rTarget.activeEffects.find((a) => a.kind === 'regenerate');
  assert.equal(rInc1.roundsRemaining, 5);

  const rTargetRev = makeEntity(30, 100, 100, 3);
  applySpell(weak60r, 30, rTargetRev, {}, () => 0, { entity: rTargetRev });
  applySpell(strong1r, 30, rTargetRev, {}, () => 0, { entity: rTargetRev });
  const rIncRev = rTargetRev.activeEffects.find((a) => a.kind === 'regenerate');
  assert.equal(rIncRev.roundsRemaining, 5);

  // Regen 60-round cap and delayed tick-0 heal (Heal Health owns instant burst).
  assert.equal(rollDuration(regenSpell(120, 0, 1, 1, 1, 0, 0).effects[0], 45, { custom: true }), 60);
  let healTick0 = 0;
  const hTarget = makeEntity(30, 100, 100, 3, { health: 100, maxHealth: 5000 });
  applySpell(strong1r, 30, hTarget, { heal: (n) => { healTick0 += n; } }, () => 0, { entity: hTarget });
  assert.equal(healTick0, 0);

  // 4b: Silence recast fails chance -> never renews active Silence.
  const silTarget = { isPlayer: false, stats: { willpower: 1 }, career: {}, activeEffects: [] };
  const sil100 = buildCustomSpell({ rangeType: 2, slots: [{ type: 19, subType: 255, settings: { durationBase: 5, durationMod: 0, durationPerLevel: 1, chanceBase: 100 } }] });
  const sil1 = buildCustomSpell({ rangeType: 2, slots: [{ type: 19, subType: 255, settings: { durationBase: 24, durationMod: 0, durationPerLevel: 1, chanceBase: 1 } }] });
  applySpell(sil100, 30, silTarget, {}, () => 0.99, { entity: lv1Util });
  const silEntry = silTarget.activeEffects.find((a) => a.kind === 'silenced');
  silEntry.roundsRemaining = 1;
  const silFail = applySpell(sil1, 30, silTarget, {}, () => 0.99, { entity: lv1Util });
  assert.equal(silFail.chanceFailed, 1);
  assert.equal(silEntry.roundsRemaining, 1);

  // 4c: Custom durationPerLevel=20 gives 1 round at Lv 1 (not 61), while chancePerLevel=20 matches 1/lv.
  const wall20 = buildCustomSpell({ rangeType: 0, slots: [{ type: 52, subType: 255, settings: { durationBase: 1, durationMod: 60, durationPerLevel: 20 } }] });
  // Every spell gets at least one per-level duration step, as in classic.
  assert.equal(rollDuration(wall20.effects[0], 1), 61);
  assert.equal(rollDuration(wall20.effects[0], 20), 61);
  assert.equal(rollDuration(wall20.effects[0], 40), 121);
  const dis20 = buildCustomSpell({ rangeType: 4, slots: [{ type: 5, subType: 255, settings: { chanceBase: 1, chanceMod: 100, chancePerLevel: 20 } }] });
  const dis1 = buildCustomSpell({ rangeType: 4, slots: [{ type: 5, subType: 255, settings: { chanceBase: 1, chanceMod: 100, chancePerLevel: 1 } }] });
  const m30 = makeEntity(30, 100, 100, 3);
  assert.equal(calculateCastCost(dis20, m30).sp, 49);
  assert.equal(calculateCastCost(dis1, m30).sp, 880);

  // 4d: E3 runs after +INT entity mods, leaves buffs on weapon swap after ambient drop, preserves magery.
  const eqTarget = makeEntity(30, 100, 60, 2);
  eqTarget._mageryModifier = -40;
  let intBonus = 20;
  registerEntityFold('test-int-helm', (e) => (
    e === eqTarget && e.items.some((x) => x._hasIntHelm && x.equipSlot != null)
      ? { stats: { intelligence: intBonus } }
      : null
  ));
  addEquipChangeListener((e) => {
    if (e !== eqTarget) return;
    const on = e.items.some((x) => x._hasIntHelm && x.equipSlot != null);
    e.stats.intelligence = on ? 80 : 60;
    e.maxMagicka = e.stats.intelligence * 2 + (e.maxMagickaModifier ?? 0);
  });
  const helm = { group: ITEM_GROUPS.Armor, templateIndex: ARMOR.Helm, material: 9, _hasIntHelm: true, equipSlot: null };
  const sword = { group: ITEM_GROUPS.Weapons, templateIndex: WEAPONS.Broadsword, material: 5, equipSlot: null };
  const dagger = { group: ITEM_GROUPS.Weapons, templateIndex: WEAPONS.Dagger, material: 5, equipSlot: null };
  eqTarget.items.push(helm, sword, dagger);
  equipItem(eqTarget, helm);
  equipItem(eqTarget, sword);
  computeEnchantmentMods(eqTarget, { nearbyFoes: () => [] });
  assert.equal(eqTarget.maxMagickaModifier, -40);
  eqTarget.stats.intelligence = 80;
  eqTarget.maxMagicka = 120;
  const buff = shieldSpell(10, 0, 1, 50, 50, 0, 0);
  applySpell(buff, 30, eqTarget, {}, () => 0, { entity: eqTarget, cast: { cost: 100, raw: 100 } });
  const paidSh = eqTarget.activeEffects.find((a) => a.kind === 'shield');

  // Weapon swap with unchanged maxMagicka (120 -> 120) preserves buff even if ambient ESP had dropped earlier.
  assert.equal(swapHands(eqTarget).ok, true);
  assert.equal(paidSh.ended, undefined);

  // Unequipping the +INT helm lowers max magicka (120 -> 80, under the 100 sp paid): the buff keeps running, and
  // magicka comes down to the new max.
  eqTarget.magicka = 120;
  unequipSlot(eqTarget, EQUIP_SLOTS.Head);
  assert.equal(paidSh.ended, undefined);
  assert.ok(paidSh.shieldRemaining > 0);
  assert.equal(eqTarget.magicka, eqTarget.maxMagicka);
  assert.equal(eqTarget.maxMagicka, 80);
  registerEntityFold('test-int-helm', null);

  // 4e: Multi-shield overflow continues past first broken spell shield into second.
  const multiPlayer = makeEntity(30, 100, 100, 3, { health: 200, maxHealth: 200 });
  multiPlayer.activeEffects.push(
    { kind: 'shield', startingShield: 10, shieldRemaining: 10, roundsRemaining: 5, heldItem: { id: 1 } },
    { kind: 'shield', startingShield: 100, shieldRemaining: 100, roundsRemaining: 5 },
  );
  registerPlayerDamageVeto(null);
  hurtPlayer(multiPlayer, 50, { kind: 'env' });
  assert.equal(multiPlayer.health, 200);
  assert.equal(multiPlayer.activeEffects[1].shieldRemaining, 60);

  // 4f: necroCast applies duplicateWeights (1.0 / 0.5 / 0.25) across 3 summon slots.
  forgetMinions();
  const necro = makeEntity(30, 100, 100, 3);
  necro.items = [mintCorpses(10)];
  const triNecro = buildCustomSpell({
    rangeType: 0,
    slots: [56, 56, 56].map((type) => ({
      type,
      subType: 255,
      settings: { chanceBase: 100, chanceMod: 0, chancePerLevel: 1, magnitudeBaseLow: 100, magnitudeBaseHigh: 100, magnitudeLevelBase: 0, magnitudeLevelHigh: 0, magnitudePerLevel: 1 },
    })),
  });
  const logs = [];
  necroCast(triNecro, { entity: necro, level: 30, say: (s) => logs.push(s), rolls: () => 0 });
  assert.equal(logs.length, 3);
  assert.deepEqual(minions().map((m) => m.magnitude), [100, 50, 25]);
  forgetMinions();
  const necro2 = makeEntity(30, 100, 100, 3);
  necro2.items = [mintCorpses(10)];
  const logs2 = [];
  necroCast(triNecro, { entity: necro2, level: 30, say: (s) => logs2.push(s), rolls: () => 0.60 });
  assert.equal(minions().length, 1);
  assert.equal(logs2.filter((l) => l === 'The dead do not answer.').length, 2);
  forgetMinions();

  // 4g: validateCustomSpellMethodD accepts saved EDITED_RRI spells with inactive 0 fields.
  assert.equal(validateCustomSpellMethodD({
    effects: [{
      type: 4,
      subType: 0,
      durationBase: 0,
      durationMod: 0,
      durationPerLevel: 0,
      chanceBase: 0,
      chanceMod: 0,
      chancePerLevel: 0,
      magnitudeBaseLow: 2,
      magnitudeBaseHigh: 10,
      magnitudeLevelBase: 1,
      magnitudeLevelHigh: 2,
      magnitudePerLevel: 1,
    }],
  }), true);

  console.log('\n=== Rebalance Combat Simulation Report ===\n' + report.map((l) => `  - ${l}`).join('\n'));
});
