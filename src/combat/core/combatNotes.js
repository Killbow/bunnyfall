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
/** @type {((note: any) => void) | null} */
let _capture = null;
export const combatNotesHeard = () => _listeners.size > 0 || _capture !== null;
/** @param {any} note */
export function tellCombatNote(note) {
  if (_capture) { try { _capture(note); } catch { } }
  for (const fn of _listeners.values()) { try { fn(note); } catch { } }
}
/** Runs one blow and returns what it landed after the enemy's Ward and resistance, or null when no door told of it.
 * @template T @param {() => T} run @returns {{ result: T, landed: number | null }} */
export function captureBlow(run) {
  const was = _capture;
  /** @type {number | null} */
  let landed = null;
  // A blow sent to the player who runs the enemy shows nothing until that player's answer arrives.
  _capture = (note) => { if (landed === null && (note?.type === 'hit' || note?.type === 'sent')) landed = note.answer ? 0 : Math.max(0, Number(note.dealt) || 0); };
  try { return { result: run(), landed }; } finally { _capture = was; }
}
/** @param {() => void} run @returns {any[]} the notes told while `run` ran */
export function captureNotes(run) {
  const was = _capture;
  /** @type {any[]} */
  const notes = [];
  _capture = (note) => { notes.push(note); };
  try { run(); } finally { _capture = was; }
  return notes;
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
