// Hand-to-hand gear: fists-only Legendary powers on gauntlets (Iron Psalm, Last Round) and the Sentinel envoy's
// Garrison Gauntlets. Run: node --test tools/handToHandGear.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { setPref } from '../src/ui/uiPrefs.js';
import { LOOT_RARITY_KEY, legendaryById, powerOf, powerFits, imprintFitsTemplates, recordFitsGroup, foundAmong } from '../src/items/lootRarity.js';
import { lootBlow } from '../src/items/lootPowers.js';
import { equipTableOf, EQUIP_SLOTS } from '../src/characters/equip.js';
import { createWeapon } from '../src/combat/enemyEquipment.js';
import { sentinelOfferById } from '../src/net/sentinelLaw.js';
import { sentinelPiece } from '../src/items/sentinelShop.js';
import { itemFindings } from '../src/items/itemLaw.js';

setPref(LOOT_RARITY_KEY, true);
const GLOVES = { group: 'Armor', templateIndex: 103, rarity: 'rare' };

test('the fist powers fit gauntlets and nothing else', () => {
  for (const id of ['iron-psalm', 'last-round', 'garrison-gauntlets']) {
    const rec = legendaryById(id);
    assert.ok(rec, id);
    assert.equal(powerOf(id)?.fists, true, id);
    assert.ok(recordFitsGroup(rec, GLOVES) && imprintFitsTemplates(rec, GLOVES) && powerFits(GLOVES, powerOf(id)), id);
    assert.equal(powerFits({ group: 'Weapons', templateIndex: 120, rarity: 'rare' }, powerOf(id)), false, id);
  }
  assert.ok(foundAmong('iron-psalm') && foundAmong('last-round'));
});

test('Last Round adds damage to bare-handed blows only', () => {
  const hero = { isPlayer: true };
  equipTableOf(hero)[EQUIP_SLOTS.Gloves] = { ...GLOVES, rarity: 'legendary', legendary: 'last-round', isIdentified: true };
  const foe = { health: 10, maxHealth: 100, stats: {}, careerIndex: 0, affinity: 'Human' };
  assert.ok(lootBlow(null, 100, hero, foe) > 100);
  assert.equal(lootBlow(createWeapon(120, 9), 100, hero, foe), 100);
});

test('the Sentinel envoy sells lawful Garrison Gauntlets', () => {
  assert.equal(sentinelOfferById('garrison-gauntlets')?.price, 190);
  const piece = sentinelPiece('garrison-gauntlets');
  assert.equal(piece.templateIndex, 103);
  assert.equal(piece.legendary, 'garrison-gauntlets');
  assert.deepEqual(itemFindings(piece), []);
});
