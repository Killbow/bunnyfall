// @ts-check
// BUNNYFALL (2026-12-09): NO MERCY. A per-character switch, on the `NoMercy` key (ui/noMercyKey.js; Controls > Combat,
// Numpad7 by default), that suspends the language skills' pacification: while it is on, an enemy met for the first time
// is never calmed by Etiquette, Streetwise or a monster tongue (hostCombat.js tryLanguagePacification), so it stays
// hostile and every active ability, targeted or area, can reach it without a plain blow first (abilities skip foes
// that are not hostile: combat/abilities/previewHits.js abilityMayStrike). Switched off, encounters roll as before.
// - Enemies already calmed stay calm when it is switched on: it changes encounters from then on, never a peace made
//   before. A blow still turns a calmed enemy hostile, as it always has.
// - The meeting still practises the tongue as a failed roll does (1 for a monster tongue, nothing for Etiquette or
//   Streetwise), and every other use of the language skills is untouched.
// While it is on, the HUD status row shows a warning tile (ui/hudStatus.js statusTiles `noMercy`, drawn by
// ui/enhancedHud.js drawStatus). The save keeps it per character; a new character starts with it off.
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
