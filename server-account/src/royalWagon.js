// @ts-check
// ROYAL WAGON (2026-12-02): an account's Royal Wagon tiers, the tier sale and the homing star's stamp.
// A tier is sold in one D1 batch: the save's new record (its gold paid, at the record's seq), the tier moved from
// `from` to `from + 1` and the account's cinders spent, each guarded and each checked by mustChange, so a stale tier,
// a moved record or a balance spent elsewhere leaves all three as they were.
import { accountKind, overRate } from './accounts.js';
import { prepareRealmRecord, realmActFirst, recordMovedOf, mustChange, dropObjects, dropIfUnnamed, REALM_ID_RE } from './realm.js';
import { engineCindersOf } from './engineFall.js';
import { payFromSave } from '../../src/net/realmGoldLaw.js';
import { ROYAL_TRACKS, nextTierCost, validTiers, homingCooldownMs, royalRuns } from '../../src/net/royalWagon/royalWagonLaw.js';

// Tier sales an account may try in an hour (the per-account key pattern of homeOwners.js and homeTransfer.js).
const ROYAL_BUYS_MAX = 30, ROYAL_BUYS_WINDOW_S = 3600;

const int = (v) => (Number.isSafeInteger(Number(v)) ? Number(v) : 0);

/** @param {any} db @param {string} playerId */
async function wagonRowOf(db, playerId) {
  const row = await db.prepare('SELECT speed, security, homing, homing_at FROM royal_wagon WHERE account = ?1').bind(playerId).first();
  return { tiers: validTiers({ speed: int(row?.speed), security: int(row?.security), homing: int(row?.homing) }), homingAt: int(row?.homing_at) };
}

/** A guest has no row, so it reads zeros. @param {{ db: any }} ctx @param {string} playerId */
export async function royalOf({ db }, playerId) {
  const [{ tiers, homingAt }, { cinders, hearts }] = await Promise.all([wagonRowOf(db, playerId), engineCindersOf({ db }, playerId)]);
  return { tiers, cinders, hearts, homingAt };
}

/** @param {{ cinders: number, hearts: number }} bal @param {{ cinders: number, hearts: number }} cost */
const shortOf = (bal, cost) => (bal.cinders < cost.cinders ? 'short-cinders' : bal.hearts < cost.hearts ? 'short-hearts' : null);

/** The content switch (src/mods/contentOff.js royalWagon); a test passes its own `runs`. @param {{ runs?: () => boolean }} ctx */
const runsFor = (ctx) => (ctx.runs ?? royalRuns)();

/**
 * @param {{ db: any, nowS: number, bucket?: any, rand?: any, runs?: () => boolean }} ctx @param {any} player
 * @param {{ track?: unknown, from?: unknown, character?: unknown, realm?: unknown }} body
 */
export async function buyRoyalTier(ctx, player, body = {}) {
  if (!runsFor(ctx)) return { ok: false, why: 'off' };
  const { track, from, character, realm = null } = body ?? {};
  const { db, bucket, nowS } = ctx;
  if (accountKind(player) !== 'linked') return { ok: false, why: 'guest' };
  if (typeof track !== 'string' || !ROYAL_TRACKS.includes(track) || !Number.isInteger(from)) return { error: 'bad-royal' };
  const fromTier = /** @type {number} */ (from);
  if (typeof character !== 'string' || !REALM_ID_RE.test(character)) return { error: 'realm-only' };
  const side = await realmActFirst(db, player.id, character, realm);
  if (side.error) return side;
  const at = /** @type {{ id: string, lease: string, seq: number }} */ (side.at);
  if (await overRate({ db, nowS }, `royal:${player.id}`, ROYAL_BUYS_MAX, ROYAL_BUYS_WINDOW_S)) return { error: 'royal-rate' };
  const { tiers } = await wagonRowOf(db, player.id);
  if (tiers[/** @type {'speed'} */ (track)] !== fromTier) return { ok: false, why: 'stale' };
  const cost = nextTierCost(track, fromTier);
  if (!cost) return { ok: false, why: 'max' };
  // Named before the save is touched, so the refusal says what is short; the batch's guards hold if it changes after.
  const short = shortOf(await engineCindersOf({ db }, player.id), cost);
  if (short) return { ok: false, why: short };
  const prep = await prepareRealmRecord(ctx, player.id, at, (save) => (payFromSave(save, cost.gold) ? null : 'short-gold'));
  if (prep.error) return prep.error === 'short-gold' ? { ok: false, why: 'short-gold' } : prep;
  // `track` is one of ROYAL_TRACKS, so it names a column.
  try {
    await db.batch([
      ...prep.steps,
      db.prepare('INSERT OR IGNORE INTO royal_wagon (account) VALUES (?1)').bind(player.id),
      db.prepare(`UPDATE royal_wagon SET ${track} = ?2 + 1 WHERE account = ?1 AND ${track} = ?2`).bind(player.id, fromTier),
      mustChange(db),
      db.prepare('UPDATE engine_cinders SET cinders = cinders - ?2, hearts = hearts - ?3 WHERE account = ?1 AND cinders >= ?2 AND hearts >= ?3')
        .bind(player.id, cost.cinders, cost.hearts),
      mustChange(db),
    ]);
  } catch {
    await dropIfUnnamed(db, bucket, player.id, at.id, prep.key);
    const moved = await recordMovedOf(db, player.id, at);
    if (moved) return moved;
    const now = await royalOf(ctx, player.id);
    if (now.tiers[/** @type {'speed'} */ (track)] !== fromTier) return { ok: false, why: 'stale' };
    const short = shortOf(now, cost);
    // The tier and the balances are as read: a D1 fault, which the realm's act retries (REALM_ACT_TRANSIENT).
    return short ? { ok: false, why: short } : { error: 'server' };
  }
  await dropObjects(bucket, [prep.prev]);
  const now = await royalOf(ctx, player.id);
  return { ok: true, tiers: now.tiers, cinders: now.cinders, hearts: now.hearts, realm: { seq: prep.seq } };
}

/** The stamp lands only while the account's tier is the one read and its last use is a cooldown past.
 * @param {{ db: any, nowS: number, runs?: () => boolean }} ctx @param {any} player */
export async function useHoming(ctx, player) {
  if (!runsFor(ctx)) return { ok: false, why: 'off', readyAt: null };
  const { db, nowS } = ctx;
  if (accountKind(player) !== 'linked') return { ok: false, why: 'guest', readyAt: null };
  const { tiers, homingAt } = await wagonRowOf(db, player.id);
  const cooldownMs = homingCooldownMs(tiers.homing);
  if (!tiers.homing || cooldownMs == null) return { ok: false, why: 'no-tier', readyAt: null };
  const cooldownS = cooldownMs / 1000;
  if (homingAt > 0 && nowS < homingAt + cooldownS) return { ok: false, why: 'cooldown', readyAt: homingAt + cooldownS };
  const stamped = await db.prepare(`UPDATE royal_wagon SET homing_at = ?2
      WHERE account = ?1 AND homing = ?3 AND (homing_at = 0 OR homing_at + ?4 <= ?2) RETURNING homing_at`)
    .bind(player.id, nowS, tiers.homing, cooldownS).first();
  if (stamped) return { ok: true, at: nowS, readyAt: nowS + cooldownS };
  // Another use or a new tier landed in between: answer from what the row holds now.
  const now = await wagonRowOf(db, player.id);
  const nowCd = homingCooldownMs(now.tiers.homing);
  if (!now.tiers.homing || nowCd == null) return { ok: false, why: 'no-tier', readyAt: null };
  return { ok: false, why: 'cooldown', readyAt: now.homingAt + nowCd / 1000 };
}
