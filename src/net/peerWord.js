// @ts-check
// A peer word is a client word, so a letter of credit never rides it; letters pass only through the realm trade.
import { isBound } from '../items/itemBound.js';
import { isOnlinePage } from '../platform/onlineLane.js';
import { REALM_LETTER_TEMPLATE } from './realmGoldLaw.js';

export const isLetterOfCredit = (/** @type {any} */ item) => item?.templateIndex === REALM_LETTER_TEMPLATE;

export const neverPeerHanded = (/** @type {any} */ item) => isBound(item) || isLetterOfCredit(item);

export const peerHanded = (/** @type {any[] | null} */ list) => (Array.isArray(list) ? list.filter((it) => !neverPeerHanded(it)) : list);

// Until a filter is set, notCarried returns the list unchanged.
let _carriedFilter = /** @type {((list: any[]) => any[]) | null} */ (null);
export function setCarriedFilter(/** @type {((list: any[]) => any[]) | null} */ fn) { _carriedFilter = typeof fn === 'function' ? fn : null; }
export const notCarried = (/** @type {any[] | null} */ list) => (Array.isArray(list) && _carriedFilter ? _carriedFilter(list) : list);

export const letterRefusesPut = (/** @type {any} */ item, /** @type {{ container?: boolean, own?: boolean, online?: boolean }} */ { container = false, own = false, online = isOnlinePage() } = {}) =>
  online && isLetterOfCredit(item) && container && !own;

export const letterPutText = (/** @type {string} */ name) => `${name || 'A letter of credit'} stays with you online, because anyone can take from a chest or a body. Hand it over in a trade.`;
