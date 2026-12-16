// @ts-check
// Clue documents (RP8; the rule is src/net/clueLaw.js, the tables migration 0271). A clue is read through this route
// only, which reads the asker's own right in the same query: the author, a holder, a named participant, or anyone after
// the reveal. A clue's id is random, and knowing it gives nothing. Player books (written.js readBook) are unchanged.
import { accountKind, displayName, isMuted, overRate } from './accounts.js';
import { maskText } from '../../src/net/nameFilter.js';
import { HANDLE_RE } from '../../src/net/handleShape.js';
import {
  CLUE_TITLE_MAX, CLUE_BODY_MAX, CLUE_PEOPLE_MAX, CLUE_WRITTEN_MAX, CLUE_WRITES_MAX, CLUE_WRITES_WINDOW_S, CLUE_ID_RE,
  clueText, clueReadAs, clueGiveAs,
} from '../../src/net/clueLaw.js';

export const CLUE_ROUTES = Object.freeze(['/v1/clue/write', '/v1/clue/read', '/v1/clue/give', '/v1/clue/cast', '/v1/clue/reveal', '/v1/clue/mine']);
export const CLUE_STATUS = Object.freeze({ 'no-clue': 404, 'clue-not-yours': 403, 'clue-full': 409, 'clue-rate': 429, muted: 403, 'clue-no-player': 404, 'clue-needs-account': 403 });

const mintClueId = (/** @type {(a: Uint8Array) => any} */ rand) => { const b = new Uint8Array(12); rand(b); return `c${[...b].map((x) => x.toString(16).padStart(2, '0')).join('')}`; };

/** The clue with its people, as the law reads it, or null. */
async function clueAt(/** @type {any} */ db, /** @type {unknown} */ id) {
  if (typeof id !== 'string' || !CLUE_ID_RE.test(id)) return null;
  const row = await db.prepare('SELECT * FROM clue_documents WHERE id = ?1').bind(id).first();
  if (!row) return null;
  const { results = [] } = await db.prepare('SELECT player, kind FROM clue_access WHERE clue_id = ?1').bind(id).all();
  return { row, law: { author: row.author, revealedAt: row.revealed_at == null ? null : Number(row.revealed_at),
    holders: results.filter((/** @type {any} */ r) => r.kind === 'holder').map((/** @type {any} */ r) => r.player),
    participants: results.filter((/** @type {any} */ r) => r.kind === 'participant').map((/** @type {any} */ r) => r.player) } };
}
const linked = (/** @type {any} */ player) => accountKind(player) === 'linked';
async function accountNamed(/** @type {any} */ db, /** @type {unknown} */ raw) {
  const n = typeof raw === 'string' ? raw.trim() : '';
  if (!HANDLE_RE.test(n)) return null;
  const row = await db.prepare('SELECT id, handle FROM players WHERE handle_lc = ?1').bind(n.toLowerCase()).first();
  return row?.handle ? row : null;
}

/** Writes a clue; only its author can read it until it is handed over, cast or revealed. */
export async function writeClue(ctx, player, b = {}) {
  const { db, nowS, rand } = ctx;
  if (!linked(player)) return { error: 'clue-needs-account' };
  if (isMuted(player, nowS)) return { error: 'muted' };
  const title = clueText(b.title, CLUE_TITLE_MAX), body = clueText(b.body, CLUE_BODY_MAX, { lines: true });
  if (!title || !body) return { error: 'bad-clue' };
  if (await overRate(ctx, `clue:${player.id}`, CLUE_WRITES_MAX, CLUE_WRITES_WINDOW_S)) return { error: 'clue-rate' };
  const id = mintClueId(rand);
  const r = await db.prepare(`INSERT INTO clue_documents (id, author, title, body, at) SELECT ?1, ?2, ?3, ?4, ?5
    WHERE (SELECT COUNT(*) FROM clue_documents WHERE author = ?2) < ?6`).bind(id, player.id, title, body, nowS, CLUE_WRITTEN_MAX).run();
  return r?.meta?.changes ? { ok: true, id } : { error: 'clue-full' };
}

/** Reads a clue the asker has a right to; anyone else is told there is no such clue, whether or not it exists. */
export async function readClue({ db, nowS }, player, b = {}) {
  const c = await clueAt(db, b.id);
  const as = c ? clueReadAs(c.law, player?.id, nowS) : null;
  if (!c || !as) return { error: 'no-clue' };
  const author = await db.prepare('SELECT handle, guest_name FROM players WHERE id = ?1').bind(c.row.author).first();
  return { ok: true, clue: { id: c.row.id, title: maskText(String(c.row.title)), body: maskText(String(c.row.body)), author: displayName(author ?? {}),
    as, revealed: c.law.revealedAt != null && c.law.revealedAt <= nowS } };
}

/** The author hands the clue to a player; a holder passes it on and no longer holds it. */
export async function giveClue({ db, nowS }, player, b = {}) {
  if (!linked(player)) return { error: 'clue-needs-account' };
  const c = await clueAt(db, b.id);
  const as = c ? clueGiveAs(c.law, player.id) : null;
  if (!c || !as) return { error: c && clueReadAs(c.law, player.id, nowS) ? 'clue-not-yours' : 'no-clue' };
  const to = await accountNamed(db, b.to);
  if (!to || to.id === player.id) return { error: 'clue-no-player' };
  if (!c.law.holders.includes(to.id) && c.law.holders.length >= CLUE_PEOPLE_MAX) return { error: 'clue-full' };
  await db.batch([
    ...(as === 'holder' ? [db.prepare("DELETE FROM clue_access WHERE clue_id = ?1 AND player = ?2 AND kind = 'holder'").bind(c.row.id, player.id)] : []),
    db.prepare("INSERT OR IGNORE INTO clue_access (clue_id, player, kind, granted_at) VALUES (?1, ?2, 'holder', ?3)").bind(c.row.id, to.id, nowS),
  ]);
  return { ok: true, to: to.handle };
}

/** The author names (on) or removes (off) a participant of the scene the clue belongs to. */
export async function castClue({ db, nowS }, player, b = {}) {
  const c = await clueAt(db, b.id);
  if (!c || c.row.author !== player?.id) return { error: c && clueReadAs(c.law, player?.id, nowS) ? 'clue-not-yours' : 'no-clue' };
  const to = await accountNamed(db, b.to);
  if (!to || to.id === player.id) return { error: 'clue-no-player' };
  if (b.on === false) {
    await db.prepare("DELETE FROM clue_access WHERE clue_id = ?1 AND player = ?2 AND kind = 'participant'").bind(c.row.id, to.id).run();
    return { ok: true, to: to.handle, on: false };
  }
  if (!c.law.participants.includes(to.id) && c.law.participants.length >= CLUE_PEOPLE_MAX) return { error: 'clue-full' };
  await db.prepare("INSERT OR IGNORE INTO clue_access (clue_id, player, kind, granted_at) VALUES (?1, ?2, 'participant', ?3)").bind(c.row.id, to.id, nowS).run();
  return { ok: true, to: to.handle, on: true };
}

/** The author reveals the clue: from then on anyone with its id may read it. */
export async function revealClue({ db, nowS }, player, b = {}) {
  const c = await clueAt(db, b.id);
  if (!c || c.row.author !== player?.id) return { error: c && clueReadAs(c.law, player?.id, nowS) ? 'clue-not-yours' : 'no-clue' };
  await db.prepare('UPDATE clue_documents SET revealed_at = COALESCE(revealed_at, ?2) WHERE id = ?1 AND author = ?3').bind(c.row.id, nowS, player.id).run();
  return { ok: true };
}

/** Titles of the clues the asker wrote, holds or takes part in. */
export async function myClues({ db }, player) {
  if (!linked(player)) return { error: 'clue-needs-account' };
  const { results = [] } = await db.prepare(`SELECT d.id, d.title, d.revealed_at, CASE WHEN d.author = ?1 THEN 'author' ELSE MIN(a.kind) END AS as_
    FROM clue_documents d LEFT JOIN clue_access a ON a.clue_id = d.id AND a.player = ?1
    WHERE d.author = ?1 OR a.player = ?1 GROUP BY d.id ORDER BY d.at DESC LIMIT 100`).bind(player.id).all();
  return { ok: true, clues: results.map((/** @type {any} */ r) => ({ id: r.id, title: maskText(String(r.title)), as: r.as_, revealed: r.revealed_at != null })) };
}
