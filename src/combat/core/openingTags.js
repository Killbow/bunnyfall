// @ts-check
// What made a player's blow bigger, for the combat log's hit line: a sneak attack (the foe had not noticed you), a
// backstab, a critical strike. The swing (playerWeapon.js, arrowFlight.js) notes them on the struck entity after the
// core rolls the blow, and the foe door takes them as it tells the hit (foeDoor.js). A leaf: no imports.

/** @typedef {{ sneak: boolean, backstab: boolean, critical: boolean }} OpeningTags */

const KEEP_MS = 1000;   // a note nobody took (the blow never reached a door) is dropped after this
/** @type {WeakMap<object, { tags: OpeningTags, at: number }>} */
const _notes = new WeakMap();
const now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());

/**
 * Notes what the opening pool of a blow did to `entity`. A blow with none of the three clears any older note.
 * @param {object | null | undefined} entity @param {any} opening the blow's pool (openingPool.js newOpening)
 */
export function noteOpeningTags(entity, opening) {
  if (!entity || typeof entity !== 'object') return;
  const tags = { sneak: !!opening?.sneak, backstab: !!opening?.backstab, critical: !!opening?.critical };
  if (!tags.sneak && !tags.backstab && !tags.critical) { _notes.delete(entity); return; }
  _notes.set(entity, { tags, at: now() });
}

/** Takes the note for `entity`, or null. @param {object | null | undefined} entity @returns {OpeningTags | null} */
export function takeOpeningTags(entity) {
  if (!entity || typeof entity !== 'object') return null;
  const n = _notes.get(entity);
  if (!n) return null;
  _notes.delete(entity);
  return now() - n.at <= KEEP_MS ? n.tags : null;
}
