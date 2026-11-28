// @ts-check
import { wordsLine, foldBlankLines } from './wire.js';

export const LETTER_SUBJECT_MAX = 60;
// A body's UTF-16 length must keep the whole request under MAX_BODY_BYTES (server-account/src/service.js).
export const LETTER_BODY_MAX = 800;
export const LETTER_LINES_MAX = 40;
export const LETTERS_INBOX_MAX = 50;
export const LETTERS_SENT_MAX = 20;
export const LETTERS_SENT_WINDOW_S = 60 * 60;
export const LETTERS_PAIR_MAX = 5;
export const LETTER_ID_RE = /^[A-Za-z0-9_-]{16,40}$/;

const LINE_BREAK = /\r\n|\r|\n|\u2028|\u2029/;

export function cleanSubject(text) {
  return wordsLine(String(text ?? '').split(LINE_BREAK).join(' '));
}

export function cleanBody(text) {
  return foldBlankLines(String(text ?? '').split(LINE_BREAK).map(wordsLine)).join('\n');
}

/**
 * @param {{subject?: unknown, body?: unknown}} letter
 * @returns {{ subject: string, body: string } | { error: 'no-subject' | 'subject-long' | 'no-body' | 'body-long' | 'body-lines' }}
 */
export function letterWords({ subject, body } = {}) {
  if (typeof subject !== 'string') return { error: 'no-subject' };
  if (typeof body !== 'string') return { error: 'no-body' };
  const s = cleanSubject(subject);
  if (!s) return { error: 'no-subject' };
  if (s.length > LETTER_SUBJECT_MAX) return { error: 'subject-long' };
  const b = cleanBody(body);
  if (!b) return { error: 'no-body' };
  if (b.length > LETTER_BODY_MAX) return { error: 'body-long' };
  if (b.split('\n').length > LETTER_LINES_MAX) return { error: 'body-lines' };
  return { subject: s, body: b };
}
