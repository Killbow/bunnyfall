// @ts-check
// BUNNYFALL (quest files): shared moments (migration 0258, world_moments; the law is src/quests/momentLaw.js). A quest
// sets a moment for the whole world, e.g. `wayrest.ferry-closed`; the first set stands, and a later one is told which
// value stands and when. Every player reads the list. Staff list and clear them (routes/momentRoutes.js and staff.js).
import { momentKeyOk, momentValueOf, MOMENT_QUEST_MAX } from '../../src/quests/momentLaw.js';
import { momentDeclared } from '../../src/quests/momentKeys.js';

export const MOMENT_LIST_MAX = 2000;
export const MOMENT_STAFF_ROUTES = Object.freeze(['/v1/staff/moments', '/v1/staff/moments/clear']);

const face = (/** @type {any} */ r) => ({ key: String(r.key), value: r.value == null ? null : String(r.value), at: Number(r.at) });
const charOf = (/** @type {unknown} */ c) => (typeof c === 'string' && c && c.length <= 64 ? c : null);

/**
 * Sets a moment unless one stands. INSERT OR IGNORE is one statement, so of two sets at the same moment one row stands
 * and the other is told it was already set. A player sets only the keys the quest files declare (momentKeys.js).
 * @param {{ db: any, nowS: number }} ctx @param {any} player @param {any} body @param {{ staff?: boolean }} [who]
 */
export async function setMoment({ db, nowS }, player, body, { staff = false } = {}) {
  const b = body ?? {};
  const value = momentValueOf(b.value);
  if (!momentKeyOk(b.key) || value === undefined || typeof (b.quest ?? '') !== 'string') return { error: 'body' };
  if (!staff && !momentDeclared(b.key)) return { error: 'moment-undeclared' };
  const quest = String(b.quest ?? '').slice(0, MOMENT_QUEST_MAX);
  const res = await db.prepare('INSERT OR IGNORE INTO world_moments (key, value, quest, char_id, player, at) VALUES (?1, ?2, ?3, ?4, ?5, ?6)')
    .bind(b.key, value, quest, charOf(b.character), player?.id ?? null, nowS).run();
  if (res?.meta?.changes) return { set: true };
  const row = await db.prepare('SELECT key, value, at FROM world_moments WHERE key = ?1').bind(b.key).first();
  // Cleared between the two statements: say set, which a quest reads the same as a set of its own.
  if (!row) return { set: true };
  const was = face(row);
  return { set: false, already: { value: was.value, at: was.at } };
}

/** Every moment, newest first. @param {{ db: any }} ctx */
export async function listMoments({ db }) {
  const rows = await db.prepare('SELECT key, value, at FROM world_moments ORDER BY at DESC LIMIT ?1').bind(MOMENT_LIST_MAX).all();
  return { moments: (rows?.results ?? []).map(face) };
}

/** The staff desk: the list with who set each, and a clear. */
export async function staffMoments(/** @type {any} */ ctx, /** @type {any} */ _env, /** @type {string} */ path, /** @type {any} */ body, /** @type {any} */ _who, /** @type {any} */ audit) {
  const { db } = ctx;
  if (path === '/v1/staff/moments') {
    const rows = await db.prepare(`SELECT m.key, m.value, m.quest, m.char_id, m.player, m.at, p.handle, p.guest_name
      FROM world_moments m LEFT JOIN players p ON p.id = m.player ORDER BY m.at DESC LIMIT ?1`).bind(MOMENT_LIST_MAX).all();
    return { moments: (rows?.results ?? []).map((/** @type {any} */ r) => ({ ...face(r), quest: String(r.quest ?? ''), player: r.player ?? null, by: r.handle ?? r.guest_name ?? null })) };
  }
  if (path === '/v1/staff/moments/clear') {
    if (!momentKeyOk(body?.key)) return { error: 'body' };
    const row = await db.prepare('SELECT key, value FROM world_moments WHERE key = ?1').bind(body.key).first();
    if (!row) return { error: 'no-moment' };
    await db.batch([
      audit('moment-clear', null, { key: body.key, value: row.value ?? null }),
      db.prepare('DELETE FROM world_moments WHERE key = ?1').bind(body.key),
    ]);
    return { ok: true, key: body.key };
  }
  return { error: 'not-found' };
}
