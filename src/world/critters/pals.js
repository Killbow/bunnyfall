// @ts-check
// Critter friends, the character's own state (palLaw.js has the rules): the treats carried, the friends and their
// experience, and who is out. Kept in the save under PAL_SAVE_VENDOR. A leaf: the wild critters (critterHost.js)
// recruit with a treat, the farm (palFarm.js) hands treats and baskets over, the gathering (professions/gatherHost.js)
// names the companion out on each harvest, the walker (palHost.js) and the Companions page (ui/companionRoster.js)
// read and set it.
import { registerModSaveData } from '../../saves/modSaveData.js';
import { contentOn } from '../../mods/contentOff.js';
import {
  newPalBook, palBookOf, palRecruit, palAddTreat, palGainXp, palSetOut, palHelps, palLevelOf, isFriend, PAL_KINDS,
} from './palLaw.js';

export const PAL_SAVE_VENDOR = 'bunnyfall-critter-pals';

let _book = newPalBook();
/** @type {Set<() => void>} */
const _cheers = new Set();

export const palsOn = () => contentOn('critterPals');

registerModSaveData(PAL_SAVE_VENDOR, {
  newSaveData: () => newPalBook(),
  getSaveData: () => palBookOf(_book),
  restoreSaveData: (r) => { _book = palBookOf(r); },
  newGame: () => { _book = newPalBook(); },
});

/** The kind out with the player, or null (also null while the switch is off). */
export const palOut = () => (palsOn() ? _book.out : null);
/** The friends, in roster order, with their experience and level. */
export const palFriends = () => (palsOn() ? PAL_KINDS.filter((k) => isFriend(_book, k)).map((k) => ({ kind: k, xp: _book.friends[k].xp, level: palLevelOf(_book.friends[k].xp) })) : []);
/** The treats carried, by kind. */
export const palTreats = () => (palsOn() ? PAL_KINDS.filter((k) => _book.treats[k] > 0).map((k) => ({ kind: k, n: _book.treats[k] })) : []);
/** The level of a friend, or 0. @param {string} kind */
export const palLevel = (kind) => (isFriend(_book, kind) ? palLevelOf(_book.friends[kind].xp) : 0);
/** Whether a kind is a friend. @param {string} kind */
export const palIsFriend = (kind) => palsOn() && isFriend(_book, kind);

/** A wild critter fed: recruited when her treat is carried (palLaw palRecruit). @param {string} kind */
export const palTryRecruit = (kind) => (palsOn() ? palRecruit(_book, kind) : { befriended: false });
/** @param {string} kind */
export const palGiveTreat = (kind) => palsOn() && palAddTreat(_book, kind);
/** @param {string} kind @param {number} xp */
export const palFeedXp = (kind, xp) => (palsOn() ? palGainXp(_book, kind, xp) : null);
/** Sends a friend out, or home with null. @param {string | null} kind */
export const setPalOut = (kind) => palsOn() && palSetOut(_book, kind);

/**
 * The harvest body's fields naming the companion out and her level, when she helps with this harvest; else nothing.
 * @param {string} profession @param {string} harvest
 */
export function palHarvestField(profession, harvest) {
  const k = palOut();
  return k && palHelps(k, profession, harvest) ? { pal: k, palLv: palLevel(k) } : {};
}

/** Asks the companion out for its happy pose. */
export function cheerPal() { for (const f of _cheers) f(); }
/** @param {() => void} f */
export function onPalCheer(f) { _cheers.add(f); return () => { _cheers.delete(f); }; }

/** For tests. @param {any} [r] */
export function _resetPals(r = null) { _book = palBookOf(r); _cheers.clear(); }
