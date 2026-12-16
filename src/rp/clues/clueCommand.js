// @ts-check
// RP8: `/clues` in chat opens the clue window (clueWindow.js) with the signed-in account's clue routes.
import { accountClues, accountRefusalText } from '../../net/accountClient.js';
import { appStorage } from '../../platform/appStorage.js';
import { openClueWindow } from './clueWindow.js';

export const clueCommandOf = (/** @type {string} */ text) => /^\/clues?$/i.test(String(text ?? '').trim());
/** True when the line was `/clues` (handled here). @param {string} text @param {{ open?: Function }} [o] */
export function clueCommand(text, { open = openClueWindow } = {}) {
  if (!clueCommandOf(text)) return false;
  open({ api: accountClues({ fetch: (/** @type {any} */ u, /** @type {any} */ i) => globalThis.fetch(u, i), storage: appStorage() }), refusal: accountRefusalText });
  return true;
}
