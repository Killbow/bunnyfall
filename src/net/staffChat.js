// @ts-check
// Staff chat lines live in the account service; the hub carries only a nudge naming a new line id.

import { t } from '../ui/textManager.js';
import { untilText } from './safety/safetyLaw.js';
import { accountRefusalText } from './accountClient.js';

export const STAFF_TAB = 'staff';
export const STAFF_TAB_ROW = Object.freeze({ id: STAFF_TAB, label: 'Staff', room: null, link: false, get hint() { return t('net.chat.staffHint', 'Only you and the game staff'); }, hidden: true, peekAll: true });
export const STAFF_POLL_MS = 30_000;

const copied = new WeakSet();
/** @param {Log} log */
export const staffCopyShown = (log) => { copied.add(log); log.setShown(STAFF_TAB, true); };

export const frozenTitleText = () => t('net.freeze.title', 'Frozen by staff');
export const frozenBodyText = () => t('net.freeze.body', 'You can only look around. Talk to staff in the Staff tab of the chat.');
/** @param {number} until */
export const frozenUntilText = (until) => t('net.freeze.until', 'Frozen {until}.', { until: untilText(until) });
/** @param {unknown} reason */
export const frozenReasonText = (reason) => t('net.freeze.reason', 'Reason: {reason}', { reason: String(reason ?? '') });
export const frozenLiftedText = () => t('net.freeze.lifted', 'Staff lifted your freeze. You can move again.');
export const frozenChatText = () => t('net.freeze.chatShut', 'While you are frozen, you can only talk to staff in the Staff tab.');
/** @param {string} url */
export const staffInviteText = (url) => t('net.freeze.invite', 'Our Discord: {url}', { url });
export const staffNameText = () => t('net.freeze.staff', 'Staff');

/** @param {unknown} v */
export const inviteOf = (v) => (typeof v === 'string' && v.length <= 200 && /^https:\/\/[^\s]+$/.test(v) ? v : null);

/**
 * @typedef {{ ok: boolean, data?: any, error?: string }} Answer
 * @typedef {{ push: (tab: string, line: object) => unknown, setShown: (tab: string, shown: boolean) => unknown, select?: (tab: string) => unknown, addTab?: (row: object) => unknown }} Log
 */

/** @param {{ log: Log, read: (after: number) => Promise<Answer>, send: (text: string) => Promise<Answer>, nudge: (sl: number) => boolean, onFrozen: (s: { until: number, reason: string|null, invite: string|null }) => void, me?: () => string, now?: () => number }} io */
export function createStaffChat({ log, read, send, nudge, onFrozen, me = () => '', now = () => Date.now() }) {
  log.addTab?.(STAFF_TAB_ROW);
  let until = 0, reason = /** @type {string|null} */ (null), invite = /** @type {string|null} */ (null);
  let last = 0, open = false, readAt = -Infinity;
  /** @type {Promise<void>|null} */
  let reading = null, again = false;
  let heard = 0;
  const frozen = () => until > now() / 1000;
  const paint = () => onFrozen({ until: frozen() ? until : 0, reason, invite });
  const shown = () => log.setShown(STAFF_TAB, frozen() || open || copied.has(log));
  const system = (/** @type {string} */ text, extra = {}) => log.push(STAFF_TAB, { text, system: true, ...extra });
  const refresh = () => {
    if (reading) { again = true; return reading; }
    readAt = now();
    const word = heard;
    reading = (async () => {
      try {
        const r = await read(last);
        if (!r?.ok || !r.data) return;
        const d = r.data;
        open = d.open === true;
        // The service answer sets the freeze unless the relay spoke during this read, as its word is newer.
        if (word === heard) {
          const f = d.frozen && Number.isSafeInteger(d.frozen.until) ? d.frozen : null;
          reason = f && typeof f.reason === 'string' ? f.reason : null;
          until = f ? f.until : 0;
        }
        const url = inviteOf(d.invite);
        if (url && url !== invite) { invite = url; system(staffInviteText(url), { copy: url }); }
        for (const l of Array.isArray(d.lines) ? d.lines : []) {
          if (!Number.isSafeInteger(l?.id) || l.id <= last || typeof l.text !== 'string') continue;
          last = l.id;
          log.push(STAFF_TAB, l.staff ? { id: 'staff', name: staffNameText(), text: l.text, at: l.at * 1000 } : { id: 'me', name: me(), text: l.text, at: l.at * 1000, mine: true });
        }
        shown();
        paint();
      } finally {
        reading = null;
        if (again) { again = false; refresh(); }
      }
    })();
    return reading;
  };
  return {
    STAFF_TAB,
    frozen,
    /** @param {number} u */
    heardFrozen(u) {
      if (!Number.isSafeInteger(u) || u < 0) return;
      heard++;
      const was = frozen();
      until = u;
      if (!frozen()) reason = null;
      paint();
      shown();
      if (frozen() && !was) { log.select?.(STAFF_TAB); refresh(); }
      else if (!frozen() && was) system(frozenLiftedText());
    },
    heardNudge() { refresh(); },
    /** @param {string} text */
    say(text) {
      (async () => {
        const r = await send(text);
        if (!r?.ok) { system(accountRefusalText(r?.error ?? 'server')); return; }
        if (Number.isSafeInteger(r.data?.line?.id)) nudge(r.data.line.id);
        await refresh();
      })();
      return true;
    },
    /** @param {number} [at] */
    tick(at = now()) { if ((frozen() || open) && at - readAt >= STAFF_POLL_MS) refresh(); },
    refresh,
  };
}
