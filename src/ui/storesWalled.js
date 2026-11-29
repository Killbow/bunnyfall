// @ts-check
import { t } from './textManager.js';
import { LOOSE_ORIGIN } from '../net/bagLaw.js';

export const WALLED_SAID = 8;

export const walledUnits = (/** @type {any} */ s, /** @type {string} */ currency) => (s ? (currency === 'gold' ? (s.bought | 0) : (s.gold | 0)) + (s[LOOSE_ORIGIN] | 0) : 0);
export function walledText(/** @type {any} */ stores, /** @type {string} */ whose, /** @type {(key: string) => string} */ nameOf) {
  /** @type {Array<[string, number]>} */
  const rows = [...(stores?.values?.() ?? [])].map((/** @type {any} */ s) => /** @type {[string, number]} */ ([s.material, walledUnits(s, whose === 'gold' ? 'gold' : 'marks')])).filter(([, n]) => n > 0);
  if (!rows.length) return '';
  const shown = rows.slice(0, WALLED_SAID).map(([k, n]) => `${nameOf(k)} (${n.toLocaleString('en-US')})`).join(', ');
  const list = rows.length > WALLED_SAID ? t('market.list.walledMore', '{list} and {n, number} more', { list: shown, n: rows.length - WALLED_SAID }) : shown;
  if (whose === 'guild') return t('market.list.walledGuild', 'Not for the company Stores: {list}. The company takes only what you gathered or bought with Imperial Argents. Goods bought with gold or from your pack stay in your own Stores.', { list });
  return whose === 'gold'
    ? t('market.list.walledGold', 'Not for a gold sale: {list}. Goods bought with Imperial Argents sell only for Imperial Argents, and goods from your pack, or made from them, only go to crafting stations.', { list })
    : t('market.list.walledSilver', 'Not for an Imperial Argents sale: {list}. Goods bought with gold sell only for gold, and goods from your pack, or made from them, only go to crafting stations.', { list });
}
