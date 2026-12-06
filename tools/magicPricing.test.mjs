// Delivered-point spell prices and over-time prices.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { calculateCastCost, isBuiltInMadeSpell } from '../src/magic/spellcost.js';
import { signatureSpell } from '../src/magic/signatureSpells.js';
import { SPELL_ECONOMY } from '../src/combat/balance/spells.js';
import { buildCustomSpell, READY_MADE_INDEX_CEILING } from '../src/magic/spellMaker.js';

const caster = (level = 30, skill = 100) => ({
  isPlayer: true, level, skills: Array(35).fill(skill), career: {}, activeEffects: [], items: [],
  health: 500, maxHealth: 500, magicka: 450, maxMagicka: 450,
});
const slot = (type, subType, rounds, lo, hi, plo, phi, extra = {}) => ({
  type, subType,
  settings: { durationBase: rounds, durationMod: 0, durationPerLevel: 1, magnitudeBaseLow: lo, magnitudeBaseHigh: hi, magnitudeLevelBase: plo, magnitudeLevelHigh: phi, magnitudePerLevel: 1 },
  ...extra,
});
let nextIndex = -9000;
const spell = (slots, rangeType = 2, extra = {}) => buildCustomSpell({ slots: [].concat(slots), rangeType, name: 'test', index: nextIndex--, ...extra });
const sp = (s, c = caster()) => calculateCastCost(s, c, { online: true, portMods: false }).sp;

test('a base point costs five times a per-level point, never more than its old price, and built-in spells keep theirs', () => {
  assert.equal(SPELL_ECONOMY.BASE_POINT_SURCHARGE, 5);
  assert.equal(sp(spell(slot(4, 0, 1, 100, 100, 0, 0)), caster(10, 60)), 263);
  assert.equal(sp(spell(slot(4, 0, 1, 100, 100, 0, 0))), 27);
  assert.equal(sp(spell(slot(4, 0, 1, 1, 1, 20, 20))), 32);
  assert.equal(sp(spell(slot(4, 0, 1, 300, 300, 0, 0))), 79);
  assert.equal(sp(spell(slot(4, 0, 1, 1, 1, 10, 10))), 17);
  assert.equal(sp(spell(slot(10, 8, 1, 300, 300, 0, 0), 0)), 53);
  assert.equal(sp(spell(slot(4, 0, 1, 20, 20, 0, 0)), caster(1, 35)), 113);
  assert.equal(sp(spell(slot(4, 0, 1, 300, 300, 0, 0)), caster(3, 100)), 225);
  // A capped spell costs the uncapped spell with the same output, and each lower cap costs less.
  const big = slot(4, 0, 1, 1, 1, 100, 100);
  const capped = (cap) => sp(spell(big, 2, cap ? { maxScalingLevel: cap } : {}));
  assert.deepEqual([null, 25, 20, 10, 3].map(capped), [158, 132, 106, 53, 17]);
  assert.equal(capped(10), sp(spell(slot(4, 0, 1, 1, 1, 100, 100, { settings: { ...big.settings, magnitudePerLevel: 3 } }))));
  assert.equal(capped(3), sp(spell(slot(4, 0, 1, 1, 1, 10, 10))));
  // Over-time spells pay no surcharge on base points.
  assert.equal(sp(spell(slot(1, 0, 6, 20, 20, 0, 0)), caster(10, 60)), 26);
  assert.equal(sp(spell(slot(18, 255, 1, 300, 300, 0, 0), 0)), sp(spell(slot(18, 255, 1, 1, 1, 10, 10), 0)));

  const made = spell(slot(4, 0, 1, 50, 50, 2, 2));
  const builtIn = (extra) => sp({ ...made, ...extra });
  assert.equal(isBuiltInMadeSpell(made), false);
  assert.equal(READY_MADE_INDEX_CEILING, -45000);
  for (const extra of [{ index: READY_MADE_INDEX_CEILING }, { path: 'soulbinder' }, { discipline: 'x' }, { index: -1000 }]) {
    assert.equal(isBuiltInMadeSpell({ ...made, ...extra }), true);
    assert.equal(builtIn(extra), 41);
  }
  assert.equal(sp(made), 17);
  assert.equal(sp(signatureSpell('soulbinder')), 31);
});

test('damage over time and Regenerate price from the direct spell by their rounds', () => {
  const bolt = sp(spell(slot(4, 0, 1, 1, 1, 20, 20)));
  assert.equal(sp(spell(slot(1, 0, 1, 1, 1, 20, 20))), bolt);
  assert.equal(sp(spell(slot(1, 0, 60, 1, 1, 20, 20))), 245);
  assert.ok(Math.abs(sp(spell(slot(1, 0, 16, 1, 1, 20, 20))) - 4 * bolt) <= 4);
  const perLevelRounds = { type: 1, subType: 0, settings: { durationBase: 1, durationMod: 2, durationPerLevel: 1, magnitudeBaseLow: 1, magnitudeBaseHigh: 1, magnitudeLevelBase: 20, magnitudeLevelHigh: 20, magnitudePerLevel: 1 } };
  assert.equal(sp(spell(perLevelRounds)), 245);
  const heal = sp(spell(slot(10, 8, 1, 1, 1, 100, 100), 0));
  assert.equal(sp(spell(slot(18, 255, 1, 1, 1, 100, 100), 0)), heal);
  assert.equal(sp(spell(slot(18, 255, 60, 1, 1, 20, 20), 0)), 302);
  assert.equal(SPELL_ECONOMY.REGEN_DUR_EXP, 0.65);
});
