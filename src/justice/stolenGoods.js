// @ts-check
import { t } from '../ui/textManager.js';

export const STOLEN_MARK = 'stolen';

export const isStolen = (/** @type {any} */ item) => !!item && typeof item === 'object' && item[STOLEN_MARK] === true;

export function markStolen(/** @type {any[]} */ items) {
  for (const it of items ?? []) if (it && typeof it === 'object' && !Array.isArray(it)) it[STOLEN_MARK] = true;
  return items;
}

export function clearStolen(/** @type {any} */ item) {
  if (item && typeof item === 'object') delete item[STOLEN_MARK];
  return item;
}

export function takenFromKeeping(/** @type {Set<any>|null|undefined} */ keeping, /** @type {any} */ source, /** @type {any} */ moved) {
  if (!(keeping instanceof Set) || !keeping.has(source)) return false;
  // Mark before the piece lands, because a stack merges on the way in and the mark needs its own record.
  markStolen([moved]);
  keeping.add(moved);
  return true;
}

export function returnedToKeeping(/** @type {Set<any>|null|undefined} */ keeping, /** @type {any} */ source, /** @type {any} */ moved) {
  if (!(keeping instanceof Set) || !keeping.has(source)) return false;
  clearStolen(moved);
  return true;
}

export function landedInKeeping(/** @type {Set<any>|null|undefined} */ keeping, /** @type {any} */ source, /** @type {any} */ moved, /** @type {any} */ held) {
  if (!(keeping instanceof Set) || !keeping.has(source)) return false;
  if (held !== moved) keeping.delete(moved);
  keeping.add(held);
  return true;
}

export function landSold(/** @type {any[]} */ shelfItems, /** @type {any} */ item) {
  if (isStolen(item)) return false;
  shelfItems.push(item);
  return true;
}

export const piecesOf = (/** @type {any[]} */ items) => (items ?? []).reduce((n, it) => n + (Number.isInteger(it?.stackCount) && it.stackCount > 0 ? it.stackCount : 1), 0);

export const confiscatedText = (/** @type {number} */ n) => t('stolen.taken', 'The guards take the stolen goods you carried ({n, plural, one {# item} other {# items}}).', { n });

export const stolenLine = () => t('stolen.card', 'Stolen. Merchants will buy this item but never resell it, and it is confiscated if you are convicted.');

export const stolenTag = () => t('stolen.tag', 'Stolen');
