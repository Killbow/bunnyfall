// E1 (renaissance FOES-01/02): every creature a player can meet reads the same way: it has a blow family, so it
// telegraphs, and an ordinary foe throws blows from its family's tier level (beasts and brutes from 1, blades from 5),
// with longer wind-ups below TELL.YOUNG_LEVEL. The class casters wait for their spell wind-ups (FOES-04).
import test from 'node:test';
import assert from 'node:assert/strict';
import { ENEMY_BASICS } from '../src/characters/enemyBasics.js';
import { DEX_ENEMY_IDS } from '../src/mods/enemyExpansion/dexIds.js';
import { blowFamily, blowShapesOf, BLOW_EXEMPT, BLOW_CASTERS } from '../src/ai/blowShapes.js';
import { blowTier, throwsBlows, BLOW_TIER_BY_FAMILY } from '../src/ai/foeBlows.js';
import { windupSeconds, TELL } from '../src/ai/tells.js';

const known = [...new Set([...Object.keys(ENEMY_BASICS).map(Number), ...DEX_ENEMY_IDS])].sort((a, b) => a - b);

test('every enemy has a blow family, except the Horse and the class casters', () => {
  const missing = known.filter((id) => !blowFamily(id) && !BLOW_EXEMPT.has(id) && !BLOW_CASTERS.has(id));
  assert.deepEqual(missing, []);
  for (const id of DEX_ENEMY_IDS) assert.ok(blowShapesOf(id, { elite: true }).length > 0, `DEX ${id}`);
});

test('the Horse and the class casters still throw nothing', () => {
  for (const id of [...BLOW_EXEMPT, ...BLOW_CASTERS]) assert.deepEqual(blowShapesOf(id, { elite: true }), [], String(id));
});

test('beasts and brutes throw blows from level 1, blades from level 5, unknown kinds from 10', () => {
  const wolf = 262, giant = 16, orc = 7;
  assert.equal(blowFamily(wolf), 'beast');
  assert.equal(blowFamily(giant), 'brute');
  assert.equal(blowFamily(orc), 'blade');
  assert.equal(throwsBlows({ mobileType: wolf, level: 1 }), true);
  assert.equal(throwsBlows({ mobileType: giant, level: 1 }), true);
  assert.equal(throwsBlows({ mobileType: orc, level: 4 }), false);
  assert.equal(throwsBlows({ mobileType: orc, level: 5 }), true);
  assert.equal(blowTier({ mobileType: wolf, level: 0 }), false);
  assert.equal(blowTier({ mobileType: 9999, level: 9 }), false);
  assert.equal(blowTier({ mobileType: 9999, level: 10 }), true);
  assert.deepEqual(BLOW_TIER_BY_FAMILY, { beast: 1, brute: 1, blade: 5 });
});

test('a young foe winds up longer; an elite or a seasoned foe does not', () => {
  const base = windupSeconds(1, { level: 10 }, { roll: null });
  assert.equal(windupSeconds(1, { level: 3 }, { roll: null }), base * TELL.WINDUP_YOUNG);
  assert.equal(windupSeconds(1, { level: 5 }, { roll: null }), base);
  assert.equal(windupSeconds(1, { level: 3, elite: true }, { roll: null }), windupSeconds(1, { level: 10, elite: true }, { roll: null }));
});
