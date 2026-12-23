// The specialization and skill-climb balance pass (2026-12-23): each weaker pick of a pair raised, nothing lowered.
import assert from 'node:assert/strict';
import test from 'node:test';
import { makePlayer, makeWeapon, makeFoe } from './combatAudit/meleeCore.mjs';
import { weaponPastPct, blowSkillOf } from '../src/characters/weaponMastery.js';
import { WEAPONS } from '../src/characters/weapons.js';
import { treeFinds, veinGem } from '../src/net/nodeLaw.js';
import {
  BURN_RECIPES, workPer, traceTolerance, fortificationStone, GEM_CHANCE, PROSPECTOR_GEM, RESIN_CHANCE,
} from '../src/net/professionLaw.js';
import { qualityOdds, craftQuality } from '../src/net/recipeLaw.js';
import { potentChance, enchantDiscountPct } from '../src/net/alchemyLaw.js';

function climbedPlayer(templateIndex) {
  const w = makeWeapon(templateIndex, 9);
  const skill = blowSkillOf(w);
  const p = makePlayer({ str: 100, skill: 140, level: 30, weapon: w });
  p.skills = Array(35).fill(100); p.skills[skill] = 200; p.masterSkills = true; p.masteredSkills = [skill];
  return { w, p };
}
const pastAt = (w, p, share) => { const foe = makeFoe('monster_av0', 30); foe.health = foe.maxHealth * share; return weaponPastPct(w, p, foe, { online: true }); };
const fightAverage = (a, b) => 1 / (0.5 / (1 + a / 100) + 0.5 / (1 + b / 100)) - 1;

test('axe and blunt keep their half of the fight and now pay a share outside it, about Long Blade over a fight', () => {
  const long = climbedPlayer(WEAPONS.Longsword);
  const lb = pastAt(long.w, long.p, 0.75);
  const axe = climbedPlayer(WEAPONS.War_Axe);
  const mace = climbedPlayer(WEAPONS.Mace);
  assert.equal(pastAt(axe.w, axe.p, 0.25), 2 * lb, 'the axe keeps its full pay on a wounded foe');
  assert.equal(pastAt(mace.w, mace.p, 0.75), 2 * lb, 'blunt keeps its full pay on a healthy foe');
  const axeOff = pastAt(axe.w, axe.p, 0.75), maceOff = pastAt(mace.w, mace.p, 0.25);
  assert.ok(axeOff > 0 && maceOff > 0, 'both pay something outside their half');
  const avg = fightAverage(axeOff, 2 * lb) * 100;
  assert.ok(Math.abs(avg - lb) <= 2, `axe over a fight ${avg.toFixed(1)}% against Long Blade ${lb}%`);
});

test('a Charcoal Burner burns a log to 3 charcoal and finds resin twice as often', () => {
  assert.equal(workPer(BURN_RECIPES[0], { logging: 'charcoal-burner' }), 3);
  assert.equal(workPer(BURN_RECIPES[0], {}), 1);
  const just = (u) => () => u;
  const between = RESIN_CHANCE * 1.5;
  assert.equal(treeFinds({ cuts: 1, confirmed: false }, just(between)).resin, null);
  assert.ok(treeFinds({ cuts: 1, confirmed: false, charcoalBurner: true }, just(between)).resin);
});

test('a Tracker skins with a trace half again as wide', () => {
  assert.equal(traceTolerance(50, 1, true), traceTolerance(50, 1) * 1.5);
});

test('a Prospector finds gems half again as often', () => {
  assert.equal(PROSPECTOR_GEM, 1.5);
  const u = GEM_CHANCE * 1.25;
  let first = true;
  const dice = () => { const v = first ? u : 0; first = false; return v; };
  assert.ok(veinGem({ kind: 'vein', climate: 226, glints: 1, confirmed: true, prospector: true }, dice));
});

test('a Builder needs a quarter less stone for a fortification', () => {
  assert.equal(fortificationStone(100, true), 75);
  assert.equal(fortificationStone(100, false), 100);
});

test('Masterwright and Master Jeweler add 15 points of Masterwork at every margin', () => {
  const mw = (steps, spec) => { const o = qualityOdds(60, { masterwright: spec }); return o.reduce((s, p, q) => s + (craftQuality(q, steps) === 4 ? p : 0), 0); };
  assert.equal(mw(0, true) - mw(0, false), 15);
  assert.equal(mw(1, true) - mw(1, false), 15);
  assert.ok(qualityOdds(0, { masterwright: true })[4] > 0, 'Masterwork stays within reach of a temper at any margin');
});

test('a Distiller adds 25 to the potent chance and Efficient takes a further 15% off', () => {
  assert.equal(potentChance(100, { distiller: true }) - potentChance(100), 25);
  assert.equal(enchantDiscountPct(100, 'efficient'), 35);
  assert.equal(enchantDiscountPct(50, 'efficient'), 25);
  assert.equal(enchantDiscountPct(100), 20);
});
