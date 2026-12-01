#!/usr/bin/env node
// Combat audit (fix plan R6.2): the plain attack period (s per attack) of each technique family's reference weapon,
// measured on the PRODUCTION PlayerWeapon machine (ablRig.mjs swingPeriod) for the level-30 reference build
// (heroMeasure.mjs buildAt). Runs in its own process because ablRig.mjs installs RRI items and heavy gear.
// Prints JSON { family: seconds }. With --table, also prints the src/items/techniqueLegacy.js table it gives.
// Run: node tools/combatAudit/techniquePeriods.mjs [--table]
import { makeHero, makeWeapon, swingPeriod, mulberry } from './ablRig.mjs';
import { buildAt } from '../heroMeasure.mjs';
import { FAMILY_WEAPON, sustainedGainPct } from './techniqueGain.mjs';

const { TECHNIQUES, TECHNIQUE_BANDS } = await import('../../src/combat/technique/techniqueRoster.js');

const realRandom = Math.random;
Math.random = mulberry(77);
const out = {};
try {
  const B = buildAt(30);
  const hero = makeHero({ rank: B.LB, level: 30,
    stats: { strength: B.STR, agility: B.AGI, endurance: B.END, speed: B.SPD, luck: B.LUC, willpower: B.WIL } });
  for (const [family, template] of Object.entries(FAMILY_WEAPON)) {
    out[family] = +swingPeriod({ hero, weapon: makeWeapon(template, Math.max(0, B.wmat)) }).toFixed(4);
  }
} finally {
  Math.random = realRandom;
}
if (!process.argv.includes('--table')) console.log(JSON.stringify(out));
else {
  const r1 = (x) => Math.round(x * 100) / 100;
  console.log(`// periods ${JSON.stringify(out)}`);
  for (const [id, t] of Object.entries(TECHNIQUES)) {
    const T = out[t.families[0]];
    const bands = Object.entries(TECHNIQUE_BANDS).map(([band, [lo, hi]]) => `${band}: [${r1(sustainedGainPct(t, lo, T))}, ${r1(sustainedGainPct(t, hi, T))}]`);
    console.log(`  ${id}: Object.freeze({ ${bands.join(', ')} }),`);
  }
}
