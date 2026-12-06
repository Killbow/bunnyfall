// The Merchant's Counter, Phase C: the haggling shift at a market stall (server-account/src/counterShift.js with the
// stall's lookups in counterStall.js). The stall runs on the account's best home shop's cap and experience, deals the
// place's crowd (6 customers, 8 on market day; the band's noble weight) and sells only while its character stands at it.
// Runs on every real migration in node:sqlite.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { readFileSync, readdirSync } from 'node:fs';
import { counterShiftAct } from '../server-account/src/counterShift.js';
import { counterGold, COUNTER_LEAGUE_FACTION } from '../src/net/counterLaw.js';
import { counterSaleXp, COUNTER_REOPEN_S } from '../src/net/counterShopLaw.js';
import { stallMarketDay, STALL_RENT_S } from '../src/net/counterStallLaw.js';
import { goldSaleOf } from '../src/net/marketLaw.js';

const MIGRATIONS = new URL('../server-account/migrations/', import.meta.url);
const MAP = 1001, HOME_MAP = 2002, HOME_MAP2 = 3003;
const PX = 100, PY = 200;
const REGION = 17;
// A and B are one account's characters; A set the stall down.
const A = 'r' + 'a'.repeat(20), B = 'r' + 'b'.repeat(20);
const LEASE = 'f'.repeat(32);
const STALL = 'cstall-0123456789abcdef';
const STALL_AT = [403, 12, 400];
const armour = (templateIndex, name) => ({ templateIndex, group: 'Armor', stackCount: 1, value: 100000, currentCondition: 1000, maxCondition: 1000, name });
const STOCK = [['L1', armour(102, 'Cuirass')], ['L2', { ...armour(123, 'Claymore'), group: 'Weapons' }], ['L3', armour(104, 'Greaves')]];
/** The save's world checkpoint for a spot `at` (metres from the pixel's corner) in pixel (PX, PY). */
const worldAt = ([x, y, z]) => ({ pixel: { x: PX, y: PY }, nativeX: PX * 32768 + x * 40, nativeZ: (499 - PY) * 32768 + z * 40, y });
const ENV = { MARKS_OPEN: 'on', BOARD_OPEN: 'on', PROFESSIONS_OPEN: 'on' };

// The first hour on or after `from` whose market-day answer for MAP is `want`.
const hourWhen = (from, want) => { let t = from; while (stallMarketDay(MAP, t) !== want) t += 3600; return t; };
const OFF_DAY = hourWhen(1_800_000_000, false);
const MARKET_DAY = hourWhen(OFF_DAY, true);

/** `houses`: [{ map, building, xp, upgrades }] of the account. `home`: a vendor station in HOME_MAP/42 with stock. */
function fixture({ nowS = OFF_DAY, band = 'Steady', houses = [], home = false } = {}) {
  const sql = new DatabaseSync(':memory:');
  for (const f of readdirSync(MIGRATIONS).filter((n) => n.endsWith('.sql')).sort()) sql.exec(readFileSync(new URL(f, MIGRATIONS), 'utf8'));
  const stmt = (text, args = []) => {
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
  function batchNow(steps) {
    sql.exec('BEGIN');
    try { const result = steps.map((s) => s.runNow()); sql.exec('COMMIT'); return result; }
    catch (e) { sql.exec('ROLLBACK'); throw e; }
  }
  const blobs = new Map();
  const bucket = { async get(key) { const text = blobs.get(key); return text == null ? null : { arrayBuffer: async () => new TextEncoder().encode(text).buffer, text: async () => text }; },
    async put(key, text) { blobs.set(key, text); }, async delete(keys) { for (const k of Array.isArray(keys) ? keys : [keys]) blobs.delete(k); } };
  const player = { id: 'player', handle: 'Shopkeep' };
  sql.prepare("INSERT INTO players (id, handle, handle_lc, guest_name, created_at, last_seen) VALUES ('player', 'Shopkeep', 'shopkeep', 'guest', 1, 1)").run();
  const char = sql.prepare("INSERT INTO realm_characters (id, player, name, seq, lease, obj, created_at, updated_at, judged_seq) VALUES (?, 'player', ?, 1, ?, ?, 1, 1, 1)");
  char.run(A, 'Ada', LEASE, 'save-a'); char.run(B, 'Bea', LEASE, 'save-b');
  const saveOf = (where) => ({ level: 1, goldPieces: 0, items: [], skills: Array(35).fill(20), stats: { personality: 50 },
    factionRep: { ids: [COUNTER_LEAGUE_FACTION], rep: [0] }, ...where });
  // A stands outdoors 2 m from the stall; B stands in the home.
  blobs.set('save-a', JSON.stringify(saveOf({ locationKey: 'world', interior: null, world: worldAt([401, 12, 400]) })));
  blobs.set('save-b', JSON.stringify(saveOf({ interior: { building: { buildingType: 1, buildingKey: 42, regionIndex: REGION, townMapId: HOME_MAP } } })));
  sql.prepare(`INSERT INTO counter_stalls (id, player, char_id, owner_name, map_id, region, band, px, py, x, y, z, yaw, state, rented_at, placed_at, until)
    VALUES (?, 'player', ?, 'Shopkeep', ?, ?, ?, ?, ?, ?, ?, ?, 0, 'up', ?, ?, ?)`)
    .run(STALL, A, MAP, REGION, band, PX, PY, STALL_AT[0], STALL_AT[1], STALL_AT[2], nowS - 120, nowS - 60, nowS + STALL_RENT_S - 60);
  const homeRow = sql.prepare("INSERT INTO homes (map_id, building_key, player, char_id, owner_name, region, entry, price, bought_at) VALUES (?, ?, 'player', ?, 'Shopkeep', ?, 'public', 1000, 1)");
  for (const h of houses) {
    homeRow.run(h.map, h.building, A, REGION);
    if (h.xp || h.upgrades) sql.prepare('INSERT INTO counter_shops (map_id, building_key, xp, upgrades) VALUES (?, ?, ?, ?)').run(h.map, h.building, h.xp ?? 0, h.upgrades ?? '');
  }
  if (home) {
    if (!houses.some((h) => h.map === HOME_MAP && h.building === 42)) homeRow.run(HOME_MAP, 42, A, REGION);
    sql.prepare("INSERT INTO home_decor (map_id, building_key, id, place, placed_at) VALUES (?, 42, 'shelf1', '{\"station\":\"vendor\"}', 1)").run(HOME_MAP);
  }
  const list = sql.prepare(`INSERT INTO market_listings (id, seller, char_id, region, kind, units, own, bought, price, fee, at, expires_at, state, rid, n, currency, item, vendor_map, vendor_id)
    VALUES (?, 'player', ?, ?, 'item', 1, 1, 0, 500, 5, ?, ?, 'open', ?, 1, 'gold', ?, ?, ?)`);
  for (const [lid, item] of STOCK) list.run(lid, A, REGION, nowS - 10, nowS + STALL_RENT_S - 60, `rid-${lid}`, JSON.stringify(item), MAP, STALL);
  if (home) for (const [lid, item] of STOCK) list.run(`H${lid}`, A, REGION, nowS - 10, nowS + 86_400, `rid-H${lid}`, JSON.stringify(item), HOME_MAP, 'shelf1');
  const ctx = { db, bucket, nowS, rand: (a) => a.fill(7), runs: () => true };
  const chars = { a: { id: A, version: 0, seq: 1 }, b: { id: B, version: 0, seq: 1 } };
  const STALL_VENDOR = { map: MAP, id: STALL };
  let serial = 0;
  async function call(op, extra = {}, who = 'a') {
    const c = chars[who];
    const body = { id: c.id, lease: LEASE, seq: c.seq, version: c.version, txn: `counter_${++serial}`, op, vendor: STALL_VENDOR, ...extra };
    const r = await counterShiftAct(ctx, player, body, ENV);
    if (r.ok) { c.version = r.version; c.seq = r.realm?.seq ?? c.seq; }
    return { r, body };
  }
  const shiftOf = (who = 'a') => sql.prepare('SELECT state FROM counter_shifts WHERE character = ?').get(chars[who].id);
  const state = (who = 'a') => JSON.parse(shiftOf(who).state);
  const setState = (s, who = 'a') => sql.prepare('UPDATE counter_shifts SET state = ? WHERE character = ?').run(JSON.stringify(s), chars[who].id);
  const shopRow = (map, building) => sql.prepare('SELECT * FROM counter_shops WHERE map_id = ? AND building_key = ?').get(map, building) ?? null;
  const takings = () => Number(sql.prepare("SELECT gold FROM market_gold WHERE player = 'player' AND char_id = ?").get(A)?.gold ?? 0);
  const objOf = (who) => sql.prepare('SELECT obj FROM realm_characters WHERE id = ?').get(who).obj;
  const editSave = (who, fn) => { const save = JSON.parse(blobs.get(objOf(who))); fn(save); blobs.set(objOf(who), JSON.stringify(save)); };
  return { ctx, sql, call, state, setState, shopRow, takings, editSave };
}

// Deals the next customer and makes them one who pays at `pct` (the service keeps the customer; tests set it).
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

test('a stall shift uses the best home shop', async () => {
  const f = fixture({ houses: [{ map: HOME_MAP, building: 42, xp: 1800 }, { map: HOME_MAP2, building: 7, xp: 5300 }] });
  const open = await f.call('open');
  assert.equal(open.r.ok, true, JSON.stringify(open.r));
  assert.equal(open.r.view.shop.level, 3);
  assert.equal(open.r.view.shop.cap, 75_000);
  assert.equal(open.r.view.dayLeft, 75_000);
  assert.deepEqual(f.state().house, { map: HOME_MAP2, building: 7 });
  assert.equal(f.state().stall, true);
  assert.equal(open.r.view.stall, true, 'the view says it is a stall\'s shift');
  assert.deepEqual(open.r.view.house, { map: HOME_MAP2, building: 7 }, 'and which house it counts as');
  const { r, gold } = await dealSale(f, { worth: 100, pct: 150 });
  const xp = counterSaleXp(gold, 150);
  assert.ok(xp > 0);
  assert.equal(f.shopRow(HOME_MAP2, 7).xp, 5300 + xp, 'the best house earns');
  assert.equal(f.shopRow(HOME_MAP, 42).xp, 1800, 'the other house does not');
  assert.equal(r.view.shop.xp, 5300 + xp);
  // At 245 today, a 20-experience sale adds 5.
  f.sql.prepare('UPDATE counter_shops SET xp_today = 245 WHERE map_id = ? AND building_key = 7').run(HOME_MAP2);
  const s = f.state(); s.streak = 0; f.setState(s);
  const twenty = await dealSale(f, { worth: 2500, pct: 80 });
  assert.equal(counterSaleXp(twenty.gold, 80), 20);
  assert.equal(f.shopRow(HOME_MAP2, 7).xp, 5300 + xp + 5);
  assert.equal(f.shopRow(HOME_MAP2, 7).xp_today, 250);
  assert.equal(f.shopRow(HOME_MAP, 42).xp, 1800);
  const read = await f.call('read');
  assert.equal(read.r.view.shop.level, 3);
});

test('no house: a plain shop', async () => {
  const f = fixture();
  const open = await f.call('open');
  assert.equal(open.r.ok, true, JSON.stringify(open.r));
  assert.equal(open.r.view.shop.level, 1);
  assert.equal(open.r.view.shop.cap, 50_000);
  assert.equal(f.state().house, null);
  assert.equal(open.r.view.stall, true);
  assert.equal(open.r.view.house, null, 'a plain shop');
  const before = f.takings();
  const { gold } = await dealSale(f, { worth: 100, pct: 150 });
  assert.equal(f.takings() - before, goldSaleOf(0, gold).gets, 'the seller is paid');
  assert.equal(f.sql.prepare('SELECT COUNT(*) AS n FROM counter_shops').get().n, 0, 'no experience goes anywhere');
  const close = await f.call('close');
  assert.equal(close.r.ok, true, JSON.stringify(close.r));
  assert.equal(f.sql.prepare('SELECT COUNT(*) AS n FROM counter_shops').get().n, 0);
});

test('stall customers follow the place', async () => {
  const off = fixture({ houses: [{ map: HOME_MAP, building: 42, xp: 5300, upgrades: 'customers1 customers2 clientele1 sign' }] });
  assert.equal((await off.call('open')).r.ok, true);
  assert.equal(off.state().customers, 6, 'the house\'s upgrades do not change a stall\'s count');
  assert.deepEqual(off.state().draw, { clientele: 0, sign: false, budget: 0, noble: 1 });

  const market = fixture({ nowS: MARKET_DAY });
  assert.equal((await market.call('open')).r.ok, true);
  assert.equal(market.state().customers, 8);
  assert.equal(market.state().draw.budget, 5);

  const booming = fixture({ band: 'Booming' });
  assert.equal((await booming.call('open')).r.ok, true);
  assert.equal(booming.state().draw.noble, 1.5);
});

test('walking off ends the selling', async () => {
  const f = fixture();
  assert.equal((await f.call('open')).r.ok, true);
  const away = (s) => { s.world = worldAt([393, 12, 400]); };
  const back = (s) => { s.world = worldAt([401, 12, 400]); };
  f.editSave(A, away);
  assert.equal((await f.call('next')).r.error, 'counter-place');
  f.editSave(A, back);
  assert.equal((await f.call('next')).r.ok, true);
  f.editSave(A, away);
  assert.equal((await f.call('ask', { pct: 100 })).r.error, 'counter-place');
  f.editSave(A, (s) => { back(s); s.interior = { building: { buildingKey: 1 } }; s.locationKey = 'interior'; });
  assert.equal((await f.call('ask', { pct: 100 })).r.error, 'counter-place', 'indoors');
  f.editSave(A, away);
  const close = await f.call('close');
  assert.equal(close.r.ok, true, JSON.stringify(close.r));
  assert.equal(f.state().phase, 'done');
});

test('one shift per account still holds', async () => {
  const f = fixture({ home: true });
  const home = await f.call('open', { vendor: { map: HOME_MAP, id: 'shelf1' } }, 'b');
  assert.equal(home.r.ok, true, JSON.stringify(home.r));
  assert.equal((await f.call('open')).r.error, 'counter-account-busy');
  f.ctx.nowS += 30;
  assert.equal((await f.call('close', { vendor: { map: HOME_MAP, id: 'shelf1' } }, 'b')).r.ok, true);
  f.ctx.nowS += COUNTER_REOPEN_S - 1;
  assert.equal((await f.call('open')).r.error, 'counter-cooldown');
  f.ctx.nowS += 1;
  assert.equal((await f.call('open')).r.ok, true);
});

test('only the stall\'s character runs it', async () => {
  const f = fixture();
  f.editSave(B, (s) => { s.interior = null; s.locationKey = 'world'; s.world = worldAt([401, 12, 400]); });
  assert.equal((await f.call('open', {}, 'b')).r.error, 'counter-not-yours');
  assert.equal(f.sql.prepare('SELECT COUNT(*) AS n FROM counter_shifts').get().n, 0);
});

test('a lapsed or packed stall opens no shift', async () => {
  const f = fixture();
  f.sql.prepare("UPDATE counter_stalls SET state = 'down', until = ?").run(f.ctx.nowS);
  assert.equal((await f.call('open')).r.error, 'counter-place');
});

test('a shift kept before Phase C reads its house from map and building', async () => {
  const f = fixture({ home: true, houses: [{ map: HOME_MAP, building: 42, xp: 5300 }] });
  const open = await f.call('open', { vendor: { map: HOME_MAP, id: 'shelf1' } }, 'b');
  assert.equal(open.r.ok, true, JSON.stringify(open.r));
  const s = f.state('b');
  assert.equal('house' in s, false, 'a home shift keeps no house');
  assert.equal('stall' in s, false);
  assert.equal((await f.call('read', {}, 'b')).r.view.shop.level, 3);
});
