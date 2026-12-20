#!/usr/bin/env node
// COMBAT AUDIT (GAP, diagnostic only, changes nothing at runtime): what an allied combatant deals and soaks, measured
// through the PRODUCTION entity builders and calculateAttackDamage, installed the way the game installs them.
//
// Allies stand in through party/retinue.js companionPlace -> pool.spawnFoe(mobile, ..., { allied: true }): a plain
// enemy entity at wildEncounterLevel(player) with NO progression scaling (exteriorFoes.js spawnFoe `!allied` gates).
// Variants modelled here:
//   crew / thrall        class foe (Warrior 144) at the player's level; thrall max HP x (1 + quality/200) (thrallHost.js:20)
//   sworn revenant r5    damageScale (1+0.1*5) x DEVOTED 1.1 x stars blows 1.4; HP x (1+0.25*5) x stars health 1.5
//                        (revenantCompanions.js applySwornStrength:361-373, revenantStars.js RVN_STAR_MOST)
//   necromancy minions   monster rows 15/17/30/32/33 (necroLaw.js MINIONS), HP = max(creature, mod formula)
//   Sanguine Rose        Daedroth 27 (artifactEffects.js:133-139), no companion slot
// Targets: Barbarian 143 (equipped) at the same level, Orc 7 (monster), Orc Warlord 24.
//
// R4.5 (13 C10, D17): every ally blow now meets its own budget in the foe door (balance/foes.js allyBudgetTake: at most
// FOES.ALLY.most of the reference owner of its level a second). `budget_*` columns run one minute of the ally's swings
// (the production EnemyAttack cadence, timed by the ally's own level) through that purse against the Barbarian, and
// compare with the reference owner (allyOwnerRef: enemies.csv playerDealtPerSwing / playerSwingS).
// Run:  node tools/combatAudit/gapAllies.mjs [--arena2 <dir>] [--n 2000]   (ARENA2: --arena2, else $ARENA2_PATH,
//       else ../bunnyfall-data/ARENA2; a missing directory stops the run instead of silently dropping enemy careers)
// Out:  docs/archive/combat-audit/data/gap_allies.csv
import fs from 'node:fs';
import path from 'node:path';
import { registerCustomTemplates } from '../../src/items/itemTemplates.js';
import { RRI_TEMPLATES } from '../../src/mods/rriItems.js';
import { registerWeaponDamageOverride } from '../../src/characters/weapons.js';
import { rriWeaponMinDamage, rriWeaponMaxDamage } from '../../src/mods/rriRealism.js';
import { rriAnimTimeOverride } from '../../src/mods/rriKits.js';
import { registerMeleeWeaponAnimTime } from '../../src/characters/weaponStates.js';
import '../../src/combat/swingLaw.js';
import '../../src/combat/meleeCleave.js';
import { installPcaao } from '../../src/combat/pcaao.js';
import { calculateAttackDamage, chooseEnemyWeapon } from '../../src/combat/formulas.js';
import { installEnemyExpansion } from '../../src/mods/enemyExpansion/dexInstall.js';
import { ENEMY_BASICS, enemyDisplayName } from '../../src/characters/enemyBasics.js';
import { makeEnemyEntity, loadEnemyCareer } from '../../src/characters/enemyEntity.js';
import { assignEnemyStartingEquipment, equipmentVariantFor } from '../../src/combat/enemyEquipment.js';
import { minionHealth, NECRO_TYPES, MINIONS, NECRO_SPELL_SETTINGS } from '../../src/systems/necromancy/necroLaw.js';
import { rollMagnitude } from '../../src/magic/spellcast.js';
import { chanceValue } from '../../src/magic/effects.js';
import { SWORN_HEALTH_PER_RANK, SWORN_DAMAGE_PER_RANK } from '../../src/revenants/revenantCompanions.js';
import { DEVOTED } from '../../src/revenants/revenantFeud.js';
import { RVN_STAR_MOST } from '../../src/revenants/revenantStars.js';
import { COMPANION_SLOTS } from '../../src/characters/companionSlots.js';
import { mintCondition } from '../../src/items/itemTemplates.js';
import { allyBudgetTake, allyOwnerRef, FOES } from '../../src/combat/balance/foes.js';
import { EnemyAttack } from '../../src/characters/enemyAttack.js';
import { withinYaw } from '../../src/characters/enemyMotor.js';
import { liveStat } from '../../src/characters/statMods.js';

const arg = (name, dflt) => { const i = process.argv.indexOf(`--${name}`); return i > 0 ? process.argv[i + 1] : dflt; };
const ARENA2 = arg('arena2', process.env.ARENA2_PATH ?? '../bunnyfall-data/ARENA2');
if (!fs.existsSync(ARENA2)) throw Error(`gapAllies: ARENA2 not found at ${path.resolve(ARENA2)} (set ARENA2_PATH or --arena2)`);
const N = Number(arg('n', 2000));
const OUT = 'docs/archive/combat-audit/data';
const LEVELS = [1, 5, 10, 20, 30, 45];

const mulberry32 = (a) => () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
let _rng = mulberry32(1);
Math.random = () => _rng();
const seed = (s) => { _rng = mulberry32(s); };

registerCustomTemplates(RRI_TEMPLATES);
registerWeaponDamageOverride({ min: rriWeaponMinDamage, max: rriWeaponMaxDamage });
registerMeleeWeaponAnimTime(rriAnimTimeOverride);
installPcaao();
installEnemyExpansion({ log: () => {} });
const fetchBytes = async (name) => new Uint8Array(fs.readFileSync(path.join(ARENA2, name)));
const careers = new Map();
async function careerOf(id) { if (!careers.has(id)) { let c = null; try { c = await loadEnemyCareer(id, fetchBytes); } catch { c = null; } careers.set(id, c); } return careers.get(id); }

async function mint(id, L, r) {
  const e = makeEnemyEntity(id, ENEMY_BASICS[id], await careerOf(id), L, r);
  let weapon = null;
  const variant = equipmentVariantFor(e.careerIndex, e.isClass, r);
  if (variant != null) {
    try {
      const eq = assignEnemyStartingEquipment(e, variant, L, { rolls: r });
      if (eq?.armorValues) e.armorValues = eq.armorValues;
      weapon = eq?.rightHand ? { ...eq.rightHand, maxCondition: 1e9, currentCondition: 1e9 } : null;
    } catch { weapon = null; }
  }
  e.health = e.maxHealth = Math.max(1, e.maxHealth);
  return { e, weapon: chooseEnemyWeapon(weapon, ENEMY_BASICS[id]) };
}

const RANK5 = { dmg: (1 + SWORN_DAMAGE_PER_RANK * 5) * DEVOTED.BLOWS * (1 + RVN_STAR_MOST.blows), hp: (1 + SWORN_HEALTH_PER_RANK * 5) * (1 + RVN_STAR_MOST.health) };
const ALLIES = [
  { key: 'crew/thrall Warrior', id: 144 },
  { key: 'thrall q100 Warrior', id: 144, hp: 1.5 },
  { key: 'sworn revenant r5 Warrior', id: 144, dmg: RANK5.dmg, hp: RANK5.hp },
  { key: 'thrall + given Daedric longsword', id: 144, hp: 1.5, gift: 9 },
  { key: 'sworn r5 + given Daedric longsword', id: 144, dmg: RANK5.dmg, hp: RANK5.hp, gift: 9 },
  { key: 'necro Skeleton', id: 15, necro: NECRO_TYPES.skeleton },
  { key: 'necro Zombie', id: 17, necro: NECRO_TYPES.zombie },
  { key: 'necro Ancient Vampire', id: 30, necro: NECRO_TYPES.ancientVampire },
  { key: 'necro Lich', id: 32, necro: NECRO_TYPES.lich },
  { key: 'necro Ancient Lich', id: 33, necro: NECRO_TYPES.ancientLich },
  { key: 'Sanguine Rose Daedroth', id: 27 },
];
const TARGETS = [143, 7, 24];

// The necro caster: Mysticism 50 + 1.5/level up to 100, INT/WIL 60 + 1/level up to 100.
const caster = (L) => ({ my: Math.min(100, 50 + Math.round(1.5 * L)), int: Math.min(100, 60 + L), wil: Math.min(100, 60 + L) });

// The ally's swing cadence: the production EnemyAttack, target in reach, the timer read by the ally's own level.
const YAW = [0, Math.PI, Math.PI / 2, -Math.PI / 2].find((y) => withinYaw(y, 0, 1.5, 22.5)) ?? 0;
function swingsPerMin(entity, L) {
  const atk = new EnemyAttack({ liveSpeed: liveStat(entity, 'speed'), foe: entity, reflexes: 2, rolls: mulberry32(L * 7 + 1) });
  const ai = { _dist: 1.5, feet: [0, 0, 0], yaw: YAW, inSight: true, detected: true, canAct: true, giveUpTimer: 5, lastKnownTargetPos: [0, 0, 1.5], target: { isPlayer: false } };
  for (let t = 0; t < 600; t += 1 / 60) atk.update(1 / 60, ai, [0, 0, 1.5]);
  return (atk.swingSeq / 600) * 60;
}
// 60 s of blows (drawn in order from the sampled ones) at `spm`, through a fresh ally purse raised at level L.
function budgetMinute(blows, spm, L) {
  const ally = { level: L, metLevel: L };
  const gap = 60 / Math.max(1e-9, spm);
  let dealt = 0, k = 0;
  for (let t = 0; t < 60; t += gap) dealt += allyBudgetTake(ally, blows[k++ % blows.length], t * 1000);
  return dealt / 60;
}

const rows = [];
for (const L of LEVELS) {
  for (const A of ALLIES) {
    let hp = 0, spm = 0, sample = null;
    const perTarget = {}, blows = [];
    for (const T of TARGETS) {
      seed(L * 1009 + A.id * 31 + T);
      let tot = 0, hits = 0;
      for (let i = 0; i < N; i++) {
        const { e: ally, weapon: own } = await mint(A.id, L, Math.random);
        // A servant's or sworn revenant's given weapon (revenantGear.js applySwornGear sets entity.weapon).
        const weapon = A.gift != null ? Object.assign(mintCondition({ group: 'Weapons', templateIndex: 120, material: A.gift, flags: 0, name: 'Longsword' }), { maxCondition: 1e9, currentCondition: 1e9 }) : own;
        if (A.dmg) ally.damageScale = A.dmg;
        ally.team = 'PlayerAlly'; ally.mobileTeam = 'PlayerAlly';
        const { e: tgt } = await mint(T, L, Math.random);
        tgt.health = tgt.maxHealth = 1e6;
        const d = calculateAttackDamage(ally, tgt, { weapon, rolls: Math.random, dfRand: () => Math.floor(Math.random() * 32768) });
        if (d > 0) { tot += d; hits++; }
        if (T === TARGETS[0]) { blows.push(d); sample ??= ally; }
        if (T === TARGETS[0]) {
          let h = ally.maxHealth * (A.hp ?? 1);
          if (A.necro) { const c = caster(L); h = Math.max(h, minionHealth(A.necro, rollMagnitude({ ...NECRO_SPELL_SETTINGS }, L, Math.random), c.my, c.int, c.wil)); }
          hp += h;
        }
      }
      perTarget[T] = { mean: tot / N, hit: hits / N };
    }
    // One minute of this ally's swings on the Barbarian, through the ally's budget (fresh purse, raised at level L).
    spm = swingsPerMin(sample, L);
    const budgetDps = budgetMinute(blows, spm, L);
    const owner = allyOwnerRef(L);
    rows.push({ level: L, ally: A.key, allyId: A.id, allyName: enemyDisplayName(A.id), allyHpAvg: +(hp / N).toFixed(1),
      vsBarbarian143_perAttack: +perTarget[143].mean.toFixed(2), vsBarbarian143_hit: +perTarget[143].hit.toFixed(3),
      vsOrc7_perAttack: +perTarget[7].mean.toFixed(2), vsOrcWarlord24_perAttack: +perTarget[24].mean.toFixed(2),
      allySpm: +spm.toFixed(1), rawDps_vsBarbarian: +((perTarget[143].mean * spm) / 60).toFixed(2), ownerRefDps: +owner.toFixed(2),
      budgetDps_vsBarbarian: +budgetDps.toFixed(2), budget_over_owner: +(budgetDps / owner).toFixed(2) });
  }
}

// Reference: the audit's reference player against the same Barbarian, from enemies.csv (enemyDatasets.mjs).
const ref = new Map();
try {
  const lines = fs.readFileSync(path.join(OUT, 'enemies.csv'), 'utf8').trim().split(/\r?\n/);
  const h = lines[0].split(',');
  const col = (n) => h.indexOf(n);
  for (const ln of lines.slice(1)) {
    const c = ln.split(',');
    ref.set(`${c[col('id')]}@${c[col('encL')]}`, { dealt: Number(c[col('playerDealtPerSwing')]), spm: Number(c[col('swingsPerMin')]), hp: Number(c[col('playerHp')]) });
  }
} catch { /* enemies.csv absent: reference columns stay empty */ }
for (const r of rows) {
  const p = ref.get(`143@${r.level}`), a = ref.get(`${r.allyId}@${r.level}`);
  r.playerRef_vsBarbarian_perSwing = p ? p.dealt : '';
  r.playerRef_hp = p ? p.hp : '';
  r.allySwingsPerMin = a ? a.spm : '';
  r.allyDps_vsBarbarian = a ? +((r.vsBarbarian143_perAttack * a.spm) / 60).toFixed(2) : '';
  r.allyPerAttack_over_playerPerSwing = p && p.dealt > 0 ? +(r.vsBarbarian143_perAttack / p.dealt).toFixed(2) : '';
}

const necroChance = LEVELS.map((L) => `L${L}:${chanceValue(NECRO_SPELL_SETTINGS, L)}%`).join(' ');
fs.mkdirSync(OUT, { recursive: true });
const cols = Object.keys(rows[0]);
fs.writeFileSync(path.join(OUT, 'gap_allies.csv'), [cols.join(','), ...rows.map((r) => cols.map((k) => r[k]).join(','))].join('\n') + '\n');
console.log(`companion slots ${COMPANION_SLOTS}; sworn r5 damage x${RANK5.dmg.toFixed(3)} hp x${RANK5.hp.toFixed(3)}; necro raise chance ${necroChance}; minion rows ${Object.keys(MINIONS).length}`);
console.table(rows.filter((r) => [1, 10, 30, 45].includes(r.level)).map((r) => ({ L: r.level, ally: r.ally, hp: r.allyHpAvg, vs143: r.vsBarbarian143_perAttack, hit: r.vsBarbarian143_hit, spm: r.allySpm, rawDps: r.rawDps_vsBarbarian, owner: r.ownerRefDps, budgetDps: r.budgetDps_vsBarbarian, xOwner: r.budget_over_owner })));
// R4.5 acceptance: one ally deals 0.3-0.6x its owner at every level (budget_over_owner).
const band = rows.filter((r) => r.budget_over_owner > 0.6 || r.budget_over_owner < 0.3);
console.log(`ally / owner (budget, purse at ${FOES.ALLY.most}) over 0.6 or under 0.3: ${band.length ? band.map((r) => `L${r.level} ${r.ally} ${r.budget_over_owner}`).join('; ') : 'none'}`);
