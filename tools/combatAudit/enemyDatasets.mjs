#!/usr/bin/env node
// COMBAT AUDIT (ENM): every enemy type's stats as the live game builds them, and what a reference player meets at each
// encounter level. Diagnostic only: imports production modules, changes nothing at runtime.
// Run: node tools/combatAudit/enemyDatasets.mjs [--arena2 <dir>] [--n 600] [--vanilla]
// ARENA2: --arena2, else $ARENA2_PATH, else ../bunnyfall-data/ARENA2. A missing ARENA2 or career is an error (monster
// and class careers hold Speed, resistances and tolerances; a silent fallback wrote Speed 50 and no resistances).
// Enemy swing rate is fed liveStat(e, 'speed') as the four live hosts do (cityGuards.js, exteriorFoes.js,
// dungeonContext.js x2), so a career Speed of 120 swings at a live 100. Native encounter levels scan the tables the
// live encounter door serves (DEX/MUDEX tables when DEX is on, the classic ones with --vanilla).
// The reference player swings a Longsword with the melee rework loaded (straight-blade steady floor), at the swing
// period the production PlayerWeapon machine measures with RRI's anim time (playerSwingPeriod.mjs).
// Writes docs/archive/combat-audit/data/enemies.csv and enemy_variants.csv.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { installEnemyExpansion } from '../../src/mods/enemyExpansion/dexInstall.js';
import { ENEMY_BASICS, enemyDisplayName, enemyEntityType } from '../../src/characters/enemyBasics.js';
import { makeEnemyEntity, loadEnemyCareer } from '../../src/characters/enemyEntity.js';
import { enemySpellIndices } from '../../src/characters/enemySpells.js';
import { EnemyAttack } from '../../src/characters/enemyAttack.js';
import { withinYaw } from '../../src/characters/enemyMotor.js';
import { pcaaoModules, pcaaoAttackDamage } from '../../src/combat/pcaao.js';
import { assignEnemyStartingEquipment, equipmentVariantFor } from '../../src/combat/enemyEquipment.js';
import { chooseEnemyWeapon } from '../../src/combat/formulas.js';
import { mintCondition } from '../../src/items/itemTemplates.js';
import { EQUIP_SLOTS, equipTableOf } from '../../src/characters/equip.js';
import { SKILLS } from '../../src/characters/skills.js';
import { ENCOUNTER_TABLES } from '../../src/characters/encounterTables.js';
import { encounterTableChoices, boundEarlySlots } from '../../src/characters/encounterTableDoor.js';
import { foeTimerLevel, placeStep } from '../../src/combat/balance/foes.js';
import { liveStat } from '../../src/characters/statMods.js';
import '../../src/combat/meleeRework.js';
import { installRoleplayRealismItems } from '../../src/mods/rriInstall.js';
import { installRoleplayRealism } from '../../src/mods/rrInstall.js';
import { buildAt, mulberry } from '../heroMeasure.mjs';
import { CHAMPION_HEALTH, CHAMPION_DAMAGE } from '../../src/characters/champions.js';
import * as EF from '../../src/characters/eliteFoes.js';
import { ENEMY_SCALING, foeShare } from '../../src/characters/skillSoftcap.js';
import { SUPER_HEALTH_SCALE, SUPER_DAMAGE_SCALE } from '../../src/world/sdDungeon.js';
import { ELITE_HEALTH_SCALE, ELITE_DAMAGE_SCALE } from '../../src/world/spawnedDungeons.js';
import { WILD_FOE_HEALTH_MULT, WILD_FOE_DAMAGE_MULT, WILD_RING_LOOT } from '../../src/world/wildZone.js';
import { BLIGHT_FOE_MULT } from '../../src/world/wild/cromwark.js';

const arg = (name, dflt) => { const i = process.argv.indexOf(`--${name}`); return i > 0 ? process.argv[i + 1] : dflt; };
const ARENA2 = arg('arena2', process.env.ARENA2_PATH ?? '../bunnyfall-data/ARENA2');
if (!fs.existsSync(ARENA2) || !fs.statSync(ARENA2).isDirectory()) {
  throw new Error(`enemyDatasets: ARENA2 not found at '${path.resolve(ARENA2)}'. Run sh tools/fetch-data.sh and set ARENA2_PATH or pass --arena2.`);
}
const N = Number(arg('n', 600));
const VANILLA = process.argv.includes('--vanilla');
const OUT = 'docs/archive/combat-audit/data';
// --levels 1,5,10 checks other encounter levels (the committed dataset keeps the five below).
const LEVELS = arg('levels', '1,10,20,30,40').split(',').map(Number);
// The reference player's plain Longsword swing period by level, from the production weapon machine (own process).
const PLAYER_SWING_S = JSON.parse(execFileSync(process.execPath, [path.join(import.meta.dirname, 'playerSwingPeriod.mjs'), ...LEVELS.map(String)], { encoding: 'utf8' }));

// The boot's installs before DEX (scenes/shared.js:733-739): RRI (template patches, weapon damage override, enemy
// equipment assigner) and RR; DEX then wraps RRI's enemy equipment with its own kits.
installRoleplayRealismItems();
installRoleplayRealism();
const dex = VANILLA ? { loaded: false, mudex: false, enemies: 0 } : installEnemyExpansion({ log: () => {} });
const fetchBytes = async (name) => new Uint8Array(fs.readFileSync(path.join(ARENA2, name)));

const OVERHAUL = { Enabled: true, equipmentDamageEnhanced: false, fadingEnchantedItems: false, fixedStrengthDamageModifier: true, armorHitFormulaRedone: true, criticalStrikesIncreaseDamage: true, conditionBasedEffectiveness: true, softMaterialRequirements: true };
const MODS = pcaaoModules((k) => OVERHAUL[k], () => undefined);
const stats = (o) => ({ strength: 50, intelligence: 50, willpower: 50, agility: 50, endurance: 50, personality: 50, speed: 50, luck: 50, ...o });
const skillsAll = (v, o = {}) => ({ ...Object.fromEntries(Array.from({ length: 35 }, (_, i) => [i, v])), ...o });
const ARMOR = [[102, 'ChestArmor'], [103, 'Gloves'], [104, 'LegsArmor'], [105, 'LeftArm'], [106, 'RightArm'], [107, 'Head'], [108, 'Feet']];
// The reference player of tools/heroMeasure.mjs (same anchors), extended past 30 by +10 HP a level.
function refBuild(L) { const B = buildAt(Math.min(30, L)); if (L > 30) { B.level = L; B.hp += 10 * (L - 30); } else B.level = L; return B; }
function mkPlayer(B) {
  const p = { isPlayer: true, level: B.level, raceId: 1, stats: stats({ strength: B.STR, agility: B.AGI, endurance: B.END, speed: B.SPD, luck: B.LUC, willpower: B.WIL }),
    skills: skillsAll(B.other, { [SKILLS.LongBlade]: B.LB, [SKILLS.CriticalStrike]: B.crit, [SKILLS.Dodging]: B.dodge }),
    career: { weaponArmorShieldsBitfield: 0, abilityFlagsAndSpellPointsBitfield: 0 }, health: 1e6, maxHealth: 1e6, items: [], armorValues: new Array(7).fill(100), reflexes: 2, biographyAvoidHitMod: 0 };
  const table = equipTableOf(p);
  const material = B.pmat < 0 ? 0x0100 : 0x0200 + B.pmat;
  for (const [ti, slot] of ARMOR) { const it = mintCondition({ group: 'Armor', templateIndex: ti, material, name: `a${ti}` }); it.currentCondition = it.maxCondition; table[EQUIP_SLOTS[slot]] = it; p.items.push(it); }
  const w = mintCondition({ group: 'Weapons', templateIndex: 120, material: B.wmat, flags: 0, name: 'Longsword' });
  w.maxCondition = 1e9; w.currentCondition = 1e9; table[EQUIP_SLOTS.RightHand] = w; p.items.push(w);
  return { p, w };
}

// Attack cadence: the real EnemyAttack against a target standing in reach and in sight, counted over 10 minutes.
const YAW = [0, Math.PI, Math.PI / 2, -Math.PI / 2].find((y) => withinYaw(y, 0, 1.5, 22.5)) ?? 0;
function swingsPerMin(liveSpeed, playerLevel, seed = 1) {
  const r = mulberry(seed);
  const atk = new EnemyAttack({ liveSpeed, playerLevel, reflexes: 2, rolls: r });
  const ai = { _dist: 1.5, feet: [0, 0, 0], yaw: YAW, inSight: true, detected: true, canAct: true, giveUpTimer: 5, lastKnownTargetPos: [0, 0, 1.5], target: { isPlayer: true } };
  const dt = 1 / 60, T = 600;
  let last = 0;
  for (let t = 0; t < T; t += dt) atk.update(dt, ai, [0, 0, 1.5]);
  last = atk.swingSeq;
  return (last / T) * 60;
}

const TOL = ['Paralysis', 'Magic', 'Poison', 'Fire', 'Frost', 'Shock', 'Disease'];
const flags = (v) => TOL.filter((_, i) => (v ?? 0) & (1 << i)).join('|');

// Where an enemy can come up in the encounter tables the live door serves (encounterTableDoor.js
// encounterTableChoices: every DEX/MUDEX alternative for an index when DEX is on, else the classic table): slot i is in
// the main band at levels i-3..i+3, and slots 14-19 are the whole band from level 17 up.
const TABLE_COUNT = Math.max(ENCOUNTER_TABLES.length, 64);
const LIVE_TABLES = Array.from({ length: TABLE_COUNT }, (_, i) => encounterTableChoices(i)).flat();
function nativeLevels(id) {
  let lo = Infinity, hi = -Infinity, n = 0;
  for (const t of LIVE_TABLES) t.forEach((x, i) => { if (x === id) { n++; lo = Math.min(lo, Math.max(1, i - 3)); hi = Math.max(hi, i >= 14 ? 45 : i + 3); } });
  return n ? { lo, hi, n } : { lo: '', hi: '', n: 0 };
}
// R4.3: what a draw at encounter level L can really give: every table of every index as the door serves it at that
// level (the early-slot rule applied, encounterTableDoor.js boundEarlySlots), read over the 80% band's slots
// (encounters.js chooseRandomEnemy: L-3..L+3, 0..5 below level 4, 14..19 from level 17).
const NATIVE_AT = new Map();
function nativeAt(L) {
  if (NATIVE_AT.has(L)) return NATIVE_AT.get(L);
  const set = new Set();
  for (let i = 0; i < TABLE_COUNT; i++) for (const raw of encounterTableChoices(i)) {
    const t = boundEarlySlots(i, raw, L);
    let min = L - 3, max = L + 3;
    if (min < 0) { min = 0; max = 5; }
    if (max > 19) { min = 14; max = 19; }
    if (max + 1 > t.length) { max = t.length - 1; min = Math.max(0, max - 5); }
    for (let k = min; k <= max; k++) set.add(t[k]);
  }
  NATIVE_AT.set(L, set);
  return set;
}

const ids = Object.keys(ENEMY_BASICS).map(Number).filter((id) => enemyEntityType(id) && ENEMY_BASICS[id]?.maleTexture != null).sort((a, b) => a - b);
const rows = [];
const variantRows = [];
const equipFailures = new Map();
// Production code below that rolls with Math.random (none known on this path) draws from a seeded source instead.
const realRandom = Math.random;
Math.random = mulberry(4242);
const VARIANTS = [
  ['plain', 1, 1],
  ['champion', CHAMPION_HEALTH, CHAMPION_DAMAGE],
  ['champion-mighty', CHAMPION_HEALTH, CHAMPION_DAMAGE * 1.5],
  ['champion-stalwart', CHAMPION_HEALTH * 1.5, CHAMPION_DAMAGE],
  ['elite-overworld', EF.ELITE_FOE_HEALTH_MULT, EF.ELITE_FOE_DAMAGE_MULT],
  ['elite-dungeon-foe', ELITE_HEALTH_SCALE, ELITE_DAMAGE_SCALE],
  ['elite-in-elite-dungeon', EF.ELITE_FOE_ELITE_DUNGEON_HEALTH_MULT, EF.ELITE_FOE_ELITE_DUNGEON_DAMAGE_MULT],
  ['super-dungeon-foe', SUPER_HEALTH_SCALE, SUPER_DAMAGE_SCALE],
  ['elite-in-super-dungeon', EF.ELITE_FOE_SUPER_DUNGEON_HEALTH_MULT, EF.ELITE_FOE_SUPER_DUNGEON_DAMAGE_MULT],
  // R4.3 (ENM-05): the wild ring stacks through the place bound (wildZone.js applyWildFoe -> balance/foes.js placeStep).
  ['wild-ring1', placeStep(1, WILD_FOE_HEALTH_MULT * WILD_RING_LOOT[0], 'health'), placeStep(1, WILD_FOE_DAMAGE_MULT * WILD_RING_LOOT[0], 'damage')],
  ['wild-ring4', placeStep(1, WILD_FOE_HEALTH_MULT * WILD_RING_LOOT[3], 'health'), placeStep(1, WILD_FOE_DAMAGE_MULT * WILD_RING_LOOT[3], 'damage')],
  ['elite-wild-ring4', EF.ELITE_FOE_HEALTH_MULT * placeStep(EF.ELITE_FOE_HEALTH_MULT, WILD_FOE_HEALTH_MULT * WILD_RING_LOOT[3], 'health'), EF.ELITE_FOE_DAMAGE_MULT * placeStep(EF.ELITE_FOE_DAMAGE_MULT, WILD_FOE_DAMAGE_MULT * WILD_RING_LOOT[3], 'damage')],
  ['staff-boss(x10hp)', EF.STAFF_BOSS_HEALTH_MULT, EF.STAFF_BOSS_DAMAGE_MULT],
];

for (const id of ids) {
  const basics = ENEMY_BASICS[id];
  const kind = enemyEntityType(id);
  const career = await loadEnemyCareer(id, fetchBytes);
  if (!career) throw new Error(`enemyDatasets: no career for enemy #${id} (ARENA2 at '${path.resolve(ARENA2)}' incomplete?)`);
  const name = enemyDisplayName(id) ?? `#${id}`;
  const src = id >= 256 ? 'DEX' : 'classic';
  const nat = nativeLevels(id);
  for (const L of LEVELS) {
    const B = refBuild(L);
    let hpSum = 0, hpMin = Infinity, hpMax = 0, taken = 0, dealt = 0, hits = 0, maxTaken = 0, level = 0, armorAvg = 0, wName = '';
    let spells = '', liveSpeed = 0, timerLevel = L;
    for (let s = 0; s < N; s++) {
      const r = mulberry(id * 7919 + L * 104729 + s);
      const e = makeEnemyEntity(id, basics, career, L, r);
      level = e.level;
      if (s === 0) { liveSpeed = liveStat(e, 'speed'); timerLevel = foeTimerLevel(e); }
      if (s === 0) spells = enemySpellIndices(e).map((x) => `0x${x.toString(16)}`).join(' ');
      hpSum += e.maxHealth; hpMin = Math.min(hpMin, e.maxHealth); hpMax = Math.max(hpMax, e.maxHealth);
      let weapon = null;
      const variant = equipmentVariantFor(e.careerIndex, e.isClass, r);
      if (variant != null) {
        try {
          const eq = assignEnemyStartingEquipment(e, variant, L, { rolls: r });
          if (eq?.armorValues) e.armorValues = eq.armorValues;
          weapon = eq?.rightHand ? { ...eq.rightHand, maxCondition: 1e9, currentCondition: 1e9 } : null;
          if (weapon && !e.isClass) weapon = chooseEnemyWeapon(weapon, e.basics);
          if (s === 0 && weapon) wName = String(weapon.templateIndex);
        } catch (err) { weapon = null; equipFailures.set(id, String(err?.message ?? err)); }
      }
      armorAvg += e.armorValues.reduce((a, v) => a + v, 0) / 7;
      const { p, w } = mkPlayer(B);
      const d = pcaaoAttackDamage(p, e, { weapon: w, rolls: r, dfRand: () => Math.floor(r() * 32768), modules: MODS });
      dealt += d;
      // R4.3: the foe's damageScale (its growth past the row's level, 13 C5) applies at the blow's tail (formulas.js).
      const t = pcaaoAttackDamage(e, p, { weapon, rolls: r, dfRand: () => Math.floor(r() * 32768), modules: MODS, playerReflexes: 2 }) * (e.damageScale ?? 1);
      taken += t; if (t > 0) hits++; maxTaken = Math.max(maxTaken, t);
    }
    const speed = liveSpeed;
    // R4.3 (D20): the melee timer reads the foe's own level (enemyAttack.js `foe`), as the hosts now hand it.
    const spm = swingsPerMin(speed, timerLevel, id + L);
    const hp = hpSum / N, perAttack = taken / N, dealtPer = dealt / N;
    const spans = [[basics.minDamage, basics.maxDamage], [basics.minDamage2, basics.maxDamage2], [basics.minDamage3, basics.maxDamage3]]
      .map(([a, b]) => [a ?? 0, b ?? 0]).filter(([a]) => a > 0);
    // The row as minted (DEX/MUDEX row editors run at mint): read back from one entity.
    const mint = makeEnemyEntity(id, basics, career, L, () => 0.5).basics;
    const mSpans = [[mint.minDamage, mint.maxDamage], [mint.minDamage2, mint.maxDamage2], [mint.minDamage3, mint.maxDamage3]].map(([a, b]) => [a ?? 0, b ?? 0]).filter(([a]) => a > 0);
    const dps = (perAttack * spm) / 60;
    const playerDps = dealtPer / PLAYER_SWING_S[L];
    const ttk = playerDps > 0 ? hp / playerDps : Infinity;
    const ttd = dps > 0 ? B.hp / dps : Infinity;
    const row = {
      id, name, kind, src, team: mint.team ?? 'PlayerEnemy', behaviour: mint.behaviour ?? 'General', encL: L, level,
      hpMin: kind === 'class' ? hpMin : mint.minHealth, hpMax: kind === 'class' ? hpMax : mint.maxHealth, hpAvg: +hp.toFixed(1),
      spans: mSpans.map(([a, b]) => `${a}-${b}`).join(' '), attacksPerCycle: kind === 'class' ? 1 : mSpans.length,
      rawPerCycle: kind === 'class' ? '' : +(mSpans.reduce((a, [x, y]) => a + 0.5 * (x + y) / 2, 0)).toFixed(1),
      rawMaxPerCycle: kind === 'class' ? '' : mSpans.reduce((a, [, y]) => a + y, 0),
      armorValue: mint.armorValue ?? '', armorAvg: +(armorAvg / N).toFixed(1), minMetalToHit: mint.minMetalToHit ?? -1,
      careerSpeed: career.speed, speed, swingsPerMin: +spm.toFixed(1),
      resist: flags(career?.resistanceFlags), immune: flags(career?.immunityFlags), lowTol: flags(career?.lowToleranceFlags), critWeak: flags(career?.criticalWeaknessFlags),
      spells, weaponTpl: wName,
      nativeLo: nat.lo, nativeHi: nat.hi, tableSlots: nat.n, nativeHere: nativeAt(L).has(id) ? 1 : 0,
      playerHp: B.hp, playerSwingS: PLAYER_SWING_S[L], takenPerAttack: +perAttack.toFixed(2), hitRate: +(hits / N).toFixed(2), maxTakenSeen: maxTaken,
      incomingDps: +dps.toFixed(2), playerDealtPerSwing: +dealtPer.toFixed(2), ttkS: +ttk.toFixed(1), ttdS: +ttd.toFixed(1),
      killCostPctHp: +(100 * (ttk * dps) / B.hp).toFixed(1),
    };
    rows.push(row);
    if (L === 1 || L === 20 || L === 40) for (const [v, hm, dm] of VARIANTS) {
      const share = foeShare(level, kind === 'class');
      variantRows.push({ id, name, encL: L, variant: v, hpAvg: Math.round(hp * hm), dmgMult: +dm.toFixed(2), incomingDps: +(dps * dm).toFixed(2),
        ttkS: +(ttk * hm).toFixed(1), ttdS: +(ttd / dm).toFixed(1), killCostPctHp: +(100 * (ttk * hm * dps * dm) / B.hp).toFixed(1),
        placeFullHpMult: +(1 + ENEMY_SCALING.veteran.health * share).toFixed(2), placeFullDmgMult: +(1 + ENEMY_SCALING.veteran.damage * share).toFixed(2), blightDmgMult: BLIGHT_FOE_MULT });
    }
  }
}

Math.random = realRandom;
if (equipFailures.size) console.warn(`equipment assignment threw for ${equipFailures.size} enemy types: ${[...equipFailures].map(([k, v]) => `#${k} ${v}`).join('; ')}`);
const csv = (list) => { const k = Object.keys(list[0]); return [k.join(','), ...list.map((r) => k.map((c) => { const v = r[c]; const s = v === Infinity ? 'inf' : String(v ?? ''); return /[",]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; }).join(','))].join('\n') + '\n'; };
fs.mkdirSync(OUT, { recursive: true });
const suffix = VANILLA ? '_vanilla' : '';
fs.writeFileSync(path.join(OUT, `enemies${suffix}.csv`), csv(rows));
fs.writeFileSync(path.join(OUT, `enemy_variants${suffix}.csv`), csv(variantRows));
console.log(`DEX ${JSON.stringify(dex)}; ${ids.length} enemy types x ${LEVELS.length} levels = ${rows.length} rows; ${variantRows.length} variant rows; n=${N}`);
