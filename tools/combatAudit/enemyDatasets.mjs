#!/usr/bin/env node
// COMBAT AUDIT (ENM): every enemy type's stats as the live game builds them, and what a reference player meets at each
// encounter level. Diagnostic only: imports production modules, changes nothing at runtime.
// Run: node tools/combatAudit/enemyDatasets.mjs [--arena2 ../bunnyfall-data/ARENA2] [--n 600] [--vanilla]
// Writes docs/combat-audit/data/enemies.csv and enemy_variants.csv.
import fs from 'node:fs';
import path from 'node:path';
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
import { buildAt, mulberry } from '../heroMeasure.mjs';
import { CHAMPION_HEALTH, CHAMPION_DAMAGE } from '../../src/characters/champions.js';
import * as EF from '../../src/characters/eliteFoes.js';
import { ENEMY_SCALING, foeShare } from '../../src/characters/skillSoftcap.js';
import { SUPER_HEALTH_SCALE, SUPER_DAMAGE_SCALE } from '../../src/world/sdDungeon.js';
import { ELITE_HEALTH_SCALE, ELITE_DAMAGE_SCALE } from '../../src/world/spawnedDungeons.js';
import { WILD_FOE_HEALTH_MULT, WILD_FOE_DAMAGE_MULT, WILD_RING_LOOT } from '../../src/world/wildZone.js';
import { BLIGHT_FOE_MULT } from '../../src/world/wild/cromwark.js';

const arg = (name, dflt) => { const i = process.argv.indexOf(`--${name}`); return i > 0 ? process.argv[i + 1] : dflt; };
const ARENA2 = arg('arena2', '../bunnyfall-data/ARENA2');
const N = Number(arg('n', 600));
const VANILLA = process.argv.includes('--vanilla');
const OUT = 'docs/combat-audit/data';
const LEVELS = [1, 10, 20, 30, 40];
const PLAYER_SWING_S = 1.1; // matchedCombat cadence (ms 1100)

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

// Where an enemy can come up in the classic encounter tables: slot i is in the main band at levels i-3..i+3, and
// slots 14-19 are the whole band from level 17 up.
function nativeLevels(id) {
  let lo = Infinity, hi = -Infinity, n = 0;
  for (const t of ENCOUNTER_TABLES) t.forEach((x, i) => { if (x === id) { n++; lo = Math.min(lo, Math.max(1, i - 3)); hi = Math.max(hi, i >= 14 ? 45 : i + 3); } });
  return n ? { lo, hi, n } : { lo: '', hi: '', n: 0 };
}

const ids = Object.keys(ENEMY_BASICS).map(Number).filter((id) => enemyEntityType(id) && ENEMY_BASICS[id]?.maleTexture != null).sort((a, b) => a - b);
const rows = [];
const variantRows = [];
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
  ['wild-ring1', WILD_FOE_HEALTH_MULT * WILD_RING_LOOT[0], WILD_FOE_DAMAGE_MULT * WILD_RING_LOOT[0]],
  ['wild-ring4', WILD_FOE_HEALTH_MULT * WILD_RING_LOOT[3], WILD_FOE_DAMAGE_MULT * WILD_RING_LOOT[3]],
  ['elite-wild-ring4', EF.ELITE_FOE_HEALTH_MULT * WILD_FOE_HEALTH_MULT * WILD_RING_LOOT[3], EF.ELITE_FOE_DAMAGE_MULT * WILD_FOE_DAMAGE_MULT * WILD_RING_LOOT[3]],
  ['staff-boss(x10hp)', EF.STAFF_BOSS_HEALTH_MULT, EF.STAFF_BOSS_DAMAGE_MULT],
];

for (const id of ids) {
  const basics = ENEMY_BASICS[id];
  const kind = enemyEntityType(id);
  let career = null;
  try { career = await loadEnemyCareer(id, fetchBytes); } catch { career = null; }
  const name = enemyDisplayName(id) ?? `#${id}`;
  const src = id >= 256 ? 'DEX' : 'classic';
  const nat = nativeLevels(id);
  for (const L of LEVELS) {
    const B = refBuild(L);
    let hpSum = 0, hpMin = Infinity, hpMax = 0, taken = 0, dealt = 0, hits = 0, maxTaken = 0, level = 0, armorAvg = 0, wName = '';
    let spells = '';
    for (let s = 0; s < N; s++) {
      const r = mulberry(id * 7919 + L * 104729 + s);
      const e = makeEnemyEntity(id, basics, career, L, r);
      level = e.level;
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
        } catch { weapon = null; }
      }
      armorAvg += e.armorValues.reduce((a, v) => a + v, 0) / 7;
      const { p, w } = mkPlayer(B);
      const d = pcaaoAttackDamage(p, e, { weapon: w, rolls: r, dfRand: () => Math.floor(r() * 32768), modules: MODS });
      dealt += d;
      const t = pcaaoAttackDamage(e, p, { weapon, rolls: r, dfRand: () => Math.floor(r() * 32768), modules: MODS, playerReflexes: 2 });
      taken += t; if (t > 0) hits++; maxTaken = Math.max(maxTaken, t);
    }
    const speed = career?.speed ?? 50;
    const spm = swingsPerMin(speed, L, id + L);
    const hp = hpSum / N, perAttack = taken / N, dealtPer = dealt / N;
    const spans = [[basics.minDamage, basics.maxDamage], [basics.minDamage2, basics.maxDamage2], [basics.minDamage3, basics.maxDamage3]]
      .map(([a, b]) => [a ?? 0, b ?? 0]).filter(([a]) => a > 0);
    // The row as minted (DEX/MUDEX row editors run at mint): read back from one entity.
    const mint = makeEnemyEntity(id, basics, career, L, () => 0.5).basics;
    const mSpans = [[mint.minDamage, mint.maxDamage], [mint.minDamage2, mint.maxDamage2], [mint.minDamage3, mint.maxDamage3]].map(([a, b]) => [a ?? 0, b ?? 0]).filter(([a]) => a > 0);
    const dps = (perAttack * spm) / 60;
    const playerDps = dealtPer / PLAYER_SWING_S;
    const ttk = playerDps > 0 ? hp / playerDps : Infinity;
    const ttd = dps > 0 ? B.hp / dps : Infinity;
    const row = {
      id, name, kind, src, team: mint.team ?? 'PlayerEnemy', behaviour: mint.behaviour ?? 'General', encL: L, level,
      hpMin: kind === 'class' ? hpMin : mint.minHealth, hpMax: kind === 'class' ? hpMax : mint.maxHealth, hpAvg: +hp.toFixed(1),
      spans: mSpans.map(([a, b]) => `${a}-${b}`).join(' '), attacksPerCycle: kind === 'class' ? 1 : mSpans.length,
      rawPerCycle: kind === 'class' ? '' : +(mSpans.reduce((a, [x, y]) => a + 0.5 * (x + y) / 2, 0)).toFixed(1),
      rawMaxPerCycle: kind === 'class' ? '' : mSpans.reduce((a, [, y]) => a + y, 0),
      armorValue: mint.armorValue ?? '', armorAvg: +(armorAvg / N).toFixed(1), minMetalToHit: mint.minMetalToHit ?? -1,
      speed, swingsPerMin: +spm.toFixed(1),
      resist: flags(career?.resistanceFlags), immune: flags(career?.immunityFlags), lowTol: flags(career?.lowToleranceFlags), critWeak: flags(career?.criticalWeaknessFlags),
      spells, weaponTpl: wName,
      nativeLo: nat.lo, nativeHi: nat.hi, tableSlots: nat.n,
      playerHp: B.hp, takenPerAttack: +perAttack.toFixed(2), hitRate: +(hits / N).toFixed(2), maxTakenSeen: maxTaken,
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

const csv = (list) => { const k = Object.keys(list[0]); return [k.join(','), ...list.map((r) => k.map((c) => { const v = r[c]; const s = v === Infinity ? 'inf' : String(v ?? ''); return /[",]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; }).join(','))].join('\n') + '\n'; };
fs.mkdirSync(OUT, { recursive: true });
const suffix = VANILLA ? '_vanilla' : '';
fs.writeFileSync(path.join(OUT, `enemies${suffix}.csv`), csv(rows));
fs.writeFileSync(path.join(OUT, `enemy_variants${suffix}.csv`), csv(variantRows));
console.log(`DEX ${JSON.stringify(dex)}; ${ids.length} enemy types x ${LEVELS.length} levels = ${rows.length} rows; ${variantRows.length} variant rows; n=${N}`);
