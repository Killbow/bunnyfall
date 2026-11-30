#!/usr/bin/env node
// COMBAT AUDIT (ENM helper): the reference player's plain longsword swing period (s per swing) at each level, measured
// on the PRODUCTION PlayerWeapon machine (ablRig.mjs swingPeriod, which installs RRI and RR as the game's boot does,
// so RRI's melee anim time and template patches apply).
// Runs in its own process because ablRig.mjs installs RRI items, heavy gear and crossbow loot, which must not leak
// into enemyDatasets.mjs's enemy equipment rolls. Prints JSON { level: seconds }.
// Run: node tools/combatAudit/playerSwingPeriod.mjs 1 10 20 30 40
import { makeHero, makeWeapon, swingPeriod, mulberry } from './ablRig.mjs';
import { buildAt } from '../heroMeasure.mjs';


const realRandom = Math.random;
Math.random = mulberry(77);
const out = {};
try {
  for (const L of process.argv.slice(2).map(Number)) {
    // Past 30 the reference build stays at its level-30 anchors (enemyDatasets.mjs refBuild).
    const B = buildAt(Math.min(30, L));
    const hero = makeHero({ rank: B.LB, level: L,
      stats: { strength: B.STR, agility: B.AGI, endurance: B.END, speed: B.SPD, luck: B.LUC, willpower: B.WIL } });
    out[L] = +swingPeriod({ hero, weapon: makeWeapon(120, Math.max(0, B.wmat)) }).toFixed(4);
  }
} finally {
  Math.random = realRandom;
}
console.log(JSON.stringify(out));
