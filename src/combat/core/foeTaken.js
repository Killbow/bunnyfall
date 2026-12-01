// @ts-check
// R5.5 (fix plan R5.5, 13 C11, GAP-06): what this player's weapon blow actually took from a foe, told after the foe
// door (src/combat/core/foeDoor.js applyFoeDamage) has written it: the health removed, never more than the foe had.
// A blow the door hands to the foe's owner (a puppet's divert) tells the number it handed on. A leaf, so a listener
// (champions.js: a thorned champion's rebound) needs no import of the door and its hosts.

/** @typedef {(entity: any, taken: number, o: { kind: string, diverted: boolean }) => void} FoeTakenListener */
/** @type {Map<string, FoeTakenListener>} */
const _listeners = new Map();
/** @param {string} name @param {FoeTakenListener | null} fn */
export function registerFoeHealthTaken(name, fn) {
  if (typeof fn === 'function') _listeners.set(name, fn);
  else _listeners.delete(name);
}
/** @param {any} entity @param {number} taken @param {{ kind: string, diverted: boolean }} o */
export function tellFoeHealthTaken(entity, taken, o) {
  for (const fn of _listeners.values()) { try { fn(entity, taken, o); } catch { } }
}
