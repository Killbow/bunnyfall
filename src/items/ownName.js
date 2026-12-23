// @ts-check
// A name the player gives an item at the item maker (ownName). It is shown exactly as typed in place of the made
// name, so a crafted piece loses its "<maker>'s" prefix and its material word; the item card still says who made it
// (recipeLaw.js pieceLines). A Bards' Guild name (bardName, bought with Favor) is shown over it, and naming a piece
// at the item maker replaces that Bards' Guild name.
import { textCaught } from '../net/nameFilter.js';

// Classic Daggerfall's item maker name box holds 31 characters.
export const OWN_NAME_MAX = 31;

/**
 * Cleans what the player typed. An empty answer means "go back to the made name" (text null).
 * @param {unknown} raw
 * @returns {{ text: string | null } | { error: 'own-name-long' | 'own-name-filtered', word?: string }}
 */
export function ownNameOf(raw) {
  if (typeof raw !== 'string') return { text: null };
  const s = raw.replace(/[\u0000-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2060\ufeff]+/g, ' ').replace(/\s+/g, ' ').trim();
  if (!s) return { text: null };
  if (Array.from(s).length > OWN_NAME_MAX) return { error: 'own-name-long' };
  const word = textCaught(s);
  return word ? { error: 'own-name-filtered', word } : { text: s };
}

/** @param {any} item @param {string | null} text */
export function setOwnName(item, text) {
  if (!item) return;
  if (text) item.ownName = text; else delete item.ownName;
  delete item.bardName;
}

