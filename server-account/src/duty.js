// @ts-check
// BUNNYFALL: the Duty Finder on the account service (src/net/duty/dutyLaw.js, migration 0272). A party queues for a
// duty; each read of the state runs the matchmaker (dutyMatch), which forms runs from waiting tickets; a member enters
// a run, and that entry is the day's count, eight a character. The run's number is its dungeon room, so the relay
// needs nothing new. Card: tools/codex/cards/duty-finder.md.
import {
  DUTY_DAILY_RUNS, DUTY_QUEUE_S, DUTY_READY_S, DUTY_RUN_LIFE_S, DUTY_RUN_MAX, dutyKeyOk, dutyDay, dutyRunsLeft, dutyRunOk,
  dutyMembers, dutyMatch,
} from '../../src/net/duty/dutyLaw.js';
import { SEAT_WHERE } from './progress.js';

export const DUTY_STATUS = Object.freeze({ 'duty-key': 400, 'duty-members': 400, 'duty-spent': 409, 'duty-run': 404, 'duty-not-yours': 403, 'duty-old': 410 });
const RUN_TRIES = 6;

/** A JSON member list's test for one account: ids are [A-Za-z0-9_-], so the quoted id cannot match by accident. */
const holds = (/** @type {string} */ col) => `instr(${col}, '"' || ?1 || '"') > 0`;
const listOf = (/** @type {unknown} */ s) => { try { const v = JSON.parse(String(s)); return Array.isArray(v) ? v.filter((x) => typeof x === 'string') : []; } catch { return []; } };

/** The character a player's runs count against: the seated realm character, else the account itself. @param {any} db @param {string} id */
async function charOf(db, id) {
  const row = await db.prepare(`SELECT id FROM realm_characters WHERE ${SEAT_WHERE}`).bind(id).first();
  return row?.id ? String(row.id) : `a:${id}`;
}

/** @param {any} db @param {string} id @param {string} charId @param {number} day */
async function usedOn(db, id, charId, day) {
  const row = await db.prepare('SELECT COUNT(*) AS n FROM duty_entries WHERE player = ?1 AND char_id = ?2 AND day = ?3').bind(id, charId, day).first();
  return Number(row?.n ?? 0) || 0;
}

/** A random run number (tried a few times until one is free). The context's own `rand` fills bytes, so it is not used. */
const runNumber = () => 1 + (crypto.getRandomValues(new Uint32Array(1))[0] % DUTY_RUN_MAX);

/**
 * The matchmaker: drops stale tickets, then forms runs from the waiting ones. A group whose tickets another read
 * placed first is given back, so two reads at once never put a ticket in two runs.
 * @param {{ db: any, nowS: number, pick?: () => number }} ctx
 */
export async function dutyMatchmake({ db, nowS, pick = runNumber }) {
  await db.batch([
    db.prepare('DELETE FROM duty_queue WHERE run IS NOT NULL OR at < ?1').bind(nowS - DUTY_QUEUE_S),
    db.prepare('DELETE FROM duty_runs WHERE at < ?1').bind(nowS - 2 * DUTY_RUN_LIFE_S),
  ]);
  const rows = (await db.prepare('SELECT leader, duty, members, size, fill, at FROM duty_queue WHERE run IS NULL').all())?.results ?? [];
  const byId = new Map(rows.map((r) => [String(r.leader), r]));
  const formed = [];
  for (const group of dutyMatch(rows.map((r) => ({ id: String(r.leader), duty: String(r.duty), size: Number(r.size), fill: Number(r.fill) === 1, at: Number(r.at) })))) {
    const tickets = group.map((id) => byId.get(id));
    const members = tickets.flatMap((t) => listOf(t.members));
    let run = 0;
    for (let k = 0; k < RUN_TRIES && !run; k++) {
      const n = pick();
      const r = await db.prepare('INSERT OR IGNORE INTO duty_runs (id, duty, members, at) VALUES (?1, ?2, ?3, ?4)').bind(n, tickets[0].duty, JSON.stringify(members), nowS).run();
      if (Number(r?.meta?.changes ?? 0) > 0) run = n;
    }
    if (!run) continue;
    const marks = group.map((_, i) => `?${i + 2}`).join(', ');
    const placed = await db.prepare(`UPDATE duty_queue SET run = ?1 WHERE run IS NULL AND leader IN (${marks})`).bind(run, ...group).run();
    if (Number(placed?.meta?.changes ?? 0) !== group.length) {
      await db.batch([
        db.prepare('UPDATE duty_queue SET run = NULL WHERE run = ?1').bind(run),
        db.prepare('DELETE FROM duty_runs WHERE id = ?1').bind(run),
      ]);
      continue;
    }
    formed.push(run);
  }
  return formed;
}

/**
 * What the Duty Finder shows a player: the day's runs, their waiting ticket, and the newest run they belong to.
 * @param {{ db: any, nowS: number }} ctx @param {{ id: string }} player
 */
export async function dutyState(ctx, player) {
  const { db, nowS } = ctx;
  await dutyMatchmake({ db, nowS });
  const charId = await charOf(db, player.id), day = dutyDay(nowS), used = await usedOn(db, player.id, charId, day);
  const t = await db.prepare(`SELECT leader, duty, members, fill, at FROM duty_queue WHERE run IS NULL AND ${holds('members')} ORDER BY at DESC LIMIT 1`).bind(player.id).first();
  // A run not yet entered comes first (a new match over the one just left), then the newest.
  const r = await db.prepare(`SELECT r.id, r.duty, r.members, r.at, e.run IS NOT NULL AS entered FROM duty_runs r
    LEFT JOIN duty_entries e ON e.run = r.id AND e.player = ?1 WHERE r.at >= ?2 AND ${holds('r.members')} ORDER BY entered, r.at DESC LIMIT 1`).bind(player.id, nowS - DUTY_RUN_LIFE_S).first();
  const entered = !!r && Number(r.entered) === 1;
  const waiting = (await db.prepare('SELECT duty, SUM(size) AS n FROM duty_queue WHERE run IS NULL GROUP BY duty').all())?.results ?? [];
  return {
    day, used, left: dutyRunsLeft(used), max: DUTY_DAILY_RUNS,
    ticket: t ? { duty: String(t.duty), members: listOf(t.members), leader: String(t.leader), fill: Number(t.fill) === 1, at: Number(t.at) } : null,
    run: r ? { id: Number(r.id), duty: String(r.duty), members: listOf(r.members), at: Number(r.at), entered, offered: !entered && Number(r.at) >= nowS - DUTY_READY_S } : null,
    waiting: Object.fromEntries(waiting.map((w) => [String(w.duty), Number(w.n) || 0])),
  };
}

/**
 * Queues the caller's party for a duty: the caller leads; any ticket holding one of the members is dropped first.
 * @param {{ db: any, nowS: number }} ctx @param {{ id: string }} player
 * @param {{ duty?: unknown, members?: unknown, fill?: unknown }} body
 */
export async function dutyQueue(ctx, player, { duty, members, fill } = {}) {
  const { db, nowS } = ctx;
  if (!dutyKeyOk(duty)) return { error: 'duty-key' };
  const list = dutyMembers(members ?? [player.id], player.id);
  if (!list) return { error: 'duty-members' };
  const charId = await charOf(db, player.id);
  if (await usedOn(db, player.id, charId, dutyDay(nowS)) >= DUTY_DAILY_RUNS) return { error: 'duty-spent' };
  await db.batch([
    ...list.map((m) => db.prepare(`DELETE FROM duty_queue WHERE run IS NULL AND ${holds('members')}`).bind(m)),
    db.prepare('INSERT OR REPLACE INTO duty_queue (leader, duty, members, size, fill, at, run) VALUES (?1, ?2, ?3, ?4, ?5, ?6, NULL)')
      .bind(player.id, duty, JSON.stringify(list), list.length, fill === false ? 0 : 1, nowS),
  ]);
  return dutyState(ctx, player);
}

/** Takes the caller's waiting ticket out of the queue (a member's leave drops the party's ticket). @param {any} ctx @param {{ id: string }} player */
export async function dutyLeave(ctx, player) {
  await ctx.db.prepare(`DELETE FROM duty_queue WHERE run IS NULL AND ${holds('members')}`).bind(player.id).run();
  return dutyState(ctx, player);
}

/** The caller's ticket stops waiting for others and goes as it stands. @param {any} ctx @param {{ id: string }} player */
export async function dutyGo(ctx, player) {
  await ctx.db.prepare(`UPDATE duty_queue SET fill = 0 WHERE run IS NULL AND ${holds('members')}`).bind(player.id).run();
  return dutyState(ctx, player);
}

/**
 * Enters a run the caller belongs to. The first entry counts one of the day's runs; entering again costs nothing.
 * @param {{ db: any, nowS: number }} ctx @param {{ id: string }} player @param {{ run?: unknown }} body
 */
export async function dutyEnter({ db, nowS }, player, { run } = {}) {
  if (!dutyRunOk(run)) return { error: 'duty-run' };
  const r = await db.prepare('SELECT id, duty, members, at FROM duty_runs WHERE id = ?1').bind(run).first();
  if (!r) return { error: 'duty-run' };
  const members = listOf(r.members);
  if (!members.includes(player.id)) return { error: 'duty-not-yours' };
  if (Number(r.at) < nowS - DUTY_RUN_LIFE_S) return { error: 'duty-old' };
  const charId = await charOf(db, player.id), day = dutyDay(nowS);
  const had = await db.prepare('SELECT 1 AS y FROM duty_entries WHERE run = ?1 AND player = ?2').bind(run, player.id).first();
  let counted = false;
  if (!had) {
    const w = await db.prepare(
      `INSERT OR IGNORE INTO duty_entries (run, player, char_id, day, at)
       SELECT ?1, ?2, ?3, ?4, ?5 WHERE (SELECT COUNT(*) FROM duty_entries WHERE player = ?2 AND char_id = ?3 AND day = ?4) < ?6`,
    ).bind(run, player.id, charId, day, nowS, DUTY_DAILY_RUNS).run();
    if (!(Number(w?.meta?.changes ?? 0) > 0)) return { error: 'duty-spent' };
    counted = true;
  }
  const used = await usedOn(db, player.id, charId, day);
  return { run: Number(r.id), duty: String(r.duty), members, at: Number(r.at), counted, used, left: dutyRunsLeft(used) };
}
