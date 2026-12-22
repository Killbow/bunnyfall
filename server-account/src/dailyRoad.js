// @ts-check
// The Daily Road on the account service: the day's three errands for an account, how far each has gone (read from the
// records the game already keeps), the day's one swap, and the pay, one Marks ledger line an errand and one for all three.

import {
  DAILY_ERRAND_PAY, DAILY_ALL_PAY, DAILY_SLOTS, dailyDayOf, dailyResetAt, dailySlotOk, dailyErrandRid, dailyAllRid, dailyErrandsFor, dailyCanReroll,
} from '../../src/net/dailyRoad/dailyRoadLaw.js';
import { MARKS_MAX } from '../../src/net/marksLaw.js';
import { accountKind } from './accounts.js';
import { marksOpenFor, balanceOf } from './marks.js';

export const DAILY_STATUS = Object.freeze({
  'daily-slot': 400, 'daily-not-done': 409, 'daily-paid': 409, 'daily-rerolled': 409, 'daily-one': 409,
  'marks-need-account': 403, 'marks-closed': 403,
});

const n = (/** @type {any} */ r) => Number(r?.results?.[0]?.n ?? 0) || 0;
const ledgerCount = (/** @type {string} */ kind) => (/** @type {any} */ db, /** @type {string} */ a, /** @type {number} */ day) => db
  .prepare(`SELECT COUNT(*) AS n FROM marks_ledger WHERE dst_kind = 'account' AND dst_id = ?1 AND kind = '${kind}' AND day = ?2`).bind(a, day);

/**
 * One statement an errand: how many times the account did it on the UTC day. Each reads a record another feature
 * writes, so the Daily Road adds no claim of its own.
 * @type {Record<string, (db: any, account: string, day: number) => any>}
 */
const PROGRESS = {
  duty: (db, a, day) => db.prepare('SELECT COUNT(*) AS n FROM duty_entries WHERE player = ?1 AND day = ?2').bind(a, day),
  shadow: (db, a, day) => db.prepare("SELECT COUNT(*) AS n FROM boss_claims WHERE player = ?1 AND boss LIKE 'shadow-hunter-%' AND at >= ?2 AND at < ?3")
    .bind(a, day * 86400, dailyResetAt(day)),
  engine: (db, a, day) => db.prepare('SELECT COUNT(*) AS n FROM engine_falls WHERE account = ?1 AND at >= ?2 AND at < ?3').bind(a, day * 86400, dailyResetAt(day)),
  craftWrit: ledgerCount('craft-writ'),
  gather: (db, a, day) => db.prepare('SELECT COUNT(*) AS n FROM node_harvests WHERE player = ?1 AND day = ?2').bind(a, day),
  motherlode: ledgerCount('motherlode'),
  bounty: (db, a, day) => db.prepare("SELECT COUNT(*) AS n FROM hunt_clears WHERE player = ?1 AND kind = 'board' AND day = ?2").bind(a, day),
  writ: ledgerCount('writ'),
};

/** The account's day as it stands. @param {{ db: any, nowS: number }} ctx @param {{ id: string, handle?: string|null }} player @param {any} env */
export async function dailyState({ db, nowS }, player, env) {
  const day = dailyDayOf(nowS);
  const rr = await db.prepare('SELECT slot FROM daily_road_rerolls WHERE account = ?1 AND day = ?2').bind(player.id, day).first();
  const rerolled = Number.isInteger(rr?.slot) ? Number(rr.slot) : null;
  const errands = dailyErrandsFor(day, player.id, rerolled);
  const rids = [...Array.from({ length: DAILY_SLOTS }, (_, s) => dailyErrandRid(day, s)), dailyAllRid(day)];
  const res = await db.batch([
    ...errands.map((e) => PROGRESS[e.key](db, player.id, day)),
    db.prepare(`SELECT rid FROM marks_ledger WHERE actor = ?1 AND rid IN (${rids.map((_, i) => `?${i + 2}`).join(', ')})`).bind(player.id, ...rids),
  ]);
  const paid = new Set((res[errands.length]?.results ?? []).map((/** @type {any} */ r) => String(r.rid)));
  const paidOpen = accountKind(player) === 'linked' && marksOpenFor(player, env);
  return {
    ok: true, day, resetsAt: dailyResetAt(day),
    errands: errands.map((e, i) => {
      const have = Math.min(e.need, n(res[i]));
      return { slot: e.slot, key: e.key, have, need: e.need, done: have >= e.need, paid: paid.has(dailyErrandRid(day, e.slot)), swap: rerolled === null && dailyCanReroll(e.slot) };
    }),
    rerolled, allPaid: paid.has(dailyAllRid(day)),
    pay: { errand: DAILY_ERRAND_PAY, all: DAILY_ALL_PAY },
    // Why the pay is held, if it is: a guest, or Argents switched off.
    held: accountKind(player) !== 'linked' ? 'marks-need-account' : paidOpen ? null : 'marks-closed',
  };
}

const INSERT_LINE = 'INSERT INTO marks_ledger (src_kind, src_id, dst_kind, dst_id, kind, amount, day, at, actor, who, rid)';

/** Pays a done errand, and the bonus once all three are paid. @param {{ db: any, nowS: number }} ctx @param {any} player @param {any} env @param {{ slot?: unknown }} body */
export async function dailyClaim(ctx, player, env, { slot } = {}) {
  if (!dailySlotOk(slot)) return { error: 'daily-slot' };
  if (accountKind(player) !== 'linked') return { error: 'marks-need-account' };
  if (!marksOpenFor(player, env)) return { error: 'marks-closed' };
  const { db, nowS } = ctx;
  const before = await dailyState(ctx, player, env);
  const e = before.errands.find((x) => x.slot === slot);
  if (!e) return { error: 'daily-slot' };
  if (e.paid) return { error: 'daily-paid' };
  if (!e.done) return { error: 'daily-not-done' };
  const day = before.day;
  const one = dailyErrandRid(day, /** @type {number} */ (slot)), all = dailyAllRid(day);
  const rids = Array.from({ length: DAILY_SLOTS }, (_, s) => dailyErrandRid(day, s));
  // Each line is one INSERT ... SELECT whose WHERE holds the balance cap and the line's own rid, so a retry or a race
  // pays nothing twice. The bonus runs after the errand's line in the same batch and counts the three lines.
  await db.batch([
    db.prepare(`${INSERT_LINE}
      SELECT 'mint', NULL, 'account', ?1, 'daily', ?2, ?3, ?4, ?1, NULL, ?5
      WHERE COALESCE((SELECT balance FROM marks WHERE account = ?1), 0) + ?2 <= ?6
        AND NOT EXISTS (SELECT 1 FROM marks_ledger WHERE actor = ?1 AND rid = ?5)`)
      .bind(player.id, DAILY_ERRAND_PAY, day, nowS, one, MARKS_MAX),
    db.prepare(`${INSERT_LINE}
      SELECT 'mint', NULL, 'account', ?1, 'daily', ?2, ?3, ?4, ?1, NULL, ?5
      WHERE COALESCE((SELECT balance FROM marks WHERE account = ?1), 0) + ?2 <= ?6
        AND NOT EXISTS (SELECT 1 FROM marks_ledger WHERE actor = ?1 AND rid = ?5)
        AND (SELECT COUNT(*) FROM marks_ledger WHERE actor = ?1 AND rid IN (?7, ?8, ?9)) = 3`)
      .bind(player.id, DAILY_ALL_PAY, day, nowS, all, MARKS_MAX, ...rids),
  ]);
  const after = await dailyState(ctx, player, env);
  const got = after.errands.find((x) => x.slot === slot)?.paid === true;
  return {
    ok: true, paid: got ? DAILY_ERRAND_PAY : 0, bonus: !before.allPaid && after.allPaid ? DAILY_ALL_PAY : 0,
    balance: await balanceOf(db, player.id), state: after, ...(got ? {} : { why: 'full' }),
  };
}

/** Swaps one unpaid errand for the next in its bin, once a day. @param {{ db: any, nowS: number }} ctx @param {any} player @param {any} env @param {{ slot?: unknown }} body */
export async function dailyReroll(ctx, player, env, { slot } = {}) {
  if (!dailySlotOk(slot)) return { error: 'daily-slot' };
  if (!dailyCanReroll(/** @type {number} */ (slot))) return { error: 'daily-one' };
  const before = await dailyState(ctx, player, env);
  if (before.rerolled !== null) return { error: 'daily-rerolled' };
  if (before.errands.find((x) => x.slot === slot)?.paid) return { error: 'daily-paid' };
  const r = await ctx.db.prepare('INSERT OR IGNORE INTO daily_road_rerolls (account, day, slot, at) VALUES (?1, ?2, ?3, ?4)')
    .bind(player.id, before.day, slot, ctx.nowS).run();
  if (!(Number(r?.meta?.changes ?? 0) > 0)) return { error: 'daily-rerolled' };
  return { ok: true, state: await dailyState(ctx, player, env) };
}
