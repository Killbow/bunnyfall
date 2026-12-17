// UX-01: the item card and the wear comparison show the damage combat deals per hit in this character's hands, the
// same estimate as the Stats page (combat/combatStats.js), not the bare template range; one weapon material table.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ARENA2, hasArena2 } from './lib/bench.mjs';

const skip = !hasArena2() && 'needs ARENA2';

async function warrior() {
  const { applyTestCharacter, testPresetById } = await import('../src/characters/testRoom.js');
  const fetchBytes = async (name) => { const p = join(ARENA2, name); return existsSync(p) ? new Uint8Array(readFileSync(p)) : new Uint8Array(0); };
  const entity = { isPlayer: true };
  await applyTestCharacter(entity, testPresetById('nord-warrior'), { fetchBytes, spellsByIndex: new Map() });
  return entity;
}

test('card, comparison and Stats page agree for dagger, longsword, bows and an affixed sword', { skip }, async () => {
  const { computeCombatStats } = await import('../src/combat/combatStats.js');
  const { shownWeaponRange, shownWeaponDamage } = await import('../src/ui/weaponDamageShown.js');
  const { weaponDamageRange } = await import('../src/items/itemInfo.js');
  const { createWeapon, WEAPONS_ENUM } = await import('../src/combat/enemyEquipment.js');
  const { CROSSBOW_TEMPLATE } = await import('../src/characters/crossbowIds.js');
  const entity = await warrior();
  const steel = 1;
  const affixed = createWeapon(WEAPONS_ENUM.Longsword, steel, () => 0.5);
  affixed.affixes = [{ id: 'damage', value: 40 }];
  affixed.identified = true;
  const weapons = {
    dagger: createWeapon(WEAPONS_ENUM.Dagger, steel, () => 0.5),
    longsword: createWeapon(WEAPONS_ENUM.Longsword, steel, () => 0.5),
    shortBow: createWeapon(WEAPONS_ENUM['Short Bow'] ?? 129, steel, () => 0.5),
    crossbow: createWeapon(CROSSBOW_TEMPLATE, steel, () => 0.5),
    affixed,
  };
  let differs = 0;
  for (const [name, w] of Object.entries(weapons)) {
    const s = computeCombatStats(entity, { weapon: w });
    const d = s.head.byFoe[0].dmg;
    assert.deepEqual(shownWeaponRange(entity, w), [Math.round(d.min), Math.round(d.max)], `${name}: card equals the Stats page`);
    assert.equal(shownWeaponDamage(w, entity), `${Math.round(d.min)} - ${Math.round(d.max)}`);
    if (String(shownWeaponRange(entity, w)) !== String(weaponDamageRange(w))) differs++;
  }
  assert.ok(differs >= 3, `the estimate is not the bare range (${differs} of 5 differ)`);
  assert.deepEqual(shownWeaponRange(null, weapons.dagger), weaponDamageRange(weapons.dagger), 'no character: the base range');
});

test('the wear comparison measures both weapons in the character\'s hands', { skip }, async () => {
  const { wearComparison } = await import('../src/ui/armourCard.js');
  const { shownWeaponRange } = await import('../src/ui/weaponDamageShown.js');
  const { createWeapon, WEAPONS_ENUM } = await import('../src/combat/enemyEquipment.js');
  const { EQUIP_SLOTS, equipTableOf } = await import('../src/characters/equip.js');
  const entity = await warrior();
  const held = equipTableOf(entity)[EQUIP_SLOTS.RightHand];
  assert.ok(held?.group === 'Weapons', 'the warrior holds a weapon');
  const dagger = createWeapon(WEAPONS_ENUM.Dagger, 1, () => 0.5);
  entity.items = [...(entity.items ?? []), dagger];
  const cmp = wearComparison(entity, dagger);
  const right = cmp.hands.find((h) => h.held === held);
  assert.deepEqual(right.before, shownWeaponRange(entity, held));
  assert.deepEqual(right.after, shownWeaponRange(entity, dagger));
});

test('one weapon material table for combat and the card', async () => {
  const { weaponMaterialModifier, WEAPON_MATERIAL_MODIFIER } = await import('../src/characters/weapons.js');
  const formulas = await import('../src/combat/formulas.js');
  assert.equal(formulas.WEAPON_MATERIAL_MODIFIER, WEAPON_MATERIAL_MODIFIER);
  assert.deepEqual([...Array(10).keys()].map(weaponMaterialModifier), [-1, 0, 0, 1, 2, 3, 3, 4, 5, 6]);
});
