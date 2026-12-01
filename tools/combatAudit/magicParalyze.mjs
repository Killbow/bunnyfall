// Combat audit (MAG): price and land rate of a crafted Paralyze through production calculateCastCost and applySpell.
//   node tools/combatAudit/magicParalyze.mjs [--n=1000]
import { applySpell } from '../../src/magic/effects.js';
import { casterAt, REF_TARGET } from './magicCatalogue.mjs';
import { sp, spellOfSlots } from './magicSpellmaker.mjs';
import { mulberry } from '../heroMeasure.mjs';
const N = Number(process.argv.find((a) => a.startsWith('--n='))?.slice(4) ?? 1000);
const para = spellOfSlots([{ type: 0, subType: 255, settings: { durationBase: 1, durationMod: 19, durationPerLevel: 20, chanceBase: 1, chanceMod: 99, chancePerLevel: 20 } }], 2);
for (const L of [10, 20, 30, 45]) {
  let held = 0, rounds = 0;
  for (let i = 0; i < N; i++) {
    const t = { ...REF_TARGET, health: 300, maxHealth: 300, activeEffects: [] };
    const r = applySpell(para, L, t, {}, mulberry(97 * i + 3), { entity: casterAt(100, L) });
    if (r.paralyzed) { held++; rounds += (t.activeEffects.find((a) => a.kind === 'paralyze')?.roundsRemaining ?? 0) + 1; }
  }
  console.log(`L${L} paralyze 1+19/20lv rounds, 1+99/20lv chance: ${sp(para, 50, false, L)} sp @50, ${sp(para, 100, false, L)} sp @100, ${sp(para, 140, true, L)} sp @140 online; lands ${(100 * held / N).toFixed(1)}%, mean ${(rounds / Math.max(1, held) * 5).toFixed(0)} s held`);
}
// S4.2: a marked foe (elite here) is held at most 2 rounds, and a recast inside a live hold never renews it.
for (const [who, extra] of [['plain foe', {}], ['elite', { eliteFoe: true }]]) for (const L of [20, 45]) {
  let held = 0, rounds = 0, renewed = 0;
  for (let i = 0; i < N; i++) {
    const t = { ...REF_TARGET, health: 300, maxHealth: 300, activeEffects: [], ...extra };
    const r = applySpell(para, L, t, {}, mulberry(97 * i + 3), { entity: casterAt(100, L) });
    if (!r.paralyzed) continue;
    held++;
    const inc = t.activeEffects.find((a) => a.kind === 'paralyze');
    rounds += (inc?.roundsRemaining ?? 0) + 1;
    // Five rounds pass (never past the hold's last round), then the caster recasts.
    inc.roundsRemaining = Math.max(1, inc.roundsRemaining - 5);
    const before = inc.roundsRemaining;
    const again = applySpell(para, L, t, {}, mulberry(13 * i + 7), { entity: casterAt(100, L) });
    if (again.paralyzed || inc.roundsRemaining !== before) renewed++;
  }
  console.log(`L${L} paralyze vs ${who}: lands ${(100 * held / N).toFixed(1)}%, mean ${(rounds / Math.max(1, held) * 5).toFixed(0)} s held; a recast 5 rounds into the hold renews ${renewed}/${held}`);
}
