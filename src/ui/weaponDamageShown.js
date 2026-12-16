// The weapon damage a card shows (UX-01): what combat deals per hit in this character's hands
// (combat/combatStats.js weaponHitEstimate, the Stats page's own numbers), else the item's base range when there is
// no character to hold it (a chat link, a quest reward's preview).
import { itemDamageLine, weaponDamageRange } from '../items/itemInfo.js';
import { weaponHitEstimate } from '../combat/combatStats.js';

/** [min, max] per hit for `item` in `entity`'s hands, rounded as the Stats page rounds. */
export function shownWeaponRange(entity, item) {
  if (!entity) return weaponDamageRange(item);
  try {
    const e = weaponHitEstimate(entity, item);
    if (Number.isFinite(e.min) && Number.isFinite(e.max)) return [Math.round(e.min), Math.round(e.max)];
  } catch (err) { console.warn('[card] the damage estimate failed', err); }
  return weaponDamageRange(item);
}

/** "min - max", or null for anything that is not a weapon that strikes. */
export function shownWeaponDamage(item, entity) {
  if (itemDamageLine(item) == null) return null;
  const [lo, hi] = shownWeaponRange(entity, item);
  return `${lo} - ${hi}`;
}
