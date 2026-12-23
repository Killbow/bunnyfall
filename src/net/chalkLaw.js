// @ts-check
// BUNNYFALL CHALK: words players chalk on walls and floors, kept on the account service (server-account/src/chalk.js)
// by the relay room the writer stood in, the spot in that room's wire frame, the surface's normal and turn in scene axes.
// Pure: no DOM, no clock. The client half is src/written/chalk.js.
import { noteRoomOk, notePosOf } from './writtenLaw.js';

export const CHALK_TEXT_MAX = 60;
export const CHALK_KEEP_S = 7 * 24 * 3600;
// Past this many, a new mark rubs out the writer's oldest.
export const CHALK_PER_PLAYER = 30;
export const CHALK_GAP_S = 3;
// A read answers the marks nearest the reader, at most this many.
export const CHALK_READ_MAX = 120;
export const CHALK_REPORTS_HIDE = 2;
export const CHALK_REACH_M = 3.5;
export const CHALK_COLOURS = Object.freeze(['white', 'red', 'blue', 'yellow', 'green', 'pink']);
export const CHALK_SIZES = Object.freeze(['small', 'big']);

export const chalkRoomOk = noteRoomOk;
export const chalkPosOf = notePosOf;
export const chalkIdOk = (/** @type {unknown} */ id) => Number.isSafeInteger(id) && /** @type {number} */ (id) >= 1;
export const chalkColourOk = (/** @type {unknown} */ c) => Number.isInteger(c) && /** @type {number} */ (c) >= 0 && /** @type {number} */ (c) < CHALK_COLOURS.length;
export const chalkSizeOk = (/** @type {unknown} */ s) => Number.isInteger(s) && /** @type {number} */ (s) >= 0 && /** @type {number} */ (s) < CHALK_SIZES.length;

const CONTROL = /[\u0000-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2060\ufeff]+/g;
/** One line of chalk: control marks out, spaces folded, 1..CHALK_TEXT_MAX characters. */
export function chalkTextOf(/** @type {unknown} */ raw) {
  if (typeof raw !== 'string') return null;
  const s = raw.replace(CONTROL, ' ').replace(/\s+/g, ' ').trim();
  return s && [...s].length <= CHALK_TEXT_MAX ? s : null;
}

/** The surface's normal: three finite numbers of length about one, rounded to three places. @returns {[number, number, number] | null} */
export function chalkNormalOf(/** @type {unknown} */ n) {
  if (!Array.isArray(n) || n.length !== 3 || !n.every((v) => typeof v === 'number' && Number.isFinite(v))) return null;
  const l = Math.hypot(n[0], n[1], n[2]);
  if (!(l > 0.9 && l < 1.1)) return null;
  return [Math.round((n[0] / l) * 1000) / 1000, Math.round((n[1] / l) * 1000) / 1000, Math.round((n[2] / l) * 1000) / 1000];
}

/** The turn of the writing about the normal (radians), used on floors and ceilings. */
export function chalkTurnOf(/** @type {unknown} */ a) {
  if (typeof a !== 'number' || !Number.isFinite(a) || Math.abs(a) > 7) return null;
  return Math.round(a * 1000) / 1000;
}

/** Splits `/chalk` words into a colour, a size and the text, in any order before the text. */
export function chalkWordsOf(/** @type {string} */ raw) {
  let colour = 0, size = 0;
  const words = String(raw ?? '').trim().split(/\s+/);
  while (words.length > 1) {
    const w = words[0].toLowerCase();
    const c = CHALK_COLOURS.indexOf(w);
    if (c >= 0) { colour = c; words.shift(); continue; }
    if (w === 'big' || w === 'large') { size = 1; words.shift(); continue; }
    if (w === 'small') { size = 0; words.shift(); continue; }
    break;
  }
  return { colour, size, text: words.join(' ') };
}

// Every route this piece serves (server-account/src/routes/chalkRoutes.js).
export const CHALK_ROUTES = Object.freeze(['/v1/chalk/here', '/v1/chalk/write', '/v1/chalk/rub', '/v1/chalk/report']);
