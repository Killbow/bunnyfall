// @ts-check
// BUNNYFALL CHALK: words chalked on walls and floors. The law is src/net/chalkLaw.js, the routes routes/chalkRoutes.js,
// the table migration 0277. Keepers (staff, the /dm roles) see hidden marks and rub out anyone's.
import { accountKind, isMuted } from './accounts.js';
import { canModerate, SPROUT_S } from './titles.js';
import { staffOf } from './staffCommands.js';
import { storytellerOf } from './storyteller.js';
import { maskText, textCaught } from '../../src/net/nameFilter.js';
import { writtenAuthorOf } from '../../src/net/writtenLaw.js';
import {
  CHALK_KEEP_S, CHALK_PER_PLAYER, CHALK_GAP_S, CHALK_READ_MAX, CHALK_REPORTS_HIDE,
  chalkRoomOk, chalkPosOf, chalkIdOk, chalkTextOf, chalkNormalOf, chalkTurnOf, chalkColourOk, chalkSizeOk,
} from '../../src/net/chalkLaw.js';

const keeper = (/** @type {any} */ p, /** @type {any} */ env, /** @type {number} */ nowS) => canModerate(p, env) || staffOf(p, env).staff || !!storytellerOf(p, env, nowS).role;
const writer = (/** @type {any} */ p, /** @type {number} */ nowS) => (accountKind(p) !== 'linked' ? { error: 'homes-need-account' } : isMuted(p, nowS) ? { error: 'muted' } : null);

const face = (/** @type {any} */ c, /** @type {string} */ me, /** @type {boolean} */ staff) => ({
  id: Number(c.id), pos: [Number(c.x), Number(c.y), Number(c.z)], n: [Number(c.nx), Number(c.ny), Number(c.nz)], turn: Number(c.turn),
  colour: Number(c.colour), size: Number(c.size), text: maskText(String(c.text)), name: maskText(String(c.name)), mine: c.player === me, at: Number(c.at),
  ...(staff ? { hidden: !!Number(c.hidden) } : {}),
});

/** The marks of the rooms asked, nearest the reader first. @param {{ db: any, nowS: number }} ctx @param {any} player @param {any} env
 *  @param {{ rooms?: unknown, pos?: unknown }} body */
export async function chalkHere({ db, nowS }, player, env, { rooms, pos } = {}) {
  const list = Array.isArray(rooms) ? rooms : [];
  if (!list.length || list.length > 4 || !list.every(chalkRoomOk)) return { error: 'chalk-room' };
  const at = chalkPosOf(pos) ?? [0, 0, 0];
  const staff = keeper(player, env, nowS);
  const marks = list.map(() => '?').join(', ');
  const rows = await db.prepare(`SELECT id, x, y, z, nx, ny, nz, turn, colour, size, player, name, text, hidden, at FROM chalk_marks
    WHERE room IN (${marks}) AND expires_at > ? ${staff ? '' : 'AND (hidden = 0 OR player = ?)'}
    ORDER BY (x - ?) * (x - ?) + (y - ?) * (y - ?) + (z - ?) * (z - ?) LIMIT ?`)
    .bind(...list, nowS, ...(staff ? [] : [player.id]), at[0], at[0], at[1], at[1], at[2], at[2], CHALK_READ_MAX).all();
  return { ok: true, staff, marks: (rows?.results ?? []).map((c) => face(c, player.id, staff)) };
}

/** @param {{ db: any, nowS: number }} ctx @param {any} player
 *  @param {{ room?: unknown, pos?: unknown, n?: unknown, turn?: unknown, colour?: unknown, size?: unknown, text?: unknown, name?: unknown }} body */
export async function chalkWrite({ db, nowS }, player, { room, pos, n, turn, colour, size, text, name } = {}) {
  const shut = writer(player, nowS);
  if (shut) return shut;
  if (!chalkRoomOk(room)) return { error: 'chalk-room' };
  const at = chalkPosOf(pos), normal = chalkNormalOf(n), tn = chalkTurnOf(turn ?? 0), words = chalkTextOf(text), who = writtenAuthorOf(name);
  if (!at || !normal || tn == null || !chalkColourOk(colour) || !chalkSizeOk(size)) return { error: 'chalk-spot' };
  if (!words) return { error: 'chalk-text' };
  if (!who) return { error: 'chalk-name' };
  if (textCaught(words)) return { error: 'chalk-filtered' };
  const mine = await db.prepare('SELECT COUNT(*) AS n, MAX(at) AS last FROM chalk_marks WHERE player = ? AND expires_at > ?').bind(player.id, nowS).first();
  if (Number(mine?.last ?? 0) > nowS - CHALK_GAP_S) return { error: 'chalk-soon' };
  const over = Number(mine?.n ?? 0) - CHALK_PER_PLAYER + 1;
  const steps = [];
  if (over > 0) {
    steps.push(db.prepare('DELETE FROM chalk_marks WHERE id IN (SELECT id FROM chalk_marks WHERE player = ? AND expires_at > ? ORDER BY at, id LIMIT ?)').bind(player.id, nowS, over));
  }
  steps.push(db.prepare(`INSERT INTO chalk_marks (room, x, y, z, nx, ny, nz, turn, colour, size, player, name, text, at, expires_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
    .bind(room, at[0], at[1], at[2], normal[0], normal[1], normal[2], tn, colour, size, player.id, who, words, nowS, nowS + CHALK_KEEP_S));
  steps.push(db.prepare('DELETE FROM chalk_marks WHERE id IN (SELECT id FROM chalk_marks WHERE expires_at <= ? LIMIT 100)').bind(nowS));
  const res = await db.batch(steps);
  const r = res[over > 0 ? 1 : 0];
  return { ok: true, id: Number(r?.meta?.last_row_id ?? 0), rubbed: over > 0 ? over : 0, expiresAt: nowS + CHALK_KEEP_S };
}

/** The writer rubs out their own mark; keepers rub out anyone's. @param {{ db: any, nowS: number }} ctx @param {any} player @param {any} env @param {{ id?: unknown }} body */
export async function chalkRub({ db, nowS }, player, env, { id } = {}) {
  if (!chalkIdOk(id)) return { error: 'chalk-gone' };
  const r = keeper(player, env, nowS)
    ? await db.prepare('DELETE FROM chalk_marks WHERE id = ?').bind(id).run()
    : await db.prepare('DELETE FROM chalk_marks WHERE id = ? AND player = ?').bind(id, player.id).run();
  if (!r?.meta?.changes) {
    const row = await db.prepare('SELECT player FROM chalk_marks WHERE id = ?').bind(id).first();
    return { error: row ? 'chalk-not-yours' : 'chalk-gone' };
  }
  await db.prepare('DELETE FROM chalk_reports WHERE chalk = ?').bind(id).run();
  return { ok: true, id };
}

/** One report a reader a mark; a mark is hidden once CHALK_REPORTS_HIDE credible readers report it.
 *  @param {{ db: any, nowS: number }} ctx @param {any} player @param {{ id?: unknown }} body */
export async function chalkReport({ db, nowS }, player, { id } = {}) {
  if (!chalkIdOk(id)) return { error: 'chalk-gone' };
  const row = await db.prepare('SELECT player FROM chalk_marks WHERE id = ?').bind(id).first();
  if (!row) return { error: 'chalk-gone' };
  if (row.player === player.id) return { error: 'written-own' };
  await db.prepare('INSERT OR IGNORE INTO chalk_reports (chalk, reporter, at) VALUES (?, ?, ?)').bind(id, player.id, nowS).run();
  await db.prepare(`UPDATE chalk_marks SET hidden = 1 WHERE id = ?1 AND hidden = 0
    AND (SELECT COUNT(*) FROM chalk_reports r JOIN players p ON p.id = r.reporter
      WHERE r.chalk = ?1 AND COALESCE(p.muted_until, 0) <= ?2 AND p.created_at <= ?2 - ?4) >= ?3`)
    .bind(id, nowS, CHALK_REPORTS_HIDE, SPROUT_S).run();
  return { ok: true };
}
