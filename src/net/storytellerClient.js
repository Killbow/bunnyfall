// @ts-check
// BUNNYFALL RP suite: the storyteller's account routes (server-account/src/routes/storytellerRoutes.js), one method each,
// and the words for their refusals. `io` is the account door ({ fetch, base, secret }), as accountClient.js takes.
import { call, accountRefusalText } from './accountClient.js';
import { t } from '../ui/textManager.js';

export const storyGrant = (/** @type {any} */ io, /** @type {string} */ to, /** @type {number} */ hours) => call(io, '/v1/staffcmd/storyteller', { to, hours });
export const beaconsList = (/** @type {any} */ io) => call(io, '/v1/beacons/list', {});
export const beaconOpen = (/** @type {any} */ io, /** @type {any} */ body) => call(io, '/v1/beacons/open', body);
export const beaconClose = (/** @type {any} */ io, /** @type {number|null} */ id = null) => call(io, '/v1/beacons/close', id == null ? {} : { id });

/** @param {string|undefined} word */
export function storyRefusalText(word) {
  switch (word) {
    case 'staff-only': return t('story.refuse.staff', 'Only staff can lend the storyteller\'s tools.');
    case 'story-hours': return t('story.refuse.hours', 'Give between 0 and 72 hours (0 takes the tools back).');
    case 'story-no-player': return t('story.refuse.noPlayer', 'No player by that name.');
    case 'bad-beacon': return t('story.refuse.badBeacon', 'A beacon needs a few words, and a place on the map.');
    case 'beacon-hours': return t('story.refuse.beaconHours', 'A beacon stands up to 4 hours; storytellers can pin one for up to 24.');
    case 'beacon-full': return t('story.refuse.beaconFull', 'Too many scenes are open right now. Try again later.');
    case 'beacon-none': return t('story.refuse.beaconNone', 'There is no open beacon of yours to close.');
    case 'beacon-not-yours': return t('story.refuse.beaconNotYours', 'That beacon is not yours to close.');
    default: return accountRefusalText(word);
  }
}
