// @ts-check
// What a blow did, told after the damage doors work it out, for the chat's Combat tab and the floating defense words.
// A leaf, so a listener needs no import of the doors or their hosts.

/** @type {Map<string, (note: any) => void>} */
const _listeners = new Map();
/** @param {string} name @param {((note: any) => void) | null} fn */
export function registerCombatNotes(name, fn) {
  if (typeof fn === 'function') _listeners.set(name, fn);
  else _listeners.delete(name);
}
export const combatNotesHeard = () => _listeners.size > 0;
/** @param {any} note */
export function tellCombatNote(note) {
  for (const fn of _listeners.values()) { try { fn(note); } catch { } }
}

/** @type {{ name: string|null, element: number|null } | null} */
let _spellFrom = null;
/** Names the caster and element of a spell landing on the player while `fn` runs.
 * @template T @param {{ name: string|null, element: number|null }} source @param {() => T} fn @returns {T} */
export function withSpellSource(source, fn) {
  const was = _spellFrom;
  _spellFrom = source;
  try { return fn(); } finally { _spellFrom = was; }
}
export const spellSource = () => _spellFrom;
