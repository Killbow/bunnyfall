// The Merchant's Counter, Phase C: a standing stall is a trader. Its owner stocks it through /v1/market/list while
// standing at it; other players buy from its single-trader page; town patrons buy from it; it is on no Traders board;
// and when its rental ends the settle path sends its unsold stock back as 'returned' claims. Runs on every real
// migration in node:sqlite.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { readFileSync, readdirSync } from 'node:fs';
import { marketList, marketBuy, marketCancel } from '../server-account/src/market.js';
import { marketVendor, marketVendors, marketMyVendors, reckonPatrons } from '../server-account/src/marketVendors.js';
import { settle } from '../server-account/src/marketSettle.js';
import { counterStallAct } from '../server-account/src/counterStall.js';
import { vendorAt } from '../server-account/src/vendorStands.js';
import { STALL_SLOTS, STALL_RENT_S } from '../src/net/counterStallLaw.js';
import { VENDOR_STOCK_MAX } from '../src/net/vendorLaw.js';
import { goldSaleOf } from '../src/net/marketLaw.js';
import { PATRON_HOUR_S } from '../src/net/patronLaw.js';

const MIGRATIONS = new URL('../server-account/migrations/', import.meta.url);
const NOW = 1_800_000_000;
const MAP = 1001, HOME_MAP = 2002;
const PX = 100, PY = 200;
const REGION = 17;
// A and B are one account's characters; O is another account's.
const A = 'r' + 'a'.repeat(20), B = 'r' + 'b'.repeat(20), O = 'r' + 'e'.repeat(20);
const LEASE = 'f'.repeat(32);
const STALL = 'cstall-0123456789abcdef';
const STALL_AT = [403, 12, 400];
const armour = (templateIndex = 105, name = 'Gauntlets') => ({ templateIndex, group: 'Armor', stackCount: 1, value: 100000, currentCondition: 1000, maxCondition: 1000, name });
/** The save's world checkpoint for a spot `at` (metres from the pixel's corner) in pixel (px, py). */
const worldAt = ([x, y, z], px = PX, py = PY) => ({ pixel: { x: px, y: py }, nativeX: px * 32768 + x * 40, nativeZ: (499 - py) * 32768 + z * 40, y });
const ENV = { MARKS_OPEN: 'on', BOARD_OPEN: 'on', PROFESSIONS_OPEN: 'on' };

function fixture({ stall = { until: NOW + STALL_RENT_S - 60, placed: NOW - 60 }, home = false, items = 16 } = {}) {
  const sql = new DatabaseSync(':memory:');
  for (const f of readdirSync(MIGRATIONS).filter((n) => n.endsWith('.sql')).sort()) sql.exec(readFileSync(new URL(f, MIGRATIONS), 'utf8'));
  const stmt = (text, args = []) => {
    // A read inside a batch answers its rows, as D1's batch does (settle and the board read through readAll).
    const runNow = () => {
      const st = sql.prepare(text);
      if (st.columns().length) return { results: st.all(...args), meta: { changes: 0 } };
      const r = st.run(...args);
      return { meta: { changes: Number(r.changes), last_row_id: Number(r.lastInsertRowid) } };
    };
    return {
      bind: (...values) => stmt(text, values),
      first: async () => sql.prepare(text).get(...args) ?? null,
      all: async () => ({ results: sql.prepare(text).all(...args) }),
      run: async () => runNow(),
      runNow,
    };
  };
  const db = { prepare: stmt, batch: async (steps) => batchNow(steps) };
  // A batch runs whole inside one tick, as D1 runs it as one transaction.
  function batchNow(steps) {
    sql.exec('BEGIN');
    try { const result = steps.map((s) => s.runNow()); sql.exec('COMMIT'); return result; }
    catch (e) { sql.exec('ROLLBACK'); throw e; }
  }
  const blobs = new Map();
  const bucket = { async get(key) { const text = blobs.get(key); return text == null ? null : { arrayBuffer: async () => new TextEncoder().encode(text).buffer, text: async () => text }; },
    async put(key, text) { blobs.set(key, text); }, async delete(keys) { for (const k of Array.isArray(keys) ? keys : [keys]) blobs.delete(k); } };
  const player = { id: 'player', handle: 'Shopkeep' };
  const other = { id: 'other', handle: 'Rival' };
  for (const [p, handle] of [['player', 'Shopkeep'], ['other', 'Rival']]) {
    sql.prepare("INSERT INTO players (id, handle, handle_lc, guest_name, created_at, last_seen) VALUES (?, ?, lower(?), 'guest', 1, 1)").run(p, handle, handle);
  }
  const char = sql.prepare("INSERT INTO realm_characters (id, player, name, seq, lease, obj, created_at, updated_at, judged_seq) VALUES (?, ?, ?, 1, ?, ?, 1, 1, 1)");
  for (const [id, p, name] of [[A, 'player', 'Ada'], [B, 'player', 'Bea'], [O, 'other', 'Bo']]) char.run(id, p, name, LEASE, `save-${id}`);
  const saveOf = () => ({ level: 1, goldPieces: 10_000, items: Array.from({ length: items }, () => armour()), skills: Array(35).fill(20), stats: { personality: 50 },
    locationKey: 'world', interior: null, world: worldAt([400, 12, 400]) });
  for (const id of [A, B, O]) blobs.set(`save-${id}`, JSON.stringify(saveOf()));
  if (stall) {
    sql.prepare(`INSERT INTO counter_stalls (id, player, char_id, owner_name, map_id, region, band, px, py, x, y, z, yaw, state, rented_at, placed_at, until)
      VALUES (?, 'player', ?, 'Shopkeep', ?, ?, 'Steady', ?, ?, ?, ?, ?, 0, 'up', ?, ?, ?)`)
      .run(STALL, A, MAP, REGION, PX, PY, STALL_AT[0], STALL_AT[1], STALL_AT[2], stall.placed - 30, stall.placed, stall.until);
  }
  if (home) {
    sql.prepare("INSERT INTO homes (map_id, building_key, player, char_id, owner_name, region, entry, price, bought_at) VALUES (?, 42, 'player', ?, 'Shopkeep', ?, 'public', 1000, 1)")
      .run(HOME_MAP, A, REGION);
    sql.prepare("INSERT INTO home_decor (map_id, building_key, id, place, placed_at) VALUES (?, 42, 'shelf1', '{\"station\":\"vendor\"}', 1)").run(HOME_MAP);
  }
  // Fresh bytes on every draw, so each minted id differs.
  let draw = 0;
  const rand = (a) => { draw++; for (let i = 0; i < a.length; i++) a[i] = (draw * 131 + i * 17 + 3) & 255; return a; };
  const ctx = { db, bucket, nowS: NOW, rand, runs: () => true };
  const seqs = new Map([[A, 1], [B, 1], [O, 1]]);
  const realmOf = (who) => ({ id: who, lease: LEASE, seq: seqs.get(who) });
  const took = (r, who) => { if (r?.realm?.seq) seqs.set(who, r.realm.seq); return r; };
  let serial = 0;
  const rid = () => `rid_trade_${++serial}`;
  const vendor = { map: MAP, id: STALL };
  /** Stocks one piece from the front of the pack onto `to` (the stall unless given). */
  const stock = async ({ who = A, price = 500, to = vendor } = {}) => took(await marketList(ctx, player, ENV, {
    character: who, kind: 'item', item: armour(), pick: 0, price, rid: rid(), currency: 'gold', realm: realmOf(who), vendor: to,
  }), who);
  const buy = async (listing, price, who = O) => took(await marketBuy(ctx, other, ENV, {
    character: who, region: REGION, listing, max: price, rid: rid(), realm: realmOf(who), vendor, landed: true,
  }), who);
  const objOf = (who) => sql.prepare('SELECT obj FROM realm_characters WHERE id = ?').get(who).obj;
  const saveNow = (who = A) => JSON.parse(blobs.get(objOf(who)));
  const editSave = (who, fn) => { const save = saveNow(who); fn(save); blobs.set(objOf(who), JSON.stringify(save)); };
  const listings = () => sql.prepare('SELECT * FROM market_listings WHERE vendor_id = ? ORDER BY at, id').all(STALL);
  const takings = (who = A) => Number(sql.prepare("SELECT gold FROM market_gold WHERE player = 'player' AND char_id = ?").get(who)?.gold ?? 0);
  /** A listing written straight to the table at the stall (or at `to`). */
  const listRow = (id, { at = NOW - 10, expires = stall?.until ?? NOW + 3600, price = 500, to = vendor, region = REGION } = {}) => sql.prepare(`INSERT INTO market_listings
    (id, seller, char_id, region, kind, units, own, bought, price, fee, at, expires_at, state, rid, n, currency, item, vendor_map, vendor_id)
    VALUES (?, 'player', ?, ?, 'item', 1, 1, 0, ?, 5, ?, ?, 'open', ?, 1, 'gold', ?, ?, ?)`)
    .run(id, A, region, price, at, expires, `rid-${id}`, JSON.stringify(armour()), to.map, to.id);
  return { ctx, sql, db, player, other, vendor, stock, buy, saveNow, editSave, listings, takings, listRow, rid, realmOf, took };
}

test('stocking a stall', async () => {
  const f = fixture();
  const first = await f.stock();
  assert.equal(first.ok, true, JSON.stringify(first));
  const [row] = f.listings();
  assert.equal(row.expires_at, NOW + STALL_RENT_S - 60, 'a stall listing ends with the stall');
  assert.equal(row.region, REGION); assert.equal(row.vendor_map, MAP); assert.equal(row.char_id, A);
  for (let i = 1; i < STALL_SLOTS; i++) assert.equal((await f.stock()).ok, true);
  assert.equal(f.listings().length, 12);
  const thirteenth = await f.stock();
  assert.equal(thirteenth.error, 'stall-full', JSON.stringify(thirteenth));

  const g = fixture();
  g.editSave(A, (s) => { s.world = worldAt([393, 12, 400]); });
  const before = g.saveNow().items.length;
  const far = await g.stock();
  assert.equal(far.error, 'stall-place', '10 m from the stall');
  assert.equal(g.saveNow().items.length, before, 'the pack keeps the piece');
  assert.equal(g.listings().length, 0);
  g.editSave(A, (s) => { s.world = worldAt([400, 12, 400]); s.interior = { building: { buildingKey: 1 } }; s.locationKey = 'interior'; });
  assert.equal((await g.stock()).error, 'stall-place', 'indoors');
  const otherChar = await g.stock({ who: B });
  assert.equal(otherChar.error, 'vendor-not-yours', 'only the character who set it down stocks it');
});

test('a stall that is not standing takes no stock', async () => {
  const f = fixture({ stall: { until: NOW - 1, placed: NOW - STALL_RENT_S - 1 } });
  assert.equal((await f.stock()).error, 'vendor-gone');
  assert.equal(f.listings().length, 0);
});

test('the stall\'s items count toward the trader limit', async () => {
  const f = fixture({ home: true });
  for (let i = 0; i < VENDOR_STOCK_MAX; i++) f.listRow(`H${i}`, { to: { map: HOME_MAP, id: 'shelf1' }, expires: NOW + 86_400 });
  const full = await f.stock();
  assert.equal(full.error, 'vendor-full', JSON.stringify(full)); assert.equal(full.max, VENDOR_STOCK_MAX);
  assert.equal(f.listings().length, 0);
});

test('another player buys from the stall', async () => {
  const f = fixture();
  const listed = await f.stock({ price: 800 });
  assert.equal(listed.ok, true, JSON.stringify(listed));
  const page = await marketVendor(f.ctx, f.other, ENV, { vendor: f.vendor });
  assert.equal(page.ok, true, JSON.stringify(page));
  assert.equal(page.rows.length, 1);
  assert.equal(page.vendor.mine, false); assert.equal(page.vendor.region, REGION); assert.equal(page.vendor.buildingKey, 0);
  assert.deepEqual(page.vendor.stall, { until: NOW + STALL_RENT_S - 60, px: PX, py: PY, at: STALL_AT });
  const id = page.rows[0].id;
  const before = f.takings();
  const bought = await f.buy(id, 800);
  assert.equal(bought.ok, true, JSON.stringify(bought));
  assert.equal(f.takings() - before, goldSaleOf(0, 800).gets, 'the takings grow by the sale\'s gets');
  assert.equal(f.saveNow(O).goldPieces, 10_000 - 800);
  // The owner's list shows the stall; another character's list does not.
  const mine = await marketMyVendors(f.ctx, f.player, ENV, { character: A });
  assert.deepEqual(mine.traders.map((t) => [t.id, t.stall?.until]), [[STALL, NOW + STALL_RENT_S - 60]]);
  assert.equal((await marketMyVendors(f.ctx, f.player, ENV, { character: B })).traders.length, 0);
  // Packed up: the page is gone and nothing more is sold from it.
  await f.stock();
  const packed = await counterStallAct(f.ctx, f.player, { op: 'pack', character: A }, ENV);
  assert.equal(packed.ok, true, JSON.stringify(packed));
  assert.equal((await marketVendor(f.ctx, f.other, ENV, { vendor: f.vendor })).error, 'vendor-gone');
  const late = f.listings().find((l) => l.state === 'open');
  assert.equal((await f.buy(late.id, 500)).error, 'market-gone');
});

test('a stall listing is bought only at its stall', async () => {
  const f = fixture({ home: true });
  await f.stock();
  const [l] = f.listings();
  const atHome = await marketBuy(f.ctx, f.other, ENV, { character: O, region: REGION, listing: l.id, max: 500, rid: f.rid(), realm: f.realmOf(O), vendor: { map: HOME_MAP, id: 'shelf1' } });
  assert.equal(atHome.error, 'vendor-not-here');
  assert.equal((await vendorAt(f.db, { map: MAP, id: STALL }, NOW)).kind, 'stall');
  assert.equal((await vendorAt(f.db, { map: HOME_MAP, id: 'shelf1' }, NOW)).kind, 'home');
  assert.equal(await vendorAt(f.db, { map: HOME_MAP, id: STALL }, NOW), null, 'a stall is found in its own town only');
  assert.equal(await vendorAt(f.db, { map: MAP, id: STALL }, NOW + STALL_RENT_S), null, 'a lapsed stall is no trader');
});

test('stalls are not on the board', async () => {
  const f = fixture({ home: true });
  assert.equal((await f.stock()).ok, true);
  assert.equal((await f.stock({ to: { map: HOME_MAP, id: 'shelf1' } })).ok, true);
  const board = await marketVendors(f.ctx, f.other, ENV, { region: REGION, character: O });
  assert.equal(board.ok, true, JSON.stringify(board));
  assert.ok(board.rows.length >= 1, 'the home trader is on the board');
  assert.ok(board.rows.every((r) => r.vendor.id !== STALL), 'the stall is not');
});

/** A stall placed nearly three hours ago, stocked with twelve pieces priced well under what a patron pays (36 gold), reckoned now. */
function patronFixture() {
  const placed = NOW - STALL_RENT_S + 600;
  const f = fixture({ stall: { until: NOW + 600, placed } });
  for (let i = 0; i < STALL_SLOTS; i++) f.listRow(`P${i}`, { at: placed + 60, price: 15 });
  return f;
}

test('patrons buy from a standing stall, never during a shift', async () => {
  const f = patronFixture();
  const r = await reckonPatrons(f.ctx, {}, ENV);
  assert.equal(r.towns, 1, 'the cron finds the town where only a stall stands');
  const sales = f.sql.prepare('SELECT * FROM market_patron_sales ORDER BY at').all();
  assert.ok(sales.length > 0, 'patrons bought from the stall');
  assert.ok(sales.every((s) => s.building_key === 0 && s.map === MAP && s.seller === 'player'));
  assert.ok(f.takings() > 0);
  const sold = sales[0].listing;

  // The same stall with that piece's shelf marked reckoned through this hour, as a running shift marks it.
  const g = patronFixture();
  g.sql.prepare('UPDATE market_listings SET patron_hour = ? WHERE id = ?').run(Math.floor(NOW / PATRON_HOUR_S), sold);
  await reckonPatrons(g.ctx, {}, ENV);
  assert.equal(g.sql.prepare('SELECT COUNT(*) AS n FROM market_patron_sales WHERE listing = ?').get(sold).n, 0);

  // A packed stall's stock is sold to nobody.
  const h = patronFixture();
  h.sql.prepare("UPDATE counter_stalls SET state = 'down', until = ? WHERE id = ?").run(NOW, STALL);
  const none = await reckonPatrons(h.ctx, { maps: [MAP] }, ENV);
  assert.equal(none.sold, 0);
});

test('a lapsed rental returns the goods', async () => {
  const f = fixture();
  for (let i = 0; i < 3; i++) assert.equal((await f.stock()).ok, true);
  const gold = f.takings();
  f.ctx.nowS = NOW + STALL_RENT_S;
  await settle(f.ctx, f.player);
  const rows = f.listings();
  assert.equal(rows.length, 3);
  for (const l of rows) {
    assert.equal(l.state, 'expired');
    const d = f.sql.prepare('SELECT * FROM market_deliveries WHERE id = ?').get(l.id);
    assert.equal(d?.why, 'returned', `listing ${l.id} comes back`); assert.equal(d.player, 'player'); assert.equal(d.char_id, A);
  }
  assert.equal(f.takings(), gold);

  // Taken back from anywhere while the stall stands: indoors, far off.
  const g = fixture();
  await g.stock();
  const [l] = g.listings();
  g.editSave(A, (s) => { s.interior = { building: { buildingKey: 1 } }; s.locationKey = 'interior'; s.world = worldAt([10, 0, 10], PX + 5, PY); });
  const back = await marketCancel(g.ctx, g.player, ENV, { character: A, listing: l.id, rid: g.rid() });
  assert.equal(back.ok, true, JSON.stringify(back));
  assert.equal(g.sql.prepare('SELECT why FROM market_deliveries WHERE id = ?').get(l.id).why, 'returned');
});

test('home traders are unchanged by stalls', async () => {
  const f = fixture({ home: true, stall: null });
  const home = { map: HOME_MAP, id: 'shelf1' };
  // A home trader is stocked from anywhere, as before.
  f.editSave(A, (s) => { s.world = worldAt([10, 0, 10], PX + 9, PY); });
  const listed = await f.stock({ to: home });
  assert.equal(listed.ok, true, JSON.stringify(listed));
  const page = await marketVendor(f.ctx, f.other, ENV, { vendor: home });
  assert.equal(page.vendor.buildingKey, 42); assert.equal(page.vendor.stall, undefined);
  assert.equal(page.rows.length, 1);
  const mine = await marketMyVendors(f.ctx, f.player, ENV, { character: A });
  assert.deepEqual(mine.traders.map((t) => [t.map, t.id, t.buildingKey]), [[HOME_MAP, 'shelf1', 42]]);
});

test('two houses in a town with the same station id: each owner stocks and is bought from at their own', async () => {
  const f = fixture({ home: true, stall: null });
  // The other account's house next door holds a station the client named the same.
  f.sql.prepare("INSERT INTO homes (map_id, building_key, player, char_id, owner_name, region, entry, price, bought_at) VALUES (?, 43, 'other', ?, 'Rival', ?, 'public', 1000, 1)")
    .run(HOME_MAP, O, REGION);
  f.sql.prepare("INSERT INTO home_decor (map_id, building_key, id, place, placed_at) VALUES (?, 43, 'shelf1', '{\"station\":\"vendor\"}', 1)").run(HOME_MAP);
  const shelf = { map: HOME_MAP, id: 'shelf1' };
  const list = async (who, as) => f.took(await marketList(f.ctx, as, ENV, {
    character: who, kind: 'item', item: armour(), pick: 0, price: 500, rid: f.rid(), currency: 'gold', realm: f.realmOf(who), vendor: shelf,
  }), who);
  const mine = await list(A, f.player);
  assert.equal(mine.ok, true, JSON.stringify(mine));
  const theirs = await list(O, f.other);
  assert.equal(theirs.ok, true, JSON.stringify(theirs));
  assert.equal((await vendorAt(f.db, shelf, NOW, 'player')).buildingKey, 42);
  assert.equal((await vendorAt(f.db, shelf, NOW, 'other')).buildingKey, 43);
  const rows = f.sql.prepare("SELECT id, seller FROM market_listings WHERE vendor_map = ? AND vendor_id = 'shelf1'").all(HOME_MAP);
  const of = (seller) => rows.find((r) => r.seller === seller).id;
  const bought = await marketBuy(f.ctx, f.other, ENV, { character: O, region: REGION, listing: of('player'), max: 500, rid: f.rid(), realm: f.realmOf(O), vendor: shelf, landed: true });
  assert.equal(bought.ok, true, JSON.stringify(bought));
  const back = await marketBuy(f.ctx, f.player, ENV, { character: B, region: REGION, listing: of('other'), max: 500, rid: f.rid(), realm: f.realmOf(B), vendor: shelf, landed: true });
  assert.equal(back.ok, true, JSON.stringify(back));
});

test('a stall\'s patron sales stay off the region\'s Traders board; a home trader\'s are on it', async () => {
  const f = patronFixture();
  const placed = NOW - STALL_RENT_S + 600;
  f.sql.prepare("INSERT INTO homes (map_id, building_key, player, char_id, owner_name, region, entry, price, bought_at) VALUES (?, 42, 'player', ?, 'Shopkeep', ?, 'public', 1000, 1)")
    .run(HOME_MAP, A, REGION);
  f.sql.prepare("INSERT INTO home_decor (map_id, building_key, id, place, placed_at) VALUES (?, 42, 'shelf1', '{\"station\":\"vendor\"}', 1)").run(HOME_MAP);
  for (let i = 0; i < STALL_SLOTS; i++) f.listRow(`Q${i}`, { at: placed + 60, price: 15, to: { map: HOME_MAP, id: 'shelf1' }, expires: NOW + 86_400 });
  await reckonPatrons(f.ctx, {}, ENV);
  const sales = f.sql.prepare('SELECT building_key FROM market_patron_sales').all();
  assert.ok(sales.some((s) => s.building_key === 0), 'patrons bought from the stall');
  assert.ok(sales.some((s) => s.building_key === 42), 'patrons bought from the home trader');
  const board = await marketVendors(f.ctx, f.other, ENV, { region: REGION, character: O });
  assert.equal(board.ok, true, JSON.stringify(board));
  assert.ok(board.patrons.some((p) => p.vendor === 'shelf1'), 'the home trader\'s patron sale is told');
  assert.ok(board.patrons.every((p) => p.vendor !== STALL), 'the stall\'s is not');
});
