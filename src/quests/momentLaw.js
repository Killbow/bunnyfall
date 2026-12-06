// @ts-check
// BUNNYFALL: the law of shared moments, read by the quest law (questLaw.js), the quest actions and the account service
// (server-account/src/moments.js). A moment is a key one player sets for the whole world; the first set stands.

/** A key: two to four dotted words of lower-case letters, digits and dashes, e.g. `wayrest.ferry-closed`. */
export const MOMENT_KEY = /^[a-z0-9-]+(\.[a-z0-9-]+){1,3}$/;
/** The most characters a moment's value holds. */
export const MOMENT_VALUE_MAX = 64;
/** The most characters of the quest name stored beside a moment. */
export const MOMENT_QUEST_MAX = 40;

export const momentKeyOk = (/** @type {unknown} */ k) => typeof k === 'string' && k.length <= 120 && MOMENT_KEY.test(k);
/** null for none, the value when it fits, undefined when it does not. @param {unknown} v */
export const momentValueOf = (v) => (v == null || v === '' ? null : typeof v === 'string' && v.length <= MOMENT_VALUE_MAX ? v : undefined);
