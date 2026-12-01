#!/usr/bin/env node
// RNG audit: ranged damage, cadence and ammo per kill, through the production cores (diagnostic only, changes nothing).
// Run: node tools/combatAudit/rangedCore.mjs [--n 4000]  -> docs/combat-audit/data/ranged.csv + a summary on stdout.
// Model (see docs/combat-audit/work/RNG-ranged.md): online defaults, so PCAAO's armorHitFormulaRedone core with RR
// advancedArchery on; the hit lands while the bow machine is Idle (SWING_MODS 0/0) unless a row says StrikeDown;
// weaponAnimTime 0 is the default BowDrawback=False lane (every shot), the other draws need BowDrawback=True.
// Cross-validation 2026-11-30 (work/XV-tools-bench.md): the run is on the online lane; Archery 140 is raw 200 mastered,
// so weaponMastery.js applies its +40 % inside the roll (no outside multiplier); the RRI damage spans and swing-time
// override are installed as rriInstall.js installs them, so the Longsword reference swings at the game's RRI pace.
// R5.4 (fix plan R5.4, 13 C8, D22): the draw is the bow's price in both draw modes (src/combat/bowDraw.js). draw_ms 0 is
// the lane before R5.4 ("cost off": no draw priced, the classic recovery); draw_ms > 0 is a release after that draw:
// a draw-priced bow keeps RANGED.DRAW.recovery of the classic recovery, and RR's damage ramp ends at
// RANGED.DRAW.fullDrawMs (500). The default lane is the full draw, 500 ms, which BowDrawback off also looses at. A shaft
// carries no swing modifier (arrowFlight.js SHAFT_SWING), so every row is priced with swing 0/0. The crossbow and the
// ballista pay no draw: their rows only change cadence (crossbow x2.4 the recovery since R5.4, ballista x3).
globalThis.location = { search: '?online' };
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
import { getMeleeWeaponAnimTime, getBowCooldownTime, CLASSIC_UPDATE_INTERVAL, BOW_NUM_FRAMES, HIT_FRAME_BOW, BOW_DRAWN_HOLD_FRAME, MELEE_NUM_FRAMES, HIT_FRAME_MELEE, registerMeleeWeaponAnimTime } from '../../src/characters/weaponStates.js';
import { itemMinDamage, itemMaxDamage, weaponSkillUsed, WEAPONS, registerWeaponDamageOverride } from '../../src/characters/weapons.js';
import { rriWeaponMinDamage, rriWeaponMaxDamage } from '../../src/mods/rriRealism.js';
import { rriAnimTimeOverride } from '../../src/mods/rriKits.js';
import { EQUIP_SLOTS, equipTableOf } from '../../src/characters/equip.js';
import { weaponTypeForItem } from '../../src/combat/fpsWeapon.js';
import { rawSkillForEffective } from '../../src/characters/skillSoftcap.js';
import { rrAdjustWeaponHitChanceMod, rrAdjustWeaponAttackDamage } from '../../src/mods/rrRealism.js';
import { ARROW_FLIGHT_SPEED, MISSILE_SPEED, MISSILE_COLLIDER_RADIUS, BODY_CAPSULE_RADIUS, sphereOverlapsCapsule, MISSILE_LIFESPAN_S } from '../../src/magic/spellcast.js';
import { boltMeta, bendBolt } from '../../src/combat/ballista/ballistaFlight.js';
import { enemyMoveSpeed } from '../../src/characters/enemyMotor.js';
import { runSpeed, walkSpeed } from '../../src/player/motor.js';
import { ARROW_LODGE_CHANCE, shaftMeetsBody } from '../../src/combat/arrowFlight.js';
// Importing weaponMastery.js registers its blow mod, as weaponRig.js -> martialPowers.js does in the game.
import { weaponPastPct } from '../../src/characters/weaponMastery.js';
import { SKILLS } from '../../src/characters/skills.js';
import { buildAt, mulberry } from '../heroMeasure.mjs';
// Reconciliation 2026-11-30: the game always loads the melee rework (sigilSetPowers.js -> meleeCleave.js ->
// meleeRework.js), whose WEAPON_POWER rows also multiply bows (x1.34-1.42), the crossbow (x1.60) and the ballista (x1.40).
import '../../src/combat/meleeCleave.js';
import { bowRecovery, drawPriced, BOW_FULL_DRAW_TICKS } from '../../src/combat/bowDraw.js';
import { RANGED } from '../../src/combat/balance/ranged.js';

registerCustomTemplates(RRI_TEMPLATES);
registerWeaponDamageOverride({ min: rriWeaponMinDamage, max: rriWeaponMaxDamage }); // rriInstall.js:45 (bows unchanged, Longsword 2-15)
registerMeleeWeaponAnimTime(rriAnimTimeOverride); // rriInstall.js:46 (rrInstall.js:96 wraps it and defers to it while weaponBalance is on)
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
// Archery rank -> the heroMeasure anchor level; 140 is a level-30 build with Archery raw 200 mastered (effective 140).
const RANKS = [[25, 1], [50, 12], [75, 20], [100, 30], [140, 30]];

const rawOf = (rank) => (rank > 100 ? rawSkillForEffective(rank) : rank);
function hero(rank, level) {
  const B = buildAt(level);
  const skills = Array.from({ length: 35 }, () => B.other);
  skills[SKILLS.Archery] = rawOf(rank);
  skills[SKILLS.CriticalStrike] = B.crit;
  skills[SKILLS.Dodging] = B.dodge;
  return {
    B,
    p: { isPlayer: true, level, raceId: 1, stats: { strength: B.STR, agility: B.AGI, endurance: B.END, speed: B.SPD, luck: B.LUC, willpower: B.WIL, intelligence: 50, personality: 50 },
      skills, masterSkills: rank > 100, masteredSkills: rank > 100 ? [SKILLS.Archery] : [],
      career: { weaponArmorShieldsBitfield: 0, abilityFlagsAndSpellPointsBitfield: 0 }, health: 1e6, maxHealth: 1e6, items: [], armorValues: new Array(7).fill(100), reflexes: 2, biographyAvoidHitMod: 0 },
  };
}
// The weapon in the right hand, so the swing-time override and the mastery reader see it as the game does.
function hold(p, w) { equipTableOf(p)[EQUIP_SLOTS.RightHand] = w; p.items = [w]; return w; }
// combatStats.referenceFoe('human') is a class foe with the flat to-hit armour 60 but nothing equipped, so PCAAO's
// per-slot material reduction (pcaao.js:652-654 struckSlotItem) never fires and, once to-hit sits at the 97 cap
// (A100+), every roll matched the AV0 'tough' monster. "A warrior in mail": dress it in chain (0x0100), as meleeCore's
// class_chain foe is dressed.
const ARMOR_SLOTS = { 102: 'ChestArmor', 103: 'Gloves', 104: 'LegsArmor', 105: 'LeftArm', 106: 'RightArm', 107: 'Head', 108: 'Feet' };
function foeOf(level, def) {
  const foe = referenceFoe(level, def);
  if (def.id !== 'human') return foe;
  foe.items = [];
  for (const [ti, slot] of Object.entries(ARMOR_SLOTS)) {
    const it = mintCondition({ group: 'Armor', templateIndex: Number(ti), material: 0x0100, name: `a${ti}` });
    it.currentCondition = it.maxCondition;
    equipTableOf(foe)[EQUIP_SLOTS[slot]] = it; foe.items.push(it);
  }
  return foe;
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

// Shot cycle in seconds. Cost off (draw 0, before R5.4) or a weapon the draw does not price (crossbow, ballista):
// StrikeDown runs all 7 frames from frame 0 (the Idle rest frame only returns one tick after the recovery), then the
// recovery (crossbow and ballista x their multiplier). A draw-priced bow (R5.4): the draw (at least the 3 hold ticks) +
// 4 frames from the hold frame + RANGED.DRAW.recovery of the classic recovery (bowDraw.js bowRecovery). BowDrawback off
// rests drawn from the end of the recovery, so its full-draw shot has the same cycle. `fps` frames each tick and the
// recovery as weaponStates.js steps them (0 = nominal).
function cycle(speed, cdMult, weapon, drawMs = 0, fps = 0) {
  const fr = (s) => (fps > 0 ? Math.max(1, Math.ceil(s * fps - 1e-9)) / fps : s);
  const T = fr(CLASSIC_UPDATE_INTERVAL);
  if (!(drawMs > 0) || !drawPriced(weapon)) {
    const cd = getBowCooldownTime(speed) * cdMult;
    return { cycle: fr(cd) + BOW_NUM_FRAMES.StrikeDown * T, release: HIT_FRAME_BOW * T, cd };
  }
  const cd = bowRecovery(speed, weapon);
  const ticks = Math.max(BOW_DRAWN_HOLD_FRAME, Math.ceil(drawMs / (CLASSIC_UPDATE_INTERVAL * 1000) - 1e-9));
  return { cycle: fr(cd) + (ticks + BOW_NUM_FRAMES.StrikeDown - BOW_DRAWN_HOLD_FRAME) * T, release: (ticks + HIT_FRAME_BOW - BOW_DRAWN_HOLD_FRAME) * T, cd };
}
const DRAWS = [0, 187, RANGED.DRAW.fullDrawMs, 1000];
const FULL = RANGED.DRAW.fullDrawMs;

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
const header = ['weapon', 'material', 'archery', 'level', 'STR', 'SPD', 'foe', 'draw_ms', 'base_min', 'base_max', 'hit_share', 'dmg_per_shot', 'mastery_in_roll', 'dmg_per_shot_final',
  'cooldown_s', 'cycle_s', 'dps', 'ballista_direct_plus_burst_dps', 'shots_to_kill_100hp', 'arrows_lost_per_kill_100hp'];
const FOES = REFERENCE_FOES.filter((f) => ['tough', 'armoured', 'human'].includes(f.id));
for (const [rank, level] of RANKS) {
  const { p, B } = hero(rank, level);
  for (const w of WEAPON_ROWS) {
    for (let mat = 0; mat < MATERIALS.length; mat++) {
      const weapon = hold(p, weaponOf(w.template, mat));
      for (const def of FOES) {
        const foe = foeOf(level, def);
        // weaponMastery.js applies inside pcaaoAttackDamage (pcaao.js:350); shown for reference, not multiplied again.
        const mastery = 1 + weaponPastPct(weapon, p, foe) / 100;
        for (const drawMs of DRAWS) {
          const anim = drawMs;
          const { mean, hit } = perShot(p, foe, weapon, { animMs: anim, seed: 1000 * rank + 37 * mat + w.template });
          const c = cycle(B.SPD, w.cdMult, weapon, drawMs);
          const fin = mean;
          const dps = fin / c.cycle;
          const isB = w.template === BALLISTA_TEMPLATE;
          const stk = (def.id === 'tough' && (mat === 0 || mat === 3 || mat === 9) && (drawMs === FULL)) ? shotsToKill(p, foe, weapon, 100, { animMs: anim, blows: isB ? 2 : 1 }) : '';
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
const pick = (w, mat, rank, foe = 'tough', draw = FULL) => rows.find((r) => r[0] === w && r[1] === mat && r[2] === rank && r[6] === foe && r[7] === draw);
console.log(`ranged.csv: ${rows.length} rows, N=${N} rolls a cell -> ${path.relative(process.cwd(), out)}`);
console.log(`\nDPS vs the AV0 "tough" reference monster, default lane (R5.4: draw cost on, a full draw of ${FULL} ms in either draw mode, no swing modifier):`);
console.log('weapon       mat      A25    A50    A75    A100   A140   | dmg/shot@A100  hit@A100  cycle@A100 | A100 cost off (before R5.4)');
for (const w of WEAPON_ROWS) for (const m of ['Iron', 'Elven', 'Daedric']) {
  const c = RANKS.map(([r]) => pick(w.key, m, r));
  const a = pick(w.key, m, 100), o = pick(w.key, m, 100, 'tough', 0);
  console.log(`${w.key.padEnd(12)} ${m.padEnd(8)} ${c.map((r) => String(r[16]).padStart(6)).join(' ')} | ${String(a[11]).padStart(6)}        ${a[10]}    ${a[15]}s     | ${o[16]} dps, cycle ${o[15]}s`);
}
console.log(`\nRR draw time, Long Bow Elven A100 tough: draw_ms -> hit / dmg per shot / dps (0 = cost off, the lane before R5.4; full draw ${BOW_FULL_DRAW_TICKS} ticks)`);
for (const d of DRAWS) { const r = pick('LongBow', 'Elven', 100, 'tough', d); console.log(`  ${String(d).padStart(5)} ms: hit ${r[10]}  dmg ${r[11]}  dps ${r[16]}  cycle ${r[15]}s`); }
console.log('\nRR curves (pure functions): hitMod delta / damage factor by weaponAnimTime for a Long Bow');
const lb = { templateIndex: WEAPONS.Long_Bow };
for (const ms of [0, 100, 187, 300, 500, 600, 800, 1500, 3000, 5500, 7000, 8500, 9500]) console.log(`  ${String(ms).padStart(5)} ms: hit ${rrAdjustWeaponHitChanceMod(0, ms, lb) >= 0 ? '+' : ''}${rrAdjustWeaponHitChanceMod(0, ms, lb)}  dmg x${(rrAdjustWeaponAttackDamage(1000, ms, lb) / 1000).toFixed(3)}`);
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

// ---- body test: how often a shaft that passes through a body is never seen inside it ----------------------------
// R5.4 (RNG-08): the player's shafts sweep each step (arrowFlight.js shaftMeetsBody); the point test after the step is
// what they used before and what enemy shafts still use.
function tunnel(speed, fps, trials = 20000, seed = 3, swept = false) {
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
    for (let z = -5 + phase; z < 5; z += step) {
      if (swept ? shaftMeetsBody([off, 1.0, z - step], [off, 1.0, z], [0, 0, 0], 1.8, BODY_CAPSULE_RADIUS) != null
        : sphereOverlapsCapsule([off, 1.0, z], MISSILE_COLLIDER_RADIUS, [0, 0, 0], 1.8, BODY_CAPSULE_RADIUS)) { seen = true; break; }
    }
    if (!seen) miss++;
  }
  return miss / passes;
}
console.log(`\nBody contact (radius ${MISSILE_COLLIDER_RADIUS} + body ${BODY_CAPSULE_RADIUS} = ${MISSILE_COLLIDER_RADIUS + BODY_CAPSULE_RADIUS} m); share of true passes never detected, point test per step | swept step (the player's shafts since R5.4):`);
for (const [label, v] of [['arrow', ARROW_FLIGHT_SPEED], ['arrow x1.3 (aimed/ability speedScale)', ARROW_FLIGHT_SPEED * 1.3], ['ballista bolt ~falling 35 m/s', 35]]) {
  const row = (swept) => [60, 30, 20, 10].map((f) => `${f}fps ${(100 * tunnel(v, f, 20000, 3, swept)).toFixed(1)}%`).join('  ');
  console.log(`  ${label.padEnd(38)} ${row(false)} | ${row(true)}`);
}

// ---- kiting ----------------------------------------------------------------------------------------------------
console.log('\nKiting: player run (Running skill 50) vs enemy chase speed, m/s');
for (const spd of [30, 50, 70, 100]) console.log(`  speed ${spd}: player walk ${walkSpeed(spd).toFixed(2)} run ${runSpeed(spd, 50).toFixed(2)} (ballista drawn x0.6 = ${(0.6 * runSpeed(spd, 50)).toFixed(2)}) | enemy at speed ${spd}: ${enemyMoveSpeed(spd).toFixed(2)}`);
console.log(`  arrow ${ARROW_FLIGHT_SPEED} m/s vs fastest enemy ${enemyMoveSpeed(100).toFixed(2)} m/s`);
void weaponSkillUsed;
// ---- melee reference (same core, same build): Longsword vs Long Bow, the swing timed as the game times it -------------
// The game swings through getMeleeWeaponAnimTime(liveSpeed, ctx) with the RRI override installed (rriInstall.js:46,
// rrInstall.js:96); the first run called it without ctx, which is the classic 3 x (115 - SPD) / 980 tick.
// Nominal = the formula; 60 fps = each tick waits for whole frames (weaponStates.js:185-188), the bow's 0.0625 s too.
// R5.4 (D22): "cost on" is the bow with the draw priced, released at the DPS-best of the full draw (500 ms) and the
// +10 accuracy band (1000 ms), as a player picks; "cost off" is the lane before R5.4 (draw 0, classic recovery).
// Acceptance: cost-on bow / Longsword 0.85-1.0 at A100 and A140 (L30); the crossbow and ballista against the bow below.
{
  const fr = (s) => Math.max(1, Math.ceil(s * 60 - 1e-9)) / 60;
  const band = { nominal: [], fps60: [], all: [] }, vsBow = { Crossbow: [], RoyalBallista: [] };
  console.log('\nBow vs melee reference (same build and skill rank on both weapons, same PCAAO core, sideways swing, shaft priced with no swing modifier), DPS.');
  console.log('Bow = cost on (R5.4: draw priced, best of 500 / 1000 ms); "off" = the lane before R5.4 (no draw, classic recovery).');
  console.log('rank lvl  foe       metal    LS dmg/blow  swing classic/RRI/RRI@60fps   LS dps RRI (60fps)  Bow dmg/shot draw  cycle (60fps)  Bow dps (60fps)  bow/LS RRI (60fps)  off: bow/LS RRI (60fps)');
  for (const [rank, level] of RANKS) for (const foeId of ['tough', 'armoured']) for (const mat of [0, 3, 9]) {
    const { p, B } = hero(rank, level);
    p.skills[SKILLS.LongBlade] = rawOf(rank);
    if (rank > 100) p.masteredSkills = [SKILLS.Archery, SKILLS.LongBlade];
    const foe = referenceFoe(level, REFERENCE_FOES.find((f) => f.id === foeId));
    const ls = hold(p, weaponOf(WEAPONS.Longsword, mat));
    const melee = perShot(p, foe, ls, { swing: 'StrikeLeft', seed: 99 });
    const ctx = { entity: p, weaponType: weaponTypeForItem(ls), usingRightHand: true };
    const classic = MELEE_NUM_FRAMES.StrikeLeft * getMeleeWeaponAnimTime(B.SPD);
    const tick = getMeleeWeaponAnimTime(B.SPD, ctx);
    const rri = MELEE_NUM_FRAMES.StrikeLeft * tick, rriF = MELEE_NUM_FRAMES.StrikeLeft * fr(tick);
    const lsD = melee.mean / rri, lsDF = melee.mean / rriF;
    const bowW = hold(p, weaponOf(WEAPONS.Long_Bow, mat));
    const off = perShot(p, foe, bowW, { seed: 98 });
    const oc = cycle(B.SPD, 1, bowW, 0), ocF = cycle(B.SPD, 1, bowW, 0, 60);
    let on = null;
    for (const draw of [FULL, 1000]) {
      const s = perShot(p, foe, bowW, { seed: 98, animMs: draw });
      const c = cycle(B.SPD, 1, bowW, draw), cF = cycle(B.SPD, 1, bowW, draw, 60);
      if (!on || s.mean / c.cycle > on.d) on = { draw, mean: s.mean, c: c.cycle, cF: cF.cycle, d: s.mean / c.cycle, dF: s.mean / cF.cycle };
    }
    const r = on.d / lsD, rF = on.dF / lsDF;
    if (rank >= 100) { band.nominal.push(r); band.fps60.push(rF); }
    band.all.push(r, rF);
    for (const [key, template, mult] of [['Crossbow', CROSSBOW_TEMPLATE, CROSSBOW_COOLDOWN_MULT], ['RoyalBallista', BALLISTA_TEMPLATE, BALLISTA_COOLDOWN_MULT]]) {
      const xw = hold(p, weaponOf(template, mat));
      const xs = perShot(p, foe, xw, { seed: 97 });
      if (rank >= 100) vsBow[key].push((xs.mean / cycle(B.SPD, mult, xw, FULL).cycle) / on.d, (xs.mean / cycle(B.SPD, mult, xw, FULL, 60).cycle) / on.dF);
    }
    console.log(`A${String(rank).padEnd(3)} L${String(level).padEnd(2)}  ${foeId.padEnd(9)} ${MATERIALS[mat].padEnd(8)} ${melee.mean.toFixed(2).padStart(8)}     ${classic.toFixed(3)} / ${rri.toFixed(3)} / ${rriF.toFixed(3)}      ${lsD.toFixed(2).padStart(6)} (${lsDF.toFixed(2)})    ${on.mean.toFixed(2).padStart(8)} ${String(on.draw).padStart(4)}   ${on.c.toFixed(3)} (${on.cF.toFixed(3)})   ${on.d.toFixed(2).padStart(6)} (${on.dF.toFixed(2)})    ${r.toFixed(2)}x (${rF.toFixed(2)}x)        ${(off.mean / oc.cycle / lsD).toFixed(2)}x (${(off.mean / ocF.cycle / lsDF).toFixed(2)}x)`);
  }
  const span = (a) => `${Math.min(...a).toFixed(3)}-${Math.max(...a).toFixed(3)}x`;
  const inBand = (a) => a.every((x) => +x.toFixed(2) >= 0.85 && +x.toFixed(2) <= 1.0); // to the band's two decimals
  console.log(`\nD22 band (cost on, A100 and A140, L30, tough and armoured, Iron / Elven / Daedric): nominal ${span(band.nominal)} ${inBand(band.nominal) ? 'in' : 'NOT in'} 0.85-1.0; 60 fps ${span(band.fps60)} ${inBand(band.fps60) ? 'in' : 'NOT in'} 0.85-1.0; every rank A25-A140 ${span(band.all)}`);
  console.log(`Against the cost-on Long Bow of the same metal (A100 and A140, nominal and 60 fps): crossbow ${span(vsBow.Crossbow)} (x${CROSSBOW_COOLDOWN_MULT} recovery, no draw); Royal Ballista direct ${span(vsBow.RoyalBallista)} (x${BALLISTA_COOLDOWN_MULT}, one body; its burst adds a full blow on each other body inside ${BURST_RADIUS} m)`);
  void HIT_FRAME_MELEE;
}
