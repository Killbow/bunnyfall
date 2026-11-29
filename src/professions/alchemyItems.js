// @ts-check
import { createPotion } from '../items/loot.js';
import { provItems, provText } from './provItems.js';
import { potionById, potentOk, potentLasts, potentAble } from '../net/alchemyLaw.js';

export const BREW_KEPT_TEXT = 'The cauldron bubbled, but no word came back. The brew is kept and will be bottled when word comes.';
export function brewItems(data) {
  if (data?.prov) return provItems(data);
  const p = potionById(data?.potion);
  if (!p) return [];
  const n = Number.isSafeInteger(data?.count) ? Math.max(1, Math.min(3, data.count)) : 1;
  const potent = potentOk(data?.potent) && potentAble(p) ? data.potent : 0;
  const out = [];
  for (let i = 0; i < n; i++) {
    const it = createPotion(p.key);
    if (potent) {
      it.potent = potent;
      it.value = Math.round(((Number(it.value) || 0) * (100 + potent)) / 100);
    }
    out.push(it);
  }
  return out;
}

export function brewedText(data) {
  if (data?.prov) return provText(data);
  const p = potionById(data?.potion);
  if (!p) return 'You brewed nothing.';
  const n = Number.isSafeInteger(data?.count) ? data.count : 1;
  const potent = potentOk(data?.potent) && potentAble(p);
  return `You brewed ${n === 1 ? 'a' : n} ${potent ? 'Potent ' : ''}${n === 1 ? 'Potion' : 'Potions'} of ${p.name}${potent ? (potentLasts(p) ? ` (lasts ${data.potent}% longer)` : ` (+${data.potent}% magnitude)`) : ''}`;
}
