// @ts-check
// The moment keys players may set (decision D-15): the ones the shipped quest files set with a `moment` effect. Any
// other key is staff's to set; the account service refuses it from a player (server-account/src/moments.js).
// tools/momentKeys.test.mjs fails when a quest file sets a key this list does not name, or the list names an unused one.

export const DECLARED_MOMENTS = Object.freeze(['charening.bell-sold', 'wayrest.ferry-closed']);

export const momentDeclared = (/** @type {unknown} */ k) => typeof k === 'string' && DECLARED_MOMENTS.includes(k);
