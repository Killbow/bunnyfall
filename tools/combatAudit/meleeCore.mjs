#!/usr/bin/env node
// Combat audit (diagnostic only, changes nothing at runtime): the core melee pipeline measured through the
// PRODUCTION functions, installed the way the game installs them: installPcaao (worldTick.js), then the boot's
// installRoleplayRealismItems() and installRoleplayRealism() (scenes/shared.js:733-734: RRI templates AND template
// patches, custom armour values, weapon damage override, enemy equipment assigner, melee anim time, then RR's hooks
// and its anim-time wrapper), the melee rework and swing law by import. DEX (installed after them at boot) is not
// installed: it only swaps enemy rows and the enemy equipment assigner, which the player-side grid does not read.
//
// Run:  node tools/combatAudit/meleeCore.mjs [--n 2000] [--quick]
// Out:  docs/archive/combat-audit/data/melee_core.csv            player -> monster/class grid (weapon x material x skill x STR x target), SPD 50
//       docs/archive/combat-audit/data/melee_core_speed.csv      the Speed axis (50/80/100/115) at steel and daedric, skill 50/100, STR 50/100
//       docs/archive/combat-audit/data/melee_enemy_to_player.csv enemy -> player by armour set
//       docs/archive/combat-audit/data/melee_core_probes.json    targeted probes (caps, crit/luck, natural resist, cliffs ...)
// Every random draw (Math.random included; the flail whip takes the attack's rolls since MEL-17) is a seeded mulberry32.
import fs from 'node:fs';
import { mintCondition } from '../../src/items/itemTemplates.js';
import { WEAPONS, weaponSkillUsed } from '../../src/characters/weapons.js';
import { installRoleplayRealismItems } from '../../src/mods/rriInstall.js';
import { installRoleplayRealism } from '../../src/mods/rrInstall.js';
import { getMeleeWeaponAnimTime, swingPacePct, SWING_FRAME_MIN, MELEE_NUM_FRAMES, HIT_FRAME_MELEE } from '../../src/characters/weaponStates.js';
import '../../src/combat/swingLaw.js';
import '../../src/combat/meleeCleave.js'; // registers the whole melee rework (weapon rows, families, pierce, shield block, burden)
import { installPcaao, uninstallPcaao, pcaaoModules, pcaaoCriticalStrike, pcaaoLuckTerm, pcaaoNaturalDamageResistance, pcaaoArmorDamageReductionWithWeapon, pcaaoArmorMaterialIdentifier, PCAAO_REDUCTION_ROWS } from '../../src/combat/pcaao.js';
import { calculateAttackDamage, formulaOverride } from '../../src/combat/formulas.js';
import { weaponBlowMods, newMods } from '../../src/characters/entityMods.js';
import { equipEnemy } from '../../src/combat/hostCombat.js';
import { enemyArmorValues } from '../../src/combat/enemyEquipment.js';
import { liveStat } from '../../src/characters/statMods.js';
import { chooseEnemyWeapon } from '../../src/combat/formulas.js';
import { BLOW_TOPS, BLOW_MOST, BLOW_TOPS_PRODUCT, GUARD_TOPS, GUARD_LEAST, blowRoom, guardRoom, openBlowCeiling, closeBlowCeiling, openGuardCeiling, closeGuardCeiling } from '../../src/characters/powerCeiling.js';
import { SWING_MODS, playerAttackOptions } from '../../src/combat/playerWeapon.js';
import { weaponTypeForItem } from '../../src/combat/fpsWeapon.js';
import { EQUIP_SLOTS, equipTableOf } from '../../src/characters/equip.js';
import { SKILLS } from '../../src/characters/skills.js';
import { RACES } from '../../src/characters/races.js';
import { getItemHands, ITEM_HANDS } from '../../src/characters/equipTable.js';
import { WEAPON_POWER } from '../../src/combat/meleeRework.js';
import { makeEnemyEntity } from '../../src/characters/enemyEntity.js';
import { ENEMY_BASICS } from '../../src/characters/enemyBasics.js';
import { enemyEntityGroup, ENEMY_GROUPS } from '../../src/combat/enemyGroups.js';
import { modSetting } from '../../src/mods/modSettings.js';

const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? Number(process.argv[i + 1]) : d; };
const N = arg('--n', 2000);
const QUICK = process.argv.includes('--quick');
const OUT = 'docs/archive/combat-audit/data';

// --- seeded randomness -----------------------------------------------------------------------------------------
export const mulberry32 = (a) => () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
let _rng = mulberry32(1);
Math.random = () => _rng();
const seed = (s) => { _rng = mulberry32(s); };

// --- the game's installs ---------------------------------------------------------------------------------------
installPcaao(); // world/worldTick.js:49, reads the live (default) switches; evaluated before the scene boot
installRoleplayRealismItems(); // scenes/shared.js:733
installRoleplayRealism(); // scenes/shared.js:734 (its anim-time wrapper defers to RRI's while weaponBalance is on)
const MODULES = pcaaoModules();

// --- entities ----------------------------------------------------------------------------------------------------
const STAT_KEYS = ['strength', 'intelligence', 'willpower', 'agility', 'endurance', 'personality', 'speed', 'luck'];
const stats = (o = {}) => ({ ...Object.fromEntries(STAT_KEYS.map((k) => [k, 50])), ...o });
const skillsAll = (v) => Object.fromEntries(Array.from({ length: 35 }, (_, i) => [i, v]));
// `skill` is the EFFECTIVE skill: skillOverrides short-circuit skills.js skillValue (no masterCappedSkill, no
// effectiveSkill soft cap), so 140 is the effective ceiling (skillSoftcap.js effectiveSkill(200) = 140, raw 140 -> 112).
// The same values are mirrored into `skills` for the readers that take raw skills (climbedSkill / weaponClimb,
// master-skill checks); offline those add nothing to the grid.
export function makePlayer({ str = 50, skill = 50, level = 10, weapon = null, statsO = {}, crit = null }) {
  const overrides = { ...skillsAll(skill), ...(crit != null ? { [SKILLS.CriticalStrike]: crit } : {}) };
  const p = {
    isPlayer: true, level, raceId: RACES.Breton, race: 'Breton', stats: stats({ strength: str, ...statsO }),
    skillOverrides: overrides, skills: Array.from({ length: 35 }, (_, i) => overrides[i]),
    career: { weaponArmorShieldsBitfield: 0, abilityFlagsAndSpellPointsBitfield: 0, attackModifierFlags: 0 },
    health: 1e6, maxHealth: 1e6, items: [], activeEffects: [], reflexes: 2, biographyAvoidHitMod: 0,
  };
  // A stat above 100 needs a raised maximum (statMods.js liveStat caps at 100 + statMax), as Firmament gives
  // (firmamentPowers.js firmamentFold: stats + statMax, lawful +15 per attribute, firmamentLaw.js statDef).
  const over = Object.entries(p.stats).filter(([, v]) => v > 100);
  if (over.length) { p._mods = newMods(); for (const [k, v] of over) p._mods.statMax[k] = v - 100; }
  if (weapon) { equipTableOf(p)[EQUIP_SLOTS.RightHand] = weapon; p.items.push(weapon); }
  return p;
}
export function makeWeapon(templateIndex, material, conditionPct = 100) {
  const w = mintCondition({ group: 'Weapons', templateIndex, material, flags: 0, name: `w${templateIndex}` });
  w.maxCondition = Math.max(1, w.maxCondition ?? 1000); w.currentCondition = Math.round(w.maxCondition * conditionPct / 100);
  return w;
}
const ARMOR_TEMPLATES = [102, 103, 104, 105, 106, 107, 108];
function dressArmor(e, material, h = 0) {
  const pieces = [];
  for (const ti of ARMOR_TEMPLATES) {
    const it = mintCondition({ group: 'Armor', templateIndex: ti, material, name: `a${ti}` });
    it.currentCondition = it.maxCondition;
    if (h) it.craftMods = { h, t: 0, l: 0, a: 0 };
    const slot = { 102: 'ChestArmor', 103: 'Gloves', 104: 'LegsArmor', 105: 'LeftArm', 106: 'RightArm', 107: 'Head', 108: 'Feet' }[ti];
    equipTableOf(e)[EQUIP_SLOTS[slot]] = it; e.items.push(it);
    pieces.push({ piece: ti, material, item: it });
  }
  // A class foe's armour values as the live equip path sets them (enemyEquipment.js enemyArmorValues: 100 - 5 x value
  // per part, capped at 60, boots skipped). The classic core reads them; PCAAO uses a flat 60 for class foes.
  if (e.isClass) e.armorValues = enemyArmorValues(e, pieces);
  return e;
}
// Reference foes as the stats card (combatStats.js REFERENCE_FOES) and the bestiary bands define them.
export function makeFoe(kind, level = 10) {
  const base = { isPlayer: false, level, stats: stats(), skillOverrides: skillsAll(Math.min(100, 5 + level * 3)), career: null,
    health: 1e6, maxHealth: 1e6, items: [], activeEffects: [], careerIndex: -1 };
  switch (kind) {
    case 'monster_av6': return { ...base, isClass: false, armorValues: new Array(7).fill(30) };
    case 'monster_av0': return { ...base, isClass: false, armorValues: new Array(7).fill(0) };
    case 'monster_av-10': return { ...base, isClass: false, armorValues: new Array(7).fill(-50) };
    case 'class_chain': return dressArmor({ ...base, isClass: true, careerIndex: 16, affinity: 'Human', armorValues: new Array(7).fill(60) }, 0x0100);
    case 'class_daedric': return dressArmor({ ...base, isClass: true, careerIndex: 16, affinity: 'Human', armorValues: new Array(7).fill(60) }, 0x0209);
    default: throw Error(kind);
  }
}

// --- swing period ------------------------------------------------------------------------------------------------
// One swing is MELEE_NUM_FRAMES (5) ticks; the machine resets acc on each tick (weaponStates.js machineStep), so at a
// frame rate the tick is quantised up to whole frames (blowSchedule's `step`).
export function swingPeriod(entity, weapon, speed = 50, fps = 60) {
  const ctx = { entity, weaponType: weaponTypeForItem(weapon), usingRightHand: true };
  const tick = getMeleeWeaponAnimTime(speed, ctx);
  const dt = 1 / fps;
  const step = Math.max(1, Math.ceil(tick / dt - 1e-9)) * dt;
  return { tick, nominal: MELEE_NUM_FRAMES.StrikeLeft * tick, framed: MELEE_NUM_FRAMES.StrikeLeft * step, hitAt: HIT_FRAME_MELEE * step };
}

// --- one cell ----------------------------------------------------------------------------------------------------
const STRIKES = ['StrikeLeft', 'StrikeRight', 'StrikeUp', 'StrikeDown', 'StrikeDownLeft', 'StrikeDownRight']; // the 6 click directions, equal odds
export function measure({ templateIndex, material, skill, str, foeKind, n = N, s = 7, core = 'pcaao', speed = 50 }) {
  seed(s * 7919 + (templateIndex ?? 0) * 131 + material * 17 + skill * 3 + str + (speed === 50 ? 0 : speed * 100003));
  const weapon = templateIndex == null ? null : makeWeapon(templateIndex, material);
  const player = makePlayer({ str, skill, weapon, statsO: speed === 50 ? {} : { speed } });
  const foe = makeFoe(foeKind);
  let hits = 0, total = 0, crits = 0, max = 0, zeroHits = 0;
  for (let i = 0; i < n; i++) {
    if (weapon) weapon.currentCondition = weapon.maxCondition; // hold condition at 100% (wear would drift the bands)
    // Mid-fight: 75% health, so the draw cut (full health only) and the axe finisher (<50%) are both off; their
    // first-hit / last-hit effect is reported separately (probe uncappedReworkMult).
    foe.health = foe.maxHealth * 0.75;
    const opts = playerAttackOptions(weapon, STRIKES[Math.floor(Math.random() * 6)], 0, Math.random);
    const notes = {};
    const d = calculateAttackDamage(player, foe, { ...opts, dfRand: () => Math.floor(Math.random() * 32768) });
    if (!Number.isFinite(d)) throw Error(`non-finite damage ${d}`);
    // calculateAttackDamage does not hand its notes out; a landed blow is >0, a landed 0 is counted separately below.
    if (d > 0) { hits++; total += d; if (d > max) max = d; }
    void notes;
  }
  // PlayerWeapon feeds the swing machine liveStat(entity, 'speed') (rig and playerWeapon.js liveSpeed).
  const per = swingPeriod(player, weapon, liveStat(player, 'speed'));
  const meanSwing = total / n;
  return {
    core, weapon: templateIndex == null ? 'HandToHand' : templateIndex, material: weapon ? material : '', skill, str, ...(speed === 50 ? {} : { speed }), foe: foeKind,
    hitRate: +(hits / n).toFixed(4), meanPerHit: hits ? +(total / hits).toFixed(3) : 0, meanPerSwing: +meanSwing.toFixed(3), maxHit: max,
    tickS: +per.tick.toFixed(4), swingS_nominal: +per.nominal.toFixed(4), swingS_60fps: +per.framed.toFixed(4),
    dps_nominal: +(meanSwing / per.nominal).toFixed(3), dps_60fps: +(meanSwing / per.framed).toFixed(3),
    weaponPower: weapon ? (WEAPON_POWER[templateIndex]?.[0] ?? 1) : 1,
  };
}

const MELEE = [113, 114, 116, 117, 118, 119, 120, 121, 122, 123, 115, 124, 125, 126, 127, 128, 513, 514];
const MATERIALS = QUICK ? [0, 1, 9] : [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];
const SKILLS_GRID = QUICK ? [50, 100] : [1, 25, 50, 75, 100, 140];
const STR_GRID = QUICK ? [50, 100] : [30, 50, 75, 100];
const FOES = ['monster_av6', 'monster_av0', 'monster_av-10', 'class_chain', 'class_daedric'];

function toCsv(rows) {
  const keys = Object.keys(rows[0]);
  const c = (v) => (/[",\n]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : String(v));
  return [keys.join(','), ...rows.map((r) => keys.map((k) => c(r[k])).join(','))].join('\n') + '\n';
}

// --- probes ------------------------------------------------------------------------------------------------------
function probes() {
  const out = {};
  out.defaults = {
    pcaaoModules: MODULES,
    rr: { Enabled: modSetting('roleplay-realism', 'Enabled'), advancedArchery: modSetting('roleplay-realism', 'advancedArchery'), weaponSpeed: modSetting('roleplay-realism', 'weaponSpeed'), weaponMaterials: modSetting('roleplay-realism', 'weaponMaterials'), classicStrengthDamageBonus: modSetting('roleplay-realism', 'classicStrengthDamageBonus'), equipDamage: modSetting('roleplay-realism', 'equipDamage') },
    rri: { weaponBalance: modSetting('roleplay-realism-items', 'weaponBalance') },
    activeCore: formulaOverride('calculateAttackDamage') && MODULES.armorHitFormulaRedone ? 'pcaao' : 'classic',
  };
  // P1: the blow composite. Take every registry's whole top inside one open ceiling, then try more. Since fix plan
  // R3.1 the takes add within a category and pass the sustained curve, so their product stays under BLOW_MOST (x2.0)
  // and the composite binds (it did not before: the product was exactly the tops' 43.18).
  {
    const was = openBlowCeiling();
    const taken = {};
    for (const [k, top] of Object.entries(BLOW_TOPS)) taken[k] = blowRoom(top * 10, k); // ask 10x the top
    const extra = blowRoom(1000, 'sigil');
    const anon = blowRoom(1000, null);
    const product = Object.values(taken).reduce((m, p) => m * (1 + p / 100), 1);
    closeBlowCeiling(was);
    // Outside any ceiling (no weaponBlowMods frame) each call is capped by its own top only and nothing accumulates.
    const loose = [blowRoom(1000, 'loot'), blowRoom(1000, 'loot')];
    out.blowCeiling = { BLOW_TOPS, BLOW_TOPS_PRODUCT: +BLOW_TOPS_PRODUCT.toFixed(4), BLOW_MOST: +BLOW_MOST.toFixed(4), taken, productOfTakes: +product.toFixed(4), compositeEverBinds: product < BLOW_TOPS_PRODUCT - 1e-9, compositeUnderMost: product < BLOW_MOST, extraAfterTops: extra, anonymousAfterTops: anon, outsideCeilingTwoLootCalls: loose };
  }
  {
    const was = openGuardCeiling();
    const taken = {};
    for (const [k, top] of Object.entries(GUARD_TOPS)) taken[k] = guardRoom(top * 10, k);
    const product = Object.values(taken).reduce((m, p) => m * (1 - p / 100), 1);
    const neg = guardRoom(-50, 'firmament'); // a firmament penalty (blowTaken > 0) feeds the composite
    const after = guardRoom(30, 'loot');
    closeGuardCeiling(was);
    out.guardCeiling = { GUARD_TOPS, GUARD_LEAST: +GUARD_LEAST.toFixed(4), taken, productOfTakes: +product.toFixed(4), negativeTake: neg, lootAfterNegative: after };
  }
  // P1b: an uncapped registrant (melee-rework) next to the capped ones: the composite never sees it.
  {
    const p = makePlayer({ str: 50, skill: 100 });
    const foe = makeFoe('monster_av0'); foe.health = foe.maxHealth; // full health: draw cut applies
    const daiKatana = makeWeapon(123, 9);
    const dagger = makeWeapon(113, 9);
    out.uncappedReworkMult = {
      daiKatana_fullHealth: weaponBlowMods(daiKatana, 1000, p, foe, { unaware: false, estimate: true }) / 1000,
      dagger_unaware: weaponBlowMods(dagger, 1000, p, foe, { unaware: true, estimate: true }) / 1000,
      dagger_aware: weaponBlowMods(dagger, 1000, p, foe, { unaware: false, estimate: true }) / 1000,
      flail_estimate: weaponBlowMods(makeWeapon(125, 9), 1000, p, foe, { estimate: true }) / 1000,
    };
  }
  // P2: crit chance vs luck (pcaaoCriticalStrike), crit skill 100, 20000 rolls each.
  {
    const rows = [];
    for (const luck of [0, 25, 50, 75, 100, 124, 125, 149, 150, 174, 175, 200]) {
      seed(luck + 11);
      const p = makePlayer({ statsO: { luck }, crit: 100 });
      let c = 0; for (let i = 0; i < 20000; i++) if (pcaaoCriticalStrike(p, Math.random)) c++;
      // lawful: within the Firmament cap (luck 100 + 15); higher values probe the formula only.
      rows.push({ luck, critChance: +(c / 20000).toFixed(4), luckTerm: +pcaaoLuckTerm(luck).toFixed(3), lawful: luck <= 115 });
    }
    out.critVsLuck = rows;
    // Since fix plan S3a.1 the luck term is clamped to -2..2 (divisor 2..6), so crit chance never falls as Luck rises;
    // since R3.2 it is continuous and the chance stops at 60% (D3).
    out.critVsLuckMonotonic = rows.every((r, i) => i === 0 || r.critChance >= rows[i - 1].critChance - 0.02);
    const p0 = makePlayer({ statsO: { luck: 150 }, crit: 0 });
    out.critZeroSkillLuck150 = pcaaoCriticalStrike(p0, () => 0.5);
  }
  // P3: natural damage resistance through daedric plate, edged weapon, 100 damage.
  {
    const rows = [];
    for (const v of [0, 50, 100, 125, 150, 175, 200]) {
      const target = dressArmor(makePlayer({ statsO: { endurance: v, strength: v, willpower: v } }), 0x0209);
      const nat = pcaaoNaturalDamageResistance(target);
      const att = makePlayer({});
      const dEdged = pcaaoArmorDamageReductionWithWeapon(att, target, 100, makeWeapon(120, 9), 3, nat, MODULES);
      const dBlunt = pcaaoArmorDamageReductionWithWeapon(att, target, 100, makeWeapon(126, 9), 3, nat, MODULES);
      const naked = makePlayer({ statsO: { endurance: v, strength: v, willpower: v } });
      const dNaked = pcaaoArmorDamageReductionWithWeapon(att, naked, 100, makeWeapon(120, 9), 3, nat, MODULES);
      rows.push({ END_STR_WIL: v, naturalResist: +nat.toFixed(4), daedricEdged100: dEdged, daedricBlunt100: dBlunt, unarmoured100: dNaked });
    }
    out.naturalResist = rows;
    // Since fix plan S3a.1: natural resistance stays within +-0.2 and no armour row goes negative.
    out.naturalResistClamped = rows.every((r) => Math.abs(r.naturalResist) <= 0.2 + 1e-6 && r.daedricEdged100 >= 0 && r.daedricBlunt100 >= 0);
  }
  // P4: armour identifier cliff: before S3a.3 a crafted (hardened) plate piece above armour value 21 read row 11 (no row).
  {
    const rows = [];
    for (const [mat, name] of [[0x0207, 'ebony'], [0x0208, 'orcish'], [0x0209, 'daedric']]) {
      for (const h of [0, 2, 3, 10, 16, 20, 40]) {
        const target = dressArmor(makePlayer({}), mat, h);
        const chest = equipTableOf(target)[EQUIP_SLOTS.ChestArmor];
        const id = pcaaoArmorMaterialIdentifier(chest);
        const d = pcaaoArmorDamageReductionWithWeapon(makePlayer({}), target, 100, makeWeapon(120, 9), 3, 0, MODULES);
        rows.push({ armour: name, craftH: h, identifier: id, edgedRowExists: !!PCAAO_REDUCTION_ROWS.EDGED_ROWS[id], damageOf100: d });
      }
    }
    out.hardenedArmourCliff = rows;
    // Since fix plan S3a.3 the row comes from the unhardened value and hardness is its own factor: per material,
    // harder never lets more damage through.
    out.hardenedArmourMonotonic = ['ebony', 'orcish', 'daedric'].every((m) => rows.filter((r) => r.armour === m).every((r, i, a) => i === 0 || r.damageOf100 <= a[i - 1].damageOf100));
  }
  // P5: class enemies sharing a monster career index (Barbarian 15 = Skeletal Warrior, Acrobat 9 = Werewolf,
  // Ranger 14 = Wereboar): same stats, same mail, only careerIndex differs.
  {
    const rows = [];
    for (const [ci, name] of [[16, 'Warrior (control)'], [15, 'Barbarian'], [9, 'Acrobat'], [14, 'Ranger']]) {
      for (const mat of [1, 2]) {
        const r = { career: name, careerIndex: ci, material: mat === 2 ? 'silver' : 'steel', group: enemyEntityGroup(ci) };
        let tot = 0; seed(99 + ci * 3 + mat);
        const w = makeWeapon(120, mat), p = makePlayer({ skill: 100, str: 75, weapon: w });
        const foe = { ...makeFoe('class_chain'), careerIndex: ci };
        for (let i = 0; i < N; i++) { w.currentCondition = w.maxCondition; tot += calculateAttackDamage(p, foe, { ...playerAttackOptions(w, 'StrikeLeft', 0, Math.random), dfRand: () => Math.floor(Math.random() * 32768) }); }
        r.meanPerSwing = +(tot / N).toFixed(3);
        rows.push(r);
      }
    }
    out.classCareerCollision = rows;
    // Since fix plan S3a.4 career rules are monster rules: a class foe's mean stays within 10% of the Warrior control.
    const ctl = (m) => rows.find((r) => r.careerIndex === 16 && r.material === m).meanPerSwing;
    out.classCareerRulesOff = rows.every((r) => Math.abs(r.meanPerSwing / ctl(r.material) - 1) <= 0.1);
    const real = makeEnemyEntity(143, ENEMY_BASICS[143], { strength: 50, intelligence: 50, willpower: 50, agility: 50, endurance: 50, personality: 50, speed: 50, luck: 50, attackModifierFlags: 0, hitPointsPerLevel: 8 }, 10, mulberry32(3));
    out.barbarianEntity = { mobileType: 143, careerIndex: real.careerIndex, isClass: real.isClass, groupByCareer: enemyEntityGroup(real.careerIndex), undeadGroup: ENEMY_GROUPS.Undead };
  }
  // P6: unaware / backstab / crit stacking on one dagger blow. Since fix plan S3a.8 the sneak double, the backstab and
  // the unaware lines land inside calculateAttackDamage as one opening pool (openingPool.js); since R3.1 the pool's
  // sum passes a curve bending towards x3.0 (it was a hard x4).
  {
    const w = makeWeapon(113, 9);
    const p = makePlayer({ skill: 100, str: 100, weapon: w, crit: 100 });
    p.skillOverrides[SKILLS.Backstabbing] = 100;
    const run = (backstab, unaware) => {
      seed(5); let tot = 0, n = 0;
      for (let i = 0; i < N; i++) {
        w.currentCondition = w.maxCondition;
        const foe = makeFoe('monster_av0');
        let d = calculateAttackDamage(p, foe, { ...playerAttackOptions(w, 'StrikeLeft', backstab, Math.random), unaware, dfRand: () => Math.floor(Math.random() * 32768) });
        if (d > 0) { tot += d; n++; }
      }
      return +(tot / Math.max(1, n)).toFixed(3);
    };
    const base = run(0, false);
    out.sneakStack = { meanPerHit_front: base, backstab100: run(100, false), unaware: run(0, true), backstab100_unaware: run(100, true) };
    out.sneakStack.ratio_backstab_unaware = +(out.sneakStack.backstab100_unaware / base).toFixed(3);
    out.sneakStack.ratio_max = +(Math.max(out.sneakStack.backstab100, out.sneakStack.unaware, out.sneakStack.backstab100_unaware) / base).toFixed(3);
    out.sneakStack.withinOpeningCap = out.sneakStack.ratio_max <= 3 + 0.05; // crit and rounding move single blows a little
  }
  // P7: swing period floor and pace: SPD 100, a dagger, every pace registrant at its 50% ceiling.
  {
    const rows = [];
    for (const [ti, spd] of [[113, 50], [113, 100], [122, 30], [122, 100], [null, 100]]) {
      const w = ti == null ? null : makeWeapon(ti, 1);
      const p = makePlayer({ str: 50, weapon: w });
      const per = swingPeriod(p, w, spd);
      rows.push({ weapon: ti ?? 'HandToHand', speed: spd, tickS: +per.tick.toFixed(4), floorS: SWING_FRAME_MIN, swingNominalS: +per.nominal.toFixed(4), swing60fpsS: +per.framed.toFixed(4), pacePct: swingPacePct({ entity: p, weaponType: weaponTypeForItem(w), usingRightHand: true }) });
    }
    out.swingPace = rows;
  }
  // P8: classic core vs PCAAO on the same blows (the stock FormulaHelper port runs when the override declines).
  {
    const rows = [];
    for (const [ti, mat, skill, str, foe] of [[120, 1, 50, 50, 'monster_av0'], [120, 9, 100, 100, 'monster_av0'], [122, 9, 100, 100, 'class_daedric'], [113, 1, 25, 50, 'monster_av6'], [126, 4, 75, 75, 'class_chain']]) {
      const a = measure({ templateIndex: ti, material: mat, skill, str, foeKind: foe, n: N });
      uninstallPcaao();
      const b = measure({ templateIndex: ti, material: mat, skill, str, foeKind: foe, n: N, core: 'classic' });
      installPcaao();
      rows.push({ weapon: ti, material: mat, skill, str, foe, pcaao_hit: a.hitRate, pcaao_perSwing: a.meanPerSwing, classic_hit: b.hitRate, classic_perSwing: b.meanPerSwing });
    }
    out.coreCompare = rows;
  }
  // P10: a class enemy with no weapon in hand (PCAAO: pcaaoHandToHandAttackDamage adds no roll for a non-player).
  {
    const career = { strength: 80, intelligence: 50, willpower: 50, agility: 50, endurance: 50, personality: 50, speed: 50, luck: 50, attackModifierFlags: 0, hitPointsPerLevel: 8, name: 'x' };
    const run = () => { seed(77); let tot = 0, hits = 0; for (let i = 0; i < N; i++) { const foe = makeEnemyEntity(144, ENEMY_BASICS[144], career, 10, Math.random); const d = calculateAttackDamage(foe, makePlayer({}), { weapon: null, rolls: Math.random, dfRand: () => Math.floor(Math.random() * 32768) }); tot += d; if (d > 0) hits++; } return { meanPerAttack: +(tot / N).toFixed(3), hitRate: +(hits / N).toFixed(3) }; };
    const pc = run(); uninstallPcaao(); const cl = run(); installPcaao();
    out.classEnemyUnarmed = { mobileType: 144, pcaao: pc, classic: cl, pcaaoDealsDamage: pc.meanPerAttack > 0 };
  }
  // P9: two-handed strength and the stats card's damage line (STR 100, PCAAO): twoHanded doubles the STR term.
  out.twoHandedStr = MELEE.map((ti) => ({ weapon: ti, hands: getItemHands(makeWeapon(ti, 1)) === ITEM_HANDS.Both ? 'both' : 'one', skill: weaponSkillUsed(ti) }));
  return out;
}

// --- enemy -> player ---------------------------------------------------------------------------------------------
function enemyToPlayer() {
  const rows = [];
  const career = { strength: 50, intelligence: 50, willpower: 50, agility: 50, endurance: 50, personality: 50, speed: 50, luck: 50, attackModifierFlags: 0, hitPointsPerLevel: 8 };
  const SETS = [['none', null], ['leather', 0x0000], ['chain', 0x0100], ['steel', 0x0201], ['dwarven', 0x0204], ['daedric', 0x0209]];
  for (const id of [0, 7, 15, 16, 24, 27, 30, 145]) {
    if (!ENEMY_BASICS[id]) continue;
    for (const [setName, mat] of SETS) {
      seed(1000 + id * 31 + (mat ?? 7));
      let tot = 0, hits = 0;
      for (let i = 0; i < N; i++) {
        const foe = makeEnemyEntity(id, ENEMY_BASICS[id], { ...career, name: 'foe' }, 10, Math.random);
        if (foe.isClass) equipEnemy(foe, id, 10, Math.random);
        const player = makePlayer({ statsO: { endurance: 50 } });
        if (mat != null) dressArmor(player, mat);
        const d = calculateAttackDamage(foe, player, { weapon: chooseEnemyWeapon(foe.weapon ?? null, ENEMY_BASICS[id]), rolls: Math.random, dfRand: () => Math.floor(Math.random() * 32768), playerReflexes: 2 });
        if (d > 0) { tot += d; hits++; }
      }
      rows.push({ enemyId: id, isClass: id >= 128, playerArmour: setName, hitRate: +(hits / N).toFixed(4), meanPerHit: hits ? +(tot / hits).toFixed(3) : 0, meanPerAttack: +(tot / N).toFixed(3) });
    }
  }
  return rows;
}

// --- main --------------------------------------------------------------------------------------------------------
if (import.meta.url === `file://${process.argv[1].replace(/\\/g, '/')}` || process.argv[1].endsWith('meleeCore.mjs')) {
  const t0 = Date.now();
  fs.mkdirSync(OUT, { recursive: true });
  const probeOut = probes();
  fs.writeFileSync(`${OUT}/melee_core_probes.json`, JSON.stringify(probeOut, null, 1));
  console.error(`probes done ${((Date.now() - t0) / 1000).toFixed(1)}s`);
  const e2p = enemyToPlayer();
  fs.writeFileSync(`${OUT}/melee_enemy_to_player.csv`, toCsv(e2p));
  console.error(`enemy->player done ${((Date.now() - t0) / 1000).toFixed(1)}s`);
  const rows = [];
  for (const foe of FOES) for (const str of STR_GRID) for (const skill of SKILLS_GRID) {
    rows.push(measure({ templateIndex: null, material: 0, skill, str, foeKind: foe }));
    for (const ti of MELEE) for (const mat of MATERIALS) rows.push(measure({ templateIndex: ti, material: mat, skill, str, foeKind: foe }));
  }
  fs.writeFileSync(`${OUT}/melee_core.csv`, toCsv(rows));
  console.error(`grid ${rows.length} rows x ${N} swings done ${((Date.now() - t0) / 1000).toFixed(1)}s`);
  // Speed axis: SPD 50 / 80 / 100 / 115 (115 = the Firmament +15 cap; RRI's anim time stops at 100, to-hit does not).
  const speedRows = [];
  for (const foe of ['monster_av0', 'class_daedric']) for (const str of [50, 100]) for (const skill of [50, 100]) for (const mat of [1, 9]) for (const speed of [50, 80, 100, 115]) {
    if (mat === 1) speedRows.push(measure({ templateIndex: null, material: 0, skill, str, foeKind: foe, speed }));
    for (const ti of MELEE) speedRows.push(measure({ templateIndex: ti, material: mat, skill, str, foeKind: foe, speed }));
  }
  for (const r of speedRows) if (r.speed == null) r.speed = 50;
  fs.writeFileSync(`${OUT}/melee_core_speed.csv`, toCsv(speedRows.map(({ speed, ...r }) => ({ ...r, speed }))));
  console.error(`speed axis ${speedRows.length} rows done ${((Date.now() - t0) / 1000).toFixed(1)}s`);
}
