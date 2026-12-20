#!/usr/bin/env node
// Cross-validation XV-B (2026-11-30): how far can a player's effective skill go on lawful gear, and what do the
// consumers do with it? Diagnostic only, changes nothing at runtime.
//
// 1. Builds a player through the production equip path (equipItem), lays EnhancesSkill rows with the Item Maker's own
//    commit path (enchantmentSettings + enchantDecision + applyEnchantments), rolls Rare skill lines inside their band,
//    checks every piece with itemLaw.itemFindings, then reads skillValue (enchantment fold + entity folds).
// 2. Feeds 100 / 200 / the measured maximum into the production consumers (PCAAO crit, to-hit, hand-to-hand,
//    pacification, run speed, cast cost, trade price, lockpicking, climbing).
// 3. Stat reach: Luck and Speed ceilings through liveStat, bow cadence through the weapon state machine, the Mace of
//    Molag Bal strength loop through its strikes handler, offline cast cost and offline Mercantile.
//
// Run:  node tools/combatAudit/xvOver100.mjs
// Out:  docs/archive/combat-audit/data/xv_skill_ceiling.csv  (+ a JSON summary on stdout)
// Randomness: meleeCore.mjs (imported for its PCAAO install and entity builders) swaps Math.random for a seeded
// mulberry32; every roll here passes a seeded mulberry32 explicitly as well.
import fs from 'node:fs';
import { setPref } from '../../src/ui/uiPrefs.js';
import { LOOT_RARITY_KEY } from '../../src/items/lootRarity.js';
try { setPref(LOOT_RARITY_KEY, true); } catch { /* no pref store in node */ }

const { makePlayer, makeWeapon, makeFoe, mulberry32 } = await import('./meleeCore.mjs');
const { itemFindings } = await import('../../src/items/itemLaw.js');
const { createWeapon } = await import('../../src/combat/enemyEquipment.js');
const { mintCondition } = await import('../../src/items/itemTemplates.js');
const { ARMOR_MATERIAL } = await import('../../src/items/armorMaterials.js');
const { enchantDecision, applyEnchantments, itemEnchantmentPower, MAX_ENCHANTMENTS } = await import('../../src/magic/enchanting.js');
const { enchantmentSettings, primaryPick } = await import('../../src/magic/enchantmentCatalogue.js');
const { computeEnchantmentMods } = await import('../../src/magic/enchantments.js');
const { equipItem, equipTableOf, EQUIP_SLOTS } = await import('../../src/characters/equip.js');
const { computeEntityMods, newMods } = await import('../../src/characters/entityMods.js');
const { skillValue, displaySkillValue, skillCurve, SKILLS, SKILL_KEYS } = await import('../../src/characters/skills.js');
const { EFFECTIVE_SKILL_MAX, effectiveSkill, overcapClimbSpeed } = await import('../../src/characters/skillSoftcap.js');
const { RARE_FLAVOURS, AFFIX_RANGES } = await import('../../src/items/lootRarity.js');
const { statDef } = await import('../../src/net/firmament/firmamentLaw.js');
const { BLESSING_SKILL_MAX } = await import('../../src/systems/legacy/heirloom.js');
const { pcaaoCriticalStrike, pcaaoCritMultiplier, pcaaoSuccessfulHit, pcaaoModules, pcaaoNaturalDamageResistance, pcaaoArmorDamageReductionWithWeapon, PCAAO_HIT_CHANCE_MIN, pcaaoWeaponAttackDamage, SILVER_DOUBLED_CAREERS } = await import('../../src/combat/pcaao.js');
const { calculateAttackDamage, calculateEnemyPacification } = await import('../../src/combat/formulas.js');
const { runSpeed } = await import('../../src/player/motor.js');
const { calculateCastCost, effectCost, CAST_COST_FLOOR } = await import('../../src/magic/spellcost.js');
const { calculateTradePrice } = await import('../../src/trade/shopStock.js');
const { interiorLockpickingChance } = await import('../../src/world/actionSystem.js');
const { liveStat } = await import('../../src/characters/statMods.js');
const { applySpell } = await import('../../src/magic/effects.js');
const { createWeaponMachine, machineAttack, machineStep, getBowCooldownTime, CLASSIC_UPDATE_INTERVAL, BOW_DRAWN_HOLD_FRAME } = await import('../../src/characters/weaponStates.js');
const { SPECIAL_ARTIFACT_HANDLERS, ARTIFACTS, MACE_MAX_INCREASE_ROUNDS } = await import('../../src/items/artifactEffects.js');

const MODULES = pcaaoModules();
const OUT = 'docs/archive/combat-audit/data/xv_skill_ceiling.csv';
const summary = {};

// --- 1. the gear ceiling -----------------------------------------------------------------------------------------
const STAT_KEYS = ['strength', 'intelligence', 'willpower', 'agility', 'endurance', 'personality', 'speed', 'luck'];
function ceilingPlayer(skillId) {
  const skills = new Array(35).fill(100);
  skills[skillId] = 200; // raw hard cap, reachable only for a mastered skill (masterSkills.js:162)
  return {
    isPlayer: true, _online: true, level: 45, stats: Object.fromEntries(STAT_KEYS.map((k) => [k, 100])), skills,
    masteredSkills: [skillId], career: { primarySkills: [skillId], majorSkills: [], minorSkills: [] },
    items: [], activeEffects: [], health: 1000, maxHealth: 1000,
  };
}
const owner = { items: [], activeEffects: [] };
// Every slot the paperdoll folds: 10 jewellery, 2 crystals, 7 armour (shield in the left hand), 4 garments, 1 weapon.
const PIECES = [
  ...[133, 133, 136, 136, 135, 135, 134, 134, 137, 137].map((t) => ({ group: 'Jewellery', templateIndex: t })),
  { group: 'Gems', templateIndex: 3 }, { group: 'Gems', templateIndex: 3 },
  ...[102, 103, 104, 105, 106, 107, 108, 112].map((t) => ({ group: 'Armor', templateIndex: t, material: ARMOR_MATERIAL.Daedric })),
  { group: 'MensClothing', templateIndex: 155 }, { group: 'MensClothing', templateIndex: 155 },
  { group: 'MensClothing', templateIndex: 163 }, { group: 'MensClothing', templateIndex: 153 },
  { weapon: true },
];
const TIER = new Set(['Weapons', 'Armor', 'Jewellery', 'MensClothing', 'WomensClothing']);
function mintPiece(p, skillId, { rare }) {
  let it = p.weapon ? createWeapon(121, 9) : mintCondition({ ...p, flags: 0 });
  if (p.weapon) it = { ...it };
  if (rare && TIER.has(it.group)) {
    const flavours = RARE_FLAVOURS[it.group] ?? RARE_FLAVOURS.Jewellery;
    const f = flavours.find((x) => !x.retired);
    const band = AFFIX_RANGES.skill.rare;
    const others = [0, 1, 2, 3, 5].filter((s) => s !== skillId).slice(0, 2);
    it = { ...it, rarity: 'rare', isIdentified: true, enchantments: [{ type: f.type, param: f.param }],
      affixes: [{ id: 'skill', param: skillId, value: band[1] }, ...others.map((s) => ({ id: 'skill', param: s, value: band[1] }))] };
  }
  // The Item Maker: one EnhancesSkill(skill) row (its picker hides a second copy of the same param), plus the mildest
  // side effect needed to fund 900 points on a low-budget piece.
  const power = [enchantmentSettings('EnhancesSkill', skillId)];
  const side = [];
  if (itemEnchantmentPower(it) < 900) side.push(enchantmentSettings('UserTakesDamage', 1));
  const d = enchantDecision(it, power, side, { gold: 1e9 });
  if (d.kind !== 'enchant') return { it, maker: false, why: d.kind };
  applyEnchantments(it, [...power, ...side], { owner });
  return { it, maker: true };
}
function measureCeiling(skillId, { rare = true, count = PIECES.length, folds = 0 } = {}) {
  const e = ceilingPlayer(skillId);
  const law = [];
  let makers = 0;
  for (const p of PIECES.slice(0, count)) {
    const { it, maker } = mintPiece(p, skillId, { rare });
    const f = itemFindings(it);
    if (f.length) law.push({ templateIndex: it.templateIndex, group: it.group, findings: f });
    if (maker) makers++;
    e.items.push(it);
    equipItem(e, it);
  }
  computeEnchantmentMods(e);
  computeEntityMods(e);
  // The folds not equipped here (Firmament, heirloom, Dagon set) added on the fold channel, read back through skillValue.
  if (folds) { e._mods.skills ??= {}; e._mods.skills[skillId] = (e._mods.skills[skillId] ?? 0) + folds; }
  const worn = equipTableOf(e).filter(Boolean).length;
  return { skill: skillValue(e, skillId), shown: displaySkillValue(e, skillId), worn, makers, unlawful: law,
    enchantPart: e._enchantMods?.skillMods?.[skillId] ?? 0, foldPart: e._mods?.skills?.[skillId] ?? 0 };
}
// Folds not equipped here, read from their own law (upper bounds per source).
const foldCaps = (skillId) => {
  const key = SKILL_KEYS[skillId];
  const firm = statDef(`skill.${key}`)?.max ?? 0;
  const dagon = skillId === SKILLS.CriticalStrike ? 12 : 0; // sigilSets.js:74 Ravager critical [4, 12]
  return { firmament: firm, heirloom: BLESSING_SKILL_MAX, sigilDagon: dagon, total: firm + BLESSING_SKILL_MAX + dagon };
};

// --- law: does the item law accept a second EnhancesSkill row of the same skill that the picker hides? ------------
{
  const amulet = mintCondition({ group: 'Jewellery', templateIndex: 133, flags: 0 });
  const row = enchantmentSettings('EnhancesSkill', SKILLS.CriticalStrike);
  applyEnchantments(amulet, [row, row], { owner });
  const pick = primaryPick('EnhancesSkill', { powers: [row] });
  summary.duplicateEnhancesSkill = {
    lawFindings: itemFindings(amulet), pickerStillOffersSameParam: pick?.kind === 'choose' && pick.options.some((o) => o.param === SKILLS.CriticalStrike),
    rowsPerItemMax: MAX_ENCHANTMENTS + 1, amuletPower: itemEnchantmentPower(amulet),
  };
}

// --- 2. consumers ---------------------------------------------------------------------------------------------------
const rng = (s) => mulberry32(s);
function critRate(crit, luck, n = 20000) {
  const p = makePlayer({ statsO: { luck }, crit });
  const r = rng(11);
  let c = 0;
  for (let i = 0; i < n; i++) if (pcaaoCriticalStrike(p, r)) c++;
  return c / n;
}
// Since fix plan R3.2 the multiplier is exported: x2.0 at 100, then the curve towards x2.8 (D3).
const critMult = (crit) => pcaaoCritMultiplier(crit);
function meanPerHit(build, n = 4000) {
  const r = rng(7);
  const foe = makeFoe('monster_av0');
  let hits = 0, total = 0;
  for (let i = 0; i < n; i++) {
    foe.health = foe.maxHealth * 0.75;
    if (build.weapon) build.weapon.currentCondition = build.weapon.maxCondition; // hold wear out, as meleeCore.mjs does
    const d = calculateAttackDamage(build.player, foe, { weapon: build.weapon, rolls: r, dfRand: () => Math.floor(r() * 32768) });
    if (d > 0) { hits++; total += d; }
  }
  return { hitRate: +(hits / n).toFixed(3), perHit: hits ? +(total / hits).toFixed(2) : 0 };
}
function critBuild(crit) {
  const weapon = makeWeapon(121, 9);
  const player = makePlayer({ str: 100, skill: 100, weapon, crit, statsO: { luck: 100 } });
  return { player, weapon };
}
function h2hBuild(h2h) {
  const player = makePlayer({ str: 100, skill: 100, crit: 100, statsO: { luck: 50 } });
  player.skillOverrides[SKILLS.HandToHand] = h2h;
  return { player, weapon: null };
}
function enemyHitChance(dodging, n = 20000, { level = 30, elite = false } = {}) {
  const foe = makeFoe('class_chain', level); // skill min(100, 5 + 3L) = 95 at level 30
  if (elite) foe.eliteFoe = true;
  const target = makePlayer({ statsO: { agility: 100, speed: 100, luck: 100 } });
  target.skillOverrides[SKILLS.Dodging] = dodging;
  const r = rng(13);
  const toHit = Math.ceil(Math.min(100, 5 + 3 * level) * 1.5);
  let h = 0;
  for (let i = 0; i < n; i++) if (pcaaoSuccessfulHit(foe, target, toHit, 3, r, MODULES)) h++;
  return h / n;
}
function playerHitChance(skill, foeDodging = 0, n = 20000) {
  const foe = makeFoe('class_chain', 30);
  foe.skillOverrides[SKILLS.Dodging] = foeDodging;
  const p = makePlayer({ skill: 50, statsO: {} });
  p.skillOverrides[SKILLS.LongBlade] = skill;
  const r = rng(17);
  let h = 0;
  for (let i = 0; i < n; i++) if (pcaaoSuccessfulHit(p, foe, Math.ceil(skill * 1.5) + 2 + 2 * 9, 3, r, MODULES)) h++;
  return h / n;
}
function pacifyChance(langSkill, skillValueOf, { per = 100, sheathed = true } = {}) {
  const p = makePlayer({ statsO: { personality: per } });
  p.skillOverrides[langSkill] = skillValueOf;
  let ok = 0;
  for (let k = 0; k < 200; k++) if (calculateEnemyPacification(p, langSkill, sheathed, (k + 0.5) / 200, 0)) ok++;
  return ok / 200;
}
const DESTRUCTION_EFFECT = { type: 1, subType: 0, durationBase: 1, durationMod: 1, durationPerLevel: 1, chanceBase: 0, chanceMod: 0, chancePerLevel: 1,
  magnitudeBaseLow: 20, magnitudeBaseHigh: 40, magnitudeLevelBase: 5, magnitudeLevelHigh: 10, magnitudePerLevel: 1 };
const RESTORATION_EFFECT = { ...DESTRUCTION_EFFECT, type: 10, subType: 0 };
function castCost(skill, { online, mixed = false } = {}) {
  const p = makePlayer({});
  p.skillOverrides[SKILLS.Destruction] = skill;
  p.skillOverrides[SKILLS.Restoration] = 50;
  const spell = { name: 'probe', rangeType: 2, effects: mixed ? [DESTRUCTION_EFFECT, RESTORATION_EFFECT] : [DESTRUCTION_EFFECT] };
  const raw = effectCost(DESTRUCTION_EFFECT, (id) => p.skillOverrides[id], { online }).sp;
  return { sp: calculateCastCost(spell, p, { portMods: false, online }).sp, rawEffectSp: raw };
}

const CONSUMERS = {
  [SKILLS.CriticalStrike]: [
    ['crit chance LUC 100 (pcaao.js:280)', (v) => +critRate(v, 100).toFixed(3)],
    ['crit multiplier (pcaao.js pcaaoCritMultiplier)', (v) => +critMult(v).toFixed(2)],
    ['mean per hit, daedric katana STR 100 vs armour-0 monster', (v) => meanPerHit(critBuild(v)).perHit],
  ],
  [SKILLS.Dodging]: [['level-30 class foe (skill 95) hit chance on player (pcaao.js:238, clamp 3..97)', (v) => +enemyHitChance(v).toFixed(3)]],
  [SKILLS.HandToHand]: [['h2h mean per hit STR 100, crit 100 LUC 50 (formulas.js:66-67)', (v) => meanPerHit(h2hBuild(v)).perHit]],
  [SKILLS.Destruction]: [
    ['online cast SP, Destruction row 1,0 (spellcost.js:13)', (v) => castCost(v, { online: true }).sp],
    ['offline cast SP (floored)', (v) => castCost(v, { online: false }).sp],
    ['offline raw effect SP (effectCost)', (v) => castCost(v, { online: false }).rawEffectSp],
  ],
  [SKILLS.Running]: [['run speed m/s at SPD 100 (motor.js:179)', (v) => +runSpeed(100, v).toFixed(2)]],
  [SKILLS.Orcish]: [['orc pacify chance sheathed PER 100 (formulas.js:476)', (v) => pacifyChance(SKILLS.Orcish, v)]],
  [SKILLS.Daedric]: [['daedra pacify chance unsheathed PER 100', (v) => pacifyChance(SKILLS.Daedric, v, { sheathed: false })]],
  [SKILLS.LongBlade]: [
    ['player hit chance vs class foe Dodging 0 (pcaao.js:793)', (v) => +playerHitChance(v, 0).toFixed(3)],
    ['player hit chance vs class foe Dodging 100', (v) => +playerHitChance(v, 100).toFixed(3)],
  ],
  [SKILLS.Etiquette]: [['humanoid pacify chance sheathed PER 100', (v) => pacifyChance(SKILLS.Etiquette, v)]],
  [SKILLS.Lockpicking]: [['interior lock chance L20 lock 15 (actionSystem.js:147)', (v) => interiorLockpickingChance(20, 15, v)]],
  [SKILLS.Mercantile]: [
    ['online buy price of a 1000 gp item, quality 10 (shopStock.js:500)', (v) => calculateTradePrice(1000, 10, { mercantile: v, personality: 100 }, false, { online: true })],
    ['offline buy price, same item', (v) => calculateTradePrice(1000, 10, { mercantile: v, personality: 100 }, false, { online: false })],
    ['offline sell price, same item', (v) => calculateTradePrice(1000, 10, { mercantile: v, personality: 100 }, true, { online: false })],
  ],
  [SKILLS.Backstabbing]: [['backstab x3 chance (pcaao.js:272)', (v) => Math.min(1, v / 100)]],
  [SKILLS.Climbing]: [['overcap climb speed mult (skillSoftcap.js:47)', (v) => overcapClimbSpeed(v)]],
};

// Fix plan R3.4 (owner decision D1 Option A): skillValue passes the earned skill plus every bonus through one curve
// (whole to 140, bending towards 200), so the legal max is read through skillValue with the folds added. Columns run
// in skill order: 100, 140, the legal max, 200 (the curve's asymptote: no gear reaches it), and 999 fed straight to the
// consumer (what a skill override, as foes carry, would see: the per-consumer bounds). `better` is the direction a
// player gains in; `monotone` checks 100 -> 140 -> max -> 200 -> 999 never loses (sampling noise 0.01 allowed).
// RUNAWAY rows are spec B s.2's (XV-B rows 17-21): crit, Dodging, Hand-to-Hand, languages, Running, offline Mercantile.
const RUNAWAY = new Set(['CriticalStrike', 'Dodging', 'HandToHand', 'Orcish', 'Daedric', 'Etiquette', 'Running', 'Mercantile']);
const LOWER_IS_BETTER = /hit chance on player|cast SP|raw effect SP|buy price/;
const rows = [];
const ceilings = {};
for (const id of Object.keys(CONSUMERS).map(Number)) {
  const c = measureCeiling(id);
  const folds = foldCaps(id);
  const max = measureCeiling(id, { folds: folds.total }).skill;
  ceilings[SKILL_KEYS[id]] = { ...c, folds, legalMax: max };
  for (const [consumer, fn] of CONSUMERS[id]) {
    const at = { at_100: fn(100), at_140: fn(140), at_max: fn(max), at_200: fn(200), at_999: fn(999) };
    const better = LOWER_IS_BETTER.test(consumer) ? -1 : 1;
    const seq = [at.at_100, at.at_140, at.at_max, at.at_200, at.at_999].map((v) => better * v);
    const tol = (v) => Math.max(0.01, Math.abs(v) * 0.01);
    const monotone = seq.every((v, i) => i === 0 || v >= seq[i - 1] - tol(seq[i - 1]));
    rows.push({ skill: SKILL_KEYS[id], effective_base: effectiveSkill(200), gear_measured: c.skill, other_fold_caps: folds.total, legal_max: max,
      consumer, ...at, better: better > 0 ? 'higher' : 'lower', runaway: RUNAWAY.has(SKILL_KEYS[id]), monotone });
  }
}
summary.ceilings = ceilings;
// R3.4 acceptance: every RUNAWAY row bounded (the legal max sits under the curve's asymptote, and the per-consumer
// bounds hold even at 999), no row decreasing with skill.
{
  const run = rows.filter((r) => r.runaway);
  const get = (skill, re) => rows.find((r) => r.skill === skill && re.test(r.consumer));
  const crit = get('CriticalStrike', /multiplier/), dodge = get('Dodging', /hit chance/), orc = get('Orcish', /pacify/), dae = get('Daedric', /pacify/);
  const checks = {
    legalMaxUnderAsymptote: Object.values(ceilings).every((c) => c.legalMax < 200 && c.legalMax <= skillCurve(1e9)),
    critMultiplierAtMost28: Math.max(crit.at_max, crit.at_200, crit.at_999) <= 2.8,
    critChanceAtMost60: get('CriticalStrike', /chance/).at_999 <= 0.62,
    dodgingFoeHitAtLeast70AtMax: dodge.at_max >= 0.7,
    dodgingNeverPinsToFloor: dodge.at_999 > 0.03 + 0.01,
    pacifyAtMost65: Math.max(orc.at_999, dae.at_999) <= 0.65 + 0.005,
    handToHandPast100AtMost40pct: get('HandToHand', /mean per hit/).at_999 <= get('HandToHand', /mean per hit/).at_100 * 1.4 + 0.5,
  };
  // The boss floor: Dodging cannot push an elite under 50% (a level-8 class foe, weak enough for Dodging to matter).
  const bossFloor = { plainL8: [0, 100, 196].map((d) => +enemyHitChance(d, 20000, { level: 8 }).toFixed(3)), eliteL8: [0, 100, 196].map((d) => +enemyHitChance(d, 20000, { level: 8, elite: true }).toFixed(3)) };
  checks.eliteKeepsHalfAgainstDodging = bossFloor.eliteL8[2] >= Math.min(bossFloor.eliteL8[0], 0.5) - 0.02;
  summary.r34 = { checks, bossFloor, everyRunawayBounded: Object.values(checks).every(Boolean), noRowDecreasing: rows.every((r) => r.monotone),
    decreasing: rows.filter((r) => !r.monotone).map((r) => `${r.skill}: ${r.consumer}`), runawayRows: run.length };
}
summary.ceilingSteps = Object.fromEntries([0, 1, 5, 10, 25].map((n) => [n, measureCeiling(SKILLS.CriticalStrike, { count: n }).skill]));
summary.ceilingNoRare = measureCeiling(SKILLS.CriticalStrike, { rare: false }).skill;
summary.EFFECTIVE_SKILL_MAX = EFFECTIVE_SKILL_MAX;

// --- 3. stat reach --------------------------------------------------------------------------------------------------
const eff = (o) => ({ type: 9, subType: 6, durationBase: 2, durationMod: 0, durationPerLevel: 1, chanceBase: 0, chanceMod: 0, chancePerLevel: 1,
  magnitudeBaseLow: 10, magnitudeBaseHigh: 10, magnitudeLevelBase: 0, magnitudeLevelHigh: 0, magnitudePerLevel: 1, ...o });
function statWith(stat, subType, { firmament = 15, fortify = 100, pcts = [] } = {}) {
  const e = { isPlayer: true, stats: { [stat]: 100 }, activeEffects: [], maxHealth: 100, health: 100, _mods: newMods() };
  e._mods.statMax[stat] = firmament; e._mods.stats[stat] = firmament;
  const r = rng(3);
  if (fortify) applySpell({ name: 'fort', rangeType: 0, effects: [eff({ subType, magnitudeBaseLow: fortify, magnitudeBaseHigh: fortify })] }, 10, e, {}, r, { entity: e });
  for (const pct of pcts) applySpell({ name: `p${pct}`, rangeType: 0, effects: [eff({ subType, combatPercent: pct })] }, 10, e, {}, r, { entity: e });
  return liveStat(e, stat);
}
const luck115 = statWith('luck', 7);
summary.luck = { ceilingNoCombatPercent: luck115, critChanceAtCeiling_crit140: critRate(140, luck115), critChanceAtCeiling_crit200: critRate(200, luck115),
  note: 'no ability fortify targets Luck (subType 7) with combatPercent; statMax sources are Firmament (+15) and Molag Bal (strength only)' };
const SPEED_SETS = { firmamentOnly: [], sta05Set: [8, 12, 14, 10, 6], allDistinct: [6, 8, 10, 12, 14, 18] };
summary.speed = Object.fromEntries(Object.entries(SPEED_SETS).map(([k, pcts]) => [k, statWith('speed', 6, { pcts })]));
// Bow cadence: draw (StrikeUp to the held frame), release (StrikeDown), wait out the cooldown; 60 s at 60 fps.
function bowShotsPerSecond(liveSpeed, mult = 1, fps = 60) {
  const m = createWeaponMachine(true);
  const dt = 1 / fps;
  let shots = 0;
  const T = 60;
  m.cooldown = mult === 1 ? null : getBowCooldownTime(liveSpeed) * mult;
  while (m.now < T) {
    if (m.state === 'Idle') machineAttack(m, 'StrikeUp');
    else if (m.state === 'StrikeUp' && m.frame >= BOW_DRAWN_HOLD_FRAME) machineAttack(m, 'StrikeDown');
    const ev = machineStep(m, dt, liveSpeed);
    if (ev.includes('hit')) shots++;
  }
  return +(shots / T).toFixed(3);
}
summary.bow = Object.fromEntries([50, 100, 115, 150, summary.speed.sta05Set, 180, summary.speed.allDistinct].map((s) => [s, {
  cooldownS: +getBowCooldownTime(s).toFixed(3), bowShotsPerS: bowShotsPerSecond(s), crossbowShotsPerS: bowShotsPerSecond(s, 2) }]));
summary.bow.CLASSIC_UPDATE_INTERVAL = CLASSIC_UPDATE_INTERVAL;
// Since fix plan S3a.7 the cooldown is floored at 0.35 s before the crossbow / ballista multipliers.
summary.bow.cooldownFloorHolds = Object.entries(summary.bow).every(([k, v]) => !Number.isFinite(Number(k)) || v.cooldownS >= 0.35);

// Mace of Molag Bal: strike a 0-magicka target N times within the decay window and read live Strength.
{
  const handler = SPECIAL_ARTIFACT_HANDLERS.get(ARTIFACTS.MaceOfMolagBal);
  const p = { isPlayer: true, stats: { strength: 100, endurance: 100, willpower: 100 }, activeEffects: [], magicka: 0, maxMagicka: 100 };
  const target = { isPlayer: false, stats: { strength: 80, willpower: 30 }, career: {}, activeEffects: [], magicka: 0 };
  const r = rng(5);
  const trace = {};
  let landed = 0;
  for (let i = 1; i <= 200; i++) {
    const res = handler.strikes({ entity: p, target, damage: 10, nowMinutes: i * 0.1, rolls: r });
    if (res) landed++;
    if ([1, 10, 25, 50, 100, 200].includes(i)) {
      const nat = pcaaoNaturalDamageResistance(p);
      trace[i] = { landed, liveSTR: liveStat(p, 'strength'), naturalResist: +nat.toFixed(3), targetLiveSTR: liveStat(target, 'strength') };
    }
  }
  // The same player through daedric plate (body part 3), 100 edged damage, as MEL-06's probe.
  const plate = { ...makePlayer({}), stats: p.stats, activeEffects: p.activeEffects };
  for (const [ti, slot] of [[102, 'ChestArmor'], [104, 'LegsArmor'], [103, 'Gloves'], [105, 'LeftArm'], [106, 'RightArm'], [107, 'Head'], [108, 'Feet']]) {
    const it = mintCondition({ group: 'Armor', templateIndex: ti, material: ARMOR_MATERIAL.Daedric, flags: 0 });
    it.currentCondition = it.maxCondition;
    equipTableOf(plate)[EQUIP_SLOTS[slot]] = it; plate.items.push(it);
  }
  const nat = pcaaoNaturalDamageResistance(plate);
  const through = pcaaoArmorDamageReductionWithWeapon(makePlayer({}), plate, 100, makeWeapon(120, 9), 3, nat, MODULES);
  summary.molagBal = { trace, decayWindowGameMinutes: MACE_MAX_INCREASE_ROUNDS, finalNaturalResist: +nat.toFixed(3), daedricEdged100Taken: through,
    playerDamageModifier: Math.floor((liveStat(p, 'strength') - 50) / 10),
    // Since fix plan S3a.2 the gain is what was really drained, at most +30 (D11a): STR 100 ends at <= 130.
    strengthCapHolds: liveStat(p, 'strength') <= 100 + 30 };
}

// Offline / online cast cost with a mixed-school spell (the negative Destruction term cancels the Restoration term).
summary.castCost = Object.fromEntries([100, 110, 111, 200, 400].map((s) => [s, {
  online: castCost(s, { online: true }).sp, offline: castCost(s, { online: false }).sp, offlineRawEffect: castCost(s, { online: false }).rawEffectSp,
  offlineMixed: castCost(s, { online: false, mixed: true }).sp, onlineMixed: castCost(s, { online: true, mixed: true }).sp }]));
summary.castCost.CAST_COST_FLOOR = CAST_COST_FLOOR;
// Offline Mercantile: the first skill where the 1000 gp buy price reaches <= 1, and the sell price there.
{
  let first = null;
  for (let m = 100; m <= 1500; m++) if (calculateTradePrice(1000, 10, { mercantile: m, personality: 100 }, false, { online: false }) <= 1) { first = m; break; }
  summary.mercantileOffline = { firstSkillBuyAtMost1: first, buyThere: first && calculateTradePrice(1000, 10, { mercantile: first, personality: 100 }, false, { online: false }),
    sellThere: first && calculateTradePrice(1000, 10, { mercantile: first, personality: 100 }, true, { online: false }),
    buyAt1000: calculateTradePrice(1000, 10, { mercantile: 1000, personality: 100 }, false, { online: false }) };
}
// S4.6 (magic/economy lane): both lanes haggle at Mercantile/Personality <= 100, so the legal max 1,004 buys and sells
// at the 100 price; offline cast cost floors each effect at 0, so a Destruction 200 term no longer cancels Restoration.
{
  const at = (m, selling, online) => calculateTradePrice(1000, 10, { mercantile: m, personality: 100 }, selling, { online });
  summary.s46Haggle = Object.fromEntries([false, true].map((online) => [online ? 'online' : 'offline',
    { buyAt100: at(100, false, online), buyAt1004: at(1004, false, online), sellAt100: at(100, true, online), sellAt1004: at(1004, true, online) }]));
  summary.s46CastCost = { offlineMixedDestr200: castCost(200, { online: false, mixed: true }).sp, offlineMixedDestr110: castCost(110, { online: false, mixed: true }).sp };
}
summary.hitFloor = PCAAO_HIT_CHANCE_MIN;

// Silver vs Vampire (28) and Vampire Ancient (30): the same silver longsword roll against both careers.
{
  const silver = makeWeapon(120, 2), steel = makeWeapon(120, 1);
  const p = makePlayer({ str: 50, skill: 100 });
  const mean = (w, careerIndex) => {
    const r = rng(23);
    const foe = { ...makeFoe('monster_av0'), careerIndex };
    let t = 0;
    for (let i = 0; i < 4000; i++) t += pcaaoWeaponAttackDamage(p, foe, 0, 0, w, r, MODULES);
    return +(t / 4000).toFixed(2);
  };
  summary.silver = { SILVER_DOUBLED_CAREERS, vampire28: { silver: mean(silver, 28), steel: mean(steel, 28) }, vampireAncient30: { silver: mean(silver, 30), steel: mean(steel, 30) },
    // Since fix plan S3a.4 the Vampire Ancient takes the silver double as the Vampire does.
    ancientDoubles: mean(silver, 30) > 1.8 * mean(steel, 30) };
}

// --- write ----------------------------------------------------------------------------------------------------------
const keys = Object.keys(rows[0]);
const cell = (v) => (/[",\n]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : String(v));
fs.writeFileSync(OUT, [keys.join(','), ...rows.map((r) => keys.map((k) => cell(r[k])).join(','))].join('\n') + '\n');
console.log(JSON.stringify(summary, null, 1));
console.log(`wrote ${OUT} (${rows.length} rows)`);
