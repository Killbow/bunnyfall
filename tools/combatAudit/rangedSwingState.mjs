#!/usr/bin/env node
// RNG audit probe: an arrow is priced with the bow machine's state at IMPACT (arrowFlight.js playerArrowHitFoe reads
// playerWeapon.machine.state), so its SWING_MODS depend on flight time. Shows the state an arrow lands in by range and
// what each state is worth through the production PCAAO core (diagnostic only).
// Run: node tools/combatAudit/rangedSwingState.mjs
import { registerCustomTemplates, mintCondition } from '../../src/items/itemTemplates.js';
import { RRI_TEMPLATES } from '../../src/mods/rriItems.js';
import { pcaaoModules, pcaaoAttackDamage } from '../../src/combat/pcaao.js';
import { referenceFoe, REFERENCE_FOES } from '../../src/combat/combatStats.js';
import { SWING_MODS } from '../../src/combat/playerWeapon.js';
import { createWeaponMachine, machineAttack, machineStep, getBowCooldownTime } from '../../src/characters/weaponStates.js';
import { ARROW_FLIGHT_SPEED } from '../../src/magic/spellcast.js';
import { WEAPONS } from '../../src/characters/weapons.js';
import { SKILLS } from '../../src/characters/skills.js';
import { buildAt, mulberry } from '../heroMeasure.mjs';

registerCustomTemplates(RRI_TEMPLATES);
const OVERHAUL = { Enabled: true, fixedStrengthDamageModifier: true, armorHitFormulaRedone: true, criticalStrikesIncreaseDamage: true, conditionBasedEffectiveness: true, softMaterialRequirements: true };
const MODS = pcaaoModules((k) => OVERHAUL[k], (v, k) => (v === 'roleplay-realism' ? { Enabled: true, advancedArchery: true }[k] : undefined));
const B = buildAt(30);
const p = { isPlayer: true, level: 30, raceId: 1, stats: { strength: B.STR, agility: B.AGI, endurance: B.END, speed: B.SPD, luck: B.LUC, willpower: B.WIL, intelligence: 50, personality: 50 },
  skills: { ...Object.fromEntries(Array.from({ length: 35 }, (_, i) => [i, B.other])), [SKILLS.Archery]: 100, [SKILLS.CriticalStrike]: B.crit }, career: {}, items: [] };
const w = mintCondition({ group: 'Weapons', templateIndex: WEAPONS.Long_Bow, material: 3, flags: 0 }); w.maxCondition = w.currentCondition = 1e9;
for (const def of REFERENCE_FOES.filter((f) => f.id === 'tough' || f.id === 'armoured')) {
  const foe = referenceFoe(30, def);
  const line = [];
  for (const st of ['Idle', 'StrikeDown', 'StrikeUp']) {
    const s = SWING_MODS[st] ?? { damage: 0, toHit: 0 };
    const r = mulberry(5); let sum = 0;
    for (let i = 0; i < 20000; i++) sum += pcaaoAttackDamage(p, { ...foe, armorValues: [...foe.armorValues] }, { weapon: w, damageMod: s.damage, toHitMod: s.toHit, rolls: r, dfRand: () => Math.floor(r() * 32768), modules: MODS });
    line.push(`${st} ${(sum / 20000).toFixed(2)}`);
  }
  console.log(`Elven Long Bow, A100 L30 vs ${def.id}: mean damage per shot if the arrow lands while the bow is ${line.join(' | ')}`);
}
// Drive the real machine with the button held (BowDrawback off): record the state at each arrow's landing by range.
const m = createWeaponMachine(true); m.bowIdleDrawn = true; m.cooldown = getBowCooldownTime(B.SPD);
const dt = 1 / 60; const timeline = []; let releases = [];
for (let t = 0; t < 12; t += dt) {
  if (machineAttack(m, 'StrikeDown')) { /* held */ }
  const ev = machineStep(m, dt, B.SPD);
  if (ev.includes('hit')) releases.push(t);
  timeline.push([t, m.state]);
}
const stateAt = (t) => { let s = 'Idle'; for (const [u, st] of timeline) { if (u > t) break; s = st; } return s; };
const r0 = releases[2];
console.log(`held button, speed ${B.SPD}: release interval ${(releases[3] - releases[2]).toFixed(3)} s`);
for (const d of [2, 4, 6, 10, 20, 30, 40, 50, 60]) console.log(`  target at ${String(d).padStart(2)} m: lands ${(d / ARROW_FLIGHT_SPEED).toFixed(3)} s after release, bow state then = ${stateAt(r0 + d / ARROW_FLIGHT_SPEED)}`);
