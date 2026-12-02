import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ROYAL_TRACKS, ROYAL_COSTS, ROYAL_TEXT, royalRuns, validTiers, nextTierCost, royalSpeedMult, royalAvoid, royalHoldUpFactor,
  homingCooldownMs, homingBringsParty, gatesOpen,
} from '../src/net/royalWagon/royalWagonLaw.js';

test('the tracks add up to the spec totals', () => {
  let gold = 0, cinders = 0, hearts = 0;
  for (const k of ROYAL_TRACKS) for (const c of ROYAL_COSTS[k]) { gold += c.gold; cinders += c.cinders; hearts += c.hearts; }
  assert.deepEqual([gold, cinders, hearts], [1_030_000, 2_900, 25]);
  assert.deepEqual(ROYAL_COSTS.security.slice(7).map((c) => c.hearts), [2, 3, 5]);
  assert.deepEqual(ROYAL_COSTS.homing.map((c) => c.hearts), [0, 0, 0, 5, 10]);
});
test('next tier cost walks the table and stops at the top', () => {
  assert.deepEqual(nextTierCost('speed', 0), { gold: 20_000, cinders: 60, hearts: 0 });
  assert.equal(nextTierCost('speed', 5), null);
  assert.equal(nextTierCost('gates', 0), null);
});
test('effects scale with the tier', () => {
  assert.equal(royalSpeedMult(5), 1.3);
  assert.deepEqual(royalAvoid(10), { bonus: 40, cap: 40, safeS: 30 });
  assert.ok(Math.abs(royalHoldUpFactor(10) - 0.4) < 1e-9);
  assert.deepEqual([0, 1, 2, 3, 4, 5].map(homingCooldownMs), [null, 21_600_000, 10_800_000, 3_600_000, 3_600_000, 1_200_000]);
  assert.equal(homingBringsParty(3), false);
  assert.equal(homingBringsParty(4), true);
});
test('tiers from the wire are clamped and gates need Security 6 and Homing 3', () => {
  assert.deepEqual(validTiers({ speed: 9, security: -1, homing: 2.7 }), { speed: 5, security: 0, homing: 0 });
  assert.deepEqual(validTiers(null), { speed: 0, security: 0, homing: 0 });
  assert.equal(gatesOpen({ speed: 0, security: 6, homing: 3 }), true);
  assert.equal(gatesOpen({ speed: 5, security: 5, homing: 5 }), false);
});
test('refusal words exist for every reason', () => {
  for (const k of ['guest', 'offline', 'short-gold', 'short-cinders', 'short-hearts', 'stale', 'max', 'cooldown', 'no-wagon', 'no-tier', 'event', 'realm-only']) {
    assert.equal(typeof ROYAL_TEXT[k], 'string');
  }
});
test('the switch is off', () => assert.equal(royalRuns(), false));
