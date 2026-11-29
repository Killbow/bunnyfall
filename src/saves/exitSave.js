// @ts-check
import { QUICK_SAVE_NAME } from './saveSlots.js';

export const EXIT_SAVE_NAME = 'AutoSave';

export function offlineExitSaveNames(entity, { deathUp = false } = {}) {
  if (deathUp || !(entity?.health > 0)) return [];
  return /** @type {string} */ (EXIT_SAVE_NAME) === QUICK_SAVE_NAME ? [] : [EXIT_SAVE_NAME];
}

export function offlineExitSave(entity, deathUp, save) {
  for (const saveName of offlineExitSaveNames(entity, { deathUp })) {
    try { save(saveName, { quiet: true }); } catch (e) { console.error('[save] exit save failed', e); }
  }
}
