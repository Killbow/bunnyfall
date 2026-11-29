// @ts-check
import { material } from '../net/nodeLaw.js';
import { minedMaterial } from '../net/professionLaw.js';
import { setItemFields, mintCondition, templateByIndex } from '../items/itemTemplates.js';
import { addItem } from '../items/inventory.js';
import { itemNameParts } from '../items/itemInfo.js';
import { FT, fruitTemplate, fishTemplate } from './foragingLaw.js';
import { pantryOf } from '../net/professionLaw.js';
import { TEMPLATE as CC_TEMPLATE } from '../systems/survival/food.js';
import { createForagingItem } from './foragingInstall.js';
import { survivalOn } from '../systems/survival/switch.js';
import { PROF_ITEM_GROUP } from './profTemplates.js';

export function foodTemplate(key, cc) {
  if (key === 'food:apple') return fruitTemplate('Apple', cc);
  if (key === 'food:orange') return fruitTemplate('Orange', cc);
  if (key === 'food:mushroom') return FT.Mushroom;
  if (key === 'food:egg') return FT.Egg;
  if (key === 'food:meat') return CC_TEMPLATE.RawMeat;
  if (key === 'food:fish') return fishTemplate(cc);
  return pantryOf(key)?.templateIndex ?? null;
}

export function mintMaterialItem(key, cc = survivalOn()) {
  const m = material(key);
  if (!m) return null;
  if (m.family === 'herbs' || m.group) {
    return mintCondition(setItemFields({ group: m.group, templateIndex: m.templateIndex, material: 0, flags: 0, variant: 0, message: 0, stackCount: 1 }));
  }
  if (m.family === 'food') { const t = foodTemplate(key, cc); return t ? createForagingItem(t) : null; }
  if (!templateByIndex(m.templateIndex)) return null;
  return mintCondition(setItemFields({ group: PROF_ITEM_GROUP, templateIndex: m.templateIndex, material: 0, flags: 0, variant: 0, message: 0, stackCount: 1 }));
}

export function materialLabel(key, cc = survivalOn()) {
  const m = material(key);
  if (!m) return String(key ?? '');
  if (m.family === 'herbs') return itemNameParts({ group: m.group, templateIndex: m.templateIndex }).name;
  if (m.family === 'food') { const t = foodTemplate(key, cc); return templateByIndex(t)?.name ?? String(key); }
  return templateByIndex(m.templateIndex)?.name ?? minedMaterial(key)?.name ?? String(key);
}

const PLURAL_SAME = Object.freeze(['Twigs', 'Green Leaves', 'Root Tendrils', 'Green Berries', 'Red Berries', 'Yellow Berries', 'Red Flowers', 'Yellow Flowers', 'Ginkgo Leaves', 'Bamboo', 'Clover', 'Aloe',
  // Mass nouns keep their singular form when counted.
  'Mercury', 'Tin', 'Brass', 'Lodestone', 'Sulphur', 'Lead', 'Iron', 'Copper', 'Silver', 'Gold', 'Platinum',
  'Moonstone Ore', 'Dwarven Scrap', 'Mithril Ore', 'Adamantium Ore', 'Ebony Ore', 'Orichalcum Ore', 'Rough Stone', 'Cut Stone', 'Charcoal',
  'Resin', 'Heartwood', 'Cured Leather',
  'Jade', 'Turquoise', 'Malachite', 'Amber',
  'Bat Leather', 'Spider Silk', 'Scorpion Chitin', 'Slaughterfish Scales', 'Harpy Feathers', 'Hardened Leather', 'Standard-bearer\'s Silk',
  'Mudcrab Chitin',
  'Spider\'s Venom', 'Dragon\'s Scales', 'Raw Meat', 'Raw Fish', 'Fish',
  'Mortar',
  'Werewolf\'s Blood', 'Fairy Dragon\'s Scales', 'Ectoplasm', 'Troll\'s Blood', 'Snake Venom', 'Mummy Wrappings', 'Saint\'s Hair',
  'Pure Water', 'Rain Water', 'Orc\'s Blood', 'Elixir Vitae', 'Nectar', 'Ichor', 'Ivory', 'Arcane Essence']);
const PLURAL_OF = Object.freeze({ Cactus: 'Cacti', 'Pine Branch': 'Pine Branches', Ruby: 'Rubies', 'Big Tooth': 'Big Teeth', 'Small Tooth': 'Small Teeth' });
export function materialCountLabel(key, n, cc = survivalOn()) {
  const full = materialLabel(key, cc);
  if (n === 1) return full;
  const m = /^(.*?)( \((?:northern|southern)\))?$/.exec(full);
  const base = m?.[1] ?? full;
  const tail = m?.[2] ?? '';
  const plural = PLURAL_OF[base] ?? (PLURAL_SAME.includes(base) ? base : `${base}s`);
  return `${plural}${tail}`;
}

/**
 * @param {{ items?: any[] }} entity
 * @param {string} key
 * @param {number} n
 * @param {boolean} [cc]
 * @param {{ slowRot?: boolean, noRot?: boolean }} [opts]
 */
export function withdrawIntoPack(entity, key, n, cc = survivalOn(), { slowRot = false, noRot = false } = {}) {
  if (!entity || !Number.isSafeInteger(n) || n < 1) return 0;
  if (!Array.isArray(entity.items)) entity.items = [];
  let added = 0;
  for (let i = 0; i < n; i++) {
    const item = mintMaterialItem(key, cc);
    if (!item) break;
    if (slowRot === true) item.slowRot = true;
    if (noRot === true && key.startsWith('food:')) item.noRot = true;
    addItem(entity.items, item, 'back');
    added++;
  }
  return added;
}
