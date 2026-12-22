// @ts-check
// BUNNYFALL (2026-12-22, the owner: "cant you make it available in the staff panel?"): THE REALM EVENTS, READ FOR STAFF. One
// route, /v1/staff/realm-events, answers where each realm-wide event stands: the Sentinel garrison's month and its outcome,
// the Great Cannon's shots, Hoper's Hold's donations by phase and Nareli's camp votes. A read only: it never begins the
// Sentinel month or writes its outcome (sentinel.js readEvent does that on a gift), so opening the page changes nothing.
import { SENTINEL_SEED, sentinelLeaning, sentinelPct, sentinelPhase } from '../../src/net/sentinelLaw.js';
import { CAMP_CHOICES, HOLD_PHASE, SUPPLY_TARGET, SUPPLY_TARGET_2, SUPPLY_TARGET_3 } from '../../src/net/hopersHold.js';
import { CANNON_NYX_BONUS } from '../../src/net/cannonLaw.js';

export const REALM_EVENT_STAFF_ROUTES = Object.freeze(['/v1/staff/realm-events']);

const TARGETS = Object.freeze(/** @type {Record<number, number>} */ ({ 1: SUPPLY_TARGET, 2: SUPPLY_TARGET_2, 3: SUPPLY_TARGET_3 }));
const rowsOf = (/** @type {any} */ r) => r?.results ?? [];

/** The Sentinel month as it stands, from its row (or null when it never began): the outcome a finished month's counts give
 *  is reported even before a gift writes it (`written` says which). */
export function sentinelView(/** @type {any} */ row, /** @type {number} */ nowS) {
  if (!row) return { started: false };
  const stay = Number(row.stay_pts) || 0, leave = Number(row.leave_pts) || 0, phase = sentinelPhase(nowS, Number(row.started_at));
  const outcome = row.outcome ?? (phase.over ? sentinelLeaning(stay, leave) : null);
  return {
    started: true, startedAt: Number(row.started_at), endsAt: phase.endsAt, over: phase.over, dark: phase.dark, daysLeft: phase.daysLeft,
    stay, leave, seed: SENTINEL_SEED, pct: sentinelPct(stay, leave), leaning: sentinelLeaning(stay, leave), outcome, written: row.outcome != null,
  };
}

/** @param {any} ctx @param {any} _env @param {string} path */
export async function staffRealmEvents(ctx, _env, path) {
  if (path !== '/v1/staff/realm-events') return { error: 'not-found' };
  const { db, nowS } = ctx;
  const first = async (/** @type {string} */ sql) => { try { return await db.prepare(sql).first(); } catch { return null; } };
  const all = async (/** @type {string} */ sql) => { try { return rowsOf(await db.prepare(sql).all()); } catch { return []; } };
  const [sent, donors, cannon, hold, votes] = await Promise.all([
    first('SELECT started_at, stay_pts, leave_pts, outcome FROM sentinel_event WHERE id = 1'),
    first('SELECT COUNT(*) AS n, COALESCE(SUM(sentinel_given), 0) AS pieces FROM players WHERE sentinel_given > 0'),
    first('SELECT round, fired_at, nyx_bonus FROM cannon WHERE id = 1'),
    all('SELECT phase, COALESCE(SUM(points), 0) AS points, COUNT(DISTINCT player) AS donors FROM hold_donations GROUP BY phase ORDER BY phase'),
    all('SELECT choice, COUNT(*) AS n FROM hold_votes GROUP BY choice'),
  ]);
  const round = Number(cannon?.round) || 1;
  const voted = new Map(votes.map((/** @type {any} */ v) => [String(v.choice), Number(v.n) || 0]));
  return {
    ok: true, now: nowS,
    sentinel: { ...sentinelView(sent, nowS), donors: Number(donors?.n) || 0, pieces: Number(donors?.pieces) || 0 },
    cannon: { round, shots: round - 1, lastFiredAt: Number(cannon?.fired_at) || 0, nyxBonus: Number(cannon?.nyx_bonus) || 0, bonusPerShot: CANNON_NYX_BONUS },
    hold: {
      phase: HOLD_PHASE,
      phases: hold.map((/** @type {any} */ r) => ({ phase: Number(r.phase), points: Number(r.points) || 0, donors: Number(r.donors) || 0, target: TARGETS[Number(r.phase)] ?? null })),
      votes: CAMP_CHOICES.map((c) => ({ id: c.id, name: c.name, n: voted.get(c.id) ?? 0 })),
    },
  };
}
