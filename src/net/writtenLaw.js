// @ts-check
// BUNNYFALL WRITTEN WORLD: the law both ends read for player-written books, notes left in the world and the rumours
// the account service makes of players' deeds (server-account/src/written.js, src/written/). Pure: no DOM, no clock.
import { textCaught } from './nameFilter.js';
import { DUNGEON_TAG_SRC } from './dungeonRoomTags.js';

// Books. A blank journal is a Books item (template 277) whose `message` is WRITTEN_MSG_BASE; a bound book's is
// WRITTEN_MSG_BASE + its id. Decor keeps a book's message as `p` up to 0xffff, so ids stop below that.
export const WRITTEN_MSG_BASE = 20000;
export const WRITTEN_ID_MAX = 0xffff - WRITTEN_MSG_BASE;
export const WRITTEN_ITEM_VALUE = 50;
export const WRITTEN_TITLE_MAX = 60;
export const WRITTEN_AUTHOR_MAX = 40;
// A page fits the account service's 4 KB body in UTF-8 with room to spare.
export const WRITTEN_PAGE_MAX = 1000;
export const WRITTEN_PAGES_MAX = 30;
export const WRITTEN_BINDS_PER_DAY = 6;
export const WRITTEN_DAY_S = 24 * 3600;

export const writtenBookMessage = (/** @type {number} */ id) => WRITTEN_MSG_BASE + id;
/** @param {unknown} message */
export const writtenBookIdOf = (message) => (Number.isInteger(message) && /** @type {number} */ (message) > WRITTEN_MSG_BASE
  && /** @type {number} */ (message) <= WRITTEN_MSG_BASE + WRITTEN_ID_MAX ? /** @type {number} */ (message) - WRITTEN_MSG_BASE : null);
export const writtenIdOk = (/** @type {unknown} */ id) => Number.isInteger(id) && /** @type {number} */ (id) >= 1 && /** @type {number} */ (id) <= WRITTEN_ID_MAX;
export const isWrittenBlank = (/** @type {any} */ item) => item?.group === 'Books' && item.message === WRITTEN_MSG_BASE && !item.artifact;
export const isWrittenBook = (/** @type {any} */ item) => item?.group === 'Books' && !item.artifact && writtenBookIdOf(item.message) != null;
/** The price a book file would carry: a player's book is priced as its journal, so writing never makes gold. */
export const writtenBookPrice = (/** @type {unknown} */ message) => (message === WRITTEN_MSG_BASE || writtenBookIdOf(message) != null ? WRITTEN_ITEM_VALUE : null);

const CONTROL = /[\u0000-\u0008\u000b-\u001f\u007f​-‏‪-‮⁠﻿]+/g;
const oneLine = (/** @type {unknown} */ raw, /** @type {number} */ max) => {
  if (typeof raw !== 'string') return null;
  const s = raw.replace(CONTROL, ' ').replace(/\s+/g, ' ').trim();
  return s && s.length <= max ? s : null;
};

/** A title: one line, filtered. @returns {{ text: string } | { error: string, word?: string }} */
export function writtenTitleOf(/** @type {unknown} */ raw) {
  const s = oneLine(raw, WRITTEN_TITLE_MAX);
  if (!s) return { error: 'written-title' };
  const word = textCaught(s);
  return word ? { error: 'written-filtered', word } : { text: s };
}
export const writtenAuthorOf = (/** @type {unknown} */ raw) => oneLine(raw, WRITTEN_AUTHOR_MAX);

/** A page keeps its line breaks (at most one blank line in a row); an empty page is ''. */
export function writtenPageOf(/** @type {unknown} */ raw) {
  if (typeof raw !== 'string') return null;
  const s = raw.replace(/\r\n?/g, '\n').replace(/\t/g, ' ').replace(CONTROL, '').split('\n').map((l) => l.replace(/ +$/, '')).join('\n')
    .replace(/\n{3,}/g, '\n\n').trim();
  return s.length <= WRITTEN_PAGE_MAX ? s : null;
}
/** @param {unknown} pages @returns {string[] | null} */
export function writtenPagesOf(pages) {
  if (!Array.isArray(pages) || pages.length > WRITTEN_PAGES_MAX) return null;
  const out = [];
  for (const p of pages) { const s = writtenPageOf(p); if (s == null) return null; out.push(s); }
  return out;
}
export const writtenPageIndexOk = (/** @type {unknown} */ i) => Number.isInteger(i) && /** @type {number} */ (i) >= 0 && /** @type {number} */ (i) < WRITTEN_PAGES_MAX;
export const writtenHasWords = (/** @type {string[]} */ pages) => pages.some((p) => p.trim().length > 0);

// Notes left in the world. Stored by the relay room the author stood in and their pose there, so every client draws
// it through the same wire-to-scene mapping its peers use.
export const NOTE_TEXT_MAX = 300;
export const NOTE_KEEP_S = 14 * 24 * 3600;
export const NOTE_PER_PLAYER = 10;
export const NOTE_PER_ROOM = 40;
export const NOTE_GAP_S = 15;
export const NOTE_REPORTS_HIDE = 2;
export const NOTE_POS_MAX = 1e8;
const NOTE_ROOM = new RegExp(`^(?:world:-?\\d{1,6},-?\\d{1,6}|dungeon:m[1-9]\\d{0,9}${DUNGEON_TAG_SRC}?|interior:m[1-9]\\d{0,9}\\.[1-9]\\d{0,7})$`);
export const noteRoomOk = (/** @type {unknown} */ room) => typeof room === 'string' && NOTE_ROOM.test(room);
/** @param {unknown} p @returns {[number, number, number] | null} */
export function notePosOf(p) {
  if (!Array.isArray(p) || p.length !== 3) return null;
  if (!p.every((v) => typeof v === 'number' && Number.isFinite(v) && Math.abs(v) <= NOTE_POS_MAX)) return null;
  return [Math.round(p[0] * 100) / 100, Math.round(p[1] * 100) / 100, Math.round(p[2] * 100) / 100];
}
export function noteTextOf(/** @type {unknown} */ raw) {
  const s = writtenPageOf(raw);
  return s && s.length <= NOTE_TEXT_MAX ? s.replace(/\n{2,}/g, '\n') : null;
}
export const noteIdOk = (/** @type {unknown} */ id) => Number.isSafeInteger(id) && /** @type {number} */ (id) >= 1;

// Rumours: what players did, kept a few days, said by NPCs in the region (or anywhere when the deed has no region).
export const RUMOUR_KINDS = Object.freeze(['book', 'festival', 'home', 'raid', 'serpent', 'duel', 'wedding', 'charter']);
export const RUMOUR_KEEP_S = 4 * 24 * 3600;
export const RUMOUR_HARVEST_GAP_S = 300;
export const RUMOUR_SERVE_MAX = 16;
export const RUMOUR_NAME_MAX = 40;
export const RUMOUR_WHAT_MAX = 60;
export const RUMOUR_REGION_MAX = 200;
export const rumourRegionOk = (/** @type {unknown} */ r) => Number.isInteger(r) && /** @type {number} */ (r) >= -1 && /** @type {number} */ (r) < RUMOUR_REGION_MAX;
/** A rumour as a client accepts it from the service. @param {any} r */
export function rumourRowOk(r) {
  return !!r && typeof r === 'object' && RUMOUR_KINDS.includes(r.kind) && typeof r.name === 'string' && r.name.length > 0
    && r.name.length <= RUMOUR_NAME_MAX && (r.other == null || (typeof r.other === 'string' && r.other.length <= RUMOUR_NAME_MAX))
    && (r.what == null || (typeof r.what === 'string' && r.what.length <= RUMOUR_WHAT_MAX)) && rumourRegionOk(r.region)
    && Number.isSafeInteger(r.at);
}

// Every route this piece serves (server-account/src/routes/writtenRoutes.js).
export const WRITTEN_ROUTES = Object.freeze([
  '/v1/written/draft', '/v1/written/draft/page', '/v1/written/bind', '/v1/written/read', '/v1/written/copy',
  '/v1/written/report', '/v1/written/mine', '/v1/written/staff/hide', '/v1/written/content/report',
  '/v1/notes/here', '/v1/notes/leave', '/v1/notes/take', '/v1/notes/report', '/v1/notes/remove',
  '/v1/rumours', '/v1/rumours/optout',
]);
