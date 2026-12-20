#!/usr/bin/env node
// Combat audit (STA): effective health against physical blows (PCAAO core, real enemies) and against each magic element
// (the production saving throw), for light / heavy / mage / hybrid builds early, mid and late. Diagnostic only.
// R4.1: each build's composite guard keep (every percentage guard registry at its top, the build's shield-block share,
// the largest racial guard, every evasion as expected value) before (`guardKeepRaw`) and after the production guard
// floor (`guardKeep`, src/combat/core/playerDoor.js guardFloor), and the class-foe EHP with those guards on.
// F1: build `light+fold20` wears +20 fold armour points on every part (src/combat/pcaao.js pcaaoFoldArmourPoints).
// R4.2: every blow passes the production glance (src/combat/glance.js, as the formula tail rolls it) after PCAAO, whose
// armour now bends for a player; `wornKg`, `glanceChance`, `monGlanceRate` / `clsGlanceRate` (share of landed blows
// that glanced) and `monAvoided` / `clsAvoided` (share of the landed damage the glances took off).
// Run: node tools/combatAudit/staEhp.mjs [--arena2 <dir>] [--n 2000]
//      ARENA2: --arena2, else $ARENA2_PATH, else ../bunnyfall-data/ARENA2 (class careers); missing data is an error.
//      --n 2000 is the default and what the committed sta_ehp_*.csv were written with.
import { writeFileSync, mkdirSync, existsSync, statSync } from 'node:fs';
import { resolve } from 'node:path';
import { isMain } from '../lib/isMain.mjs';
import { pcaaoAttackDamage } from '../../src/combat/pcaao.js';
import { makeEnemyEntity } from '../../src/characters/enemyEntity.js';
import { ENEMY_BASICS } from '../../src/characters/enemyBasics.js';
import { assignEnemyEquipment } from '../../src/combat/enemyEquipment.js';
import { savingChance, savingThrow, ELEMENTS, EFFECT_FLAGS } from '../../src/magic/spellcast.js';
import { GUARD_TOPS, GUARD_LEAST, guardRoom, openGuardCeiling, closeGuardCeiling } from '../../src/characters/powerCeiling.js';
import { guardFloor } from '../../src/combat/core/playerDoor.js';
import { glanceBlow, playerGlanceChance, wornArmourKg } from '../../src/combat/glance.js';
import { GUARD_FLOOR } from '../../src/combat/balance/defence.js';
import { shieldBlockShare } from '../../src/combat/meleeRework.js';
import { RACIAL_TRAITS } from '../../src/combat/abilities/racialProfiles.js';
import { LEGENDARY_POWERS } from '../../src/items/lootRarity.js';
import { STAT_DEFS } from '../../src/net/firmament/firmamentLaw.js';
import { PATH_NUMBERS } from '../../src/characters/arcanePaths.js';
import { buildArchetype, MODS } from './characterScaling.mjs';
import { mulberry } from '../heroMeasure.mjs';

const TIERS = [{ tier: 'early', L: 5, monster: 6 }, { tier: 'mid', L: 20, monster: 23 }, { tier: 'end', L: 40, monster: 33 }];
const BUILDS = [
  { build: 'light', arch: 'thief', armor: 'leather' },
  { build: 'heavy', arch: 'warrior', armor: 'plate' },
  { build: 'mage', arch: 'mage', armor: 'none' },
  { build: 'hybrid', arch: 'warrior', armor: 'chain' },
  // F1 (M4): the light build with +20 fold armour points on every part (Firmament "armor" 10 and a 10-point affix line),
  // which now add to each leather piece's own value (3 + 20 -> the Daedric row) instead of 20 to-hit points.
  { build: 'light+fold20', arch: 'thief', armor: 'leather', foldArmour: 20 },
];
const CLASS_FOE = 145;
const career = { strength: 50, intelligence: 50, willpower: 50, agility: 50, endurance: 50, personality: 50, speed: 50, luck: 50, attackModifierFlags: 0 };

export function meanTaken(p, id, L, n, seed) {
  let taken = 0, hits = 0, glanced = 0, unglanced = 0;
  for (let s = 0; s < n; s++) {
    const r = mulberry(seed * 100003 + id * 7919 + s);
    const e = makeEnemyEntity(id, ENEMY_BASICS[id], id >= 128 ? { ...career, hitPointsPerLevel: 12, name: 'foe' } : career, L, r);
    let weapon = null;
    if (id >= 128) { const eq = assignEnemyEquipment(e, 0, L, r); weapon = eq.rightHand ? { ...eq.rightHand, maxCondition: 1e9, currentCondition: 1e9 } : null; }
    p.health = p.maxHealth;
    const t0 = pcaaoAttackDamage(e, p, { weapon, rolls: r, dfRand: () => Math.floor(r() * 32768), modules: MODS, playerReflexes: 2 });
    const notes = { glanced: false };
    const t = glanceBlow(e, p, t0, r, notes);
    const scale = (x) => (x > 0 && Number.isFinite(e.damageScale) && e.damageScale !== 1 ? Math.max(1, Math.round(x * e.damageScale)) : x);
    const d = scale(t);
    taken += d; unglanced += scale(t0); if (d > 0) hits++; if (notes.glanced) glanced++;
  }
  return { mean: taken / n, hitRate: hits / n, glanceRate: hits ? glanced / hits : 0, avoided: unglanced > 0 ? 1 - taken / unglanced : 0 };
}

// Every percentage guard registry at its top (GUARD_TOPS), through the production guardRoom, inside one ceiling.
export function guardStackKeep() {
  const was = openGuardCeiling();
  try {
    let keep = 1;
    // The martial registry has no feeder since R6.2b (M15): its top stays in powerCeiling.js but no guard reaches it.
    for (const [reg, top] of Object.entries(GUARD_TOPS)) if (reg !== 'martial') keep *= 1 - guardRoom(top + 50, reg) / 100; // ask for more than the top
    return keep;
  } finally { closeGuardCeiling(was); }
}

// Every evasion at its top, as independent chances (lootPowers lootEvadeChance, firmamentEvadeChance, pathEvadeChance):
// the Raven, Dawnward (one blow in charges + 1), Firmament evade and the Seer's Foresight. The martial evasions (Dancer's
// Step, Phantom Strike) went with the martial paths (R6.2b, M15).
export const EVASION_TOPS = Object.freeze({
  raven: LEGENDARY_POWERS['ravens-wings'].chance / 100,
  dawnward: 1 / (LEGENDARY_POWERS['aegis-of-dawn'].charges + 1),
  firmament: STAT_DEFS.evade.max / 100,
  seer: 1 / PATH_NUMBERS.foresight.oneIn,
});
export const evadeTop = () => 1 - Object.values(EVASION_TOPS).reduce((k, c) => k * (1 - c), 1);
export const RACIAL_GUARD_TOP = Math.max(...Object.values(RACIAL_TRAITS).filter((r) => r.guard).map((r) => r.guardShare ?? 0.15));

// The composite keep of a build with every guard at its top, against the naked blow after armour: raw (the product, as
// before R4.1) and through the production door's floor (expected value over the evasions).
export function compositeKeep(p) {
  const tail = (1 - shieldBlockShare(p)) * (1 - RACIAL_GUARD_TOP);
  const e = evadeTop();
  const guards = guardStackKeep();
  const BIG = 1e6;
  const door = BIG * tail;
  const kept = guardFloor(door, door * guards, tail, e);
  return { raw: tail * guards * (1 - e), kept: (1 - e) * kept / BIG };
}

const ELEMENT_ROWS = [['fire', ELEMENTS.Fire, EFFECT_FLAGS.Fire], ['frost', ELEMENTS.Frost, EFFECT_FLAGS.Frost], ['shock', ELEMENTS.Shock, EFFECT_FLAGS.Shock], ['poison', ELEMENTS.DiseaseOrPoison, EFFECT_FLAGS.Poison], ['magic', ELEMENTS.Magic, EFFECT_FLAGS.Magic]];
// Expected share of a harmful effect that lands, from the production savingThrow (exact over its 100 rolls).
export function expectedLand(target, element, flag) {
  let sum = 0;
  for (let roll = 0; roll < 100; roll++) {
    const seq = [roll / 100 + 1e-9]; let i = 0;
    sum += savingThrow(element, flag, target, 0, () => seq[i++] ?? 0.5);
  }
  return sum / 100 / 100;
}

const RESIST_STACKS = [
  { name: 'none', resist: 0 },
  { name: 'firmament20', resist: 20 },
  { name: 'rolled45', resist: 45 },
  { name: 'rolled45+firmament20', resist: 65 },
  { name: 'rolled45+panoply15+firm20', resist: 80 },
];
const RACES = [['Breton', 1], ['Nord', 3], ['HighElf', 5], ['Redguard', 2]];

export function run(arena2, n) {
  const phys = [];
  for (const T of TIERS) {
    const naked = buildArchetype(arena2, 'mage', T.L, { armor: 'none' });
    naked.stats = { strength: 50, intelligence: 50, willpower: 50, agility: 50, endurance: 50, personality: 50, speed: 50, luck: 50 };
    naked.skills = new Array(35).fill(0);
    const ref = { mon: meanTaken(naked, T.monster, T.L, n, 1), cls: meanTaken(naked, CLASS_FOE, T.L + 2, n, 2) };
    for (const B of BUILDS) {
      const p = buildArchetype(arena2, B.arch, T.L, { armor: B.armor });
      if (B.foldArmour) p._mods = { ...(p._mods ?? {}), armorParts: new Array(7).fill(B.foldArmour) };
      const mon = meanTaken(p, T.monster, T.L, n, 1), cls = meanTaken(p, CLASS_FOE, T.L + 2, n, 2);
      const hp = p.rawMaxHealth;
      const guard = compositeKeep(p);
      phys.push({
        tier: T.tier, level: T.L, build: B.build, hp, monsterId: T.monster,
        monHitRate: +mon.hitRate.toFixed(3), monMeanPerSwing: +mon.mean.toFixed(2), monSwingsToKill: +(hp / Math.max(0.01, mon.mean)).toFixed(1), monEhpVsNaked: +(hp * ref.mon.mean / Math.max(0.01, mon.mean)).toFixed(0),
        clsHitRate: +cls.hitRate.toFixed(3), clsMeanPerSwing: +cls.mean.toFixed(2), clsSwingsToKill: +(hp / Math.max(0.01, cls.mean)).toFixed(1), clsEhpVsNaked: +(hp * ref.cls.mean / Math.max(0.01, cls.mean)).toFixed(0),
        wornKg: +wornArmourKg(p).toFixed(2), glanceChance: +playerGlanceChance(p).toFixed(3),
        monGlanceRate: +mon.glanceRate.toFixed(3), monAvoided: +mon.avoided.toFixed(3), clsGlanceRate: +cls.glanceRate.toFixed(3), clsAvoided: +cls.avoided.toFixed(3),
        guardKeepRaw: +guard.raw.toFixed(4), guardKeep: +guard.kept.toFixed(4),
        clsEhpAllGuardsRaw: +(hp * ref.cls.mean / Math.max(0.01, cls.mean * guard.raw)).toFixed(0),
        clsEhpAllGuards: +(hp * ref.cls.mean / Math.max(0.01, cls.mean * guard.kept)).toFixed(0),
      });
    }
  }
  const magic = [];
  for (const T of TIERS) for (const [race, raceId] of RACES) for (const st of RESIST_STACKS) {
    const p = buildArchetype(arena2, 'mage', T.L);
    p.raceId = raceId; p.race = race; p.raceTemplate = null;
    p._mods = { resist: Object.fromEntries(['fire', 'frost', 'shock', 'poison', 'magic'].map((e) => [e, st.resist])) };
    const row = { tier: T.tier, level: T.L, race, WIL: p.stats.willpower, stack: st.name, resistMod: st.resist };
    for (const [name, el, flag] of ELEMENT_ROWS) {
      const sc = savingChance(el, flag, p);
      row[`${name}_save`] = sc.immune ? 'IMMUNE' : sc.chance;
      row[`${name}_landShare`] = +expectedLand(p, el, flag).toFixed(3);
    }
    magic.push(row);
  }
  return { phys, magic, guardKeep: guardStackKeep(), GUARD_LEAST, floorHolds: phys.every((r) => r.guardKeep >= GUARD_FLOOR) };
}

const csv = (list) => [Object.keys(list[0]).join(','), ...list.map((r) => Object.values(r).join(','))].join('\n') + '\n';

if (isMain(import.meta.url)) {
  const arg = (k, d) => { const i = process.argv.indexOf(`--${k}`); return i > 0 ? process.argv[i + 1] : d; };
  const arena2 = arg('arena2', process.env.ARENA2_PATH ?? '../bunnyfall-data/ARENA2');
  if (!existsSync(arena2) || !statSync(arena2).isDirectory()) throw new Error(`staEhp: ARENA2 not found at '${resolve(arena2)}'. Run sh tools/fetch-data.sh and set ARENA2_PATH or pass --arena2.`);
  const { phys, magic, guardKeep, floorHolds } = run(arena2, Number(arg('n', 2000)));
  mkdirSync('docs/archive/combat-audit/data', { recursive: true });
  writeFileSync('docs/archive/combat-audit/data/sta_ehp_physical.csv', csv(phys));
  writeFileSync('docs/archive/combat-audit/data/sta_ehp_magic.csv', csv(magic));
  console.table(phys);
  console.table(magic.filter((r) => r.tier === 'mid').map((r) => ({ race: r.race, stack: r.stack, fire: r.fire_save, fireLand: r.fire_landShare, frost: r.frost_save, magic: r.magic_save, magicLand: r.magic_landShare, poison: r.poison_save })));
  console.log(`all percentage guard registries at their tops keep ${(guardKeep * 100).toFixed(2)}% (GUARD_LEAST ${(GUARD_LEAST * 100).toFixed(2)}%)`);
  console.log(`every evasion at its top: ${(evadeTop() * 100).toFixed(1)}% (${Object.entries(EVASION_TOPS).map(([k, v]) => `${k} ${(v * 100).toFixed(1)}%`).join(', ')}); largest racial guard ${RACIAL_GUARD_TOP * 100}%`);
  console.log(`R4.1 composite guard keep >= ${GUARD_FLOOR} for every build: ${floorHolds ? 'PASS' : 'FAIL'}`);
  if (!floorHolds) process.exitCode = 1;
}
