#!/usr/bin/env node
// RNG audit probe (RNG-04, RNG-05; R5.4): drives the real PlayerWeapon with a Long Bow in both draw modes, fires a shaft on
// each 'hit' event as the hosts do (arrowFlight.js shaftRelease takes the release's draw), and shows that the price a
// shaft carries is its release's draw, whatever the bow does while it flies, and what that draw is worth through the
// production PCAAO core with RR advanced archery (diagnostic only).
// Before R5.4 the impact read the bow machine's state (SWING_MODS, +-19 %) and its last draw at landing, and the
// BowDrawback-off lane priced every shot as a 0 ms draw, which RR skips. Run: node tools/combatAudit/rangedSwingState.mjs
globalThis.location = { search: '?online' };
import { registerCustomTemplates, mintCondition } from '../../src/items/itemTemplates.js';
import { RRI_TEMPLATES } from '../../src/mods/rriItems.js';
import { pcaaoModules, pcaaoAttackDamage } from '../../src/combat/pcaao.js';
import { referenceFoe, REFERENCE_FOES } from '../../src/combat/combatStats.js';
import { PlayerWeapon } from '../../src/combat/playerWeapon.js';
import { shaftRelease, SHAFT_SWING } from '../../src/combat/arrowFlight.js';
import { RANGED } from '../../src/combat/balance/ranged.js';
import { ARROW_FLIGHT_SPEED } from '../../src/magic/spellcast.js';
import { WEAPONS } from '../../src/characters/weapons.js';
import { SKILLS } from '../../src/characters/skills.js';
import { buildAt, mulberry } from '../heroMeasure.mjs';
import { setValue } from '../../src/platform/settings.js';

registerCustomTemplates(RRI_TEMPLATES);
const OVERHAUL = { Enabled: true, fixedStrengthDamageModifier: true, armorHitFormulaRedone: true, criticalStrikesIncreaseDamage: true, conditionBasedEffectiveness: true, softMaterialRequirements: true };
const MODS = pcaaoModules((k) => OVERHAUL[k], (v, k) => (v === 'roleplay-realism' ? { Enabled: true, advancedArchery: true }[k] : undefined));
const B = buildAt(30);
const p = { isPlayer: true, level: 30, raceId: 1, stats: { strength: B.STR, agility: B.AGI, endurance: B.END, speed: B.SPD, luck: B.LUC, willpower: B.WIL, intelligence: 50, personality: 50 },
  skills: { ...Object.fromEntries(Array.from({ length: 35 }, (_, i) => [i, B.other])), [SKILLS.Archery]: 100, [SKILLS.CriticalStrike]: B.crit }, career: {}, items: [] };
const bow = mintCondition({ group: 'Weapons', templateIndex: WEAPONS.Long_Bow, material: 3, flags: 0 }); bow.maxCondition = bow.currentCondition = 1e9;

function worth(drawMs, foe) {
  const r = mulberry(5); let sum = 0;
  for (let i = 0; i < 20000; i++) sum += pcaaoAttackDamage(p, { ...foe, armorValues: [...foe.armorValues] }, { weapon: bow, damageMod: SHAFT_SWING.damage, toHitMod: SHAFT_SWING.toHit, weaponAnimTime: drawMs, rolls: r, dfRand: () => Math.floor(r() * 32768), modules: MODS });
  return sum / 20000;
}
const tough = referenceFoe(30, REFERENCE_FOES.find((f) => f.id === 'tough'));
console.log(`Elven Long Bow, A100 L30 vs tough, mean damage per shaft by its release's draw: ${[0, 187, 312, RANGED.DRAW.fullDrawMs, 1000].map((d) => `${d} ms ${worth(d, tough).toFixed(2)}`).join(' | ')}`);

// The player holds the button (BowDrawback off) or presses and releases after `drawTicks` ticks (on), at 60 fps.
function run(bowDrawback, drawTicks = 8, seconds = 12) {
  setValue('Controls', 'BowDrawback', bowDrawback ? 'True' : 'False'); // the rig reads it for the bow's rest frame
  const pw = new PlayerWeapon({ liveSpeed: B.SPD, weapon: bow });
  pw.updateHands(bow, null); pw.applyWeapon(); pw.update(0);
  const dt = 1 / 60, shots = [];
  let held = false, heldFor = 0;
  for (let t = 0; t < seconds; t += dt) {
    if (bowDrawback) {
      if (!held && pw.machine.state === 'Idle' && pw.machine.now >= pw.machine.cooldownUntil) { held = true; heldFor = 0; }
      else if (held && pw.machine.state === 'StrikeUp' && pw.machine.ticks >= drawTicks) held = false;
    } else held = true;
    pw.gesture(0, 0, held, dt, 1000, { bowDrawback });
    for (const ev of pw.update(dt)) if (ev === 'hit') { const rel = shaftRelease(pw.weapon, null); shots.push({ t, drawMs: rel?.drawMs ?? null }); }
    heldFor += dt;
  }
  return shots;
}
for (const [label, shots] of [['BowDrawback on, released at the full draw (8 ticks)', run(true, 8)], ['BowDrawback on, released at the +10 band (16 ticks)', run(true, 16)], ['BowDrawback off, button held', run(false)]]) {
  const gaps = shots.slice(2).map((s, i) => s.t - shots[i + 1].t);
  const gap = gaps.reduce((a, b) => a + b, 0) / Math.max(1, gaps.length);
  console.log(`${label}: ${shots.length} shafts in 12 s, every ${gap.toFixed(3)} s; draws stamped on the shafts: ${[...new Set(shots.slice(1).map((s) => s.drawMs))].join(', ')} ms`);
}
// Before R5.4 a shaft's price changed with its flight time; now it is the release's, at every range.
for (const d of [2, 10, 30, 60]) console.log(`  target at ${String(d).padStart(2)} m: lands ${(d / ARROW_FLIGHT_SPEED).toFixed(3)} s after release, priced with swing ${SHAFT_SWING.damage}/${SHAFT_SWING.toHit} and its release's draw`);
