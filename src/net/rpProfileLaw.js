// @ts-check
// BUNNYFALL (RP suite, "Who you are"): the law of a character's RP profile, RP status and relationships, read by the
// account service (server-account/src/rpProfile.js), the client (src/rp/rpProfileHost.js) and the wire (the pose's
// `rs`). Pure: no DOM, no network, no clock. Words a player writes are masked by the name filter, never refused.
import { maskText } from './nameFilter.js';
import { contentOn } from '../mods/contentOff.js';

// The profile's fields: [key, the most code points it keeps, one line?]. Order is the editor's and the Story tab's.
/** @type {ReadonlyArray<readonly [string, number, boolean]>} */
export const RP_FIELDS = Object.freeze([
  ['tagline', 90, true],
  ['age', 40, true],
  ['homeland', 60, true],
  ['faith', 60, true],
  ['appearance', 1500, false],
  ['story', 4000, false],
  ['personality', 1000, false],
  ['likes', 300, false],
  ['dislikes', 300, false],
  ['hooks', 800, false],
  // OOC notes: about the player, not the character
  ['pronouns', 40, true],
  ['prefs', 800, false],
  ['limits', 600, false],
]);
export const RP_FIELD_KEYS = Object.freeze(RP_FIELDS.map(([k]) => k));
export const RP_OOC_KEYS = Object.freeze(['pronouns', 'prefs', 'limits']);
const CAP = new Map(RP_FIELDS.map(([k, n, line]) => [k, { n, line }]));
export const rpFieldMax = (/** @type {string} */ k) => CAP.get(k)?.n ?? 0;
export const rpFieldLine = (/** @type {string} */ k) => CAP.get(k)?.line === true;
// The save's body in bytes (every field at its cap in four-byte letters, plus the keys): read before it is parsed.
export const RP_BODY_BYTES = 48 * 1024;
// A save at most this often per character (seconds).
export const RP_SAVE_GAP_S = 5;

// Code points, as SQLite length() counts them.
const cps = (/** @type {string} */ s) => [...s];
const CONTROL = /[\u0000-\u0008\u000b-\u001f\u007f-\u009f​-‏‪-‮⁠-⁤﻿]/g;

/** One field's words, cleaned, capped and masked; '' when empty. @param {string} key @param {unknown} raw */
export function rpFieldText(key, raw) {
  const cap = CAP.get(key);
  if (!cap || typeof raw !== 'string') return '';
  let s = raw.replace(/\r\n?/g, '\n').replace(/\t/g, ' ').replace(CONTROL, '');
  s = cap.line ? s.replace(/\s+/g, ' ').trim() : s.split('\n').map((l) => l.replace(/ {2,}/g, ' ').trimEnd()).join('\n').replace(/\n{3,}/g, '\n\n').trim();
  const c = cps(s);
  if (c.length > cap.n) s = c.slice(0, cap.n).join('').trimEnd();
  return maskText(s);
}

/** The profile a player sent, every field cleaned; null when it is not an object. @param {unknown} raw */
export function rpProfileOf(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  /** @type {Record<string, string>} */
  const out = {};
  for (const k of RP_FIELD_KEYS) {
    const v = rpFieldText(k, /** @type {any} */ (raw)[k]);
    if (v) out[k] = v;
  }
  return out;
}
export const rpProfileEmpty = (/** @type {any} */ p) => !p || RP_FIELD_KEYS.every((k) => !p[k]);

// RP status: the code on the pose (`rs`, absent at 0) and the word kept on the account service.
export const RP_STATUSES = Object.freeze(['', 'ic', 'ooc', 'lfrp', 'busy', 'afk']);
export const RP_STATUS_MAX = RP_STATUSES.length - 1;
export const RP_LFRP = 3;
// Each status's colour (CSS), the overhead line's and the drawer mark's.
export const RP_STATUS_COLOURS = Object.freeze(['', '#8fd18f', '#a9c4dd', '#f2c46b', '#e0896b', '#9a9486']);
// The words a player may type after /status, to a code (0 clears it).
export const RP_STATUS_WORDS = Object.freeze({
  ic: 1, 'in-character': 1, character: 1,
  ooc: 2, 'out-of-character': 2,
  lfrp: 3, looking: 3, lf: 3, rp: 3,
  busy: 4, dnd: 4,
  afk: 5, away: 5,
  off: 0, none: 0, clear: 0,
});
export const rpStatusCode = (/** @type {unknown} */ v) => (Number.isInteger(v) && /** @type {number} */ (v) >= 0 && /** @type {number} */ (v) <= RP_STATUS_MAX ? /** @type {number} */ (v) : 0);
export const rpStatusOfWord = (/** @type {unknown} */ w) => {
  const k = typeof w === 'string' ? w.trim().toLowerCase().replace(/\s+/g, '-') : '';
  return Object.hasOwn(RP_STATUS_WORDS, k) ? RP_STATUS_WORDS[/** @type {keyof typeof RP_STATUS_WORDS} */ (k)] : null;
};
export const rpStatusName = (/** @type {unknown} */ code) => RP_STATUSES[rpStatusCode(code)];
export const rpStatusCodeOfName = (/** @type {unknown} */ name) => { const i = RP_STATUSES.indexOf(typeof name === 'string' ? name : ''); return i > 0 ? i : 0; };
/** The pose's field: `{ rs }` when a status is worn, else nothing, so a pose without one keeps its old bytes. */
export const rpStatusPose = (/** @type {unknown} */ rs) => { const c = contentOn('rpProfile') ? rpStatusCode(rs) : 0; return c ? { rs: c } : {}; };
// Looking for RP stays on the account service's list this long after it was last set (seconds).
export const RP_LOOKING_S = 12 * 3600;
export const RP_LOOKING_MAX = 200;
// Busy and Away are for one sitting: a new session starts without them.
export const rpStatusKept = (/** @type {unknown} */ code) => { const c = rpStatusCode(code); return c >= 1 && c <= 3 ? c : 0; };

// Relationships: one character's word about another, one-sided by design.
export const RP_KINDS = Object.freeze(['friend', 'rival', 'sworn', 'kin', 'lover', 'enemy', 'mentor', 'student', 'other']);
export const RP_NOTE_MAX = 200;
export const RP_RELATIONS_MAX = 40;
export const rpKindOk = (/** @type {unknown} */ k) => typeof k === 'string' && RP_KINDS.includes(k);
export const rpNoteText = (/** @type {unknown} */ raw) => {
  if (typeof raw !== 'string') return '';
  const s = raw.replace(CONTROL, '').replace(/\s+/g, ' ').trim();
  const c = cps(s);
  return maskText(c.length > RP_NOTE_MAX ? c.slice(0, RP_NOTE_MAX).join('').trimEnd() : s);
};

// The name a story is asked by (the character's name as the relay showed it), and its reports.
export const RP_NAME_MAX = 40;
export const rpNameOf = (/** @type {unknown} */ raw) => {
  if (typeof raw !== 'string') return null;
  const s = raw.replace(CONTROL, '').replace(/\s+/g, ' ').trim();
  return s && cps(s).length <= RP_NAME_MAX ? s : null;
};
export const RP_REPORT_WHY_MAX = 300;
export const RP_REPORTS_PER_DAY = 10;
export const RP_REPORTS_READ_MAX = 50;
export const RP_CHAR_RE = /^r[0-9a-f]{20}$/;
export const rpCharOk = (/** @type {unknown} */ c) => typeof c === 'string' && RP_CHAR_RE.test(c);
export const RP_ACCT_RE = /^[A-Za-z0-9_-]{4,64}$/;
export const rpAcctOk = (/** @type {unknown} */ a) => typeof a === 'string' && RP_ACCT_RE.test(a);
