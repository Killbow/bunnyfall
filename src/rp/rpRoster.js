// @ts-check
// BUNNYFALL (RP suite, "Who you are"): the Online drawer's Looking for RP mark (src/ui/chatPanel.js reads it). Light on
// purpose: src/rp/rpProfileHost.js fills it in, so the chat panel imports nothing heavy.
import { RP_LFRP, RP_STATUS_COLOURS } from '../net/rpProfileLaw.js';
import { t } from '../ui/textManager.js';

/** @type {(src: any, row: any) => number} */
let markOf = () => 0;
/** @type {() => void} */
let onLook = () => {};
let version = 0;

/** @param {(src: any, row: any) => number} mark @param {() => void} look */
export function setRpRoster(mark, look) { markOf = mark; onLook = look; version++; }
export const bumpRpRoster = () => { version++; };
/** Read every frame the roster paints: a change repaints it, and a stale list is asked for again. */
export const rpRosterVersion = () => { try { onLook(); } catch { /* the drawer never breaks on it */ } return version; };
export const rpRosterMark = (/** @type {any} */ src, /** @type {any} */ row) => { try { return markOf(src, row) | 0; } catch { return 0; } };

/** The mark after a roster name, or null. @param {(tag: string, cls: string, text?: string|null) => any} el */
export function rpRosterNode(el, /** @type {any} */ src, /** @type {any} */ row) {
  if (rpRosterMark(src, row) !== RP_LFRP) return null;
  const n = el('span', 'dfchat-who-rp', t('rp.roster.mark', 'RP'));
  n.title = t('rp.status.lfrp', 'Looking for RP');
  n.style.cssText = `flex: none; margin-left: 4px; font-size: calc(10px * var(--dfchat-scale, 1)); letter-spacing: .04em; color: ${RP_STATUS_COLOURS[RP_LFRP]};`;
  return n;
}
