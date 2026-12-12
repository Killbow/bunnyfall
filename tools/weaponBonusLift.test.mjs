// An ability's own situational bonuses (rear, low health, weak point, execution, `situational`) add to its weight
// and pay in full however heavy the beat is; only the stealth bonus (unawareBonus) joins the opening curve.
// Regression for the weapon identities pass (2026-12-11): pooled with the ability's multiplier, these paid nothing on
// One Perfect Stroke, Execution Stance, Shatter Dominion, Final Verdict and the other heavy beats.
import test from 'node:test';
import assert from 'node:assert/strict';
import { previewDamage } from '../src/combat/abilities/previewHits.js';
import { abilityOpening } from '../src/combat/openingPool.js';

const low = { entity: { health: 10, maxHealth: 100 }, ai: { feet: [0, 0, 0], yaw: 0, height: 2 } };
const full = { entity: { health: 100, maxHealth: 100 }, ai: { feet: [0, 0, 0], yaw: 0, height: 2 } };
// The foe faces +z (yaw 0); a blow from z = -2 lands from behind.
const behind = [0, 0, -2];

test('low health and rear bonuses pay in full on a heavy capstone beat', () => {
  const stroke = { mult: 9.47, rearBonus: 1.4, lowHealthBonus: .9, beatShare: 1, feet: behind };
  assert.equal(previewDamage(stroke, 100, full), Math.round(100 * (9.47 + 1.4)));
  assert.equal(previewDamage(stroke, 100, low), Math.round(100 * (9.47 + 1.4 + .9)));
  assert.equal(previewDamage({ ...stroke, feet: [0, 0, 2] }, 100, full), 947);
});

test('execution stance and situational openings are not flattened', () => {
  assert.equal(previewDamage({ mult: 2.94, lowHealthBonus: 1.1, beatShare: 1, feet: behind }, 100, low), 404);
  assert.equal(previewDamage({ mult: 2.33, beatShare: 1, feet: behind }, 100, full, { situational: .65 }), 298);
});

test('a weak point with execution pays in full on Final Verdict', () => {
  const verdict = { mult: 2.74, weakPointBonus: 1.25, execution: { rangeM: 24, missingHealth: .55, bonus: 1.55 }, beatShare: 1 };
  assert.equal(previewDamage(verdict, 100, low, { pos: [0, 1.8, 0], distance: 30 }), Math.round(100 * (2.74 + 1.25 + 1.55)));
  assert.equal(previewDamage(verdict, 100, low, { pos: [0, 1.8, 0], distance: 10 }), Math.round(100 * (2.74 + 1.25)));
});

test('the stealth bonus still passes the opening curve', () => {
  const draw = { mult: 3, unawareBonus: .95, beatShare: 1, feet: behind };
  assert.equal(previewDamage(draw, 100, full, { unaware: true }), Math.round(100 * abilityOpening(3, .95, null)));
});
