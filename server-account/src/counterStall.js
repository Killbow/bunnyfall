// @ts-check
// Merchant's Counter, Phase C (docs/archive/superpowers/specs/2026-12-03-merchant-counter-phase-c-design.md): the market stall.
// A character rents a stall at a town's Wagon Yard (a ten-minute hold, nothing paid), sets it down outdoors in that town
// and pays the town band's fee from the purse, renews it, reprices its listings and packs it up. Its stock is ordinary
// trader listings with the stall as vendor (vendor_map = the town, vendor_id = the stall), so the settle path returns
// what is unsold when the stall's end passes. Paying acts work as the League clerk's (counterClerk.js): the purse is
// debited inside the record's preparation, and the record, the stall and the counter_spends receipt land in one batch
// keyed by the request id. Placement is camp-shaped (camps.js): pixel plus a spot in the camp frame, spaced apart.
import { counterRuns } from '../../src/net/counterLaw.js';
import {
  STALL_HOLD_S, STALL_RENT_S, stallFeeOf, stallSpotOf, stallTooNear, stallRenewRefusal, stallOf, stallBestShop, stallDrawOf, stallMarketDay,
} from '../../src/net/counterStallLaw.js';
import { standRefusal, stallSpotOfRow as spotOfRow, STALL_STANDS_SQL } from './vendorStands.js';
import { campPixelOk } from '../../src/net/campLaw.js';
import { MARKET_ID_RE, MARKET_WORTH_MAX, priceOk, listingFee } from '../../src/net/marketLaw.js';
import { payFromSave } from '../../src/net/realmGoldLaw.js';
import { displayName } from './accounts.js';
import {
  prepareRealmRecord, realmActFirst, realmAtOf, recordMovedOf, mustChange, dropObjects, dropIfUnnamed, realmSaveTextOf, REALM_ID_RE,
} from './realm.js';

const OPS = ['near', 'read', 'rent', 'place', 'renew', 'pack', 'reprice'];
// Answered with the switch off: what is already standing still shows, and an owner still sees their own.
const OPEN_OPS = ['near', 'read'];
const NEAR_MAX = 60;
const TXN_RE = /^[A-Za-z0-9_-]{8,80}$/;
const SPEND_SQL = `INSERT INTO counter_spends (player, txn, char_id, what, item, map_id, building_key, gold, result, at)
  VALUES (?, ?, ?, 'stall', ?, ?, NULL, ?, ?, ?)`;
const LIVE_SQL = "SELECT * FROM counter_stalls WHERE player = ?1 AND state IN ('held', 'up')";
const STANDING_SQL = "SELECT * FROM counter_stalls WHERE player = ?1 AND state = 'up' AND until > ?2";
// An open listing the stall shows: renewing and packing move them all to the stall's new end.
const STOCK_END_SQL = "UPDATE market_listings SET expires_at = ?1 WHERE vendor_map = ?2 AND vendor_id = ?3 AND state = 'open'";

const parse = (/** @type {any} */ text) => { try { return JSON.parse(text); } catch { return null; } };
const hexId = (/** @type {(b: Uint8Array) => void} */ rand) => { const b = new Uint8Array(8); rand(b); return [...b].map((x) => x.toString(16).padStart(2, '0')).join(''); };
const mapOk = (/** @type {unknown} */ m) => Number.isSafeInteger(m) && /** @type {number} */ (m) > 0 && /** @type {number} */ (m) <= 0xffffffff;
const regionOk = (/** @type {unknown} */ r) => Number.isSafeInteger(r) && /** @type {number} */ (r) >= 0;
/** A stall row as the client sees it; `mine` is the account's. @param {any} r @param {string} me */
const viewOf = (r, me) => stallOf({ ...spotOfRow(r), id: r.id, map: r.map_id, region: r.region, owner: r.owner_name, mine: r.player === me, yaw: r.yaw, until: r.until });

/** The receipt of a request already landed, with the record's position as it is now. @param {any} db @param {string} me @param {string} txn */
async function receiptOf(db, me, txn) {
  return db.prepare(`SELECT s.char_id, s.what, s.item, s.result, c.seq, c.lease FROM counter_spends s JOIN realm_characters c ON c.id = s.char_id AND c.player = s.player
    WHERE s.player = ? AND s.txn = ?`).bind(me, txn).first();
}
const replayOf = (/** @type {any} */ row) => { const result = parse(row.result); return { ...result, realm: { seq: row.seq }, replayed: true }; };

/** @param {any} ctx @param {any} player who.player @param {any} body @param {any} _env */
export async function counterStallAct(ctx, player, body, _env) {
  const { db } = ctx;
  const me = player?.id;
  const op = body?.op;
  if (typeof me !== 'string' || !OPS.includes(op)) return { error: 'stall-bad' };
  if (!OPEN_OPS.includes(op) && !(ctx.runs ?? counterRuns)()) return { error: 'counter-off' };
  if (op === 'near') return stallsNear(ctx, me, body);
  const { character } = body;
  if (typeof character !== 'string' || !REALM_ID_RE.test(character)) return { error: 'stall-bad' };
  if (op === 'read') return readStall(ctx, me, character);
  if (op === 'pack') return packStall(ctx, me, character);
  if (op === 'rent') return rentStall(ctx, player, character, body);
  if (op === 'reprice') return repriceStall(ctx, me, character, body);

  // place and renew pay. A request already landed answers from its receipt before the record's position is checked, as
  // a lost answer's resend carries the position it was first sent with.
  if (typeof body.txn !== 'string' || !TXN_RE.test(body.txn)) return { error: 'stall-bad' };
  const spot = op === 'place' ? stallSpotOf(body.spot) : null;
  const renewFee = op === 'renew' ? stallFeeOf(body.band) : null;
  if (op === 'place' ? !spot : renewFee == null) return { error: 'stall-bad' };
  const landed = await receiptOf(db, me, body.txn);
  if (landed) {
    if (landed.char_id !== character || landed.what !== 'stall' || landed.item !== op) return { error: 'stall-bad' };
    const at = realmAtOf(body.realm);
    if (at && landed.lease !== at.lease) return { error: 'lease' };
    return replayOf(landed);
  }
  const side = await realmActFirst(db, me, character, body.realm);
  if (side.error) return side;
  if (!side.at) return { error: 'realm-needed' };
  return op === 'place'
    ? placeStall(ctx, me, character, side.at, body.txn, /** @type {{ px: number, py: number, at: number[], yaw: number }} */ (spot))
    : renewStall(ctx, me, character, side.at, body.txn, body.band, /** @type {number} */ (renewFee));
}

/** Standing stalls within a pixel of (px, py). @param {any} ctx @param {string} me @param {any} body */
async function stallsNear({ db, nowS }, me, { px, py }) {
  if (!campPixelOk(px, py)) return { error: 'stall-bad' };
  const { results = [] } = await db.prepare(`SELECT * FROM counter_stalls WHERE state = 'up' AND px BETWEEN ?1 AND ?2 AND py BETWEEN ?3 AND ?4
    AND until > ?5 ORDER BY placed_at, id LIMIT ?6`).bind(px - 1, px + 1, py - 1, py + 1, nowS, NEAR_MAX).all();
  return { ok: true, stalls: results.map((/** @type {any} */ r) => viewOf(r, me)).filter(Boolean) };
}

/** The character's live stall: standing, or held at a yard; and how many listings it shows. @param {any} ctx @param {string} me @param {string} character */
async function readStall({ db, nowS }, me, character) {
  const row = await db.prepare(`${LIVE_SQL} AND char_id = ?2 AND until > ?3`).bind(me, character, nowS).first();
  const stall = row?.state === 'up' ? viewOf(row, me) : null;
  const held = row?.state === 'held' ? { map: row.map_id, until: row.until } : null;
  const stock = stall ? Number((await db.prepare("SELECT COUNT(*) AS n FROM market_listings WHERE vendor_map = ? AND vendor_id = ? AND state = 'open'")
    .bind(row.map_id, row.id).first())?.n) || 0 : 0;
  return { ok: true, stall, held, stock };
}

/** A ten-minute hold at the town's yard; nothing is paid until the stall is set down. @param {any} ctx @param {any} player @param {string} character @param {any} body */
async function rentStall(ctx, player, character, body) {
  const { db, nowS, rand } = ctx;
  const me = player.id;
  const { map, region, band } = body;
  if (!mapOk(map) || !regionOk(region) || stallFeeOf(band) == null) return { error: 'stall-bad' };
  const side = await realmActFirst(db, me, character, body.realm);
  if (side.error) return side;
  if (!side.at) return { error: 'realm-needed' };
  // A lapsed hold or rental no longer counts as the account's one stall. Its listings already end at its until.
  await db.prepare("UPDATE counter_stalls SET state = 'down' WHERE player = ?1 AND state IN ('held', 'up') AND until <= ?2").bind(me, nowS).run();
  /** @param {any} live */
  const again = (live) => (live.state === 'held' && live.char_id === character && live.map_id === map
    ? { ok: true, held: { map, until: live.until }, repeat: true } : { error: 'stall-have' });
  const live = await db.prepare(LIVE_SQL).bind(me).first();
  if (live) return again(live);
  const until = nowS + STALL_HOLD_S;
  // The unique (player) index over held and standing rows keeps one stall when two characters or tabs rent at once.
  const r = await db.prepare(`INSERT OR IGNORE INTO counter_stalls (id, player, char_id, owner_name, map_id, region, band, state, rented_at, until)
    VALUES (?, ?, ?, ?, ?, ?, ?, 'held', ?, ?)`).bind(`cstall-${hexId(rand)}`, me, character, (displayName(player) ?? '').slice(0, 40), map, region, band, nowS, until).run();
  if (r.meta.changes === 1) return { ok: true, held: { map, until } };
  const won = await db.prepare(LIVE_SQL).bind(me).first();
  if (won) return again(won);
  throw new Error('counter_stalls insert ignored with no live row');
}

/**
 * Pays a stall act from the purse once the checkpointed save stands within reach of `stand`, in one batch with `writes`
 * and the receipt. `lost` names the refusal when the batch fails on its guard.
 * @param {any} ctx @param {string} me @param {string} character @param {{ id: string, lease: string, seq: number }} at @param {string} txn
 * @param {{ gold: number, region: number, item: string, map: number, stand: { px: number, py: number, at: number[] }, writes: any[], answer: any, lost: () => Promise<string | null> }} buy
 */
async function payStall(ctx, me, character, at, txn, buy) {
  const { db, bucket, nowS } = ctx;
  const prep = await prepareRealmRecord(ctx, me, at, (record) => standRefusal(record, buy.stand) ?? (payFromSave(record, buy.gold, buy.region) ? null : 'realm-gold'), { outbound: true });
  if ('error' in prep) return prep;
  const answer = { ok: true, gold: buy.gold, ...buy.answer, realm: { seq: prep.seq } };
  try {
    await db.batch([
      ...prep.steps,
      ...buy.writes,
      db.prepare(SPEND_SQL).bind(me, txn, character, buy.item, buy.map, buy.gold, JSON.stringify(answer), nowS),
    ]);
  } catch (error) {
    await dropIfUnnamed(db, bucket, me, at.id, prep.key);
    // D1 can commit a batch and lose its answer: the receipt says it landed.
    const landed = await receiptOf(db, me, txn);
    if (landed) return replayOf(landed);
    const moved = await recordMovedOf(db, me, at);
    if (moved) return moved;
    const why = await buy.lost();
    if (why) return { error: why };
    throw error;
  }
  await dropObjects(bucket, [prep.prev]);
  return answer;
}

/** Sets the character's held stall down at `spot` for three hours, for the band's fee. */
async function placeStall(/** @type {any} */ ctx, /** @type {string} */ me, /** @type {string} */ character, /** @type {{ id: string, lease: string, seq: number }} */ at, /** @type {string} */ txn, /** @type {{ px: number, py: number, at: number[], yaw: number }} */ spot) {
  const { db, nowS } = ctx;
  const heldSql = "SELECT * FROM counter_stalls WHERE player = ?1 AND char_id = ?2 AND state = 'held' AND until > ?3";
  const row = await db.prepare(heldSql).bind(me, character, nowS).first();
  if (!row) return { error: 'stall-unrented' };
  const fee = stallFeeOf(row.band);
  if (fee == null) return { error: 'stall-bad' };
  const { results: others = [] } = await db.prepare(`SELECT px, py, x, y, z FROM counter_stalls WHERE state = 'up' AND until > ?5
    AND px BETWEEN ?1 AND ?2 AND py BETWEEN ?3 AND ?4`).bind(spot.px - 1, spot.px + 1, spot.py - 1, spot.py + 1, nowS).all();
  if (stallTooNear(spot, others.map(spotOfRow))) return { error: 'stall-too-near' };
  const until = nowS + STALL_RENT_S;
  const yaw = Math.round(spot.yaw * 1000) / 1000;
  const [x, y, z] = spot.at;
  return payStall(ctx, me, character, at, txn, {
    gold: fee, region: row.region, item: 'place', map: row.map_id, stand: spot,
    writes: [
      db.prepare(`UPDATE counter_stalls SET state = 'up', px = ?1, py = ?2, x = ?3, y = ?4, z = ?5, yaw = ?6, placed_at = ?7, until = ?8
        WHERE id = ?9 AND state = 'held' AND until > ?7`).bind(spot.px, spot.py, x, y, z, yaw, nowS, until, row.id),
      mustChange(db),
    ],
    answer: { stall: viewOf({ ...row, px: spot.px, py: spot.py, x, y, z, yaw, until }, me) },
    lost: async () => ((await db.prepare(heldSql).bind(me, character, nowS).first()) ? null : 'stall-unrented'),
  });
}

/** Three more hours from the stall's end, at the band's fee on the day; its stock ends with it. */
async function renewStall(/** @type {any} */ ctx, /** @type {string} */ me, /** @type {string} */ character, /** @type {{ id: string, lease: string, seq: number }} */ at, /** @type {string} */ txn, /** @type {string} */ band, /** @type {number} */ fee) {
  const { db, nowS } = ctx;
  const row = await db.prepare(STANDING_SQL).bind(me, nowS).first();
  if (!row) return { error: 'stall-gone' };
  if (row.char_id !== character) return { error: 'stall-not-yours' };
  const refused = stallRenewRefusal(row.until, nowS);
  if (refused) return { error: refused };
  const until = row.until + STALL_RENT_S;
  return payStall(ctx, me, character, at, txn, {
    gold: fee, region: row.region, item: 'renew', map: row.map_id, stand: spotOfRow(row),
    // The guard on the old end lets one of two renewals sent at once land; the clock, read as the batch is built, keeps a
    // stall that lapsed since it was read from being bought back.
    writes: [
      db.prepare("UPDATE counter_stalls SET until = ?1, band = ?2 WHERE id = ?3 AND state = 'up' AND until = ?4 AND until > ?5").bind(until, band, row.id, row.until, ctx.nowS),
      mustChange(db),
      db.prepare(STOCK_END_SQL).bind(until, row.map_id, row.id),
    ],
    answer: { stall: viewOf({ ...row, until }, me) },
    lost: async () => {
      const now = await db.prepare(STANDING_SQL).bind(me, ctx.nowS).first();
      return now?.id === row.id ? stallRenewRefusal(now.until, ctx.nowS) : 'stall-gone';
    },
  });
}

/** Ends the character's stall now (a hold is given back). Not position-gated: the stock only goes to a bank claim. */
async function packStall(/** @type {any} */ ctx, /** @type {string} */ me, /** @type {string} */ character) {
  const { db, nowS } = ctx;
  const row = await db.prepare(`${LIVE_SQL} AND until > ?2`).bind(me, nowS).first();
  if (!row) return { error: 'stall-gone' };
  if (row.char_id !== character) return { error: 'stall-not-yours' };
  try {
    await db.batch([
      db.prepare("UPDATE counter_stalls SET state = 'down', until = ?1 WHERE id = ?2 AND state IN ('held', 'up') AND until > ?1").bind(nowS, row.id),
      mustChange(db),
      db.prepare(STOCK_END_SQL).bind(nowS, row.map_id, row.id),
    ]);
  } catch (error) {
    if (!(await db.prepare(`${LIVE_SQL} AND id = ?2 AND until > ?3`).bind(me, row.id, nowS).first())) return { error: 'stall-gone' };
    throw error;
  }
  return { ok: true, packed: row.id };
}

/** A new price on one of the stall's own open listings, standing at the stall. */
async function repriceStall(/** @type {any} */ ctx, /** @type {string} */ me, /** @type {string} */ character, /** @type {any} */ body) {
  const { db, bucket, nowS } = ctx;
  const { listing, price } = body;
  if (typeof listing !== 'string' || !MARKET_ID_RE.test(listing) || !priceOk(price)) return { error: 'stall-bad' };
  const side = await realmActFirst(db, me, character, body.realm);
  if (side.error) return side;
  if (!side.at) return { error: 'realm-needed' };
  const row = await db.prepare(STANDING_SQL).bind(me, nowS).first();
  if (!row) return { error: 'stall-gone' };
  if (row.char_id !== character) return { error: 'stall-not-yours' };
  const ownSql = `SELECT own, bought FROM market_listings WHERE id = ?1 AND state = 'open' AND seller = ?2 AND char_id = ?3 AND vendor_map = ?4 AND vendor_id = ?5`;
  const l = await db.prepare(ownSql).bind(listing, me, character, row.map_id, row.id).first();
  if (!l) return { error: 'stall-not-yours' };
  // A stack is worth its count times its price (listing a stall's stock counts it the same way).
  if (((Number(l.own) || 0) + (Number(l.bought) || 0) || 1) * price > MARKET_WORTH_MAX) return { error: 'stall-bad' };
  const char = await db.prepare('SELECT obj FROM realm_characters WHERE id = ? AND player = ?').bind(character, me).first();
  const save = parse(await realmSaveTextOf(await bucket?.get(char?.obj)));
  const refused = standRefusal(save, spotOfRow(row));
  if (refused) return { error: refused };
  const fee = listingFee(price);
  const r = await db.prepare(`UPDATE market_listings SET price = ?6, fee = ?7 WHERE id = ?1 AND state = 'open' AND seller = ?2 AND char_id = ?3
    AND vendor_map = ?4 AND vendor_id = ?5`).bind(listing, me, character, row.map_id, row.id, price, fee).run();
  // Sold or taken back since it was read.
  if (r.meta.changes !== 1) return { error: 'stall-not-yours' };
  return { ok: true, listing, price, fee };
}

// The account's houses a shift may count as its shop, with their experience: decor.js OWNS for a home of one's own (the
// owner's, no guild's, and the deed holder's when it has one), as counterShiftAct opens a home shop.
const HOUSES_SQL = `SELECT h.map_id AS map, h.building_key AS building, COALESCE(c.xp, 0) AS xp FROM homes h
  LEFT JOIN counter_shops c ON c.map_id = h.map_id AND c.building_key = h.building_key
  WHERE h.player = ?1 AND h.guild_id IS NULL AND (h.deed = 0 OR h.char_id = ?2)`;
const STALL_ROW_SQL = `SELECT * FROM counter_stalls s WHERE ${STALL_STANDS_SQL}`;

/**
 * What a shift opened at the stall `vend` runs on: the stall's region, the account's best home shop as its house (null
 * for none: a plain shop) and the place's crowd. Refuses unless the stall stands, is this character's, and the
 * checkpointed `save` stands at it.
 * @param {any} db @param {string} me @param {string} character @param {{ map: number, id: string }} vend @param {any} save @param {number} nowS
 * @returns {Promise<{ error: string } | { region: number, house: { map: number, building: number } | null, customers: number,
 *   draw: { clientele: 0, sign: false, budget: number, noble: number } }>}
 */
export async function counterStallShop(db, me, character, vend, save, nowS) {
  const row = await db.prepare(STALL_ROW_SQL).bind(vend.map, vend.id, nowS).first();
  if (!row) return { error: 'counter-place' };
  if (row.player !== me || row.char_id !== character) return { error: 'counter-not-yours' };
  if (standRefusal(save, spotOfRow(row))) return { error: 'counter-place' };
  const { results = [] } = await db.prepare(HOUSES_SQL).bind(me, character).all();
  const best = stallBestShop(results.map((/** @type {any} */ h) => ({ map: Number(h.map), building: Number(h.building), xp: Number(h.xp) || 0 })));
  const { customers, budget, noble } = stallDrawOf(row.band, stallMarketDay(vend.map, nowS));
  return {
    region: Number(row.region), house: best ? { map: best.map, building: best.building } : null, customers,
    draw: { clientele: 0, sign: false, budget, noble },
  };
}

/** A paying act at the stall `vend`: the stall still stands and the checkpointed save stands at it, else 'counter-place'.
 * @param {any} db @param {{ map: number, id: string }} vend @param {any} save @param {number} nowS @returns {Promise<null | 'counter-place'>} */
export async function counterStallAway(db, vend, save, nowS) {
  const row = await db.prepare(STALL_ROW_SQL).bind(vend.map, vend.id, nowS).first();
  return row && !standRefusal(save, spotOfRow(row)) ? null : 'counter-place';
}
