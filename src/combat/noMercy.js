// @ts-check
// BUNNYFALL: No Mercy: a per-character switch (NoMercy key) that stops Etiquette, Streetwise and monster tongues
// calming an enemy met for the first time.
// Notes: docs/notes/combat.md.
import { registerModSaveData } from '../saves/modSaveData.js';
import { t } from '../ui/textManager.js';

export const NO_MERCY_ACTION = 'NoMercy';
export const NO_MERCY_SAVE_VENDOR = 'bunnyfall-no-mercy';

let _on = false;

/** Whether No Mercy is on for the loaded character. */
export const noMercyOn = () => _on;
/** Set it; returns the new state. @param {unknown} v */
export function setNoMercy(v) { _on = v === true; return _on; }
/** Flip it; returns the new state. */
export const toggleNoMercy = () => setNoMercy(!_on);

/** The line said when it changes. @param {boolean} on */
export const noMercyLine = (on) => (on
  ? t('noMercy.on', 'No Mercy: on. Your language skills will not calm the enemies you meet.')
  : t('noMercy.off', 'No Mercy: off. Your language skills may calm the enemies you meet again.'));

registerModSaveData(NO_MERCY_SAVE_VENDOR, {
  newSaveData: () => ({ on: false }),
  getSaveData: () => ({ on: _on }),
  restoreSaveData: (/** @type {any} */ r) => { setNoMercy(r?.on); },
  newGame: () => { setNoMercy(false); },
});
