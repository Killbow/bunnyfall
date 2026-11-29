// @ts-check
import { visibleText } from './wire.js';

// The service (server-account/src/reports.js) and the client (src/net/privateReport.js) both read these bounds.
export const REPORT_KINDS = Object.freeze(['exploit', 'bug', 'security']);
export const REPORT_STATES = Object.freeze(['open', 'fixed', 'wontfix', 'duplicate']);

export const REPORT_SUBJECT_MIN = 3;
export const REPORT_SUBJECT_MAX = 80;
// Bounds count characters as the table CHECK does, in code points; REPORT_BODY_MAX (server-account) is bytes.
export const REPORT_WORDS_MIN = 10;
export const REPORT_WORDS_MAX = 3000;
// Request bound in bytes, read before the JSON is parsed; 3,000 code points can take up to 12 KB.
export const REPORT_BODY_BYTES = 24 * 1024;

export const REPORT_SEND_MAX = 5;
export const REPORT_WINDOW_S = 3600;
export const REPORT_OPEN_MAX = 20;
export const REPORT_MINE_MAX = 20;
export const REPORT_INBOX_MAX = 100;
export const REPORT_INBOX_PAGES = 100;

export const REPORT_ID_RE = /^[A-Za-z0-9_-]{16,40}$/;
export const REPORT_RID_RE = /^[A-Za-z0-9_-]{8,40}$/;

// Counts code points like SQLite length(); String.length counts an emoji twice.
export const charsOf = (/** @type {string} */ s) => [...s].length;

const LINE_BREAK = /\r\n|\r|\n|\u2028|\u2029/;
const cleanBody = (/** @type {string} */ s) => s.split(LINE_BREAK).map((l) => visibleText(l.replace(/\t/g, ' ')).trimEnd()).join('\n').replace(/^\n+|\n+$/g, '').trim();
const cleanSubject = (/** @type {string} */ s) => visibleText(s.split(LINE_BREAK).join(' ').replace(/\t/g, ' ')).replace(/\s+/g, ' ').trim();

/**
 * @param {{ kind?: unknown, subject?: unknown, body?: unknown }} o
 * @returns {{ kind: string, subject: string, body: string } | { error: string }}
 */
export function reportWordsOf({ kind, subject, body } = {}) {
  if (typeof kind !== 'string' || !REPORT_KINDS.includes(kind)) return { error: 'report-kind' };
  const s = typeof subject === 'string' ? cleanSubject(subject) : '';
  if (charsOf(s) < REPORT_SUBJECT_MIN || charsOf(s) > REPORT_SUBJECT_MAX) return { error: 'report-subject' };
  const b = typeof body === 'string' ? cleanBody(body) : '';
  if (charsOf(b) < REPORT_WORDS_MIN || charsOf(b) > REPORT_WORDS_MAX) return { error: 'report-body' };
  return { kind, subject: s, body: b };
}

/**
 * @param {any} raw
 * @returns {{ update?: string, build?: string, app?: string } | null}
 */
export function reportContextOf(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  /** @type {{ update?: string, build?: string, app?: string }} */
  const out = {};
  if (typeof raw.update === 'string' && /^[0-9A-Za-z.+-]{1,24}$/.test(raw.update)) out.update = raw.update;
  if (typeof raw.build === 'string' && /^[0-9a-f]{7,40}$/.test(raw.build)) out.build = raw.build;
  if (raw.app === 'desktop' || raw.app === 'browser') out.app = raw.app;
  return Object.keys(out).length ? out : null;
}

export function reportHead(p) {
  if (!p || typeof p !== 'object') return null;
  if (typeof p.id !== 'string' || !REPORT_ID_RE.test(p.id)) return null;
  if (!REPORT_KINDS.includes(p.kind) || !REPORT_STATES.includes(p.state)) return null;
  if (typeof p.subject !== 'string' || !p.subject || charsOf(p.subject) > REPORT_SUBJECT_MAX || !Number.isSafeInteger(p.sentAt)) return null;
  return { id: p.id, kind: p.kind, subject: p.subject, sentAt: p.sentAt, read: p.read === true, state: p.state };
}

export function reportInboxHead(p) {
  const head = reportHead(p);
  if (!head) return null;
  return { ...head, from: typeof p.from === 'string' && p.from ? p.from.slice(0, 40) : null };
}

export function reportWhole(p) {
  const head = reportInboxHead(p);
  if (!head || typeof p.body !== 'string' || !p.body || charsOf(p.body) > REPORT_WORDS_MAX) return null;
  return { ...head, body: p.body, context: reportContextOf(p.context), read: true };
}
