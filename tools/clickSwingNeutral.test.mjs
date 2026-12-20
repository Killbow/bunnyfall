// FEEL-10: a click-mode swing draws its direction at random, so it swings with neutral mods; a drawn gesture keeps its
// direction's mods (src/combat/playerWeapon.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { PlayerWeapon, playerAttackOptions, ABILITY_SWING, SWING_MODS } from '../src/combat/playerWeapon.js';

const take = () => true;

test('a click press marks the swing as not chosen, a gesture as chosen', () => {
  const pw = new PlayerWeapon();
  pw._meleeEvent({ strike: 'StrikeDown', event: true, chosen: false }, take);
  assert.equal(pw.swingChosen, false);
  pw._meleeEvent({ strike: 'StrikeDown', event: true, chosen: true }, take);
  assert.equal(pw.swingChosen, true);
});

test('a buffered click keeps its not-chosen mark when it starts later', () => {
  const pw = new PlayerWeapon();
  pw.swingChosen = true;
  pw._meleeEvent({ strike: 'StrikeUp', event: true, chosen: false }, () => false);
  pw._meleeEvent(null, take);
  assert.equal(pw.swingChosen, false);
});

test('the click press path gives chosen: false', () => {
  const pw = new PlayerWeapon();
  const fresh = pw._clickPress(true, true, 1, () => 0);
  assert.equal(fresh.chosen, false);
});

test('the six directions sum to zero, so neutral mods keep the mean', () => {
  const sum = Object.values(SWING_MODS).reduce((a, m) => [a[0] + m.damage, a[1] + m.toHit], [0, 0]);
  assert.deepEqual(sum, [0, 0]);
  const n = playerAttackOptions({}, ABILITY_SWING);
  assert.deepEqual([n.damageMod, n.toHitMod], [0, 0]);
});
