// @ts-check
// BUNNYFALL: Martial paths are retired in favour of the ability system. This leaf keeps only what an old save needs:
// the fifteen path ids (save data, never renamed) and their names for the one notice.
// Notes: docs/notes/characters.md.

import { t } from '../ui/textManager.js';

/** Path id -> English name. Ids are save data; `bladedancer` showed as Skirmisher and `windrunner` as Strider. */
export const MARTIAL_PATH_NAMES = Object.freeze({
  blademaster: 'Blademaster', warblade: 'Warblade', vanguard: 'Vanguard', ranger: 'Ranger', bladedancer: 'Skirmisher',
  bloodletter: 'Bloodletter', cutthroat: 'Cutthroat', assassin: 'Assassin', shadowdancer: 'Shadowdancer',
  juggernaut: 'Juggernaut', woodsman: 'Woodsman', berserker: 'Berserker', crusader: 'Crusader', brawler: 'Brawler',
  windrunner: 'Strider',
});
export const MARTIAL_PATH_IDS = Object.freeze(Object.keys(MARTIAL_PATH_NAMES));
/** @param {unknown} id @returns {id is keyof typeof MARTIAL_PATH_NAMES} */
export const isMartialPathId = (id) => typeof id === 'string' && Object.hasOwn(MARTIAL_PATH_NAMES, id);
/** @param {unknown} id */
export const martialPathName = (id) => (isMartialPathId(id) ? MARTIAL_PATH_NAMES[id] : '');

/**
 * The retired path a snapshot still names, or null: the notice still owed (`martialRetired`), the old field
 * (`martialPath`), or an older online build's career mirror. A save written since R6.2b carries none of the last two,
 * so loading it again converts nothing: the conversion is idempotent.
 * @param {any} snap
 * @returns {string | null}
 */
export function retiredMartialOf(snap) {
  if (!snap || typeof snap !== 'object') return null;
  if (isMartialPathId(snap.martialRetired)) return snap.martialRetired;
  if (isMartialPathId(snap.martialPath)) return snap.martialPath;
  const mirror = snap.career?.martialMirror;
  if (snap.martialPath === undefined && isMartialPathId(mirror?.path) && mirror.of === snap.characterId) return mirror.path;
  return null;
}

/** The one notice a former holder sees (src/scenes/shared.js). @param {string} id */
export function martialRetiredRows(id) {
  const name = martialPathName(id);
  return [
    t('martial.retired.title', 'Martial paths are retired'),
    '',
    t('martial.retired.path', 'Your martial path, {name}, is gone: weapon abilities replace martial paths. Your weapon skills stay mastered.', { name }),
    t('martial.retired.seal', 'A free Psijic Seal is in your wallet. If you want other masteries, Master Celarus in the Bazaar Betwixt will reset your character for it.'),
  ];
}
