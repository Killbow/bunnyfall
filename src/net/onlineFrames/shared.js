// @ts-check
// Module constants of the online session that its frame handlers read too.
import { REALM_CHARACTER_RE } from '../identityToken.js';
import { QUEST_HUB_MIN_MS, PARTY_MAX } from '../wire.js';
import { t } from '../../ui/textManager.js';

/** STAFF-FREEZE-ASK: past the hub's lease meter by this much - the meter is read where the frame lands, a little after it left. */
export const LEASE_ASK_SLACK_MS = 500;
/** AUDIT DROPS B3: the most senders the inbound trade gate keeps a bucket for before it forgets them all - a room holds SOCKETS_MAX at most, so an honest map never reaches it. */
export const TRADE_IN_SENDERS_MAX = 64;
/** AUDIT 68 S14-quest-inbound-ungated: the quest shares one room passes a second - an honest hub's worst case, every
 *  other seat of my party sharing at the hub's own per-socket cooldown (QUEST_HUB_MIN_MS), with all of them at once for its burst. */
export const QUEST_IN_ROOM_HZ = ((PARTY_MAX - 1) * 1000) / QUEST_HUB_MIN_MS;
export const BACKOFF_MIN_MS = 1000;
/** AUDIT LEGACY III O1: a wed frame's `sc` - the sender's realm character as the relay stamped it off their token (`ci`) -
 *  or null (an older relay stamps none, and a wedding then waits on one that does). */
export const scOf = (m) => (typeof m?.sc === 'string' && REALM_CHARACTER_RE.test(m.sc) ? m.sc : null);
/** OL3: the HUD line while the relay's clock and this machine's disagree by more than a year - the world's time is read uncorrected. */
export const CLOCK_WARNING = 'this computer\'s clock is off by more than a year. Set it correctly, or the game time will be wrong';
/** L10N4: CLOCK_WARNING as the player reads it (the console keeps the English). */
export const clockWarningText = () => t('net.online.clock', CLOCK_WARNING);
