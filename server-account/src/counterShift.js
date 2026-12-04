// @ts-check
// The Merchant's Counter (docs/superpowers/specs/2026-12-03-merchant-counter-design.md): a character works their own
// home trader as a shop. The service deals each customer from the shelf as it stands, rules every offer with the law
// both ends read (src/net/counterLaw.js) and pays each sale in one batch. A customer's budget, patience and mood stay
// in counter_shifts; every answer shows the customer through counterView alone. Receipts, the version CAS, the lease
// and the failure path mirror tavernService.js; the sale's statements mirror a patron sale (marketVendors.js).
// Phase B (docs/superpowers/specs/2026-12-03-merchant-counter-phase-b-design.md): the shift's house is a shop with a
// level (counter_shops): its level sets the day's cap, its upgrades as they were at open set the customers and the draw,
// each sale adds experience in its own batch, the streak bonus is paid by the request that ends the shift, and an
// account keeps one shift at a time with a cooldown after the last.
// Phase C (docs/superpowers/specs/2026-12-03-merchant-counter-phase-c-design.md): a shift at a market stall runs on the
// account's best home shop (`house`, null for none) and the place's crowd; counterStall.js finds both.
import {
  dealCustomer, askCustomer, counterView, counterSkills, counterTakes, counterPriceCap, counterGold, counterRep, counterRuns,
  counterTitleCrossed, COUNTER_CUSTOMERS, COUNTER_SHIFT_MAX_S, COUNTER_NEXT_MIN_S, COUNTER_OFFERS_MAX, COUNTER_LEAGUE_FACTION,
} from '../../src/net/counterLaw.js';
import {
  counterLevelOf, counterNextLevel, counterDayCap, counterSaleXp, counterStreakXp, counterStreakRep, counterXpAdd,
  counterCustomersFor, counterShopDraw, COUNTER_XP_DAY, COUNTER_REOPEN_S,
} from '../../src/net/counterShopLaw.js';
import { realmAtOf, recordMovedOf, prepareRealmRecord, dropIfUnnamed, dropObjects, realmSaveTextOf, mustChange } from './realm.js';
import { marketOpenFor, goodOf, asks } from './marketShared.js';
import { vendorAt, vendorStockedBy } from './vendorStands.js';
import { counterStallShop, counterStallAway } from './counterStall.js';
import { goldSaleOf, MARKET_GOLD_HELD_MAX, goodRefusal } from '../../src/net/marketLaw.js';
import { faucetStatement } from './budget.js';
import { escrowSpentSteps } from './ledger.js';
import { ledgerKeyOf } from './judge.js';
import { patronActStatements } from './townEcon.js';
import { patronWorth, PATRON_HOUR_S } from '../../src/net/patronLaw.js';
import { itemWorth, lawfulItem } from '../../src/items/itemLaw.js';
import { utcDay } from '../../src/net/marksLaw.js';
import { vendorOf } from '../../src/net/vendorLaw.js';
import { reckonPatrons, PATRON_HELD_SQL } from './marketVendors.js';

const TXN_RE = /^[A-Za-z0-9_-]{8,80}$/;
const parse = (/** @type {any} */ text) => { try { return JSON.parse(text); } catch { return null; } };
const hexOf = (/** @type {Uint8Array} */ bytes) => Array.from(bytes, (x) => x.toString(16).padStart(2, '0')).join('');
const u32Of = (/** @type {Uint8Array} */ bytes) => new DataView(bytes.buffer, bytes.byteOffset, 4).getUint32(0);
// Overland land goods are never stock (they cannot be listed today either).
const landGood = (/** @type {any} */ item) => item.templateIndex >= 2200 && item.templateIndex <= 2216;
const live = (/** @type {any} */ s, /** @type {number} */ nowS) => nowS - Number(s.started) <= COUNTER_SHIFT_MAX_S;
const todayOf = (/** @type {any} */ acct, /** @type {number} */ day) => (Number(acct?.counter_day) === day ? Number(acct?.counter_today) || 0 : 0);
// A listing the counter may sell: on this trader, the owner's, open, a single gold-priced item, unexpired, its stocker not held.
const STANDS = (/** @type {string} */ map, /** @type {string} */ vendor, /** @type {string} */ seller, /** @type {string} */ now) => `l.vendor_map = ${map}
  AND l.vendor_id = ${vendor} AND l.seller = ${seller} AND l.state = 'open' AND l.currency = 'gold' AND l.kind = 'item'
  AND l.own + l.bought <= 1 AND l.expires_at > ${now} AND NOT ${PATRON_HELD_SQL}`;
const SHELF_SQL = `SELECT l.id, l.price, l.item FROM market_listings l WHERE ${STANDS('?1', '?2', '?3', '?4')}`;
const WANT_SQL = `SELECT l.seller, l.char_id, l.item FROM market_listings l WHERE l.id = ?5 AND l.price = ?6 AND ${STANDS('?1', '?2', '?3', '?4')}`;

// The account and every shift it keeps, in one lookup: this character's own, and the others' for one shift an account.
const ACCOUNT_SQL = `SELECT p.counter_ledger, p.counter_day, p.counter_today, p.counter_closed_at, s.character, s.version, s.state
  FROM players p LEFT JOIN counter_shifts s ON s.player = p.id WHERE p.id = ?`;
// Inside the open's batch: no other character of the account has a live shift, and the cooldown after the last has run.
const OPEN_GUARD_SQL = `INSERT INTO realm_tx_guard (moved, expected) SELECT 0, 1 WHERE EXISTS (SELECT 1 FROM counter_shifts
  WHERE player = ?1 AND character != ?2 AND json_extract(state, '$.phase') != 'done' AND ?3 - json_extract(state, '$.started') <= ${COUNTER_SHIFT_MAX_S})
  OR (SELECT counter_closed_at FROM players WHERE id = ?1) + ${COUNTER_REOPEN_S} > ?3`;
// The house's experience, within the day's limit (a new UTC day starts the count over). Only a house the account still
// owns earns: one that changed hands mid-shift keeps its new owner's shop as it was.
const USED_SQL = `CASE WHEN xp_day = ?4 THEN xp_today ELSE 0 END`;
const ADD_SQL = `MAX(0, MIN(?3, ${COUNTER_XP_DAY} - ${USED_SQL}))`;
const XP_SQL = `INSERT INTO counter_shops (map_id, building_key, xp, xp_day, xp_today)
  SELECT ?1, ?2, MIN(?3, ${COUNTER_XP_DAY}), ?4, MIN(?3, ${COUNTER_XP_DAY}) WHERE EXISTS (SELECT 1 FROM homes WHERE map_id = ?1 AND building_key = ?2 AND player = ?5)
  ON CONFLICT (map_id, building_key) DO UPDATE SET xp = xp + ${ADD_SQL}, xp_today = ${USED_SQL} + ${ADD_SQL}, xp_day = ?4`;

/** A house's shop as counter_shops keeps it; a house that never ran a shop is a plain one. @param {any} db @param {number} map @param {number} building
 *  @returns {Promise<{ xp: number, xpDay: number, xpToday: number, upgrades: string[] }>} */
export async function counterShopOf(db, map, building) {
  const row = await db.prepare('SELECT xp, xp_day, xp_today, upgrades FROM counter_shops WHERE map_id = ? AND building_key = ?').bind(map, building).first();
  return { xp: Number(row?.xp) || 0, xpDay: row ? Number(row.xp_day) : -1, xpToday: Number(row?.xp_today) || 0, upgrades: String(row?.upgrades ?? '').split(' ').filter(Boolean) };
}
/** @param {{ xp: number }} shop @param {number} [xp] */
const withLevel = (shop, xp = shop.xp) => { const level = counterLevelOf(xp); return { ...shop, xp, level, cap: counterDayCap(level) }; };
// The shift's house, whose shop sets its cap and earns its experience: a stall's is the best home shop at open (null: a
// plain level-1 shop that earns nothing); a home shift's, or one kept before Phase C, is its own.
const houseOf = (/** @type {any} */ s) => (s.house === undefined ? { map: s.map, building: s.building } : s.house);
const PLAIN_SHOP = Object.freeze({ xp: 0, xpDay: -1, xpToday: 0, upgrades: [] });
const shopAt = async (/** @type {any} */ db, /** @type {any} */ house) => withLevel(house ? await counterShopOf(db, Number(house.map), Number(house.building)) : PLAIN_SHOP);
const shopView = (/** @type {any} */ shop) => ({ level: shop.level, xp: shop.xp, next: counterNextLevel(shop.xp), cap: shop.cap });
const sameHouse = (/** @type {any} */ a, /** @type {any} */ b) => (a && b ? Number(a.map) === Number(b.map) && Number(a.building) === Number(b.building) : a === b);
// A shift opened before Phase B kept no shop: it runs as a plain one.
const PLAIN_DRAW = Object.freeze({ clientele: 0, sign: false });
const customersOf = (/** @type {any} */ s) => Number(s?.customers) || COUNTER_CUSTOMERS;
const drawOf = (/** @type {any} */ s) => s?.draw ?? PLAIN_DRAW;
/** What keeps the account from opening a shop now: another character's live shift, or the cooldown after the last one
 *  closed or ran out its hour. @param {any[]} rows ACCOUNT_SQL's @param {string} me the asking character @param {number} nowS */
function gateOf(rows, me, nowS) {
  let busy = false, end = Number(rows[0]?.counter_closed_at) || 0;
  for (const r of rows) {
    const s = r.character ? parse(r.state) : null;
    if (!s || s.phase === 'done') continue;
    if (live(s, nowS)) busy ||= r.character !== me;
    else end = Math.max(end, Number(s.started) + COUNTER_SHIFT_MAX_S);
  }
  const until = end + COUNTER_REOPEN_S;
  return { ...(busy ? { busy } : {}), ...(until > nowS ? { until } : {}) };
}

/** @param {any[]} rows */
function shelfOf(rows) {
  const out = [];
  for (const r of rows) {
    const item = goodOf(r.item);
    try {
      if (!item || !counterTakes(item) || !lawfulItem(item) || goodRefusal(item) || landGood(item)) continue;
      const worth = patronWorth(item, itemWorth);
      if (worth > 0) out.push({ id: r.id, worth, cap: counterPriceCap(item, worth), price: Number(r.price) });
    } catch { /* an item the law cannot read is never stock */ }
  }
  return out;
}
/** @param {any} s @param {any} skills @param {number} dayLeft @param {number} nowS @param {number} ledger @param {any} shop */
const viewOf = (s, skills, dayLeft, nowS, ledger, shop) => (s ? {
  phase: live(s, nowS) ? s.phase : 'done', index: s.index, streak: s.streak, earned: s.earned, sold: s.sold,
  customer: s.phase === 'haggle' && s.customer && live(s, nowS) ? counterView(s.customer, skills) : null, dayLeft,
  // The trader the shift is kept at is no secret: a client entering a home shows the shift only at its own trader.
  vendor: { map: Number(s.map), id: s.vendor },
  // The account's League ledger (lifetime counter takings): the window shows it beside the next title.
  ledger,
  // The shift's house: its level, experience, the next level and the day's cap its level gives.
  shop: shop ? shopView(shop) : null,
  // A stall's shift says so, and which house it counts as (null: a plain shop), so the window can name it.
  ...(s.stall ? { stall: true, house: s.house ? { map: Number(s.house.map), building: Number(s.house.building) } : null } : {}),
} : null);
// The customer has left: the shift waits for the next one, or ends after the last.
const leave = (/** @type {any} */ s) => ({ ...s, phase: s.index >= customersOf(s) ? 'done' : 'idle', customer: null });

/** @param {any} ctx @param {any} player who.player @param {any} body @param {any} env */
export async function counterShiftAct(ctx, player, body, env) {
  const { db, bucket, nowS, rand } = ctx;
  const me = player?.id;
  const at = realmAtOf(body);
  if (typeof me !== 'string' || !at || typeof body.txn !== 'string' || !TXN_RE.test(body.txn)) return { error: 'counter-bad' };
  // A replayed txn returns its stored result before the sequence check, so a lost acknowledgement is not applied twice.
  const replay = await db.prepare('SELECT t.result, c.seq, c.lease FROM counter_txns t JOIN realm_characters c ON c.id = t.character WHERE t.character = ? AND t.txn = ? AND c.player = ?')
    .bind(at.id, body.txn, me).first();
  if (replay) {
    if (replay.lease !== at.lease) return { error: 'lease' };
    const result = parse(replay.result);
    return { ...result, ...(result.realm ? { realm: { seq: replay.seq } } : {}), replayed: true };
  }
  const moved = await recordMovedOf(db, me, at);
  if (moved) return moved;
  const { results: rows = [] } = await db.prepare(ACCOUNT_SQL).bind(me).all();
  const acct = rows[0];
  const row = rows.find((/** @type {any} */ r) => r.character === at.id);
  // Whether the account may open now: a read says so (`busy`, `until`) for the trader menu; an open refuses on it.
  const gate = gateOf(rows, at.id, nowS);
  // No shift was ever kept: answer before fetching the save, so a home entry costs one lookup.
  if (body.op === 'read' && !row) return { ok: true, version: 0, view: null, ...gate };
  const previous = parse(row?.state ?? 'null');
  const version = row?.version ?? 0;
  const day = utcDay(nowS);
  const today = todayOf(acct, day);
  // The day's cap is the shift's house's, from its level as it stands now: a level gained mid-shift raises it at once.
  let shop = previous ? await shopAt(db, houseOf(previous)) : null;
  let left = shop ? Math.max(0, shop.cap - today) : 0;
  const ledger = Number(acct?.counter_ledger) || 0;
  const char = await db.prepare('SELECT obj FROM realm_characters WHERE id = ? AND player = ?').bind(at.id, me).first();
  const save = parse(await realmSaveTextOf(await bucket?.get(char?.obj)));
  const skills = counterSkills(save);
  if (body.op === 'read') return { ok: true, version, view: viewOf(previous, skills, left, nowS, ledger, shop), ...gate };
  if (body.version !== version) return { error: 'counter-version' };
  const vend = vendorOf(body.vendor);
  if (!vend || !['open', 'next', 'ask', 'refuse', 'close'].includes(body.op)) return { error: 'counter-bad' };
  const paying = body.op === 'open' || body.op === 'next' || body.op === 'ask';
  if (paying && !(ctx.runs ?? counterRuns)()) return { error: 'counter-off' };
  if (paying && !marketOpenFor(player, env)) return { error: 'market-closed' };
  const refused = paying ? asks(player, { character: null, rid: null, needRid: false, needChar: false }) : null;
  if (refused) return refused;
  if (!save) return { error: 'no-data' };
  const b = save.interior?.building;
  const standsIn = (/** @type {any} */ key) => !!b && String(b.buildingKey) === String(key) && Number(b.townMapId) === vend.map;
  const s = previous;
  /** @type {any} */ let state;
  /** @type {any} */ let extra = {};
  /** @type {any[]} */ let sale = [];
  let gold = 0, rep = 0, saleXp = 0;
  // The shift this request ends and when, for its streak bonus and the account's cooldown.
  /** @type {{ shift: any, at: number } | null} */ let ends = null;
  if (body.op === 'open') {
    if (s && s.phase !== 'done' && live(s, nowS)) {
      if (s.map !== vend.map || s.vendor !== vend.id) return { error: 'counter-other-shift' };
      return { ok: true, version, view: viewOf(s, skills, left, nowS, ledger, shop) };
    }
    if (gate.busy) return { error: 'counter-account-busy' };
    if (gate.until) return { error: 'counter-cooldown', until: gate.until };
    // The account's own station first: another house in the town may hold one of the same id.
    const trader = (await vendorAt(db, vend, nowS, me)) ?? (await vendorAt(db, vend, nowS));
    if (!trader) return { error: 'counter-place' };
    // decor.js OWNS for a home of one's own (the owner's, no guild's, and the deed holder's when it has one); a stall's character.
    if (!vendorStockedBy(trader, me, at.id)) return { error: 'counter-not-yours' };
    const stall = trader.kind === 'stall' ? await counterStallShop(db, me, at.id, vend, save, nowS) : null;
    if (stall && 'error' in stall) return stall;
    if (!stall && !standsIn(trader.buildingKey)) return { error: 'counter-place' };
    shop = await shopAt(db, stall ? stall.house : { map: vend.map, building: trader.buildingKey });
    left = Math.max(0, shop.cap - today);
    // The League's ledger is full for today at this shop's level: the shop does not open.
    if (left <= 0) return { ok: true, ended: 'cap', version, view: viewOf(s, skills, left, nowS, ledger, shop) };
    // Hours before the shift are the patrons' to reckon; from now on the counter has the shelf.
    await reckonPatrons(ctx, { maps: [vend.map] }, env).catch(() => null);
    const { results = [] } = await db.prepare(SHELF_SQL).bind(vend.map, vend.id, me, nowS).all();
    if (!shelfOf(results).length) return { error: 'counter-empty' };
    state = { shift: hexOf(rand(new Uint8Array(4))), map: vend.map, vendor: vend.id,
      building: trader.buildingKey, region: (stall ?? trader).region, ...(stall ? { house: stall.house, stall: true } : {}),
      started: nowS, index: 0, phase: 'idle', customer: null, streak: 0, streakGold: 0, sold: 0, earned: 0, offers: 0,
      // The house's upgrades as they are now: a purchase during the shift applies from the next one.
      // A stall's crowd is the place's, never the house's upgrades.
      customers: stall?.customers ?? counterCustomersFor(shop.upgrades), draw: stall?.draw ?? counterShopDraw(shop.upgrades), level: shop.level,
      // Closing and reopening keeps the walk-in gap: the next customer still waits on the last one dealt.
      dealtAt: Number(s?.dealtAt) || 0 };
    // A shift that ran out its hour unsettled is ended by the open that replaces it, from its expiry.
    if (s && s.phase !== 'done') ends = { shift: s, at: Number(s.started) + COUNTER_SHIFT_MAX_S };
  } else {
    if (!s) return { error: 'counter-bad' };
    const expired = !live(s, nowS);
    // Closing a shift that ran out its hour ends it from its expiry; nothing else is taken on it.
    if (expired && (body.op !== 'close' || s.phase === 'done')) return { error: 'counter-expired' };
    if (s.map !== vend.map || s.vendor !== vend.id) return { error: 'counter-other-shift' };
    if (paying && (s.stall ? await counterStallAway(db, vend, save, nowS) : !standsIn(s.building))) return { error: 'counter-place' };
    if (body.op === 'next') {
      if (s.phase !== 'idle' || s.index >= customersOf(s)) return { error: 'counter-bad' };
      if (nowS - s.dealtAt < COUNTER_NEXT_MIN_S) return { error: 'counter-too-soon' };
      const { results = [] } = await db.prepare(SHELF_SQL).bind(s.map, s.vendor, me, nowS).all();
      const shelf = shelfOf(results);
      // Every customer is drawn from 16 fresh random bytes, used once and never kept or sent: no client can work out a
      // customer, or the next, from what it is shown. A replayed `next` answers from counter_txns above, never draws again.
      const bytes = rand(new Uint8Array(16));
      const res = u32Of(rand(new Uint8Array(4)));
      const c = dealCustomer({ bytes, index: s.index, res, region: s.region, shelf, headroom: left, skills, shop: drawOf(s) });
      if (!c) {
        state = { ...s, phase: 'done', customer: null };
        extra = { ended: shelf.length ? 'cap' : 'empty' };
      } else {
        const listed = shelf.find((r) => r.id === c.want)?.price;
        state = { ...s, phase: 'haggle', customer: { ...c, listed }, index: s.index + 1, dealtAt: nowS };
      }
    } else if (body.op === 'ask') {
      if (s.phase !== 'haggle' || !s.customer) return { error: 'counter-bad' };
      const ruled = askCustomer(s.customer, body.pct);
      if ('error' in ruled) return ruled;
      if (s.offers >= COUNTER_OFFERS_MAX) return { error: 'counter-rate' };
      const c = s.customer;
      const offered = { ...s, offers: s.offers + 1 };
      const want = await db.prepare(WANT_SQL).bind(s.map, s.vendor, me, nowS, c.want, c.listed).first();
      if (!want) {
        // Sold to someone else or taken back mid-haggle: the customer leaves, no penalty, the streak holds.
        state = leave(offered); extra = { outcome: 'gone' };
      } else if (ruled.outcome === 'counter') {
        state = { ...offered, customer: ruled.customer }; extra = { outcome: 'counter', offer: ruled.offer };
      } else if (ruled.outcome === 'walk') {
        state = { ...leave(offered), streak: 0, streakGold: 0 }; extra = { outcome: 'walk' };
      } else {
        gold = counterGold(c.cap, c.worth, ruled.pct);
        if (gold > left) {
          // Another of the account's shifts used the day's headroom since this customer was dealt.
          state = { ...offered, phase: 'done', customer: null }; extra = { outcome: 'gone', ended: 'cap' }; gold = 0;
        } else {
          const { tax, fee, gets } = goldSaleOf(0, gold);
          const held = await db.prepare('SELECT gold FROM market_gold WHERE player = ? AND char_id = ?').bind(want.seller, want.char_id).first();
          if (Number(held?.gold ?? 0) + gets > MARKET_GOLD_HELD_MAX) return { error: 'market-gold-full' };
          const good = ruled.pct >= 100;
          const streak = good ? s.streak + 1 : 0;
          rep = counterRep(ruled.pct, streak, skills.member);
          saleXp = counterSaleXp(gold, ruled.pct);
          state = { ...leave(offered), streak, streakGold: good ? (Number(s.streakGold) || 0) + gold : 0, sold: s.sold + 1, earned: s.earned + gold };
          extra = { outcome: 'sale', pct: ruled.pct, gold, title: counterTitleCrossed(ledger, ledger + gold) };
          let key = null;
          try { key = ledgerKeyOf(goodOf(want.item)); } catch { key = null; }
          const claim = key ? ((await db.prepare("SELECT claim_char FROM item_uids WHERE uid = ?1 AND state = 'escrow'").bind(key).first())?.claim_char ?? null) : null;
          sale = [
            // Keyed by the listing, with the listing, the day's cap and the seller's held gold checked inside the INSERT
            // as they stand when it lands, so a piece sells once and the cap holds across the account's shifts.
            db.prepare(`INSERT INTO counter_sales (listing, player, char_id, seller, map, kind, pct, price, tax, fee, gets, at, day)
              SELECT l.id, ?3, ?7, l.seller, ?1, ?8, ?9, ?10, ?11, ?12, ?13, ?4, ?14 FROM market_listings l
              WHERE l.id = ?5 AND l.price = ?6 AND ${STANDS('?1', '?2', '?3', '?4')}
                AND (SELECT CASE WHEN counter_day = ?14 THEN counter_today ELSE 0 END FROM players WHERE id = ?3) + ?10 <= ?16
                AND COALESCE((SELECT gold FROM market_gold WHERE player = l.seller AND char_id = l.char_id), 0) + ?13 <= ?15`)
              .bind(s.map, s.vendor, me, nowS, c.want, c.listed, at.id, c.kind, ruled.pct, gold, tax, fee, gets, day, MARKET_GOLD_HELD_MAX, shop.cap),
            mustChange(db),
            db.prepare(`UPDATE market_listings SET own = 0, bought = 0, state = 'sold', closed_at = ?2 WHERE id = ?1`).bind(c.want, nowS),
            db.prepare(`INSERT INTO market_gold (player, char_id, gold) VALUES (?1, ?2, ?3)
              ON CONFLICT (player, char_id) DO UPDATE SET gold = market_gold.gold + excluded.gold`).bind(want.seller, want.char_id, gets),
            faucetStatement(db, 'counter', Math.floor(nowS / PATRON_HOUR_S), gets),
            ...(key ? escrowSpentSteps(db, key, claim, nowS) : []),
            ...patronActStatements(db, want.seller, s.map, day),
            db.prepare(`UPDATE players SET counter_ledger = counter_ledger + ?1, counter_today = CASE WHEN counter_day = ?2 THEN counter_today + ?1 ELSE ?1 END,
              counter_day = ?2 WHERE id = ?3`).bind(gold, day, me),
          ];
        }
      }
    } else if (body.op === 'refuse') {
      if (s.phase !== 'haggle') return { error: 'counter-bad' };
      state = leave(s);
    } else {
      if (s.phase === 'done') return { error: 'counter-bad' };
      state = { ...s, phase: 'done', customer: null };
      ends = { shift: state, at: expired ? Number(s.started) + COUNTER_SHIFT_MAX_S : nowS };
    }
    // The last customer's settlement, or the day's cap, ended the shift.
    if (!ends && state.phase === 'done' && s.phase !== 'done') ends = { shift: state, at: nowS };
  }
  // A live streak of good sales at the shift's end adds experience (within the day's limit) and League reputation.
  const bonus = ends && Number(ends.shift.streak) >= 2
    ? { xp: counterStreakXp(ends.shift.streakGold), rep: counterStreakRep(Number(ends.shift.streak)) } : null;
  rep += bonus?.rep ?? 0;
  // The sale's and the bonus's experience go to the house of the shift that earned them, in this request's batch.
  const earner = houseOf(ends?.shift ?? state);
  const xpWant = earner ? saleXp + (bonus?.xp ?? 0) : 0;
  const own = sameHouse(earner, houseOf(state));
  let xpAdd = 0;
  if (xpWant > 0 && earner) xpAdd = counterXpAdd(own ? shop : await counterShopOf(db, earner.map, earner.building), day, xpWant).add;
  if (bonus) extra = { ...extra, bonus: { xp: Math.max(0, xpAdd - saleXp), rep: bonus.rep } };
  const shown = xpAdd > 0 && own ? withLevel(shop, shop.xp + xpAdd) : shop;
  let prep = null;
  if (rep > 0) {
    prep = await prepareRealmRecord(ctx, me, at, (record) => {
      const reps = record.factionRep;
      const i = reps?.ids?.indexOf(COUNTER_LEAGUE_FACTION) ?? -1;
      if (i >= 0) reps.rep[i] = Math.min(100, (Number(reps.rep[i]) || 0) + rep);
      return null;
    });
    if ('error' in prep) return prep;
  }
  const answer = { ok: true, ...extra, version: version + 1, view: viewOf(state, skills, Math.max(0, shown.cap - today - gold), nowS, ledger + gold, shown),
    ...(prep ? { rep, realm: { seq: prep.seq } } : {}) };
  const stateText = JSON.stringify(state);
  const hour = Math.floor(nowS / PATRON_HOUR_S);
  try {
    await db.batch([
      ...(prep?.steps ?? []),
      ...(body.op === 'open' ? [db.prepare(OPEN_GUARD_SQL).bind(me, at.id, nowS)] : []),
      ...(row ? [db.prepare('UPDATE counter_shifts SET version = ?, state = ?, updated_at = ? WHERE character = ? AND player = ? AND version = ?')
        .bind(version + 1, stateText, nowS, at.id, me, version)] : [db.prepare('INSERT INTO counter_shifts (character, player, version, state, updated_at) VALUES (?, ?, ?, ?, ?)')
        .bind(at.id, me, 1, stateText, nowS)]),
      mustChange(db),
      ...sale,
      ...(xpWant > 0 && earner ? [db.prepare(XP_SQL).bind(Number(earner.map), Number(earner.building), xpWant, day, me)] : []),
      ...(ends ? [db.prepare('UPDATE players SET counter_closed_at = MAX(counter_closed_at, ?2) WHERE id = ?1').bind(me, ends.at)] : []),
      // While the shift runs the counter has the shelf: patron reckoning skips its hours.
      ...(paying ? [db.prepare(`UPDATE market_listings SET patron_hour = ?3 WHERE vendor_map = ?1 AND vendor_id = ?2 AND state = 'open'
        AND (patron_hour IS NULL OR patron_hour < ?3)`).bind(state.map, state.vendor, hour)] : []),
      db.prepare('INSERT INTO counter_txns (character, txn, result, at) VALUES (?, ?, ?, ?)').bind(at.id, body.txn, JSON.stringify(answer), nowS),
      db.prepare('DELETE FROM counter_txns WHERE character = ? AND at < ?').bind(at.id, nowS - 30 * 86400),
    ]);
  } catch (error) {
    if (prep) await dropIfUnnamed(db, bucket, me, at.id, prep.key);
    const again = await db.prepare('SELECT result FROM counter_txns WHERE character = ? AND txn = ?').bind(at.id, body.txn).first();
    if (again) return { ...parse(again.result), replayed: true };
    const changed = await recordMovedOf(db, me, at);
    if (changed) return changed;
    if (body.op === 'open') {
      // Another character of the account opened, or a shift of it closed, after this one read the account.
      const { results: now = [] } = await db.prepare(ACCOUNT_SQL).bind(me).all();
      const after = gateOf(now, at.id, nowS);
      if (after.busy) return { error: 'counter-account-busy' };
      if (after.until) return { error: 'counter-cooldown', until: after.until };
    }
    const latest = await db.prepare('SELECT version FROM counter_shifts WHERE character = ?').bind(at.id).first();
    if ((latest?.version ?? 0) !== version) return { error: 'counter-version' };
    throw error;
  }
  if (prep) await dropObjects(bucket, [prep.prev]);
  return answer;
}
