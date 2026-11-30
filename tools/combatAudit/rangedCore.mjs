#!/usr/bin/env node
// RNG audit: ranged damage, cadence and ammo per kill, through the production cores (diagnostic only, changes nothing).
// Run: node tools/combatAudit/rangedCore.mjs [--n 4000]  -> docs/combat-audit/data/ranged.csv + a summary on stdout.
// Model (see docs/combat-audit/work/RNG-ranged.md): online defaults, so PCAAO's armorHitFormulaRedone core with RR
// advancedArchery on; the hit lands while the bow machine is Idle (SWING_MODS 0/0) unless a row says StrikeDown;
// weaponAnimTime 0 is the default BowDrawback=False lane (every shot), the other draws need BowDrawback=True.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { registerCustomTemplates, mintCondition } from '../../src/items/itemTemplates.js';
import { RRI_TEMPLATES } from '../../src/mods/rriItems.js';
import { BALLISTA_TEMPLATE } from '../../src/systems/heavyGear.js';
import { CROSSBOW_TEMPLATE } from '../../src/items/crossbow.js';
import { CROSSBOW_COOLDOWN_MULT } from '../../src/characters/crossbowIds.js';
import { BALLISTA_COOLDOWN_MULT, BOLT_SPEED, BOLT_GRAVITY, BURST_RADIUS } from '../../src/characters/heavyGearIds.js';
import { pcaaoModules, pcaaoAttackDamage } from '../../src/combat/pcaao.js';
import { referenceFoe, REFERENCE_FOES } from '../../src/combat/combatStats.js';
import { SWING_MODS } from '../../src/combat/playerWeapon.js';
import { getMeleeWeaponAnimTime, getBowCooldownTime, CLASSIC_UPDATE_INTERVAL, BOW_NUM_FRAMES, HIT_FRAME_BOW, BOW_DRAWN_HOLD_FRAME } from '../../src/characters/weaponStates.js';
import { itemMinDamage, itemMaxDamage, weaponSkillUsed, WEAPONS } from '../../src/characters/weapons.js';
import { rrAdjustWeaponHitChanceMod, rrAdjustWeaponAttackDamage } from '../../src/mods/rrRealism.js';
import { ARROW_FLIGHT_SPEED, MISSILE_SPEED, MISSILE_COLLIDER_RADIUS, BODY_CAPSULE_RADIUS, sphereOverlapsCapsule, MISSILE_LIFESPAN_S } from '../../src/magic/spellcast.js';
import { boltMeta, bendBolt } from '../../src/combat/ballista/ballistaFlight.js';
import { enemyMoveSpeed } from '../../src/characters/enemyMotor.js';
import { runSpeed, walkSpeed } from '../../src/player/motor.js';
import { ARROW_LODGE_CHANCE } from '../../src/combat/arrowFlight.js';
import { WEAPON_POTENCY_PER_POINT } from '../../src/characters/weaponMastery.js';
import { SKILLS } from '../../src/characters/skills.js';
import { buildAt, mulberry } from '../heroMeasure.mjs';
// Reconciliation 2026-11-30: the game always loads the melee rework (sigilSetPowers.js -> meleeCleave.js ->
// meleeRework.js), whose WEAPON_POWER rows also multiply bows (x1.34-1.42), the crossbow (x1.60) and the ballista (x1.40).
import '../../src/combat/meleeCleave.js';

registerCustomTemplates(RRI_TEMPLATES);
const arg = (k, d) => { const i = process.argv.indexOf(`--${k}`); return i > 0 ? Number(process.argv[i + 1]) : d; };
const N = arg('n', 4000);

const OVERHAUL = { Enabled: true, equipmentDamageEnhanced: false, fadingEnchantedItems: false, fixedStrengthDamageModifier: true, armorHitFormulaRedone: true, criticalStrikesIncreaseDamage: true, conditionBasedEffectiveness: true, softMaterialRequirements: true };
const RR = { Enabled: true, advancedArchery: true };
const MODS = pcaaoModules((k) => OVERHAUL[k], (vendor, k) => (vendor === 'roleplay-realism' ? RR[k] : undefined));
if (!MODS.rolePlayRealismArchery || !MODS.armorHitFormulaRedone) throw Error('module ladder did not resolve to the online defaults');

const WEAPON_ROWS = [
  { key: 'ShortBow', template: WEAPONS.Short_Bow, cdMult: 1 },
  { key: 'LongBow', template: WEAPONS.Long_Bow, cdMult: 1 },
  { key: 'Crossbow', template: CROSSBOW_TEMPLATE, cdMult: CROSSBOW_COOLDOWN_MULT },
  { key: 'RoyalBallista', template: BALLISTA_TEMPLATE, cdMult: BALLISTA_COOLDOWN_MULT },
];
const MATERIALS = ['Iron', 'Steel', 'Silver', 'Elven', 'Dwarven', 'Mithril', 'Adamantium', 'Ebony', 'Orcish', 'Daedric'];
// Archery rank -> the heroMeasure anchor level; 140 is a level-30 build at 100 plus the online past-100 climb.
const RANKS = [[25, 1], [50, 12], [75, 20], [100, 30], [140, 30]];

function hero(rank, level) {
  const B = buildAt(level);
  const skills = Object.fromEntries(Array.from({ length: 35 }, (_, i) => [i, B.other]));
  skills[SKILLS.Archery] = Math.min(100, rank);
  skills[SKILLS.CriticalStrike] = B.crit;
  skills[SKILLS.Dodging] = B.dodge;
  return {
    B,
    p: { isPlayer: true, level, raceId: 1, stats: { strength: B.STR, agility: B.AGI, endurance: B.END, speed: B.SPD, luck: B.LUC, willpower: B.WIL, intelligence: 50, personality: 50 },
      skills, career: { weaponArmorShieldsBitfield: 0, abilityFlagsAndSpellPointsBitfield: 0 }, health: 1e6, maxHealth: 1e6, items: [], armorValues: new Array(7).fill(100), reflexes: 2, biographyAvoidHitMod: 0 },
  };
}
function weaponOf(template, material) {
  const w = mintCondition({ group: 'Weapons', templateIndex: template, material, flags: 0, variant: 0, stackCount: 1 });
  w.maxCondition = 1e9; w.currentCondition = 1e9;
  return w;
}

// Expected damage per shot (misses included) and hit share, N seeded rolls.
function perShot(p, target, weapon, { animMs = 0, swing = 'Idle', seed = 1 } = {}) {
  const s = SWING_MODS[swing] ?? { damage: 0, toHit: 0 };
  const r = mulberry(seed);
  let sum = 0, hits = 0;
  for (let i = 0; i < N; i++) {
    const t = { ...target, armorValues: [...target.armorValues] };
    const d = pcaaoAttackDamage(p, t, { weapon, damageMod: s.damage, toHitMod: s.toHit, weaponAnimTime: animMs, rolls: r, dfRand: () => Math.floor(r() * 32768), modules: MODS });
    sum += d; if (d > 0) hits++;
  }
  return { mean: sum / N, hit: hits / N };
}

// Shot cycle in seconds. BowDrawback=False with the button held: StrikeDown runs all 7 frames from frame 0
// (the Idle rest frame only returns one tick after the cooldown), then the cooldown. BowDrawback=True: draw + 4
// frames from the hold frame + cooldown.
function cycle(speed, cdMult, drawMs = null) {
  const cd = getBowCooldownTime(speed) * cdMult;
  if (drawMs == null) return { cycle: cd + BOW_NUM_FRAMES.StrikeDown * CLASSIC_UPDATE_INTERVAL, release: HIT_FRAME_BOW * CLASSIC_UPDATE_INTERVAL, cd };
  const tail = (BOW_NUM_FRAMES.StrikeDown - BOW_DRAWN_HOLD_FRAME) * CLASSIC_UPDATE_INTERVAL;
  return { cycle: drawMs / 1000 + tail + cd, release: drawMs / 1000 + (HIT_FRAME_BOW - BOW_DRAWN_HOLD_FRAME) * CLASSIC_UPDATE_INTERVAL, cd };
}

// Shots to kill a pool of `hp` with the per-shot distribution (seeded walk through the same core).
function shotsToKill(p, target, weapon, hp, { animMs = 0, seed = 7, trials = 400, mult = 1, blows = 1 } = {}) {
  const r = mulberry(seed);
  let total = 0;
  for (let k = 0; k < trials; k++) {
    let left = hp, n = 0;
    while (left > 0 && n < 5000) {
      const t = { ...target, armorValues: [...target.armorValues] };
      for (let b = 0; b < blows; b++) left -= Math.floor(pcaaoAttackDamage(p, { ...t, armorValues: [...t.armorValues] }, { weapon, weaponAnimTime: animMs, rolls: r, dfRand: () => Math.floor(r() * 32768), modules: MODS }) * mult);
      n++;
    }
    total += n;
  }
  return total / trials;
}

const rows = [];
const header = ['weapon', 'material', 'archery', 'level', 'STR', 'SPD', 'foe', 'draw_ms', 'base_min', 'base_max', 'hit_share', 'dmg_per_shot', 'mastery_mult', 'dmg_per_shot_final',
  'cooldown_s', 'cycle_s', 'dps', 'ballista_direct_plus_burst_dps', 'shots_to_kill_100hp', 'arrows_lost_per_kill_100hp'];
const FOES = REFERENCE_FOES.filter((f) => ['tough', 'armoured', 'human'].includes(f.id));
for (const [rank, level] of RANKS) {
  const { p, B } = hero(rank, level);
  const mastery = rank > 100 ? 1 + (rank - 100) * WEAPON_POTENCY_PER_POINT : 1;
  for (const w of WEAPON_ROWS) {
    for (let mat = 0; mat < MATERIALS.length; mat++) {
      const weapon = weaponOf(w.template, mat);
      for (const def of FOES) {
        const foe = referenceFoe(level, def);
        for (const drawMs of [0, 187, 500, 1500]) {
          const anim = drawMs;
          const { mean, hit } = perShot(p, foe, weapon, { animMs: anim, seed: 1000 * rank + 37 * mat + w.template });
          const c = cycle(B.SPD, w.cdMult, drawMs === 0 ? null : drawMs);
          const fin = mean * mastery;
          const dps = fin / c.cycle;
          const isB = w.template === BALLISTA_TEMPLATE;
          const stk = (def.id === 'tough' && (mat === 0 || mat === 3 || mat === 9) && (drawMs === 0)) ? shotsToKill(p, foe, weapon, 100, { animMs: anim, mult: mastery, blows: isB ? 2 : 1 }) : '';
          rows.push([w.key, MATERIALS[mat], rank, level, B.STR, B.SPD, def.id, drawMs, itemMinDamage(weapon), itemMaxDamage(weapon), hit.toFixed(3), mean.toFixed(2), mastery.toFixed(2), fin.toFixed(2),
            c.cd.toFixed(3), c.cycle.toFixed(3), dps.toFixed(2), isB ? (2 * dps).toFixed(2) : '', stk === '' ? '' : stk.toFixed(2), stk === '' ? '' : (stk * (1 - ARROW_LODGE_CHANCE)).toFixed(2)]);
        }
      }
    }
  }
}
const here = path.dirname(fileURLToPath(import.meta.url));
const out = path.resolve(here, '../../docs/combat-audit/data/ranged.csv');
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, [header.join(','), ...rows.map((r) => r.join(','))].join('\n') + '\n');

// ---- stdout summary -------------------------------------------------------------------------------------------
const pick = (w, mat, rank, foe = 'tough', draw = 0) => rows.find((r) => r[0] === w && r[1] === mat && r[2] === rank && r[6] === foe && r[7] === draw);
console.log(`ranged.csv: ${rows.length} rows, N=${N} rolls a cell -> ${path.relative(process.cwd(), out)}`);
console.log('\nDPS vs the AV0 "tough" reference monster, default lane (BowDrawback off, hit while Idle):');
console.log('weapon       mat      A25    A50    A75    A100   A140   | dmg/shot@A100  hit@A100  cycle@A100');
for (const w of WEAPON_ROWS) for (const m of ['Iron', 'Elven', 'Daedric']) {
  const c = RANKS.map(([r]) => pick(w.key, m, r));
  const a = pick(w.key, m, 100);
  console.log(`${w.key.padEnd(12)} ${m.padEnd(8)} ${c.map((r) => String(r[16]).padStart(6)).join(' ')} | ${String(a[11]).padStart(6)}        ${a[10]}    ${a[15]}s`);
}
console.log('\nRR draw time (BowDrawback on), Long Bow Elven A100 tough: draw_ms -> hit / dmg per shot / dps');
for (const d of [0, 187, 500, 1500]) { const r = pick('LongBow', 'Elven', 100, 'tough', d); console.log(`  ${String(d).padStart(5)} ms: hit ${r[10]}  dmg ${r[11]}  dps ${r[16]}  cycle ${r[15]}s`); }
console.log('\nRR curves (pure functions): hitMod delta / damage factor by weaponAnimTime for a Long Bow');
const lb = { templateIndex: WEAPONS.Long_Bow };
for (const ms of [0, 100, 187, 300, 600, 800, 1500, 3000, 5500, 7000, 8500, 9500]) console.log(`  ${String(ms).padStart(5)} ms: hit ${rrAdjustWeaponHitChanceMod(0, ms, lb) >= 0 ? '+' : ''}${rrAdjustWeaponHitChanceMod(0, ms, lb)}  dmg x${(rrAdjustWeaponAttackDamage(1000, ms, lb) / 1000).toFixed(3)}`);
console.log('  crossbow at 300 ms:', rrAdjustWeaponHitChanceMod(0, 300, { templateIndex: CROSSBOW_TEMPLATE }), rrAdjustWeaponAttackDamage(1000, 300, { templateIndex: CROSSBOW_TEMPLATE }) / 1000);

// ---- flight: speed, range, time to target ------------------------------------------------------------------------
console.log(`\nFlight: arrow ${ARROW_FLIGHT_SPEED} m/s straight (no gravity), lifespan ${MISSILE_LIFESPAN_S}s -> max range ${ARROW_FLIGHT_SPEED * MISSILE_LIFESPAN_S} m; spells ${MISSILE_SPEED} m/s`);
function ballistaRange(pitchDeg, dt = 1 / 60) {
  const dir = [0, Math.sin(pitchDeg * Math.PI / 180), Math.cos(pitchDeg * Math.PI / 180)];
  const m = { pos: [0, 1.6, 0], ...boltMeta(null, dir, true), arc: true };
  let t = 0;
  for (; t < MISSILE_LIFESPAN_S; t += dt) {
    bendBolt(m, dt);
    const step = ARROW_FLIGHT_SPEED * m.speedScale * dt;
    const next = m.pos.map((v, i) => v + m.dir[i] * step);
    if (next[1] < 0 && t > 0) return { range: next[2], t };
    m.pos = next;
  }
  return { range: m.pos[2], t };
}
console.log(`Ballista bolt: ${BOLT_SPEED} m/s, gravity ${BOLT_GRAVITY} m/s^2, burst radius ${BURST_RADIUS} m (flat ground, launched 1.6 m up):`);
for (const a of [0, 5, 10, 20, 30, 45]) { const r = ballistaRange(a); console.log(`  pitch ${String(a).padStart(2)} deg: lands at ${r.range.toFixed(1)} m after ${r.t.toFixed(2)} s`); }
{ const r = ballistaRange(0); const drop = (d) => 0.5 * BOLT_GRAVITY * (d / BOLT_SPEED) ** 2; console.log(`  level shot drop: 10 m ${drop(10).toFixed(2)} m, 20 m ${drop(20).toFixed(2)} m, 30 m ${drop(30).toFixed(2)} m (eye 1.6 m high -> ground at ~${(BOLT_SPEED * Math.sqrt(2 * 1.6 / BOLT_GRAVITY)).toFixed(1)} m)`); void r; }

// ---- point-sampled body test: how often a shaft that passes through a body is never seen inside it ----------------
function tunnel(speed, fps, trials = 20000, seed = 3) {
  const r = mulberry(seed);
  const dt = Math.min(0.1, 1 / fps);
  const step = speed * dt;
  let miss = 0, passes = 0;
  const R = MISSILE_COLLIDER_RADIUS + BODY_CAPSULE_RADIUS;
  for (let i = 0; i < trials; i++) {
    const off = (r() * 2 - 1) * R; // lateral offset of a straight pass through the 0.9 m test radius
    const phase = r() * step;
    passes++;
    let seen = false;
    for (let z = -5 + phase; z < 5; z += step) if (sphereOverlapsCapsule([off, 1.0, z], MISSILE_COLLIDER_RADIUS, [0, 0, 0], 1.8, BODY_CAPSULE_RADIUS)) { seen = true; break; }
    if (!seen) miss++;
  }
  return miss / passes;
}
console.log(`\nBody contact is a point test per step (radius ${MISSILE_COLLIDER_RADIUS} + body ${BODY_CAPSULE_RADIUS} = ${MISSILE_COLLIDER_RADIUS + BODY_CAPSULE_RADIUS} m); share of true passes never detected:`);
for (const [label, v] of [['arrow', ARROW_FLIGHT_SPEED], ['arrow x1.3 (aimed/ability speedScale)', ARROW_FLIGHT_SPEED * 1.3], ['ballista bolt ~falling 35 m/s', 35]]) {
  console.log(`  ${label.padEnd(38)} ${[60, 30, 20, 10].map((f) => `${f}fps ${(100 * tunnel(v, f)).toFixed(1)}%`).join('  ')}`);
}

// ---- kiting ----------------------------------------------------------------------------------------------------
console.log('\nKiting: player run (Running skill 50) vs enemy chase speed, m/s');
for (const spd of [30, 50, 70, 100]) console.log(`  speed ${spd}: player walk ${walkSpeed(spd).toFixed(2)} run ${runSpeed(spd, 50).toFixed(2)} (ballista drawn x0.6 = ${(0.6 * runSpeed(spd, 50)).toFixed(2)}) | enemy at speed ${spd}: ${enemyMoveSpeed(spd).toFixed(2)}`);
console.log(`  arrow ${ARROW_FLIGHT_SPEED} m/s vs fastest enemy ${enemyMoveSpeed(100).toFixed(2)} m/s`);
void weaponSkillUsed;
// ---- melee reference (same core, same build): a Longsword's mean blow and the classic 5-frame swing ---------------
{
  const { p, B } = hero(100, 30);
  p.skills[SKILLS.LongBlade] = 100;
  const ls = weaponOf(WEAPONS.Longsword, 3);
  const foe = referenceFoe(30, REFERENCE_FOES.find((f) => f.id === 'tough'));
  const { mean, hit } = perShot(p, foe, ls, { swing: 'StrikeLeft', seed: 99 });
  const swing = 5 * getMeleeWeaponAnimTime(B.SPD);
  const bow = perShot(p, foe, weaponOf(WEAPONS.Long_Bow, 3), { seed: 98 });
  const bowDps = bow.mean / cycle(B.SPD, 1).cycle;
  console.log(`\nMelee reference A100/L30 vs tough: Elven Longsword sideways ${mean.toFixed(2)}/blow, hit ${hit.toFixed(3)}, swing ${swing.toFixed(3)}s -> ${(mean / swing).toFixed(2)} dps (no pace mods); Elven Long Bow ${bow.mean.toFixed(2)}/shot -> ${bowDps.toFixed(2)} dps`);
}
