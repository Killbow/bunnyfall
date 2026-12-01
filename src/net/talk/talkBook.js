// @ts-check
// BUNNYFALL RP-TALK: what a character keeps of talk, in its own save: the voice it picked and the language it speaks
// by default on Local. Registered when this module loads, so a save restores it like any other mod record.
import { registerModSaveData } from '../../saves/modSaveData.js';
import { validVoiceCode, langOf } from './talkLaw.js';

export const TALK_SAVE_VENDOR = 'BunnyfallTalk';

/** @type {{ vo: number|null, lg: number }} */
let book = { vo: null, lg: 0 };

/** @param {any} rec */
export function talkBookOf(rec) {
  return { vo: validVoiceCode(rec?.vo) ? rec.vo : null, lg: langOf(rec?.lg) ? rec.lg : 0 };
}

registerModSaveData(TALK_SAVE_VENDOR, {
  newSaveData: () => ({ vo: null, lg: 0 }),
  getSaveData: () => ({ ...book }),
  restoreSaveData: (rec) => { book = talkBookOf(rec); },
});

export const savedVoice = () => book.vo;
export const savedLang = () => book.lg;
/** @param {number|null} vo */
export const keepVoice = (vo) => { book = { ...book, vo: validVoiceCode(vo) ? vo : null }; };
/** @param {number} lg */
export const keepLang = (lg) => { book = { ...book, lg: langOf(lg) ? lg : 0 }; };
