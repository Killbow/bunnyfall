// @ts-check
// BUNNYFALL WRITTEN WORLD: the client's door to the account service for books, notes and rumours
// (server-account/src/routes/writtenRoutes.js). It finds the signed-in session itself, so nothing wires it.
import { call, serviceBase, storedSession, accountRefusalText } from '../net/accountClient.js';
import { appStorage } from '../platform/appStorage.js';
import { contentOn } from '../mods/contentOff.js';
import { t } from '../ui/textManager.js';
import { WRITTEN_PAGE_MAX, WRITTEN_TITLE_MAX, NOTE_TEXT_MAX, NOTE_PER_PLAYER, NOTE_PER_ROOM, WRITTEN_BINDS_PER_DAY } from '../net/writtenLaw.js';
import { CHALK_TEXT_MAX } from '../net/chalkLaw.js';

export const writtenOn = () => contentOn('writtenWorld');

/** @returns {{ fetch: any, base: string, secret: string } | null} */
export function writtenIo() {
  try {
    const st = appStorage();
    const ses = storedSession(st);
    return ses ? { fetch: (/** @type {any} */ u, /** @type {any} */ i) => globalThis.fetch(u, i), base: serviceBase(st), secret: ses.secret } : null;
  } catch { return null; }
}

/** @param {string} path @param {any} body @returns {Promise<any>} */
async function post(path, body) {
  const io = writtenIo();
  if (!io) return { ok: false, error: 'auth' };
  try { return await call(io, path, body ?? {}); } catch { return { ok: false, error: 'server' }; }
}

export const writtenApi = Object.freeze({
  draft: () => post('/v1/written/draft', {}),
  draftPage: (/** @type {string} */ title, /** @type {number} */ index, /** @type {string} */ text) => post('/v1/written/draft/page', { title, index, text }),
  bind: (/** @type {{ character: string, author: string, region: number }} */ b) => post('/v1/written/bind', b),
  read: (/** @type {number} */ id) => post('/v1/written/read', { id }),
  copy: (/** @type {number} */ id) => post('/v1/written/copy', { id }),
  mine: () => post('/v1/written/mine', {}),
  report: (/** @type {number} */ id) => post('/v1/written/report', { id }),
  staffHide: (/** @type {number} */ id, /** @type {boolean} */ hidden) => post('/v1/written/staff/hide', { id, hidden }),
  notesHere: (/** @type {string} */ room) => post('/v1/notes/here', { room }),
  leaveNote: (/** @type {{ room: string, pos: number[], text: string, name: string, signed: boolean, as?: string }} */ b) => post('/v1/notes/leave', b),
  takeNote: (/** @type {number} */ id) => post('/v1/notes/take', { id }),
  removeNote: (/** @type {number} */ id) => post('/v1/notes/remove', { id }),
  reportNote: (/** @type {number} */ id) => post('/v1/notes/report', { id }),
  /** RP10: a book, note, POI or adventure, to the moderators' queue (server-account/src/contentReports.js). */
  reportContent: (/** @type {'book'|'note'|'poi'|'adventure'} */ kind, /** @type {number|string} */ id) => post('/v1/written/content/report', { kind, id }),
  rumours: (/** @type {number} */ region, /** @type {string|null} */ character) => post('/v1/rumours', { region, ...(character ? { character } : {}) }),
  optOut: (/** @type {string} */ character, /** @type {boolean} */ out) => post('/v1/rumours/optout', { character, out }),
  chalkHere: (/** @type {string[]} */ rooms, /** @type {number[]} */ pos) => post('/v1/chalk/here', { rooms, pos }),
  chalkWrite: (/** @type {{ room: string, pos: number[], n: number[], turn: number, colour: number, size: number, text: string, name: string }} */ b) => post('/v1/chalk/write', b),
  chalkRub: (/** @type {number} */ id) => post('/v1/chalk/rub', { id }),
  chalkReport: (/** @type {number} */ id) => post('/v1/chalk/report', { id }),
});

const REFUSALS = {
  auth: () => t('written.refusal.auth', 'Sign in to an online account first.'),
  'homes-need-account': () => t('written.refusal.account', 'Only a registered account can write for others to read.'),
  muted: () => t('written.refusal.muted', 'You are muted and cannot write for others to read just now.'),
  'written-title': () => t('written.refusal.title', 'Give the book a title of up to {max} characters.', { max: WRITTEN_TITLE_MAX }),
  'written-filtered': () => t('written.refusal.filtered', 'That title has a word the filter does not allow.'),
  'written-page': () => t('written.refusal.page', 'A page holds up to {max} characters.', { max: WRITTEN_PAGE_MAX }),
  'written-empty': () => t('written.refusal.empty', 'Write something before you bind the book.'),
  'written-author': () => t('written.refusal.author', 'Your character needs a name to sign the book.'),
  'written-binds': () => t('written.refusal.binds', 'You have bound {n} books today. Try again tomorrow.', { n: WRITTEN_BINDS_PER_DAY }),
  'written-full': () => t('written.refusal.full', 'The scriptorium is full. Ask the server owner.'),
  'written-gone': () => t('written.refusal.gone', 'That is gone.'),
  'written-own': () => t('written.refusal.own', 'You cannot report your own writing.'),
  'written-rate': () => t('written.refusal.rate', 'Slow down a little and try again.'),
  'note-room': () => t('written.refusal.noteRoom', 'You cannot leave a note here.'),
  'note-text': () => t('written.refusal.noteText', 'A note holds up to {max} characters.', { max: NOTE_TEXT_MAX }),
  'note-soon': () => t('written.refusal.noteSoon', 'Wait a moment before you leave another note.'),
  'note-cap': () => t('written.refusal.noteCap', 'You already have {n} notes out in the world. Take one back first.', { n: NOTE_PER_PLAYER }),
  'note-room-full': () => t('written.refusal.noteRoomFull', 'There are already {n} notes here.', { n: NOTE_PER_ROOM }),
  'note-as-teller': () => t('written.refusal.noteAsTeller', 'Only storytellers can sign a note with another name.'),
  'note-as-name': () => t('written.refusal.noteAsName', 'That name is not allowed on a note.'),
  'staff-only': () => t('written.refusal.staff', 'That is for staff.'),
  'chalk-room': () => t('written.refusal.chalkRoom', 'You cannot write in chalk here.'),
  'chalk-spot': () => t('written.refusal.chalkSpot', 'Look at a wall or the ground close by to write there.'),
  'chalk-text': () => t('written.refusal.chalkText', 'Chalk holds up to {max} characters.', { max: CHALK_TEXT_MAX }),
  'chalk-name': () => t('written.refusal.chalkName', 'Your character needs a name to write in chalk.'),
  'chalk-filtered': () => t('written.refusal.chalkFiltered', 'That has a word the filter does not allow.'),
  'chalk-soon': () => t('written.refusal.chalkSoon', 'Wait a moment before you write again.'),
  'chalk-gone': () => t('written.refusal.chalkGone', 'That chalk is already gone.'),
  'chalk-not-yours': () => t('written.refusal.chalkNotYours', 'That is not your chalk. You can report it instead.'),
  'rumour-character': () => t('written.refusal.rumourCharacter', 'That is not your character.'),
  'rumour-region': () => t('written.refusal.rumourRegion', 'No one here has heard anything.'),
};
/** @param {unknown} error */
export const writtenRefusal = (error) => (typeof error === 'string' && Object.hasOwn(REFUSALS, error) ? REFUSALS[/** @type {keyof typeof REFUSALS} */ (error)]() : accountRefusalText(error));

// The region the player stands in, kept by the world frame (writtenWorld.js) for the book's rumour.
let _region = -1;
export const setWrittenRegion = (/** @type {number} */ r) => { _region = Number.isInteger(r) ? r : -1; };
export const writtenRegion = () => _region;
