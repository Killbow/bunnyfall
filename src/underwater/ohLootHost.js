// @ts-check
import { addBonusMagicLoot, upgradeLoot } from '../world/oceanHoles.js';
import { createRegularMagicItem, getMagicItemTemplates, lootMatrix, tableLootSpawned } from '../items/loot.js';
import { enemyLootSpawned } from '../characters/enemyEntity.js';
import { customItemClass } from '../mods/rriItems.js';
import { setItemFields, mintCondition } from '../items/itemTemplates.js';
import { weaponOfMaterial, armorOfMaterial } from '../combat/enemyEquipment.js';
import { isEnchanted } from '../items/inventory.js';

/**
 * @param {{ shouldUpgradeLoot: () => boolean }} ohAbyss
 * @param {() => any} player
 * @returns {() => void}
 */
export function ohLootUpgrades(ohAbyss, player) {
  const ohUpgrade = (key, items, worn = [], where = null, rolls = Math.random, roller = player()) => {
    if (where !== 'dungeon' || !ohAbyss.shouldUpgradeLoot()) return;
    addBonusMagicLoot(lootMatrix(key).MI, items, () => {
      const t = getMagicItemTemplates();
      return t ? mintCondition(setItemFields(createRegularMagicItem(t, roller.level, roller.gender, rolls))) : null;
    }, rolls);
    upgradeLoot(worn.length ? [...new Set([...items, ...worn])] : items, {
      remintWeapon: (ti, m) => weaponOfMaterial(ti, m),
      remintArmor: (ti, m, v) => armorOfMaterial(ti, m, v),
      isCustom: (/** @type {any} */ it) => !!customItemClass(it.templateIndex),
      isEnchanted,
    });
  };
  const offTable = tableLootSpawned.add((e) => ohUpgrade(e.key, e.items, [], e.where, e.rolls ?? Math.random, e.roller ?? player()));
  const offEnemy = enemyLootSpawned.add((e) => ohUpgrade(e.lootTableKey, e.items, e.worn, e.where, e.rolls ?? Math.random, e.roller ?? player()));
  return () => { offTable(); offEnemy(); };
}
