// @ts-check
// Merchant's Counter, Phase B (docs/archive/superpowers/specs/2026-12-03-merchant-counter-phase-b-design.md): the League clerk
// sells a house's shop upgrades and the account's flex pieces to Merchants' League members, from the buying character's
// purse. Each purchase pays the way rent.js rentRoom does (the purse is debited inside the record preparation, and the
// record, the upgrade or unlock and the receipt land in one batch); its receipt in counter_spends is keyed by the request
// id, so a request sent twice answers from the receipt and never pays twice. No refunds.
import { counterSkills, counterTitlesFor, counterRuns } from '../../src/net/counterLaw.js';
import {
  counterLevelOf, counterNextLevel, counterUpgradeOf, counterUpgradeRefusal, counterFlexOf, counterFlexRefusal, COUNTER_FLEX,
} from '../../src/net/counterShopLaw.js';
import { payFromSave } from '../../src/net/realmGoldLaw.js';
import { homeMapIdOk, homeBuildingKeyOk } from '../../src/net/homeLaw.js';
import {
  prepareRealmRecord, realmActFirst, realmAtOf, recordMovedOf, mustChange, dropObjects, dropIfUnnamed, realmSaveTextOf, REALM_ID_RE,
} from './realm.js';

const TXN_RE = /^[A-Za-z0-9_-]{8,80}$/;
const parse = (/** @type {any} */ text) => { try { return JSON.parse(text); } catch { return null; } };
// A house the character owns: its main owner or a co-owner, on this account; never a guild's hall.
const OWNED_BY = (/** @type {string} */ h) => `${h}.player = ?1 AND ${h}.guild_id IS NULL AND (${h}.char_id = ?2 OR EXISTS (SELECT 1 FROM home_owners o
  WHERE o.map_id = ${h}.map_id AND o.building_key = ${h}.building_key AND o.char_id = ?2 AND o.player = ?1))`;
const HOUSES_SQL = `SELECT h.map_id, h.building_key, h.region, h.title, s.xp, s.upgrades FROM homes h
  LEFT JOIN counter_shops s ON s.map_id = h.map_id AND s.building_key = h.building_key WHERE ${OWNED_BY('h')}`;
// The upgrade lands only on a house the buyer still owns that does not have it yet; a house that never ran a shop gets its row.
const UPGRADE_SQL = `INSERT INTO counter_shops (map_id, building_key, upgrades)
  SELECT ?3, ?4, ?5 WHERE EXISTS (SELECT 1 FROM homes h WHERE h.map_id = ?3 AND h.building_key = ?4 AND ${OWNED_BY('h')})
  ON CONFLICT (map_id, building_key) DO UPDATE SET upgrades = TRIM(counter_shops.upgrades || ' ' || excluded.upgrades)
  WHERE ' ' || counter_shops.upgrades || ' ' NOT LIKE '% ' || excluded.upgrades || ' %'`;
const SPEND_SQL = `INSERT INTO counter_spends (player, txn, char_id, what, item, map_id, building_key, gold, result, at)
  VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`;

/** @param {any} row HOUSES_SQL's */
function houseOf(row) {
  const xp = Number(row.xp) || 0;
  return {
    map: Number(row.map_id), building: Number(row.building_key), ...(row.title ? { name: String(row.title) } : {}),
    level: counterLevelOf(xp), xp, next: counterNextLevel(xp), upgrades: String(row.upgrades ?? '').split(' ').filter(Boolean),
  };
}
/** The account's flex pieces, in the clerk's order. @param {any} db @param {string} me */
async function flexOf(db, me) {
  const { results = [] } = await db.prepare('SELECT piece FROM counter_unlocks WHERE player = ?').bind(me).all();
  const have = new Set(results.map((/** @type {any} */ r) => r.piece));
  return COUNTER_FLEX.filter((f) => have.has(f.id)).map((f) => f.id);
}
/** The receipt of a request already landed, answered with the record's position as it is now. @param {any} db @param {string} me @param {string} txn */
async function receiptOf(db, me, txn) {
  return db.prepare(`SELECT s.char_id, s.result, c.seq, c.lease FROM counter_spends s JOIN realm_characters c ON c.id = s.char_id AND c.player = s.player
    WHERE s.player = ? AND s.txn = ?`).bind(me, txn).first();
}
const replayOf = (/** @type {any} */ row) => { const result = parse(row.result); return { ...result, realm: { seq: row.seq }, replayed: true }; };

/** @param {any} ctx @param {any} player who.player @param {any} body @param {any} _env */
export async function counterClerkAct(ctx, player, body, _env) {
  const { db, bucket, nowS } = ctx;
  const me = player?.id;
  if (!(ctx.runs ?? counterRuns)()) return { error: 'counter-off' };
  const op = body?.op;
  const { character } = body ?? {};
  if (typeof me !== 'string' || !['read', 'upgrade', 'flex'].includes(op)) return { error: 'counter-bad' };
  if (op !== 'read' && (typeof body.txn !== 'string' || !TXN_RE.test(body.txn))) return { error: 'counter-bad' };
  if (typeof character !== 'string' || !REALM_ID_RE.test(character)) return { error: 'realm-only' };
  // A request already landed answers from its receipt before the record's position is checked, as a lost answer's resend
  // carries the position it was first sent with.
  if (op !== 'read') {
    const landed = await receiptOf(db, me, body.txn);
    if (landed) {
      if (landed.char_id !== character) return { error: 'counter-bad' };
      const at = realmAtOf(body.realm);
      if (at && landed.lease !== at.lease) return { error: 'lease' };
      return replayOf(landed);
    }
  }
  const side = op === 'read' ? null : await realmActFirst(db, me, character, body.realm);
  if (side?.error) return side;
  if (side && !side.at) return { error: 'realm-needed' };
  const char = await db.prepare('SELECT obj FROM realm_characters WHERE id = ? AND player = ?').bind(character, me).first();
  if (!char) return { error: 'no-realm-character' };
  // Membership is read from the checkpointed save, as the purchase pays from it.
  const save = parse(await realmSaveTextOf(await bucket?.get(char.obj)));
  const member = counterSkills(save).member;
  const ledger = Number((await db.prepare('SELECT counter_ledger FROM players WHERE id = ?').bind(me).first())?.counter_ledger) || 0;
  const titles = counterTitlesFor(ledger);
  if (op === 'read') {
    const { results = [] } = await db.prepare(`${HOUSES_SQL} ORDER BY h.map_id, h.building_key`).bind(me, character).all();
    return { ok: true, member, ledger, titles, houses: results.map(houseOf), flex: await flexOf(db, me) };
  }
  if (!member) return { error: 'counter-member' };
  const at = /** @type {{ id: string, lease: string, seq: number }} */ (side?.at);

  /** @type {{ gold: number, region: number | null, what: string, item: string, map: number | null, building: number | null, writes: any[], answer: any }} */
  let buy;
  if (op === 'upgrade') {
    const { map, building, id } = body;
    if (!homeMapIdOk(map) || !homeBuildingKeyOk(building)) return { error: 'counter-bad' };
    const row = await db.prepare(`${HOUSES_SQL} AND h.map_id = ?3 AND h.building_key = ?4`).bind(me, character, map, building).first();
    if (!row) return { error: 'counter-not-owner' };
    const house = houseOf(row);
    const refused = counterUpgradeRefusal({ level: house.level, owned: house.upgrades }, id);
    if (refused) return { error: refused };
    const u = /** @type {import('../../src/net/counterShopLaw.js').CounterUpgrade} */ (counterUpgradeOf(id));
    buy = {
      gold: u.gold, region: Number.isSafeInteger(row.region) ? row.region : null, what: 'upgrade', item: u.id, map, building,
      writes: [db.prepare(UPGRADE_SQL).bind(me, character, map, building, u.id), mustChange(db)],
      answer: { house: { ...house, upgrades: [...house.upgrades, u.id] } },
    };
  } else {
    const owned = await flexOf(db, me);
    const refused = counterFlexRefusal({ titles, owned }, body.id);
    if (refused) return { error: refused };
    const f = /** @type {import('../../src/net/counterShopLaw.js').CounterFlex} */ (counterFlexOf(body.id));
    // Paid where the character stands (the clerk's hall), as a shop pays from the purse, its letters and the bank.
    const region = save?.interior?.building?.regionIndex;
    buy = {
      gold: f.gold, region: Number.isSafeInteger(region) ? region : null, what: 'flex', item: f.id, map: null, building: null,
      // The key (player, piece) refuses a second unlock of a piece another request bought first.
      writes: [db.prepare('INSERT INTO counter_unlocks (player, piece, at) VALUES (?, ?, ?)').bind(me, f.id, nowS)],
      answer: { flex: COUNTER_FLEX.filter((x) => x.id === f.id || owned.includes(x.id)).map((x) => x.id) },
    };
  }
  const prep = await prepareRealmRecord(ctx, me, at, (record) => {
    if (!counterSkills(record).member) return 'counter-member';
    return payFromSave(record, buy.gold, buy.region) ? null : 'realm-gold';
  }, { outbound: true });
  if ('error' in prep) return prep;
  const answer = { ok: true, gold: buy.gold, ...buy.answer, realm: { seq: prep.seq } };
  try {
    await db.batch([
      ...prep.steps,
      ...buy.writes,
      db.prepare(SPEND_SQL).bind(me, body.txn, character, buy.what, buy.item, buy.map, buy.building, buy.gold, JSON.stringify(answer), nowS),
    ]);
  } catch (error) {
    await dropIfUnnamed(db, bucket, me, at.id, prep.key);
    // D1 can commit a batch and lose its answer: the receipt says it landed.
    const landed = await receiptOf(db, me, body.txn);
    if (landed) return replayOf(landed);
    const moved = await recordMovedOf(db, me, at);
    if (moved) return moved;
    if (op === 'flex' && (await flexOf(db, me)).includes(buy.item)) return { error: 'counter-owned' };
    if (op === 'upgrade') {
      const row = await db.prepare(`${HOUSES_SQL} AND h.map_id = ?3 AND h.building_key = ?4`).bind(me, character, buy.map, buy.building).first();
      if (!row) return { error: 'counter-not-owner' };
      if (houseOf(row).upgrades.includes(buy.item)) return { error: 'counter-owned' };
    }
    throw error;
  }
  await dropObjects(bucket, [prep.prev]);
  return answer;
}
