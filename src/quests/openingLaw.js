// @ts-check
// The new-player opening, "A Name in the Ledger" (src/quests/files/OPEN01.js): who gets it and the place it names.
// A character made in the front door (not a load, a test room or a legacy heir) arrives in Daggerfall with the quest,
// unless Startup/StartInDungeon asks for the classic start inside Privateer's Hold. Pure apart from the two reads.
import { contentOn } from '../mods/contentOff.js';
import { getBool } from '../platform/settings.js';

export const OPENING_QUEST = 'OPEN01';
// Set by the front door (src/main.js) for this boot only, like the other door keys (platform/onlineLane.js).
export const OPENING_PARAM = 'opening';
export const openingOn = () => contentOn('quests.opening');

/**
 * Whether a front-door choice makes a fresh character who takes the opening.
 * @param {unknown} choice the door's answer: 'new', 'online-new', 'load', 'test:...', ...
 * @param {unknown} legacyBirth a legacy heir picked on the Online page, or null
 * @param {{ on?: boolean, classicStart?: boolean }} [o]
 */
export function opensFresh(choice, legacyBirth, { on = openingOn(), classicStart = getBool('Startup', 'StartInDungeon') } = {}) {
  if (!on || classicStart || legacyBirth) return false;
  return choice === 'new' || choice === 'online-new';
}


/**
 * Sets the boot's door keys for the opening: drops `classic` (the Hold start) and sets OPENING_PARAM, or clears it.
 * With neither `region` nor `loc` set, the world starts in Daggerfall (scenes/world.js). Returns whether it opens.
 * @param {URLSearchParams} params @param {unknown} choice @param {unknown} legacyBirth @param {{ on?: boolean, classicStart?: boolean }} [o]
 */
export function applyOpeningParams(params, choice, legacyBirth, o = {}) {
  const fresh = opensFresh(choice, legacyBirth, o);
  if (fresh) { params.delete('classic'); params.set(OPENING_PARAM, '1'); } else params.delete(OPENING_PARAM);
  return fresh;
}
