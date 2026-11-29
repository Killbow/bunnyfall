// @ts-check
import { ONLINE_CHECKPOINT_MS } from './onlineCheckpoint.js';
import { t } from '../ui/textManager.js';

export const REALM_UNSAVED_SAY_AFTER_MS = ONLINE_CHECKPOINT_MS;
export const REALM_UNSAVED_SAY_EVERY_MS = ONLINE_CHECKPOINT_MS;

export const realmUnsavedText = (/** @type {number} */ minutes) =>
  t('realm.unsaved.warning', 'Your progress has not reached the realm for {minutes, plural, one {# minute} other {# minutes}}. It is saved on this device for now. Only play this character here until your save reaches the realm.', { minutes });
export const realmSavedAgainText = () => t('realm.unsaved.reachedAgain', 'Your progress reached the realm again.');

/**
 * @typedef {object} RealmSaveSession
 * @property {number | null} missedSince
 * @property {string | null} lost
 * @property {(() => void) | null} onCheckpointAnswered
 */

/**
 * @param {RealmSaveSession} session
 * @param {{ say: (text: string) => void, now?: () => number }} hooks
 * @returns {{ heard: () => void }}
 */
export function watchRealmUnsaved(session, { say, now = () => Date.now() }) {
  let warnedAt = /** @type {number | null} */ (null);

  const heard = () => {
    if (session.lost) return;
    const failingSince = session.missedSince;
    const at = now();
    if (failingSince == null) {
      if (warnedAt == null) return;
      warnedAt = null;
      say(realmSavedAgainText());
      return;
    }
    if (at - failingSince < REALM_UNSAVED_SAY_AFTER_MS) return;
    if (warnedAt != null && at - warnedAt < REALM_UNSAVED_SAY_EVERY_MS) return;
    warnedAt = at;
    say(realmUnsavedText(Math.floor((at - failingSince) / 60_000)));
  };

  session.onCheckpointAnswered = heard;
  return { heard };
}
