// The Merchant's Counter, Phase B, on the account service (server-account/src/counterShift.js): a shift reads its house's
// shop (level, per-shop cap, upgrades), adds experience in each sale's batch, pays the streak bonus once when the shift
// ends, keeps one shift per account with a reopen cooldown, and the account's trader limit follows its best shelf.
// Runs on every real migration in node:sqlite, with the Phase A rows written before 0251 lands.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { readFileSync, readdirSync } from 'node:fs';
import { counterShiftAct, counterShopOf } from '../server-account/src/counterShift.js';
import { vendorStockMaxOf } from '../server-account/src/counterShelf.js';
import { marketList } from '../server-account/src/market.js';
import { marketVendor } from '../server-account/src/marketVendors.js';
import { counterGold, COUNTER_LEAGUE_FACTION } from '../src/net/counterLaw.js';
import { counterSaleXp, COUNTER_REOPEN_S } from '../src/net/counterShopLaw.js';
import { VENDOR_STOCK_MAX } from '../src/net/vendorLaw.js';
import { utcDay } from '../src/net/marksLaw.js';
import { arenaMoveHome } from '../server-account/src/homes.js';
import { HOME_ARENA_MAP_ID, HOME_ARENA_CELL } from '../src/net/homeLaw.js';

const MIGRATIONS = new URL('../server-account/migrations/', import.meta.url);
const SHOP_MIGRATION = '0251';
const NOW = 1_800_000_000;
const DAY = utcDay(NOW);
const MAP = 1001;
const armour = (templateIndex, name) => ({ templateIndex, group: 'Armor', stackCount: 1, value: 100000, currentCondition: 1000, maxCondition: 1000, name });
const STOCK = [['L1', armour(102, 'Cuirass')], ['L2', { ...armour(123, 'Claymore'), group: 'Weapons' }], ['L3', armour(104, 'Greaves')]];
const A = 'r' + 'a'.repeat(20), B = 'r' + 'd'.repeat(20), OTHER = 'r' + 'c'.repeat(20);
const LEASE = 'b'.repeat(32);

// `before(sql)` runs on the Phase A schema, after the fixture's rows are in and before migration 0251 and later land.
function fixture({ xp = null, upgrades = '', before = null } = {}) {
  const sql = new DatabaseSync(':memory:');
  const files = readdirSync(MIGRATIONS).filter((n) => n.endsWith('.sql')).sort();
  const apply = (keep) => { for (const f of files.filter(keep)) sql.exec(readFileSync(new URL(f, MIGRATIONS), 'utf8')); };
  apply((f) => f < SHOP_MIGRATION);
  const stmt = (text, args = []) => {
    const runNow = () => { const r = sql.prepare(text).run(...args); return { meta: { changes: Number(r.changes), last_row_id: Number(r.lastInsertRowid) } }; };
    return {
      bind: (...values) => stmt(text, values),
      first: async () => sql.prepare(text).get(...args) ?? null,
      all: async () => ({ results: sql.prepare(text).all(...args) }),
      run: async () => runNow(),
      runNow,
    };
  };
  const db = { prepare: stmt, batch: async (steps) => batchNow(steps) };
  function batchNow(steps) {
    sql.exec('BEGIN');
    try { const result = steps.map((s) => s.runNow()); sql.exec('COMMIT'); return result; }
    catch (e) { sql.exec('ROLLBACK'); throw e; }
  }
  const blobs = new Map();
  const bucket = { async get(key) { const text = blobs.get(key); return text == null ? null : { arrayBuffer: async () => new TextEncoder().encode(text).buffer, text: async () => text }; },
    async put(key, text) { blobs.set(key, text); }, async delete(keys) { for (const k of Array.isArray(keys) ? keys : [keys]) blobs.delete(k); } };
  const player = { id: 'player', handle: 'Shopkeep' };
  for (const [p, handle] of [['player', 'Shopkeep'], ['other', 'Rival']]) {
    sql.prepare("INSERT INTO players (id, handle, handle_lc, guest_name, created_at, last_seen) VALUES (?, ?, lower(?), 'guest', 1, 1)").run(p, handle, handle);
  }
  const char = sql.prepare("INSERT INTO realm_characters (id, player, name, seq, lease, obj, created_at, updated_at, judged_seq) VALUES (?, ?, ?, 1, ?, ?, 1, 1, 1)");
  char.run(A, 'player', 'Ada', LEASE, 'save-a'); char.run(B, 'player', 'Cy', LEASE, 'save-b'); char.run(OTHER, 'other', 'Bo', LEASE, 'save-o');
  const home = sql.prepare("INSERT INTO homes (map_id, building_key, player, char_id, owner_name, region, entry, price, bought_at) VALUES (?, ?, ?, ?, ?, 17, 'public', 1000, 1)");
  home.run(MAP, 42, 'player', A, 'Shopkeep'); home.run(MAP, 43, 'other', OTHER, 'Rival'); home.run(MAP, 44, 'player', A, 'Shopkeep');
  const decor = sql.prepare("INSERT INTO home_decor (map_id, building_key, id, place, placed_at) VALUES (?, ?, ?, '{\"station\":\"vendor\"}', 1)");
  decor.run(MAP, 42, 'stall1'); decor.run(MAP, 43, 'stall2'); decor.run(MAP, 44, 'stall4');
  const list = sql.prepare(`INSERT INTO market_listings (id, seller, char_id, region, kind, units, own, bought, price, fee, at, expires_at, state, rid, n, currency, item, vendor_map, vendor_id)
    VALUES (?, 'player', ?, 17, 'item', 1, 1, 0, 500, 5, ?, ?, 'open', ?, 1, 'gold', ?, ?, 'stall1')`);
  for (const [lid, item] of STOCK) list.run(lid, A, NOW - 10, NOW + 86_400, `rid-${lid}`, JSON.stringify(item), MAP);
  const saveOf = (building) => ({ level: 1, goldPieces: 0, items: [armour(105, 'Gauntlets')], skills: Array(35).fill(20), stats: { personality: 50 },
    factionRep: { ids: [COUNTER_LEAGUE_FACTION], rep: [0] }, interior: { building: { buildingType: 1, buildingKey: building, regionIndex: 17, townMapId: MAP } } });
  blobs.set('save-a', JSON.stringify(saveOf(42))); blobs.set('save-b', JSON.stringify(saveOf(42)));
  before?.(sql);
  apply((f) => f >= SHOP_MIGRATION);
  if (xp != null || upgrades) {
    sql.prepare('INSERT INTO counter_shops (map_id, building_key, xp, upgrades) VALUES (?, 42, ?, ?)').run(MAP, xp ?? 0, upgrades);
  }
  const env = { MARKS_OPEN: 'on', BOARD_OPEN: 'on', PROFESSIONS_OPEN: 'on' };
  const ctx = { db, bucket, nowS: NOW, rand: (a) => a.fill(7), runs: () => true };
  const chars = { a: { id: A, version: 0, seq: 1 }, b: { id: B, version: 0, seq: 1 } };
  let serial = 0;
  async function call(op, extra = {}, who = 'a') {
    const c = chars[who];
    const body = { id: c.id, lease: LEASE, seq: c.seq, version: c.version, txn: `counter_${++serial}`, op, vendor: { map: MAP, id: 'stall1' }, ...extra };
    const r = await counterShiftAct(ctx, player, body, env);
    if (r.ok) { c.version = r.version; c.seq = r.realm?.seq ?? c.seq; }
    return { r, body };
  }
  const shiftOf = (who = 'a') => sql.prepare('SELECT state FROM counter_shifts WHERE character = ?').get(chars[who].id);
  const state = (who = 'a') => JSON.parse(shiftOf(who).state);
  const setState = (s, who = 'a') => sql.prepare('UPDATE counter_shifts SET state = ? WHERE character = ?').run(JSON.stringify(s), chars[who].id);
  const shop = () => sql.prepare('SELECT * FROM counter_shops WHERE map_id = ? AND building_key = 42').get(MAP) ?? null;
  const acct = () => sql.prepare("SELECT counter_ledger, counter_day, counter_today, counter_closed_at FROM players WHERE id = 'player'").get();
  const rep = (who = 'a') => {
    const row = sql.prepare('SELECT obj FROM realm_characters WHERE id = ?').get(chars[who].id);
    return JSON.parse(blobs.get(row.obj)).factionRep.rep[0];
  };
  return { ctx, sql, db, env, player, blobs, chars, call, state, setState, shop, acct, rep };
}

// Deals the next customer and makes them one who pays `gold` at `pct` (the service keeps the customer; tests set it).
async function dealSale(f, { worth = 100, pct = 150 } = {}) {
  const dealt = await f.call('next');
  assert.equal(dealt.r.ok, true, JSON.stringify(dealt.r));
  const s = f.state();
  s.customer.budget = 200; s.customer.worth = worth; s.customer.cap = 2 * worth; f.setState(s);
  const gold = counterGold(2 * worth, worth, pct);
  const sold = await f.call('ask', { pct });
  assert.equal(sold.r.outcome, 'sale', JSON.stringify(sold.r));
  assert.equal(sold.r.gold, gold);
  f.ctx.nowS += 15;
  return { ...sold, gold };
}

test('open snapshots the house\'s upgrades: a purchase mid-shift changes nothing until the next shift', async () => {
  const f = fixture();
  const open = await f.call('open');
  assert.equal(open.r.ok, true, JSON.stringify(open.r));
  const s = f.state();
  assert.equal(s.customers, 6); assert.deepEqual(s.draw, { clientele: 0, sign: false }); assert.equal(s.level, 1);
  f.sql.prepare("INSERT INTO counter_shops (map_id, building_key, xp, upgrades) VALUES (?, 42, 1750, 'customers1 clientele1')").run(MAP);
  for (let i = 0; i < 6; i++) {
    assert.equal((await f.call('next')).r.ok, true);
    assert.equal((await f.call('refuse')).r.ok, true);
    f.ctx.nowS += 15;
  }
  assert.equal(f.state().phase, 'done', 'the shift kept the six customers it opened with');
  assert.equal((await f.call('next')).r.error, 'counter-bad');
  f.ctx.nowS += COUNTER_REOPEN_S;
  assert.equal((await f.call('open')).r.ok, true);
  const next = f.state();
  assert.equal(next.customers, 8); assert.deepEqual(next.draw, { clientele: 1, sign: false }); assert.equal(next.level, 2);
});

test('the cap is the shop\'s own: 50,000 at level 1, 100,000 at level 5', async () => {
  const low = fixture();
  const a = await low.call('open');
  assert.deepEqual(a.r.view.shop, { level: 1, xp: 0, next: { level: 2, xp: 1750 }, cap: 50_000 });
  assert.equal(a.r.view.dayLeft, 50_000);
  const high = fixture({ xp: 14_000 });
  const b = await high.call('open');
  assert.deepEqual(b.r.view.shop, { level: 5, xp: 14_000, next: null, cap: 100_000 });
  assert.equal(b.r.view.dayLeft, 100_000);
  const read = await high.call('read');
  assert.equal(read.r.view.shop.cap, 100_000);
});

test('Review Focus 1: a level-1 shop on an account already past its cap opens full for today and deals nobody', async () => {
  const sold = (sql) => sql.prepare("UPDATE players SET counter_day = ?, counter_today = 60000 WHERE id = 'player'").run(DAY);
  const low = fixture({ before: sold });
  const { r } = await low.call('open');
  assert.equal(r.ok, true, JSON.stringify(r)); assert.equal(r.ended, 'cap');
  assert.equal(low.sql.prepare('SELECT COUNT(*) AS n FROM counter_shifts').get().n, 0, 'no shift opened');
  assert.equal(low.acct().counter_today, 60_000);
  const high = fixture({ xp: 14_000, before: sold });
  const open = await high.call('open');
  assert.equal(open.r.ok, true); assert.equal(open.r.ended, undefined); assert.equal(open.r.view.dayLeft, 40_000);
  const dealt = await high.call('next');
  assert.equal(dealt.r.view.phase, 'haggle', JSON.stringify(dealt.r));
});

test('a sale adds its experience to the house in its own batch, within the day\'s limit', async () => {
  const f = fixture();
  await f.call('open');
  const { r, gold } = await dealSale(f, { worth: 100, pct: 150 });
  const xp = counterSaleXp(gold, 150);
  assert.ok(xp > 0);
  assert.deepEqual({ ...f.shop() }, { map_id: MAP, building_key: 42, xp, xp_day: DAY, xp_today: xp, upgrades: '' });
  assert.equal(r.view.shop.xp, xp);
  // At 245 today, a 20-experience sale adds 5.
  f.sql.prepare('UPDATE counter_shops SET xp = 1000, xp_today = 245').run();
  const s = f.state(); s.streak = 0; f.setState(s);
  const twenty = await dealSale(f, { worth: 2500, pct: 80 });
  assert.equal(counterSaleXp(twenty.gold, 80), 20);
  assert.equal(f.shop().xp, 1005); assert.equal(f.shop().xp_today, 250);
  assert.equal(twenty.r.view.shop.xp, 1005);
  await dealSale(f, { worth: 2500, pct: 80 });
  assert.equal(f.shop().xp, 1005, 'the limit holds for the rest of the day');
});

test('Review Focus 5: a sale after midnight starts the day\'s experience and the account\'s day total over', async () => {
  const f = fixture();
  f.sql.prepare('INSERT INTO counter_shops (map_id, building_key, xp, xp_day, xp_today) VALUES (?, 42, 500, ?, 250)').run(MAP, DAY - 1);
  f.sql.prepare("UPDATE players SET counter_day = ?, counter_today = 50000 WHERE id = 'player'").run(DAY - 1);
  await f.call('open');
  const { gold, r } = await dealSale(f, { worth: 1000, pct: 150 });
  const xp = counterSaleXp(gold, 150);
  assert.equal(f.shop().xp_day, DAY); assert.equal(f.shop().xp_today, xp); assert.equal(f.shop().xp, 500 + xp);
  assert.equal(f.acct().counter_day, DAY); assert.equal(f.acct().counter_today, gold);
  assert.equal(r.view.dayLeft, 50_000 - gold);
});

test('Review Focus 2: a replayed sale or close moves experience, reputation and the day total once', async () => {
  const f = fixture();
  await f.call('open');
  const sold = await dealSale(f, { worth: 1000, pct: 150 });
  const second = await dealSale(f, { worth: 1000, pct: 150 });
  const after = { shop: { ...f.shop() }, acct: { ...f.acct() }, rep: f.rep() };
  const replay = await counterShiftAct(f.ctx, f.player, sold.body, f.env);
  assert.equal(replay.replayed, true); assert.equal(replay.gold, sold.gold);
  const replay2 = await counterShiftAct(f.ctx, f.player, second.body, f.env);
  assert.equal(replay2.replayed, true);
  assert.deepEqual({ shop: { ...f.shop() }, acct: { ...f.acct() }, rep: f.rep() }, after);
  const close = await f.call('close');
  assert.equal(close.r.ok, true, JSON.stringify(close.r));
  assert.deepEqual(close.r.bonus, { xp: Math.floor((sold.gold + second.gold) / 1000), rep: 2 });
  const closed = { shop: { ...f.shop() }, acct: { ...f.acct() }, rep: f.rep() };
  assert.equal(closed.shop.xp, after.shop.xp + close.r.bonus.xp);
  assert.equal(closed.rep, after.rep + 2);
  const again = await counterShiftAct(f.ctx, f.player, close.body, f.env);
  assert.equal(again.replayed, true); assert.deepEqual(again.bonus, close.r.bonus);
  assert.deepEqual({ shop: { ...f.shop() }, acct: { ...f.acct() }, rep: f.rep() }, closed);
});

test('a streak of three good sales pays its bonus on close; a walkout between resets it', async () => {
  const f = fixture();
  await f.call('open');
  let streakGold = 0;
  for (let i = 0; i < 3; i++) streakGold += (await dealSale(f, { worth: 1000, pct: 150 })).gold;
  const before = { xp: f.shop().xp, rep: f.rep() };
  assert.equal(f.state().streakGold, streakGold);
  const close = await f.call('close');
  assert.deepEqual(close.r.bonus, { xp: Math.floor(streakGold / 1000), rep: 3 });
  assert.equal(f.shop().xp, before.xp + Math.floor(streakGold / 1000));
  assert.equal(f.rep(), before.rep + 3, 'three League reputation for a streak of three');
  assert.equal(f.acct().counter_closed_at, f.ctx.nowS);

  const w = fixture();
  await w.call('open');
  await dealSale(w, { worth: 1000, pct: 150 });
  await w.call('next');
  const s = w.state(); s.customer.budget = 50; s.customer.mood = 0; s.customer.patience = 1; w.setState(s);
  assert.equal((await w.call('ask', { pct: 200 })).r.outcome, 'walk');
  w.ctx.nowS += 15;
  await dealSale(w, { worth: 1000, pct: 150 });
  const xp = w.shop().xp, rep = w.rep();
  const closed = await w.call('close');
  assert.equal(closed.r.bonus, undefined);
  assert.equal(w.shop().xp, xp); assert.equal(w.rep(), rep);
});

test('the last customer\'s settlement ends the shift and pays the streak bonus', async () => {
  const f = fixture();
  await f.call('open');
  const s = f.state(); s.index = 4; s.customers = 6; f.setState(s);
  const one = await dealSale(f, { worth: 1000, pct: 150 });
  assert.equal(one.r.view.phase, 'idle');
  const last = await dealSale(f, { worth: 1000, pct: 150 });
  assert.equal(last.r.view.phase, 'done');
  assert.deepEqual(last.r.bonus, { xp: Math.floor((one.gold + last.gold) / 1000), rep: 2 });
  assert.equal(f.acct().counter_closed_at, NOW + 15);
});

test('one shift per account: a second character cannot open while the first\'s shift runs', async () => {
  const f = fixture();
  assert.equal((await f.call('open')).r.ok, true);
  const b = await f.call('open', {}, 'b');
  assert.equal(b.r.error, 'counter-account-busy');
  const read = await f.call('read', {}, 'b');
  assert.equal(read.r.busy, true);
});

test('one shift per account holds inside the open\'s batch when another character opens first', async () => {
  const f = fixture();
  const real = f.db.batch;
  f.db.batch = async (steps) => {
    f.db.batch = real;
    f.sql.prepare('INSERT INTO counter_shifts (character, player, version, state, updated_at) VALUES (?, ?, 1, ?, ?)')
      .run(B, 'player', JSON.stringify({ phase: 'idle', started: NOW, map: MAP, vendor: 'stall1', building: 42, index: 0 }), NOW);
    return real(steps);
  };
  const { r } = await f.call('open');
  assert.equal(r.error, 'counter-account-busy', JSON.stringify(r));
  assert.equal(f.sql.prepare('SELECT COUNT(*) AS n FROM counter_shifts WHERE character = ?').get(A).n, 0);
});

test('the shop reopens 600 seconds after the account\'s last shift closed or expired', async () => {
  const f = fixture();
  await f.call('open');
  await f.call('close');
  f.ctx.nowS = NOW + COUNTER_REOPEN_S - 1;
  const early = await f.call('open');
  assert.equal(early.r.error, 'counter-cooldown'); assert.equal(early.r.until, NOW + COUNTER_REOPEN_S);
  assert.equal((await f.call('open', {}, 'b')).r.error, 'counter-cooldown', 'the cooldown is the account\'s');
  assert.equal((await f.call('read', {}, 'b')).r.until, NOW + COUNTER_REOPEN_S);
  f.ctx.nowS = NOW + COUNTER_REOPEN_S;
  assert.equal((await f.call('open')).r.ok, true);

  const e = fixture();
  await e.call('open');
  await dealSale(e, { worth: 1000, pct: 150 });
  await dealSale(e, { worth: 1000, pct: 150 });
  const xp = e.shop().xp, rep = e.rep();
  e.ctx.nowS = NOW + 3601;
  const expired = await e.call('open');
  assert.equal(expired.r.error, 'counter-cooldown'); assert.equal(expired.r.until, NOW + 3600 + COUNTER_REOPEN_S);
  e.ctx.nowS = NOW + 3600 + COUNTER_REOPEN_S;
  const reopened = await e.call('open');
  assert.equal(reopened.r.ok, true, JSON.stringify(reopened.r)); assert.equal(reopened.r.view.index, 0);
  assert.equal(reopened.r.bonus.rep, 2, 'the expired shift\'s streak is settled by the open that finds it');
  assert.equal(e.shop().xp, xp + reopened.r.bonus.xp); assert.equal(e.rep(), rep + 2);
  assert.equal(e.acct().counter_closed_at, NOW + 3600);
});

test('closing a shift that ran out its hour settles it from its expiry', async () => {
  const f = fixture();
  await f.call('open');
  await dealSale(f, { worth: 1000, pct: 150 });
  await dealSale(f, { worth: 1000, pct: 150 });
  f.ctx.nowS = NOW + 4000;
  assert.equal((await f.call('next')).r.error, 'counter-expired');
  const close = await f.call('close');
  assert.equal(close.r.ok, true, JSON.stringify(close.r)); assert.equal(close.r.bonus.rep, 2);
  assert.equal(f.acct().counter_closed_at, NOW + 3600);
  assert.equal((await f.call('close')).r.error, 'counter-expired');
  f.ctx.nowS = NOW + 3600 + COUNTER_REOPEN_S;
  assert.equal((await f.call('open')).r.ok, true);
});

test('a house\'s shop is deleted with the house', async () => {
  const f = fixture({ xp: 3000, upgrades: 'customers1' });
  assert.deepEqual(await counterShopOf(f.db, MAP, 42), { xp: 3000, xpDay: -1, xpToday: 0, upgrades: ['customers1'] });
  f.sql.prepare('DELETE FROM homes WHERE map_id = ? AND building_key = 42').run(MAP);
  assert.equal(f.shop(), null);
  assert.deepEqual(await counterShopOf(f.db, MAP, 42), { xp: 0, xpDay: -1, xpToday: 0, upgrades: [] });
});

test('the trader limit follows the best shelf of the account\'s houses; listings stay when it falls', async () => {
  const f = fixture({ xp: 5250, upgrades: 'shelf1' });
  assert.equal(await vendorStockMaxOf(f.db, 'player'), 80);
  assert.equal(await vendorStockMaxOf(f.db, 'player', () => false), VENDOR_STOCK_MAX);
  assert.equal(await vendorStockMaxOf(f.db, 'other'), VENDOR_STOCK_MAX);
  const fill = f.sql.prepare(`INSERT INTO market_listings (id, seller, char_id, region, kind, units, own, bought, price, fee, at, expires_at, state, rid, n, currency, item, vendor_map, vendor_id)
    VALUES (?, 'player', ?, 17, 'item', 1, 1, 0, 500, 5, ?, ?, 'open', ?, 1, 'gold', ?, ?, 'stall4')`);
  for (let i = STOCK.length; i < 79; i++) fill.run(`F${i}`, A, NOW - 10, NOW + 86_400, `rid-F${i}`, JSON.stringify(armour(102, 'Cuirass')), MAP);
  let seq = 1, n = 0;
  const list = async () => {
    const r = await marketList(f.ctx, f.player, f.env, { character: A, kind: 'item', item: armour(105, 'Gauntlets'), pick: 0, price: 500, rid: `list_${++n}_rid`,
      currency: 'gold', realm: { id: A, lease: LEASE, seq }, vendor: { map: MAP, id: 'stall4' } });
    if (r.realm?.seq) seq = r.realm.seq;
    return r;
  };
  const eightieth = await list();
  assert.equal(eightieth.ok, true, JSON.stringify(eightieth));
  const open = () => f.sql.prepare("SELECT COUNT(*) AS n FROM market_listings WHERE seller = 'player' AND state = 'open' AND vendor_id IS NOT NULL").get().n;
  assert.equal(open(), 80);
  const save = JSON.parse(f.blobs.get(f.sql.prepare('SELECT obj FROM realm_characters WHERE id = ?').get(A).obj));
  save.items.push(armour(105, 'Gauntlets'));
  const key = 'save-a2'; f.blobs.set(key, JSON.stringify(save)); f.sql.prepare('UPDATE realm_characters SET obj = ? WHERE id = ?').run(key, A);
  const full = await list();
  assert.equal(full.error, 'vendor-full', JSON.stringify(full)); assert.equal(full.max, 80);
  const shown = await marketVendor(f.ctx, f.player, f.env, { vendor: { map: MAP, id: 'stall4' } });
  assert.equal(shown.rows.length, 77, 'the trader shows every piece it holds up to the account\'s limit');
  // The house with the shelf changes hands: the limit falls back, the listings stay, new ones wait.
  f.sql.prepare("UPDATE homes SET player = 'other', char_id = ? WHERE map_id = ? AND building_key = 42").run(OTHER, MAP);
  assert.equal(await vendorStockMaxOf(f.db, 'player'), VENDOR_STOCK_MAX);
  assert.equal(open(), 80);
  const fell = await list();
  assert.equal(fell.error, 'vendor-full'); assert.equal(fell.max, VENDOR_STOCK_MAX);
});

test('migration 0251 lands on a database with Phase A rows; a shift opened before it runs as a plain shop', async () => {
  const phaseA = { shift: '07070707', map: MAP, vendor: 'stall1', building: 42, region: 17, started: NOW - 60, index: 0, phase: 'idle',
    customer: null, streak: 2, sold: 2, earned: 400, offers: 2, dealtAt: NOW - 30 };
  const f = fixture({
    before: (sql) => {
      sql.prepare("UPDATE players SET counter_ledger = 400, counter_day = ?, counter_today = 400 WHERE id = 'player'").run(DAY);
      sql.prepare("INSERT INTO counter_shifts (character, player, version, state, updated_at) VALUES (?, 'player', 3, ?, ?)").run(A, JSON.stringify(phaseA), NOW - 30);
    },
  });
  assert.deepEqual({ ...f.acct() }, { counter_ledger: 400, counter_day: DAY, counter_today: 400, counter_closed_at: 0 });
  f.chars.a.version = 3;
  const read = await f.call('read');
  assert.equal(read.r.ok, true);
  assert.deepEqual(read.r.view.shop, { level: 1, xp: 0, next: { level: 2, xp: 1750 }, cap: 50_000 });
  assert.equal(read.r.view.dayLeft, 50_000 - 400);
  const dealt = await f.call('next');
  assert.equal(dealt.r.view.phase, 'haggle', JSON.stringify(dealt.r));
  const s = f.state(); s.index = 6; f.setState(s);
  const left = await f.call('refuse');
  assert.equal(left.r.view.phase, 'done', 'a Phase A shift keeps its six customers');
  assert.deepEqual(left.r.bonus, { xp: 0, rep: 2 }, 'its streak still pays reputation; its gold before Phase B is not counted');
});

test('a home moved out of the arena keeps its shop: experience, the day\'s count and upgrades', async () => {
  const f = fixture();
  const [cx, cy] = HOME_ARENA_CELL;
  const from = (cx << 16) | (cy << 8) | 5, to = ((cx + 1) << 16) | (cy << 8) | 5;
  f.sql.prepare("INSERT INTO homes (map_id, building_key, player, char_id, owner_name, region, entry, price, bought_at) VALUES (?, ?, 'player', ?, 'Shopkeep', 17, 'public', 1000, 1)")
    .run(HOME_ARENA_MAP_ID, from, A);
  f.sql.prepare("INSERT INTO counter_shops (map_id, building_key, xp, xp_day, xp_today, upgrades) VALUES (?, ?, 6000, ?, 120, 'customers1 shelf1')").run(HOME_ARENA_MAP_ID, from, DAY);
  const r = await arenaMoveHome(f.ctx, f.player, { mapId: HOME_ARENA_MAP_ID, from, to, character: A });
  assert.equal(r.ok, true, JSON.stringify(r));
  const shops = f.sql.prepare('SELECT building_key, xp, xp_day, xp_today, upgrades FROM counter_shops WHERE map_id = ?').all(HOME_ARENA_MAP_ID).map((x) => ({ ...x }));
  assert.deepEqual(shops, [{ building_key: to, xp: 6000, xp_day: DAY, xp_today: 120, upgrades: 'customers1 shelf1' }], 'the old key\'s row went with the old house');
  assert.deepEqual(await counterShopOf(f.db, HOME_ARENA_MAP_ID, to), { xp: 6000, xpDay: DAY, xpToday: 120, upgrades: ['customers1', 'shelf1'] });
});
