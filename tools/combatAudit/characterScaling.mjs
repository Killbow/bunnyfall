#!/usr/bin/env node
// Combat audit (STA): HP / MP / fatigue / regen / armour / to-hit-against for warrior, mage and thief archetypes at
// levels 1..50, through the production functions. Diagnostic only: it changes nothing at runtime.
// Run: node tools/combatAudit/characterScaling.mjs [--arena2 <dir>] [--out docs/archive/combat-audit/data/character_scaling.csv]
//      ARENA2: --arena2, else $ARENA2_PATH, else ../bunnyfall-data/ARENA2.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { isMain } from '../lib/isMain.mjs';
import { ClassFile } from '../../src/formats/classFile.js';
import { spendPoolLowest, rollMaxHealthLevel1, spellPointMultiplier, defineLiveMaxHealth, defineLiveMaxMagicka } from '../../src/characters/chargen.js';
import { maxFatigue, liveStat } from '../../src/characters/statMods.js';
import { hitPointsModifier, magicResist, spellPointsFor, statsToHit } from '../../src/combat/formulas.js';
import { healthRecoveryRate, fatigueRecoveryRate, spellPointRecoveryRate } from '../../src/player/rest.js';
import { evenHpFloor } from '../../src/characters/levelEven.js';
import { renownBonus } from '../../src/net/renown.js';
import { classHpScale, classScaledHp, onlineFirmHp } from '../../src/characters/renownLayer.js';
import { STAT_DEFS } from '../../src/net/firmament/firmamentLaw.js';
import { LEVEL_CAP } from '../../src/characters/levelCap.js';
import { ONLINE_BONUS_POOL } from '../../src/characters/levelEven.js';
import { SKILLS } from '../../src/characters/skills.js';
import { mintCondition } from '../../src/items/itemTemplates.js';
import { equipItem, equipTableOf } from '../../src/characters/equip.js';
import {
  pcaaoModules, pcaaoArmorToHit, pcaaoStatDiffsToHit, pcaaoAdjustmentsToHit, pcaaoNaturalDamageResistance,
  pcaaoArmorDamageReductionWithWeapon, PCAAO_BODY_PARTS, pcaaoShieldBlockChanceCalculation,
} from '../../src/combat/pcaao.js';
import { skillsLevel } from '../../src/characters/enemyEntity.js';
import { STRUCK_BODY_PARTS } from '../../src/combat/formulas.js';
import { playerGlanceChance, wornArmourKg } from '../../src/combat/glance.js';

const OVERHAUL = { Enabled: true, equipmentDamageEnhanced: false, fadingEnchantedItems: false, fixedStrengthDamageModifier: true, armorHitFormulaRedone: true, criticalStrikesIncreaseDamage: true, conditionBasedEffectiveness: true, softMaterialRequirements: true };
export const MODS = pcaaoModules((k) => OVERHAUL[k], () => undefined);
const STAT_KEYS = ['strength', 'intelligence', 'willpower', 'agility', 'endurance', 'personality', 'speed', 'luck'];
export const LEVELS = [1, 5, 10, 15, 20, 25, 30, 40, 50];

export function loadCareer(arena2, idx) {
  const f = new ClassFile();
  f.load(new Uint8Array(readFileSync(join(arena2, `CLASS${String(idx).padStart(2, '0')}.CFG`))));
  return f.career;
}

// Stat priority per archetype: each level's ONLINE_BONUS_POOL (5) goes to the first stats under 100, one point each.
export const ARCHETYPES = Object.freeze({
  warrior: { classIdx: 16, prio: ['strength', 'endurance', 'agility', 'speed', 'luck', 'willpower'], armor: 'plate', shield: 111 },
  mage: { classIdx: 0, prio: ['intelligence', 'willpower', 'endurance', 'agility', 'speed', 'luck'], armor: 'none', shield: null },
  thief: { classIdx: 10, prio: ['agility', 'speed', 'luck', 'endurance', 'strength', 'willpower'], armor: 'leather', shield: null },
});
const PLATE_METAL = [[1, -1], [8, 0], [10, 1], [14, 4], [17, 5], [20, 7], [28, 9]]; // tools/heroMeasure.mjs's kit
const metalAt = (t, L) => t.reduce((m, [from, v]) => (L >= from ? v : m), t[0][1]);
const ARMOR = [[102, 'ChestArmor'], [103, 'Gloves'], [104, 'LegsArmor'], [105, 'LeftArm'], [106, 'RightArm'], [107, 'Head'], [108, 'Feet']];

export function statsAt(career, prio, L) {
  const s = Object.fromEntries(STAT_KEYS.map((k) => [k, career[k] + 5])); // mean bonus roll (0..10)
  spendPoolLowest(s, STAT_KEYS, 10); // mean chargen pool (6..14)
  for (let l = 2; l <= Math.min(L, LEVEL_CAP); l++) {
    let pool = ONLINE_BONUS_POOL;
    for (let pass = 0; pass < 20 && pool > 0; pass++) for (const k of prio) { if (pool > 0 && s[k] < 100) { s[k]++; pool--; } }
  }
  return s;
}
export const skillAt = (L, group) => Math.min(100, Math.max(5, 5 * Math.min(L, LEVEL_CAP) + 30 - (group === 'primary' ? 0 : group === 'major' ? 10 : group === 'minor' ? 20 : 30)));
const groupOf = (c, id) => (c.primarySkills.includes(id) ? 'primary' : c.majorSkills.includes(id) ? 'major' : c.minorSkills.includes(id) ? 'minor' : 'misc');

export function buildArchetype(arena2, name, L, { armor = undefined } = {}) {
  const A = ARCHETYPES[name];
  const career = loadCareer(arena2, A.classIdx);
  const lv = Math.min(L, LEVEL_CAP);
  const stats = statsAt(career, A.prio, L);
  const skills = Array.from({ length: 35 }, (_, id) => skillAt(L, groupOf(career, id)));
  // Expected stored health: 25 + h at level 1, then the mean per-level roll plus the Endurance modifier of that level.
  let hp = rollMaxHealthLevel1(career);
  for (let l = 2; l <= lv; l++) {
    const end = statsAt(career, A.prio, l - 1).endurance;
    const h = career.hitPointsPerLevel;
    hp += Math.max(1, (Math.trunc(h / 2) + h) / 2 + hitPointsModifier(end));
  }
  const p = { isPlayer: true, level: lv, raceId: 1, race: 'Breton', career, stats, skills, maxHealth: Math.round(hp), health: Math.round(hp),
    items: [], armorValues: new Array(7).fill(100), reflexes: 2, biographyAvoidHitMod: 0, activeEffects: [] };
  defineLiveMaxHealth(p); defineLiveMaxMagicka(p);
  p.magicka = p.maxMagicka;
  const kind = armor ?? A.armor;
  if (kind !== 'none') {
    const material = kind === 'leather' ? 0x0000 : kind === 'chain' ? 0x0100 : (metalAt(PLATE_METAL, L) < 0 ? 0x0100 : 0x0200 + metalAt(PLATE_METAL, L));
    for (const [ti] of ARMOR) { const it = mintCondition({ group: 'Armor', templateIndex: ti, material, name: `a${ti}` }); it.currentCondition = it.maxCondition; p.items.push(it); equipItem(p, it); }
  }
  if (A.shield && kind !== 'none') { const sh = mintCondition({ group: 'Armor', templateIndex: A.shield, material: 0x0200 + Math.max(0, metalAt(PLATE_METAL, L)), name: 'shield' }); sh.currentCondition = sh.maxCondition; p.items.push(sh); equipItem(p, sh); }
  return p;
}

const avg = (a) => a.reduce((s, x) => s + x, 0) / a.length;
const clamp = (x) => Math.max(3, Math.min(97, x));

// The chance a reference foe hits the player before the 3..97 clamp, averaged over the struck-part table in force.
export function toHitAgainst(p, L, foe) {
  const skill = skillsLevel(foe.level); // enemyEntity.skillsLevel: 5L+30, max 100, every skill
  const attacker = { isPlayer: false, isClass: foe.isClass, level: foe.level, stats: Object.fromEntries(STAT_KEYS.map((k) => [k, foe.stat])), skills: skillsLevel(foe.level), career: null, activeEffects: [] };
  const pc = avg(PCAAO_BODY_PARTS.map((part) => Math.ceil(Math.fround(skill * 1.5)) + (foe.isClass ? foe.material * 2 + 2 : 0)
    + pcaaoArmorToHit(p, part) + pcaaoStatDiffsToHit(attacker, p) - Math.trunc(liveSkill(p, SKILLS.Dodging) / 2) + pcaaoAdjustmentsToHit(p)));
  const classic = avg(STRUCK_BODY_PARTS.map((part) => skill + (foe.isClass ? foe.material * 10 : 0) + (p.armorValues[part] ?? 100)
    + statsToHit(attacker, p) - Math.floor(liveSkill(p, SKILLS.Dodging) / 4) - 50 - (p.biographyAvoidHitMod ?? 0)));
  return { pcaao: pc, pcaaoClamped: clamp(pc), classic, classicClamped: clamp(classic) };
}
const liveSkill = (p, id) => p.skills[id];

// Share of a 100-point iron-longsword blow kept after PCAAO armour (averaged over struck parts), no shield block.
// R4.2: through the production reduction, so the player's armour curve is in it.
export function armourKeep(p) {
  const attacker = { isPlayer: false, isClass: true, level: p.level, stats: Object.fromEntries(STAT_KEYS.map((k) => [k, 50])), skills: skillsLevel(p.level), activeEffects: [] };
  const weapon = mintCondition({ group: 'Weapons', templateIndex: 120, material: 0, name: 'Longsword' });
  const nat = pcaaoNaturalDamageResistance(p);
  return avg(PCAAO_BODY_PARTS.map((part) => pcaaoArmorDamageReductionWithWeapon(attacker, p, 100, weapon, part, nat, MODS))) / 100;
}
export function shieldBlockChance(p, rolls = 2000) {
  const sh = equipTableOf(p).find((it) => it && it.group === 'Armor' && [109, 110, 111, 112].includes(it.templateIndex));
  if (!sh) return 0;
  let n = 0, k = 0; const r = () => ((k = (k * 1103515245 + 12345) & 0x7fffffff) / 0x80000000);
  for (let i = 0; i < rolls; i++) if (pcaaoShieldBlockChanceCalculation(p, i % 2 === 0, sh, r)) n++;
  return n / rolls;
}

export function rows(arena2) {
  const out = [];
  for (const name of Object.keys(ARCHETYPES)) {
    for (const L of LEVELS) {
      const p = buildArchetype(arena2, name, L);
      const lv = p.level;
      const online = evenHpFloor(p, p.stats.endurance);
      const R = Math.min(50, L);
      const ren = renownBonus(R);
      // F1 (M5): online health layers through the production class scale (renownLayer.js): Renown health and the
      // Firmament's flat +75 line and shared +75 cap scale by hitPointsPerLevel / 13 (0.5..1.5); the +15% line does not.
      // Before F1 this column modelled 75 + 15% uncapped; production caps the two lines together at the scaled 75.
      const renHp = classScaledHp(p, ren.hp);
      const floored = Math.max(p.rawMaxHealth, online);
      const firmHp = onlineFirmHp(p, STAT_DEFS.hp.max, Math.floor(floored * STAT_DEFS.hpPct.max / 100), STAT_DEFS.hp.max);
      const low = toHitAgainst(p, L, { level: lv, isClass: false, stat: 40, material: 0 });
      const high = toHitAgainst(p, L, { level: Math.min(lv + 3, 50), isClass: true, stat: 70, material: Math.min(9, Math.floor(lv / 4)) });
      out.push({
        archetype: name, level: L, levelApplied: lv, class: p.career.name, hpPerLevel: p.career.hitPointsPerLevel,
        STR: p.stats.strength, INT: p.stats.intelligence, WIL: p.stats.willpower, AGI: p.stats.agility, END: p.stats.endurance, SPD: p.stats.speed, LUC: p.stats.luck,
        hpOffline: p.rawMaxHealth, hpOnlineFloor: floored, hpClassScale: +classHpScale(p).toFixed(3), renownHp_R: renHp, hpOnlineRenownL: floored + renHp,
        hpOnlineMaxFirm: floored + renHp + firmHp,
        mp: p.maxMagicka, mpOnlineRenownL: p.maxMagicka + ren.mp, fatigue: maxFatigue(p),
        restHpPerHour: healthRecoveryRate(p), restMpPerHour: spellPointRecoveryRate(p), restFatPerHour: fatigueRecoveryRate(maxFatigue(p)),
        restHoursFullHp: +(p.rawMaxHealth / healthRecoveryRate(p)).toFixed(1),
        magicResistWIL: magicResist(liveStat(p, 'willpower')), dodging: p.skills[SKILLS.Dodging],
        armorLabelAvg: +(avg(p.armorValues.map((v) => Math.trunc((100 - v) / 5)))).toFixed(1),
        pcaaoKeepVsIronSword: +armourKeep(p).toFixed(3), pcaaoNaturalResist: +pcaaoNaturalDamageResistance(p).toFixed(3),
        shieldBlockChance: +shieldBlockChance(p).toFixed(3),
        wornKg: +wornArmourKg(p).toFixed(2), glanceChance: +playerGlanceChance(p).toFixed(3),
        toHitLow_pcaao: +low.pcaao.toFixed(1), toHitLow_pcaaoClamped: +low.pcaaoClamped.toFixed(1), toHitLow_classic: +low.classicClamped.toFixed(1),
        toHitHigh_pcaao: +high.pcaao.toFixed(1), toHitHigh_pcaaoClamped: +high.pcaaoClamped.toFixed(1), toHitHigh_classic: +high.classicClamped.toFixed(1),
      });
    }
  }
  return out;
}

export function toCsv(list) {
  const keys = Object.keys(list[0]);
  return [keys.join(','), ...list.map((r) => keys.map((k) => r[k]).join(','))].join('\n') + '\n';
}

if (isMain(import.meta.url)) {
  const arg = (n, d) => { const i = process.argv.indexOf(`--${n}`); return i > 0 ? process.argv[i + 1] : d; };
  const arena2 = arg('arena2', process.env.ARENA2_PATH ?? '../bunnyfall-data/ARENA2');
  const outPath = arg('out', 'docs/archive/combat-audit/data/character_scaling.csv');
  const list = rows(arena2);
  mkdirSync(dirname(outPath), { recursive: true });
  writeFileSync(outPath, toCsv(list));
  console.table(list.map((r) => ({ a: r.archetype, L: r.level, hp: r.hpOffline, hpOn: r.hpOnlineRenownL, hpFirm: r.hpOnlineMaxFirm, mp: r.mp, fat: r.fatigue, restHp: r.restHpPerHour, keep: r.pcaaoKeepVsIronSword, glance: r.glanceChance, blk: r.shieldBlockChance, lowP: r.toHitLow_pcaaoClamped, lowC: r.toHitLow_classic, hiP: r.toHitHigh_pcaaoClamped, hiC: r.toHitHigh_classic })));
  console.log(`wrote ${outPath} (${list.length} rows)`);
}
