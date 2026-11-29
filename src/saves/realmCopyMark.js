// @ts-check
export const REALM_COPY_SAVE_NAME = 'Copied from the realm';

// realmCopy is in ENTITY_FIELDS in save.js, so every later save of the copy keeps the mark.
/** @param {{ realmCopy?: boolean }} snap */
export function markRealmCopy(snap) {
  snap.realmCopy = true;
}

/**
 * @typedef {object} SlotCard
 * @property {string | null} characterId
 * @property {string} saveName
 * @property {boolean} realmCopy
 */

/**
 * @param {SlotCard[]} saves
 * @returns {Set<string>}
 */
export function realmCopyIds(saves) {
  const ids = new Set();
  for (const save of saves) {
    if (!save.characterId) continue;
    if (save.realmCopy || save.saveName === REALM_COPY_SAVE_NAME) ids.add(save.characterId);
  }
  return ids;
}
