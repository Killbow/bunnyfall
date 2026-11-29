// Using wood makes its weight in arrows over the Arrow's 0.25 kg; classic Daggerfall crafts no arrow.

import { registerItemUseHandler, templateByIndex, ITEM_TEMPLATES } from '../items/itemTemplates.js';
import { addItem, ARROW_TEMPLATE } from '../items/inventory.js';
import { createWeapon } from '../combat/enemyEquipment.js';
import { FT } from './foragingLaw.js';

export const FLETCH_TEMPLATES = Object.freeze([8, 14, FT.WoodBundle]);

export function fletchYield(item) {
  if (!FLETCH_TEMPLATES.includes(item?.templateIndex)) return 0;
  const wood = templateByIndex(item.templateIndex)?.baseWeight ?? 0;
  const arrow = ITEM_TEMPLATES[ARROW_TEMPLATE]?.baseWeight ?? 0;
  return wood > 0 && arrow > 0 ? Math.floor(wood / arrow + 1e-9) : 0;
}

export function fletch(item, list, ctx = {}) {
  const n = fletchYield(item);
  if (!n || item.questItem) return null;
  const pack = ctx?.localItems ?? list;
  if ((item.stackCount ?? 1) > 1) item.stackCount -= 1;
  else { const i = Array.isArray(list) ? list.indexOf(item) : -1; if (i < 0) return null; list.splice(i, 1); }
  addItem(pack, { ...createWeapon(ARROW_TEMPLATE, 0, () => 0), stackCount: n });
  const from = templateByIndex(item.templateIndex)?.name ?? 'wood';
  return { kind: 'text', text: `You fletch ${n} arrows from the ${from}.` };
}

for (const t of FLETCH_TEMPLATES) registerItemUseHandler(t, fletch);
