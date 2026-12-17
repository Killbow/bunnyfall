// @ts-check
// Notice board law read by the account service (server-account/src/board.js) and the client. A note is pinned to
// its town, keyed by the unsigned map id of its location.
import { letterWords, LETTER_SUBJECT_MAX, LETTER_BODY_MAX, LETTER_LINES_MAX } from './letterLaw.js';

export { LETTER_SUBJECT_MAX as NOTE_SUBJECT_MAX, LETTER_BODY_MAX as NOTE_BODY_MAX, LETTER_LINES_MAX as NOTE_LINES_MAX };

export const NOTES_LIVE_MAX = 3;
export const NOTE_DAYS = Object.freeze([1, 3, 7]);
export const NOTE_DAY_S = 86400;
export const BOARD_NOTES_SHOWN = 30;
export const BOARD_NOTICES_SHOWN = 20;
export const NOTICE_DAYS_MAX = 14;
export const NOTES_PINNED_MAX = 10;
export const BOARD_OPS_MAX = 60;
export const BOARD_WINDOW_S = 3600;
export const NOTE_REPORTS_HIDE = 3;
export const BOARD_CACHE_MS = 60_000;

export const NOTE_BUTTONS = Object.freeze(['party', 'guild', 'duel', 'commission']);
export const NOTE_BUTTON_LABEL = Object.freeze({
  party: 'Ask to join the party', guild: 'Ask to join the guild', duel: 'Challenge to a duel', commission: 'Commission a piece',
});

// RP9: a note may be a listing with a category and a start time, which must fall within the note's own life.
export const NOTE_KINDS = Object.freeze(['adventure', 'event']);
export const NOTE_KIND_LABEL = Object.freeze({ adventure: 'Adventure', event: 'Event' });
export const NOTE_START_LEAD_S = 60;

export const BOARD_SWITCH = Object.freeze(['off', 'dev', 'on']);
export const boardSwitchOf = (v) => (BOARD_SWITCH.includes(v) ? v : 'off');

export const boardKeyOk = (k) => Number.isSafeInteger(k) && k >= 0 && k <= 0xffffffff;
export const NOTE_ID_RE = /^[A-Za-z0-9_-]{16,40}$/;
export const BOARD_RID_RE = /^[A-Za-z0-9_-]{8,40}$/;

/**
 * `kind` and `starts` (unix seconds) are optional; a start needs `nowS`, comes at least NOTE_START_LEAD_S ahead and
 * no later than the note's expiry, so a listing is on the board until it starts.
 * @param {{ subject?: unknown, body?: unknown, days?: unknown, button?: unknown, kind?: unknown, starts?: unknown }} note
 * @param {number} [nowS]
 * @returns {{ subject: string, body: string, days: number, button: string|null, kind: string|null, starts: number|null } | { error: string }}
 */
export function noteWords({ subject, body, days, button, kind, starts } = {}, nowS = NaN) {
  const words = letterWords({ subject, body });
  if ('error' in words) return words;
  if (!NOTE_DAYS.includes(/** @type {number} */ (days))) return { error: 'bad-note-days' };
  if (button != null && !NOTE_BUTTONS.includes(/** @type {string} */ (button))) return { error: 'bad-note-button' };
  if (kind != null && !NOTE_KINDS.includes(/** @type {string} */ (kind))) return { error: 'bad-note-kind' };
  if (starts != null) {
    const s = /** @type {number} */ (starts);
    if (!Number.isSafeInteger(s) || !Number.isFinite(nowS)) return { error: 'bad-note-start' };
    if (s < nowS + NOTE_START_LEAD_S || s > nowS + /** @type {number} */ (days) * NOTE_DAY_S) return { error: 'bad-note-start' };
  }
  return { ...words, days: /** @type {number} */ (days), button: /** @type {string|null} */ (button ?? null), kind: /** @type {string|null} */ (kind ?? null), starts: /** @type {number|null} */ (starts ?? null) };
}

/** RP9: how long until a listing starts, `{ unit: 'started'|'min'|'h'|'days', n }`; null without a start.
 *  @param {unknown} starts unix seconds @param {number} nowS */
export function noteStartsIn(starts, nowS) {
  if (!Number.isSafeInteger(starts)) return null;
  const d = /** @type {number} */ (starts) - nowS;
  if (d <= 0) return { unit: 'started', n: 0 };
  if (d < 3600) return { unit: 'min', n: Math.max(1, Math.round(d / 60)) };
  if (d < 2 * NOTE_DAY_S) return { unit: 'h', n: Math.round(d / 3600) };
  return { unit: 'days', n: Math.round(d / NOTE_DAY_S) };
}

/**
 * @param {{ subject?: unknown, body?: unknown, days?: unknown }} notice
 * @returns {{ subject: string, body: string, days: number } | { error: string }}
 */
export function noticeWords({ subject, body, days } = {}) {
  const words = letterWords({ subject, body });
  if ('error' in words) return words;
  if (!Number.isSafeInteger(days) || /** @type {number} */ (days) < 1 || /** @type {number} */ (days) > NOTICE_DAYS_MAX) return { error: 'bad-notice-days' };
  return { ...words, days: /** @type {number} */ (days) };
}

export const noteIsNew = (note, seenAt) => Number.isFinite(note?.at) && (seenAt == null || note.at > seenAt);
export function unseenCount(board, seenAt) {
  let n = 0;
  for (const x of [...(board?.notices ?? []), ...(board?.notes ?? [])]) if (noteIsNew(x, seenAt)) n++;
  return n;
}
export const unseenText = (n) => (n > 0 ? `${n} new` : '');

// A subject is never cut: a reply subject past LETTER_SUBJECT_MAX stays the note's own.
export function noteReplySubject(subject) {
  const s = String(subject ?? '');
  if (/^re:/i.test(s.trim())) return s;
  const re = `Re: ${s}`;
  return re.length <= LETTER_SUBJECT_MAX ? re : s;
}

export const GUILD_NOTES_LIVE_MAX = 3;
export const GUILD_NOTES_SHOWN = 30;
/** @param {{ subject?: unknown, body?: unknown, days?: unknown }} [note] */
export const guildNoteWords = ({ subject, body, days } = {}) => noteWords({ subject, body, days, button: null });

export const BOUNTY_BOARD_LINE = "The town's bounties are posted on its Bounty Board.";
