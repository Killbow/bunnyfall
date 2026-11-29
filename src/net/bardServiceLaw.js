// @ts-check
// Bards' Guild services paid in Favor Tokens. The client window and the account service
// (server-account/src/bardServices.js) both read this law. A bard buff is cosmetic: it adds words to the item card
// only.
import { textCaught } from './nameFilter.js';
import { BOAT_TEMPLATES } from './realmTradeLaw.js';

export const BARD_SERVICE_PRICES = Object.freeze({ 'item-name': 10, 'item-buff': 30, 'home-name': 25 });
export const BARD_SERVICE_OPS = Object.freeze(Object.keys(BARD_SERVICE_PRICES));
export const bardServicePrice = (/** @type {unknown} */ op) => (typeof op === 'string' && Object.hasOwn(BARD_SERVICE_PRICES, op) ? BARD_SERVICE_PRICES[/** @type {keyof typeof BARD_SERVICE_PRICES} */ (op)] : null);

export const BARD_ITEM_NAME_MAX = 40;
export const BARD_BUFF_NAME_MAX = 32;
export const BARD_BUFF_TEXT_MAX = 120;
export const BARD_HOME_NAME_MAX = 40;
export const BARD_BUFF_COSMETIC_TEXT = 'A flourish is for show only: it changes no stat, spell or enchantment. It is words on the item\'s card.';

const lineOf = (/** @type {unknown} */ raw, /** @type {number} */ max) => {
  if (typeof raw !== 'string') return null;
  const s = raw.replace(/[\u0000-\u001f\u007f​-‏‪-‮⁠﻿]+/g, ' ').replace(/\s+/g, ' ').trim();
  return s && s.length <= max ? s : null;
};
/** @param {unknown} raw @param {number} max @returns {{ text: string } | { error: string, word?: string }} */
function cleanLine(raw, max) {
  const s = lineOf(raw, max);
  if (!s) return { error: 'bard-text' };
  const word = textCaught(s);
  return word ? { error: 'bard-text-filtered', word } : { text: s };
}

export const bardItemNameOf = (/** @type {unknown} */ raw) => cleanLine(raw, BARD_ITEM_NAME_MAX);
export const bardHomeNameOf = (/** @type {unknown} */ raw) => cleanLine(raw, BARD_HOME_NAME_MAX);
export function bardBuffOf(/** @type {any} */ raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return { error: 'bard-text' };
  const name = cleanLine(raw.name, BARD_BUFF_NAME_MAX);
  if ('error' in name) return name;
  const text = cleanLine(raw.text, BARD_BUFF_TEXT_MAX);
  if ('error' in text) return text;
  return { buff: { name: name.text, text: text.text } };
}

export const validBardBuffField = (/** @type {any} */ v) => !!v && typeof v === 'object' && !Array.isArray(v)
  && typeof v.name === 'string' && v.name.length > 0 && v.name.length <= BARD_BUFF_NAME_MAX
  && typeof v.text === 'string' && v.text.length > 0 && v.text.length <= BARD_BUFF_TEXT_MAX;

export function bardWritable(/** @type {any} */ rec) {
  if (!rec || typeof rec !== 'object' || Array.isArray(rec) || !Number.isSafeInteger(rec.templateIndex)) return false;
  if (rec.group === 'Currency' || rec.questItem || (rec.timeForItemToDisappear ?? 0) !== 0) return false;
  return !BOAT_TEMPLATES.includes(rec.templateIndex);
}

export const bardBuffLine = (/** @type {any} */ item) => (validBardBuffField(item?.bardBuff) ? `${item.bardBuff.name}: ${item.bardBuff.text}` : null);

