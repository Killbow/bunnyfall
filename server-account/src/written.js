// @ts-check
// BUNNYFALL WRITTEN WORLD: player-written books, notes left in the world, and rumours made of players' deeds.
// The law is src/net/writtenLaw.js; the routes are routes/writtenRoutes.js; migrations 0245-0247 and 0259.
import { accountKind, isMuted, overRate } from './accounts.js';
import { canModerate, SPROUT_S } from './titles.js';
import { staffOf } from './staffCommands.js';
import { maskText } from '../../src/net/nameFilter.js';
import { storySender } from '../../src/net/storytellerLaw.js';
import { storytellerOf } from './storyteller.js';
import { contractRegionOfRaid } from '../../src/net/writLaw.js';
import {
  WRITTEN_ID_MAX, WRITTEN_TITLE_MAX, WRITTEN_BINDS_PER_DAY, WRITTEN_DAY_S, writtenTitleOf, writtenAuthorOf, writtenPageOf, writtenPagesOf,
  writtenPageIndexOk, writtenHasWords, writtenIdOk,
  NOTE_KEEP_S, NOTE_PER_PLAYER, NOTE_PER_ROOM, NOTE_GAP_S, NOTE_REPORTS_HIDE, noteRoomOk, notePosOf, noteTextOf, noteIdOk,
  RUMOUR_KEEP_S, RUMOUR_HARVEST_GAP_S, RUMOUR_SERVE_MAX, RUMOUR_NAME_MAX, RUMOUR_WHAT_MAX, rumourRegionOk,
} from '../../src/net/writtenLaw.js';

const OPS_MAX = 60, OPS_WINDOW_S = 600;
const isStaff = (/** @type {any} */ p, /** @type {any} */ env) => canModerate(p, env) || staffOf(p, env).staff;
/** Who keeps the notes in the world: staff, and the /dm roles (as with closing a beacon), not a lent storyteller.
 *  They see who left every note, hidden ones included, and remove any. */
const noteKeeper = (/** @type {any} */ p, /** @type {any} */ env, /** @type {number} */ nowS) => isStaff(p, env) || storytellerOf(p, env, nowS).role;
const charOk = (/** @type {unknown} */ c) => typeof c === 'string' && c.length > 0 && c.length <= 64;
const pagesOfRow = (/** @type {unknown} */ s) => { try { const a = JSON.parse(String(s)); return Array.isArray(a) ? a.map((p) => String(p)) : []; } catch { return []; } };
/** Writing anything others read: a linked account that is not muted. */
const writer = (/** @type {any} */ p, /** @type {number} */ nowS) => (accountKind(p) !== 'linked' ? { error: 'homes-need-account' } : isMuted(p, nowS) ? { error: 'muted' } : null);
const busy = async (/** @type {any} */ ctx, /** @type {any} */ p) => overRate(ctx, `written-ops:${p.id}`, OPS_MAX, OPS_WINDOW_S);

// ---- Books ----------------------------------------------------------------------------------------------------

/** @param {{ db: any }} ctx @param {any} player */
export async function draftOf({ db }, player) {
  const r = await db.prepare('SELECT title, pages FROM written_drafts WHERE player = ?').bind(player.id).first();
  return { ok: true, title: r ? String(r.title) : '', pages: r ? pagesOfRow(r.pages) : [] };
}

/** @param {{ db: any, nowS: number }} ctx @param {any} player @param {{ title?: unknown, index?: unknown, text?: unknown }} body */
export async function draftPage(ctx, player, { title, index, text } = {}) {
  const shut = writer(player, ctx.nowS);
  if (shut) return shut;
  const t = title === '' ? '' : typeof title === 'string' ? title.replace(/\s+/g, ' ').trim().slice(0, 200) : null;
  const page = writtenPageOf(text);
  if (t == null || t.length > WRITTEN_TITLE_MAX || page == null || !writtenPageIndexOk(index)) return { error: 'written-page' };
  if (await busy(ctx, player)) return { error: 'written-rate' };
  const { pages } = await draftOf(ctx, player);
  while (pages.length <= /** @type {number} */ (index)) pages.push('');
  pages[/** @type {number} */ (index)] = page;
  while (pages.length > 1 && pages[pages.length - 1] === '') pages.pop();
  await ctx.db.prepare(`INSERT INTO written_drafts (player, title, pages, at) VALUES (?, ?, ?, ?)
    ON CONFLICT(player) DO UPDATE SET title = excluded.title, pages = excluded.pages, at = excluded.at`).bind(player.id, t, JSON.stringify(pages), ctx.nowS).run();
  return { ok: true, pages: pages.length };
}

/** @param {{ db: any, nowS: number }} ctx @param {any} player
 *  @param {{ character?: unknown, author?: unknown, region?: unknown }} body */
export async function bindBook(ctx, player, { character, author, region } = {}) {
  const { db, nowS } = ctx;
  const shut = writer(player, nowS);
  if (shut) return shut;
  const name = writtenAuthorOf(author);
  if (!name || !charOk(character)) return { error: 'written-author' };
  const draft = await db.prepare('SELECT title, pages FROM written_drafts WHERE player = ?').bind(player.id).first();
  if (!draft) return { error: 'written-empty' };
  const title = writtenTitleOf(draft.title);
  if ('error' in title) return title;
  const pages = writtenPagesOf(pagesOfRow(draft.pages));
  if (!pages || !writtenHasWords(pages)) return { error: 'written-empty' };
  const today = await db.prepare('SELECT COUNT(*) AS n FROM written_books WHERE player = ? AND bound_at > ?').bind(player.id, nowS - WRITTEN_DAY_S).first();
  if (Number(today?.n ?? 0) >= WRITTEN_BINDS_PER_DAY) return { error: 'written-binds' };
  const top = await db.prepare('SELECT MAX(id) AS id FROM written_books').first();
  if (Number(top?.id ?? 0) >= WRITTEN_ID_MAX) return { error: 'written-full' };
  const reg = rumourRegionOk(region) ? /** @type {number} */ (region) : -1;
  const r = await db.prepare('INSERT INTO written_books (player, char_id, author, title, pages, region, bound_at) VALUES (?, ?, ?, ?, ?, ?, ?)')
    .bind(player.id, character, name, title.text, JSON.stringify(pages), reg, nowS).run();
  const id = Number(r?.meta?.last_row_id ?? 0);
  if (!writtenIdOk(id)) return { error: 'server' };
  await db.prepare('DELETE FROM written_drafts WHERE player = ?').bind(player.id).run();
  await addRumour(db, { src: `book:${id}`, kind: 'book', player: player.id, charId: /** @type {string} */ (character), name, what: title.text, region: reg, at: nowS });
  return { ok: true, id, title: title.text, author: name };
}

/** @param {{ db: any }} ctx @param {any} player @param {any} env @param {{ id?: unknown }} body */
export async function readBook({ db }, player, env, { id } = {}) {
  if (!writtenIdOk(id)) return { error: 'written-gone' };
  const b = await db.prepare('SELECT id, player, author, title, pages, copies, hidden, bound_at FROM written_books WHERE id = ?').bind(id).first();
  if (!b) return { error: 'written-gone' };
  const staff = isStaff(player, env), mine = b.player === player.id;
  const face = { ok: true, id: Number(b.id), title: maskText(String(b.title)), author: maskText(String(b.author)), copies: Number(b.copies), at: Number(b.bound_at), mine, staff };
  if (Number(b.hidden) && !staff) return { ...face, hidden: true, pages: [] };
  return { ...face, hidden: !!Number(b.hidden), pages: pagesOfRow(b.pages).map((p) => maskText(p)) };
}

/** A blank journal becomes a copy of a book its holder carries. @param {{ db: any, nowS: number }} ctx @param {any} player @param {{ id?: unknown }} body */
export async function copyBook(ctx, player, { id } = {}) {
  if (!writtenIdOk(id)) return { error: 'written-gone' };
  if (await busy(ctx, player)) return { error: 'written-rate' };
  const b = await ctx.db.prepare('SELECT title, author, hidden FROM written_books WHERE id = ?').bind(id).first();
  if (!b || Number(b.hidden)) return { error: 'written-gone' };
  await ctx.db.prepare('UPDATE written_books SET copies = copies + 1 WHERE id = ?').bind(id).run();
  return { ok: true, id, title: maskText(String(b.title)), author: maskText(String(b.author)) };
}

/** @param {{ db: any }} ctx @param {any} player */
export async function myBooks({ db }, player) {
  const rows = await db.prepare('SELECT id, title, copies, hidden, bound_at FROM written_books WHERE player = ? ORDER BY id DESC LIMIT 50').bind(player.id).all();
  return { ok: true, books: (rows?.results ?? []).map((r) => ({ id: Number(r.id), title: String(r.title), copies: Number(r.copies), hidden: !!Number(r.hidden), at: Number(r.bound_at) })) };
}

/** @param {{ db: any }} ctx @param {any} player @param {any} env @param {{ id?: unknown, hidden?: unknown }} body */
export async function staffHideBook({ db }, player, env, { id, hidden } = {}) {
  if (!isStaff(player, env)) return { error: 'staff-only' };
  if (!writtenIdOk(id) || typeof hidden !== 'boolean') return { error: 'written-gone' };
  const r = await db.prepare('UPDATE written_books SET hidden = ? WHERE id = ?').bind(hidden ? 1 : 0, id).run();
  if (!r?.meta?.changes) return { error: 'written-gone' };
  if (hidden) await db.prepare("DELETE FROM rumours WHERE src = ?").bind(`book:${id}`).run();
  return { ok: true, id, hidden };
}

/** One report a reader a thing; a book or note is hidden once NOTE_REPORTS_HIDE credible readers report it.
 *  @param {{ db: any, nowS: number }} ctx @param {any} player @param {'book'|'note'} kind @param {unknown} id */
export async function reportWritten(ctx, player, kind, id) {
  const { db, nowS } = ctx;
  if (kind === 'book' ? !writtenIdOk(id) : !noteIdOk(id)) return { error: 'written-gone' };
  if (await busy(ctx, player)) return { error: 'written-rate' };
  const table = kind === 'book' ? 'written_books' : 'world_notes';
  const row = await db.prepare(`SELECT player FROM ${table} WHERE id = ?`).bind(id).first();
  if (!row) return { error: 'written-gone' };
  if (row.player === player.id) return { error: 'written-own' };
  await db.prepare('INSERT OR IGNORE INTO written_reports (kind, item, reporter, at) VALUES (?, ?, ?, ?)').bind(kind, id, player.id, nowS).run();
  await db.prepare(`UPDATE ${table} SET hidden = 1 WHERE id = ?1 AND hidden = 0
    AND (SELECT COUNT(*) FROM written_reports r JOIN players p ON p.id = r.reporter
      WHERE r.kind = ?5 AND r.item = ?1 AND COALESCE(p.muted_until, 0) <= ?2 AND p.created_at <= ?2 - ?4) >= ?3`)
    .bind(id, nowS, NOTE_REPORTS_HIDE, SPROUT_S, kind).run();
  return { ok: true };
}

// ---- Notes ----------------------------------------------------------------------------------------------------

// A note signed with another name (`as_name`) shows that name as signed; a keeper also reads the author as `by`.
const noteFace = (/** @type {any} */ n, /** @type {string} */ me, /** @type {boolean} */ staff) => {
  const as = n.as_name == null ? null : String(n.as_name);
  return {
    id: Number(n.id), pos: [Number(n.x), Number(n.y), Number(n.z)], text: maskText(String(n.text)),
    name: as != null ? maskText(as) : Number(n.signed) || staff ? maskText(String(n.name)) : null,
    signed: as != null || !!Number(n.signed), mine: n.player === me, at: Number(n.at),
    ...(as != null ? { npc: true } : {}),
    ...(staff ? { hidden: !!Number(n.hidden), by: maskText(String(n.name)) } : {}),
  };
};

/** @param {{ db: any, nowS: number }} ctx @param {any} player @param {any} env @param {{ room?: unknown }} body */
export async function notesHere({ db, nowS }, player, env, { room } = {}) {
  if (!noteRoomOk(room)) return { error: 'note-room' };
  const staff = noteKeeper(player, env, nowS);
  const rows = await db.prepare(`SELECT id, x, y, z, player, name, signed, as_name, text, hidden, at FROM world_notes
    WHERE room = ? AND expires_at > ? ${staff ? '' : 'AND (hidden = 0 OR player = ?)'} ORDER BY id DESC LIMIT ?`)
    .bind(...(staff ? [room, nowS, NOTE_PER_ROOM] : [room, nowS, player.id, NOTE_PER_ROOM])).all();
  return { ok: true, staff, notes: (rows?.results ?? []).map((n) => noteFace(n, player.id, staff)) };
}

/** `as`, from a storyteller alone, is the name the note is signed with instead of the author's (/npcnote).
 *  @param {{ db: any, nowS: number }} ctx @param {any} player @param {any} env
 *  @param {{ room?: unknown, pos?: unknown, text?: unknown, name?: unknown, signed?: unknown, as?: unknown }} body */
export async function leaveNote(ctx, player, env, { room, pos, text, name, signed, as } = {}) {
  const { db, nowS } = ctx;
  const shut = writer(player, nowS);
  if (shut) return shut;
  if (!noteRoomOk(room)) return { error: 'note-room' };
  const at = notePosOf(pos), words = noteTextOf(text), who = writtenAuthorOf(name);
  if (!at || !words || !who || typeof signed !== 'boolean') return { error: 'note-text' };
  const asName = as === undefined ? null : storySender(as);
  if (as !== undefined && !storytellerOf(player, env, nowS).on) return { error: 'note-as-teller' };
  if (as !== undefined && !asName) return { error: 'note-as-name' };
  const mine = await db.prepare('SELECT COUNT(*) AS n, MAX(at) AS last FROM world_notes WHERE player = ? AND expires_at > ?').bind(player.id, nowS).first();
  if (Number(mine?.last ?? 0) > nowS - NOTE_GAP_S) return { error: 'note-soon' };
  if (Number(mine?.n ?? 0) >= NOTE_PER_PLAYER) return { error: 'note-cap' };
  const here = await db.prepare('SELECT COUNT(*) AS n FROM world_notes WHERE room = ? AND expires_at > ?').bind(room, nowS).first();
  if (Number(here?.n ?? 0) >= NOTE_PER_ROOM) return { error: 'note-room-full' };
  const r = await db.prepare('INSERT INTO world_notes (room, x, y, z, player, name, signed, as_name, text, at, expires_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
    .bind(room, at[0], at[1], at[2], player.id, who, signed || asName ? 1 : 0, asName, words, nowS, nowS + NOTE_KEEP_S).run();
  return { ok: true, id: Number(r?.meta?.last_row_id ?? 0), expiresAt: nowS + NOTE_KEEP_S };
}

/** The author takes their note back; keepers (staff, Dungeon Masters) remove anyone's. @param {{ db: any, nowS: number }} ctx @param {any} player @param {any} env @param {{ id?: unknown }} body @param {boolean} asStaff */
export async function takeNote({ db, nowS }, player, env, { id } = {}, asStaff = false) {
  if (!noteIdOk(id)) return { error: 'written-gone' };
  if (asStaff && !noteKeeper(player, env, nowS)) return { error: 'staff-only' };
  const r = asStaff
    ? await db.prepare('DELETE FROM world_notes WHERE id = ?').bind(id).run()
    : await db.prepare('DELETE FROM world_notes WHERE id = ? AND player = ?').bind(id, player.id).run();
  if (!r?.meta?.changes) return { error: 'written-gone' };
  await db.prepare("DELETE FROM written_reports WHERE kind = 'note' AND item = ?").bind(id).run();
  return { ok: true, id };
}

/** Old notes go when the room is next read; this sweeps the rest (called with the rumour harvest). @param {any} db @param {number} nowS */
async function sweepNotes(db, nowS) {
  await db.prepare('DELETE FROM world_notes WHERE id IN (SELECT id FROM world_notes WHERE expires_at <= ? LIMIT 200)').bind(nowS).run();
  await db.prepare('DELETE FROM rumours WHERE id IN (SELECT id FROM rumours WHERE at <= ? LIMIT 200)').bind(nowS - RUMOUR_KEEP_S).run();
}

// ---- Rumours --------------------------------------------------------------------------------------------------

const clip = (/** @type {unknown} */ s, /** @type {number} */ n) => (s == null ? null : String(s).replace(/\s+/g, ' ').trim().slice(0, n) || null);

/** @param {any} db @param {{ src: string, kind: string, player?: string|null, charId?: string|null, name: unknown, other?: unknown, otherChar?: string|null, what?: unknown, region?: number, at: number }} r */
async function addRumour(db, r) {
  const name = clip(r.name, RUMOUR_NAME_MAX);
  if (!name) return;
  await db.prepare('INSERT OR IGNORE INTO rumours (src, kind, player, char_id, name, other, other_char, what, region, at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
    .bind(r.src, r.kind, r.player ?? null, r.charId ?? null, name, clip(r.other, RUMOUR_NAME_MAX), r.otherChar ?? null, clip(r.what, RUMOUR_WHAT_MAX),
      rumourRegionOk(r.region) ? r.region : -1, r.at).run();
}

const charName = 'SELECT name FROM realm_characters WHERE id = ';

/** Each source reads the deeds of the last RUMOUR_KEEP_S from its own table; a source whose table is missing is skipped. */
const SOURCES = [
  ['home', `SELECT map_id, building_key, player, char_id, owner_name, region, bought_at FROM homes WHERE bought_at > ? AND deed = 0 AND guild_id IS NULL`,
    (/** @type {any} */ x) => ({ src: `home:${x.map_id}:${x.building_key}:${x.bought_at}`, player: x.player, charId: x.char_id, name: x.owner_name, region: Number(x.region), at: Number(x.bought_at) })],
  ['festival', `SELECT f.id, f.player, f.host_name, f.town, f.starts_at, (SELECT c.id FROM realm_characters c WHERE c.player = f.player AND c.name = f.host_name LIMIT 1) AS char_id
    FROM player_festivals f WHERE f.starts_at > ?`,
    (/** @type {any} */ x) => ({ src: `festival:${x.id}`, player: x.player, charId: x.char_id, name: x.host_name, what: x.town, at: Number(x.starts_at) })],
  ['raid', `SELECT r.raid, r.account, r.char_id, r.at, (${charName}r.char_id) AS name FROM raid_cleanses r WHERE r.at > ?`,
    (/** @type {any} */ x) => ({ src: `raid:${x.raid}:${x.account}`, player: x.account, charId: x.char_id, name: x.name, region: contractRegionOfRaid(x.raid) ?? -1, at: Number(x.at) })],
  ['serpent', `SELECT s.day, s.account, s.char_id, s.at, (${charName}s.char_id) AS name FROM serpent_kills s WHERE s.at > ?`,
    (/** @type {any} */ x) => ({ src: `serpent:${x.day}:${x.account}`, player: x.account, charId: x.char_id, name: x.name, at: Number(x.at) })],
  ['duel', `SELECT d.winner, MAX(d.at) AS at, (SELECT c.id FROM realm_characters c WHERE c.player = d.winner ORDER BY c.updated_at DESC LIMIT 1) AS char_id,
    (SELECT c.name FROM realm_characters c WHERE c.player = d.winner ORDER BY c.updated_at DESC LIMIT 1) AS name
    FROM duel_results d WHERE d.at > ? GROUP BY d.winner, d.at / 86400`,
    (/** @type {any} */ x) => ({ src: `duel:${x.winner}:${Math.floor(Number(x.at) / 86400)}`, player: x.winner, charId: x.char_id, name: x.name, at: Number(x.at) })],
  ['wedding', `SELECT u.sid, u.a_player, u.a_char, u.b_char, u.wed_at, (${charName}u.a_char) AS name, (${charName}u.b_char) AS other
    FROM realm_unions u WHERE u.wed_at > ? AND u.ended_at IS NULL`,
    (/** @type {any} */ x) => ({ src: `wedding:${x.sid}`, player: x.a_player, charId: x.a_char, name: x.name, other: x.other, otherChar: x.b_char, at: Number(x.wed_at) })],
  ['charter', `SELECT ch.map_id, ch.region, ch.name AS what, ch.founded_at, g.name AS name FROM city_charters ch JOIN guilds g ON g.id = ch.founded_by WHERE ch.founded_at > ?`,
    (/** @type {any} */ x) => ({ src: `charter:${x.map_id}:${x.founded_at}`, name: x.name, what: x.what, region: Number(x.region), at: Number(x.founded_at) })],
];

/** Turns recent deeds into rumours, at most once each RUMOUR_HARVEST_GAP_S. @param {any} db @param {number} nowS */
export async function harvestRumours(db, nowS) {
  const mark = await db.prepare("SELECT v FROM written_marks WHERE k = 'harvest'").first();
  if (Number(mark?.v ?? 0) > nowS - RUMOUR_HARVEST_GAP_S) return 0;
  const claimed = await db.prepare(`INSERT INTO written_marks (k, v) VALUES ('harvest', ?1) ON CONFLICT(k) DO UPDATE SET v = ?1 WHERE v <= ?2`)
    .bind(nowS, nowS - RUMOUR_HARVEST_GAP_S).run();
  if (!claimed?.meta?.changes) return 0;
  let n = 0;
  for (const [kind, sql, row] of SOURCES) {
    try {
      const rows = await db.prepare(/** @type {string} */ (sql)).bind(nowS - RUMOUR_KEEP_S).all();
      for (const x of rows?.results ?? []) { const r = /** @type {Function} */ (row)(x); if (r.name) { await addRumour(db, { kind: /** @type {string} */ (kind), ...r }); n++; } }
    } catch (e) { console.warn(`[rumours] ${kind}:`, /** @type {any} */ (e)?.message ?? e); }
  }
  try { await sweepNotes(db, nowS); } catch { }
  return n;
}

/** @param {{ db: any, nowS: number }} ctx @param {any} player @param {{ region?: unknown, character?: unknown }} body */
export async function rumoursFor({ db, nowS }, player, { region, character } = {}) {
  if (!rumourRegionOk(region)) return { error: 'rumour-region' };
  await harvestRumours(db, nowS);
  const rows = await db.prepare(`SELECT kind, name, other, what, region, at FROM rumours
    WHERE at > ? AND (region = ? OR region = -1)
      AND (char_id IS NULL OR char_id NOT IN (SELECT char_id FROM rumour_optout))
      AND (other_char IS NULL OR other_char NOT IN (SELECT char_id FROM rumour_optout))
    ORDER BY at DESC LIMIT ?`).bind(nowS - RUMOUR_KEEP_S, region, RUMOUR_SERVE_MAX).all();
  const out = (rows?.results ?? []).map((r) => ({ kind: String(r.kind), name: maskText(String(r.name)), other: r.other == null ? null : maskText(String(r.other)),
    what: r.what == null ? null : maskText(String(r.what)), region: Number(r.region), at: Number(r.at) }));
  const opted = charOk(character) ? !!(await db.prepare('SELECT 1 AS one FROM rumour_optout WHERE char_id = ?').bind(character).first()) : false;
  return { ok: true, rumours: out, optedOut: opted };
}

/** @param {{ db: any, nowS: number }} ctx @param {any} player @param {{ character?: unknown, out?: unknown }} body */
export async function setRumourOptOut({ db, nowS }, player, { character, out } = {}) {
  if (!charOk(character) || typeof out !== 'boolean') return { error: 'rumour-character' };
  const owner = await db.prepare('SELECT player FROM realm_characters WHERE id = ?').bind(character).first();
  if (owner && owner.player !== player.id) return { error: 'rumour-character' };
  const held = await db.prepare('SELECT player FROM rumour_optout WHERE char_id = ?').bind(character).first();
  if (held && held.player !== player.id) return { error: 'rumour-character' };
  if (out) {
    await db.prepare('INSERT INTO rumour_optout (char_id, player, at) VALUES (?, ?, ?) ON CONFLICT(char_id) DO NOTHING').bind(character, player.id, nowS).run();
  } else {
    await db.prepare('DELETE FROM rumour_optout WHERE char_id = ? AND player = ?').bind(character, player.id).run();
  }
  return { ok: true, optedOut: out };
}
