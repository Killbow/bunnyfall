// Two-handed melee weapons: the second power (an imprint and Item Maker rows on one piece) and the minimum-damage floor
// by material. Run: node --test tools/twoHandedWeapons.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createWeapon } from '../src/combat/enemyEquipment.js';
import { holdsTwoPowers } from '../src/items/lootRarity.js';
import { imprintRefusal, noteFind } from '../src/items/lootCodex.js';
import { enchantDecision, applyEnchantments } from '../src/magic/enchanting.js';
import { enchantmentSettings } from '../src/magic/enchantmentCatalogue.js';
import { itemFindings, ITEM_LAW_VERSION } from '../src/items/itemLaw.js';
import { itemMinDamage, itemMaxDamage, weaponMinDamage, twoHandMinBonus } from '../src/characters/weapons.js';
import { OFFENCE } from '../src/combat/balance/offence.js';

const AFFIXES = [{ id: 'damage', value: 25 }, { id: 'stat', param: 'strength', value: 10 }, { id: 'stat', param: 'agility', value: 10 }, { id: 'skill', param: 29, value: 20 }];
const rare = (t) => ({ ...createWeapon(t, 9), rarity: 'rare', isIdentified: true, enchantments: [{ type: 2, param: 7 }], affixes: AFFIXES });
const madeAt = (t) => applyEnchantments(rare(t), [enchantmentSettings('PotentVs', 2)]);

test('two-handed melee weapons hold two powers; one-handers and bows do not', () => {
  for (const t of [115, 122, 123, 125, 126, 128]) assert.equal(holdsTwoPowers({ group: 'Weapons', templateIndex: t }), true, `template ${t}`);
  for (const t of [113, 118, 120, 124, 127, 129, 130]) assert.equal(holdsTwoPowers({ group: 'Weapons', templateIndex: t }), false, `template ${t}`);
  assert.equal(holdsTwoPowers({ group: 'Armor', templateIndex: 103 }), false);
});

test('an enchanted two-hander takes an imprint, and an imprinted one takes the Item Maker', () => {
  noteFind({ rarity: 'legendary', legendary: 'warp-edge' }, { quiet: true });
  assert.notEqual(imprintRefusal(madeAt(123), 'warp-edge', { items: [] }), 'enchanted');
  assert.equal(imprintRefusal(madeAt(118), 'warp-edge', { items: [] }), 'enchanted');
  const two = { ...rare(123), imprint: 'warp-edge', imprintLaw: ITEM_LAW_VERSION };
  const one = { ...rare(118), imprint: 'warp-edge', imprintLaw: ITEM_LAW_VERSION };
  const picks = [enchantmentSettings('PotentVs', 2)];
  assert.equal(enchantDecision(two, picks, [], { gold: 1e9 }).kind, 'enchant');
  assert.equal(enchantDecision(one, picks, [], { gold: 1e9 }).kind, 'refused');
});

test('the item law accepts both powers on a two-hander and still refuses them on a one-hander', () => {
  const two = { ...madeAt(123), imprint: 'warp-edge', imprintLaw: ITEM_LAW_VERSION };
  const one = { ...madeAt(118), imprint: 'warp-edge', imprintLaw: ITEM_LAW_VERSION };
  assert.deepEqual(itemFindings(two), []);
  assert.ok(itemFindings(one).length > 0);
});

test('the two-handed floor raises the minimum by material and leaves the maximum', () => {
  const B = OFFENCE.TWO_HAND_MIN_BONUS;
  assert.equal(B.length, 10);
  for (let mat = 0; mat < 10; mat++) {
    const claymore = { templateIndex: 122, material: mat };
    assert.equal(twoHandMinBonus(claymore), B[mat]);
    assert.equal(itemMinDamage(claymore), weaponMinDamage(122) + B[mat]);
    assert.equal(itemMaxDamage(claymore), itemMaxDamage({ templateIndex: 122, material: 0 }));
    assert.equal(itemMinDamage({ templateIndex: 120, material: mat }), weaponMinDamage(120));
    assert.equal(itemMinDamage({ templateIndex: 130, material: mat }), weaponMinDamage(130));
  }
});
