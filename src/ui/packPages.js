import { isEquipped } from '../characters/equip.js';
import { isEnchanted, LETTER_OF_CREDIT_TEMPLATE } from '../items/inventory.js';
import { isIngredientTemplate } from './nativeInventory.js';
import { SPELLBOOK_TEMPLATE_INDEX } from '../magic/spellMaker.js';
import { POTION_TEMPLATE_INDEX } from '../items/loot.js';
import { isCardBinder, isIliacCard } from '../cards/iliacItems.js';
import { isWalletItem } from '../items/walletItem.js';

export const PACK_PAGES = Object.freeze([
  ['weapons', 'Weapons'],
  ['armor', 'Armor'],
  ['clothing', 'Clothing'],
  ['magic', 'Magic'],
  ['potions', 'Potions'],
  ['ingredients', 'Ingredients'],
  ['books', 'Books'],
  ['valuables', 'Valuables'],
  ['misc', 'Misc'],
]);
export const PAGE_IDS = Object.freeze(PACK_PAGES.map(([id]) => id));

const VALUABLES = new Set(['Gems', 'Jewellery', 'Currency', 'Paintings', 'Deeds', 'Artifacts']);
const CLOTHING = new Set(['MensClothing', 'WomensClothing']);

export function pageOf(it) {
  if (!it) return 'misc';
  if (isEnchanted(it) || it.templateIndex === SPELLBOOK_TEMPLATE_INDEX) return 'magic';
  const g = it.group;
  if (g === 'Weapons') return 'weapons';
  if (g === 'Armor') return 'armor';
  if (CLOTHING.has(g)) return 'clothing';
  if (g === 'UselessItems1' && it.templateIndex === POTION_TEMPLATE_INDEX) return 'potions';
  if (VALUABLES.has(g) || isWalletItem(it) || (g === 'MiscItems' && it.templateIndex === LETTER_OF_CREDIT_TEMPLATE)) return 'valuables';
  if (isIngredientTemplate(it.templateIndex)) return 'ingredients';
  if (g === 'Books' || g === 'Maps' || isCardBinder(it) || isIliacCard(it)) return 'books';
  return 'misc';
}

export const filterByPage = (items, page) => items.filter((it) => !isEquipped(it) && pageOf(it) === page);
