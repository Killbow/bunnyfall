// The Merchant's Counter on the account service (server-account/src/counterShift.js): a shift deals customers one at a
// time, rules every offer, and pays each sale in one batch. Runs on every real migration in node:sqlite.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { readFileSync, readdirSync } from 'node:fs';
import { counterShiftAct } from '../server-account/src/counterShift.js';
import { counterGold, COUNTER_LEAGUE_FACTION } from '../src/net/counterLaw.js';
import { goldSaleOf } from '../src/net/marketLaw.js';
import { utcDay } from '../src/net/marksLaw.js';

const MIGRATIONS = new URL('../server-account/migrations/', import.meta.url);
const NOW = 1_800_000_000;
const MAP = 1001;
const armour = (templateIndex, name) => ({ templateIndex, group: 'Armor', stackCount: 1, value: 100000, currentCondition: 1000, maxCondition: 1000, name });
// Worth 100, 150 and 80 (patronWorth): caps 200, 300 and 160.
const STOCK = [['L1', armour(102, 'Cuirass')], ['L2', { ...armour(123, 'Claymore'), group: 'Weapons' }], ['L3', armour(104, 'Greaves')]];

function fixture({ building = 42 } = {}) {
  const sql = new DatabaseSync(':memory:');
  for (const f of readdirSync(MIGRATIONS).filter((n) => n.endsWith('.sql')).sort()) sql.exec(readFileSync(new URL(f, MIGRATIONS), 'utf8'));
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
  // A batch runs whole inside one tick, as D1 runs it as one transaction: no other request reads its rows half-written
  // or opens a transaction inside it, so concurrent requests meet only the real guards.
  function batchNow(steps) {
    sql.exec('BEGIN');
    try { const result = steps.map((s) => s.runNow()); sql.exec('COMMIT'); return result; }
    catch (e) { sql.exec('ROLLBACK'); throw e; }
  }
  const blobs = new Map();
  const bucket = { async get(key) { const text = blobs.get(key); return text == null ? null : { arrayBuffer: async () => new TextEncoder().encode(text).buffer, text: async () => text }; },
    async put(key, text) { blobs.set(key, text); }, async delete(keys) { for (const k of Array.isArray(keys) ? keys : [keys]) blobs.delete(k); } };
  const id = 'r' + 'a'.repeat(20), lease = 'b'.repeat(32), other = 'r' + 'c'.repeat(20);
  const player = { id: 'player', handle: 'Shopkeep' };
  for (const [p, handle] of [['player', 'Shopkeep'], ['other', 'Rival']]) {
    sql.prepare("INSERT INTO players (id, handle, handle_lc, guest_name, created_at, last_seen) VALUES (?, ?, lower(?), 'guest', 1, 1)").run(p, handle, handle);
  }
  sql.prepare("INSERT INTO realm_characters (id, player, name, seq, lease, obj, created_at, updated_at, judged_seq) VALUES (?, 'player', 'Ada', 1, ?, 'save', 1, 1, 1)").run(id, lease);
  sql.prepare("INSERT INTO realm_characters (id, player, name, seq, lease, obj, created_at, updated_at, judged_seq) VALUES (?, 'other', 'Bo', 1, ?, 'other-save', 1, 1, 1)").run(other, lease);
  const home = sql.prepare("INSERT INTO homes (map_id, building_key, player, char_id, owner_name, region, entry, price, bought_at) VALUES (?, ?, ?, ?, ?, 17, 'public', 1000, 1)");
  home.run(MAP, 42, 'player', id, 'Shopkeep'); home.run(MAP, 43, 'other', other, 'Rival');
  const decor = sql.prepare("INSERT INTO home_decor (map_id, building_key, id, place, placed_at) VALUES (?, ?, ?, '{\"station\":\"vendor\"}', 1)");
  decor.run(MAP, 42, 'stall1'); decor.run(MAP, 43, 'stall2');
  const list = sql.prepare(`INSERT INTO market_listings (id, seller, char_id, region, kind, units, own, bought, price, fee, at, expires_at, state, rid, n, currency, item, vendor_map, vendor_id)
    VALUES (?, 'player', ?, 17, 'item', 1, 1, 0, 500, 5, ?, ?, 'open', ?, 1, 'gold', ?, ?, 'stall1')`);
  for (const [lid, item] of STOCK) list.run(lid, id, NOW - 10, NOW + 86_400, `rid-${lid}`, JSON.stringify(item), MAP);
  const save = { level: 1, goldPieces: 0, items: [], skills: Array(35).fill(20), stats: { personality: 50 },
    factionRep: { ids: [COUNTER_LEAGUE_FACTION], rep: [0] }, interior: { building: { buildingType: 1, buildingKey: building, regionIndex: 17, townMapId: MAP } } };
  blobs.set('save', JSON.stringify(save));
  const env = { MARKS_OPEN: 'on', BOARD_OPEN: 'on', PROFESSIONS_OPEN: 'on' };
  const ctx = { db, bucket, nowS: NOW, rand: (a) => a.fill(7), runs: () => true };
  let serial = 0, version = 0, seq = 1;
  async function call(op, extra = {}) {
    const body = { id, lease, seq, version, txn: `counter_${++serial}`, op, vendor: { map: MAP, id: 'stall1' }, ...extra };
    const r = await counterShiftAct(ctx, player, body, env);
    if (r.ok) { version = r.version; seq = r.realm?.seq ?? seq; }
    return { r, body };
  }
  const state = () => JSON.parse(sql.prepare('SELECT state FROM counter_shifts').get().state);
  const setState = (s) => sql.prepare('UPDATE counter_shifts SET state = ?').run(JSON.stringify(s));
  const shelfGold = () => sql.prepare("SELECT COALESCE(SUM(gold), 0) AS g FROM market_gold WHERE player = 'player'").get().g;
  const storedVersion = () => sql.prepare('SELECT version FROM counter_shifts').get()?.version ?? 0;
  return { ctx, sql, env, player, id, lease, blobs, call, state, setState, shelfGold, storedVersion };
}
const down5 = (n) => Math.max(10, Math.floor(n / 5) * 5);
const SECRET = /"(budget|patience|mood|cap|readPick|secret|seed)"/;
// The view's shop says the house's day cap in the open (Phase B); every other `cap` is a customer's and stays secret.
const SHOP_KEYS = ['cap', 'level', 'next', 'xp'];
const bare = (r) => JSON.stringify(r, (k, v) => {
  if (k !== 'shop' || v == null) return v;
  assert.deepEqual(Object.keys(v).sort(), SHOP_KEYS);
  return undefined;
});

test('open then next deals a customer whose budget, patience, mood and cap never leave the service', async () => {
  const f = fixture();
  const open = await f.call('open');
  assert.equal(open.r.ok, true, JSON.stringify(open.r));
  assert.equal(open.r.view.phase, 'idle'); assert.equal(open.r.view.customer, null); assert.equal(open.r.view.dayLeft, 50_000);
  const { r } = await f.call('next');
  assert.equal(r.ok, true, JSON.stringify(r));
  assert.equal(r.view.phase, 'haggle'); assert.equal(r.view.index, 1);
  assert.ok(r.view.customer && STOCK.some(([lid]) => lid === r.view.customer.want), JSON.stringify(r.view));
  assert.doesNotMatch(bare(r), SECRET);
  const kept = f.state();
  const secret = kept.customer;
  assert.equal(typeof secret.budget, 'number', 'the service keeps the customer whole');
  assert.equal(typeof secret.readPick, 'number');
  assert.equal('secret' in kept, false, 'each customer is drawn from fresh bytes the shift never keeps');
  assert.equal('seed' in kept, false);
  assert.equal(secret.res, 0x07070707, 'res is the service\'s own fresh draw');
  assert.equal(r.view.customer.res, secret.res);
  for (const row of f.sql.prepare('SELECT result FROM counter_txns').all()) assert.doesNotMatch(bare(JSON.parse(row.result)), SECRET);
  const read = await f.call('read');
  assert.equal(read.r.ok, true); assert.deepEqual(read.r.view.customer, r.view.customer);
  assert.doesNotMatch(bare(read.r), SECRET);
});

test('each customer is drawn from fresh random bytes, and a replayed next returns the stored customer without a new draw', async () => {
  const f = fixture();
  let k = 0;
  const draws = [];
  f.ctx.rand = (a) => { draws.push(a.length); for (let i = 0; i < a.length; i++) a[i] = (k * 97 + i * 31 + 11) & 255; k++; return a; };
  await f.call('open');
  draws.length = 0;
  const first = await f.call('next');
  assert.ok(draws.includes(16), 'next draws 16 fresh bytes for the customer');
  const dealt = f.state().customer;
  const n = k;
  const replay = await counterShiftAct(f.ctx, f.player, first.body, f.env);
  assert.equal(replay.replayed, true);
  assert.deepEqual(replay.view.customer, first.r.view.customer, 'the stored customer, not a new one');
  assert.equal(k, n, 'a replay draws nothing');
  assert.deepEqual(f.state().customer, dealt);
  await f.call('refuse'); f.ctx.nowS += 15;
  await f.call('next');
  const { index: _a, res: _b, listed: _c, ...one } = dealt;
  const { index: _d, res: _e, listed: _f, ...two } = f.state().customer;
  assert.notDeepEqual(two, one, 'the next customer is a fresh draw');
});

test('a read with no shift answers before the save is fetched; the view carries the account ledger', async () => {
  const f = fixture();
  f.sql.prepare("UPDATE players SET counter_ledger = 12345 WHERE id = 'player'").run();
  const get = f.ctx.bucket.get;
  let fetched = 0;
  f.ctx.bucket = { ...f.ctx.bucket, get: (key) => { fetched++; return get(key); } };
  const none = await f.call('read');
  assert.deepEqual(none.r, { ok: true, version: 0, view: null });
  assert.equal(fetched, 0, 'no save fetched to say there is no shift');
  const open = await f.call('open');
  assert.equal(open.r.view.ledger, 12345);
  await f.call('next');
  const c = f.state().customer;
  const pct = down5(c.budget);
  const { r } = await f.call('ask', { pct });
  assert.equal(r.outcome, 'sale');
  assert.equal(r.view.ledger, 12345 + r.gold, 'the sale is in the ledger the answer shows');
  assert.equal((await f.call('read')).r.view.ledger, 12345 + r.gold);
});

test('a Merchants\' League member earns more reputation from a sale', async () => {
  const f = fixture();
  const save = JSON.parse(f.blobs.get('save'));
  save.modData = { BunnyGuilds: { merchants: { rank: 0, joinedAt: 1 } } };
  f.blobs.set('save', JSON.stringify(save));
  await f.call('open'); await f.call('next');
  const s = f.state(); s.customer.budget = 150; f.setState(s);
  const { r } = await f.call('ask', { pct: 150 });
  assert.equal(r.outcome, 'sale', JSON.stringify(r)); assert.equal(r.rep, 2, 'a member\'s good sale gives 2, not 1');
  const row = f.sql.prepare('SELECT obj FROM realm_characters WHERE id = ?').get(f.id);
  assert.equal(JSON.parse(f.blobs.get(row.obj)).factionRep.rep[0], 2);
});

test('the shift says which trader it is kept at, on read and on every answer', async () => {
  const f = fixture();
  const none = await f.call('read');
  assert.equal(none.r.ok, true); assert.equal(none.r.view, null);
  const open = await f.call('open');
  assert.deepEqual(open.r.view.vendor, { map: MAP, id: 'stall1' });
  const { r } = await f.call('next');
  assert.deepEqual(r.view.vendor, { map: MAP, id: 'stall1' });
  const read = await f.call('read');
  assert.equal(read.r.view.phase, 'haggle');
  assert.deepEqual(read.r.view.vendor, { map: MAP, id: 'stall1' }, 'a client entering a home can tell whether this is the shift\'s shop');
  assert.doesNotMatch(bare(read.r), SECRET);
});

test('the next customer comes no sooner than 15 seconds after the last walked in', async () => {
  const f = fixture();
  await f.call('open');
  assert.equal((await f.call('next')).r.ok, true);
  assert.equal((await f.call('refuse')).r.ok, true);
  assert.equal((await f.call('next')).r.error, 'counter-too-soon');
  f.ctx.nowS += 15;
  const { r } = await f.call('next');
  assert.equal(r.ok, true, JSON.stringify(r)); assert.equal(r.view.index, 2);
});

test('an offer within the secret budget sells, pays the seller once, and a replay pays nothing more', async () => {
  const f = fixture();
  await f.call('open'); await f.call('next');
  const c = f.state().customer;
  const pct = down5(c.budget);
  const { r, body } = await f.call('ask', { pct });
  assert.equal(r.ok, true, JSON.stringify(r)); assert.equal(r.outcome, 'sale');
  const gold = counterGold(c.cap, c.worth, pct);
  const { gets } = goldSaleOf(0, gold);
  assert.equal(r.gold, gold);
  assert.doesNotMatch(bare(r), SECRET);
  assert.equal(f.sql.prepare('SELECT state FROM market_listings WHERE id = ?').get(c.want).state, 'sold');
  assert.equal(f.shelfGold(), gets);
  const faucet = f.sql.prepare("SELECT gold, n FROM realm_faucets WHERE kind = 'counter'").get();
  assert.equal(faucet.gold, gets); assert.equal(faucet.n, 1);
  const p = f.sql.prepare("SELECT counter_ledger, counter_today, counter_day FROM players WHERE id = 'player'").get();
  assert.equal(p.counter_ledger, gold); assert.equal(p.counter_today, gold); assert.equal(p.counter_day, utcDay(NOW));
  const sale = f.sql.prepare('SELECT * FROM counter_sales').get();
  assert.equal(sale.listing, c.want); assert.equal(sale.price, gold); assert.equal(sale.gets, gets); assert.equal(sale.pct, pct);
  assert.equal(r.view.sold, 1); assert.equal(r.view.earned, gold); assert.equal(r.view.dayLeft, 50_000 - gold); assert.equal(r.view.phase, 'idle');
  const replay = await counterShiftAct(f.ctx, f.player, body, f.env);
  assert.equal(replay.replayed, true); assert.equal(replay.gold, gold);
  assert.equal(f.shelfGold(), gets);
  assert.equal(f.sql.prepare('SELECT COUNT(*) AS n FROM counter_sales').get().n, 1);
});

test('a sale at or above worth pays League reputation into the save and names the title it crosses', async () => {
  const f = fixture();
  f.sql.prepare("UPDATE players SET counter_ledger = 9990 WHERE id = 'player'").run();
  await f.call('open'); await f.call('next');
  const s = f.state(); s.customer.budget = 150; f.setState(s);
  const { r, body } = await f.call('ask', { pct: 150 });
  assert.equal(r.outcome, 'sale', JSON.stringify(r)); assert.equal(r.rep, 1); assert.equal(r.realm.seq, 2); assert.equal(r.title, 'peddler');
  assert.equal(r.view.streak, 1);
  const row = f.sql.prepare('SELECT seq, obj FROM realm_characters WHERE id = ?').get(f.id);
  assert.equal(row.seq, 2); assert.equal(JSON.parse(f.blobs.get(row.obj)).factionRep.rep[0], 1);
  const replay = await counterShiftAct(f.ctx, f.player, body, f.env);
  assert.equal(replay.replayed, true); assert.equal(replay.realm.seq, 2);
  assert.equal(f.sql.prepare('SELECT seq FROM realm_characters WHERE id = ?').get(f.id).seq, 2);
});

test('a listing sold before the offer lands answers gone, pays nothing and keeps the streak', async () => {
  const f = fixture();
  await f.call('open'); await f.call('next');
  const s = f.state(); s.streak = 2; f.setState(s);
  f.sql.prepare("UPDATE market_listings SET state = 'sold' WHERE id = ?").run(s.customer.want);
  const { r } = await f.call('ask', { pct: 10 });
  assert.equal(r.ok, true, JSON.stringify(r)); assert.equal(r.outcome, 'gone');
  assert.equal(r.view.streak, 2); assert.equal(r.view.phase, 'idle'); assert.equal(r.view.customer, null);
  assert.equal(f.shelfGold(), 0);
  assert.equal(f.sql.prepare('SELECT COUNT(*) AS n FROM counter_sales').get().n, 0);
});

test('with less of the day\'s counter gold left than any piece could fetch, the shift ends on the cap', async () => {
  const f = fixture();
  f.sql.prepare("UPDATE players SET counter_day = ?, counter_today = ? WHERE id = 'player'").run(utcDay(NOW), 50_000 - 150);
  assert.equal((await f.call('open')).r.ok, true);
  const { r } = await f.call('next');
  assert.equal(r.ok, true, JSON.stringify(r)); assert.equal(r.ended, 'cap'); assert.equal(r.view.dayLeft, 150);
  assert.equal(f.state().phase, 'done');
  assert.equal((await f.call('next')).r.error, 'counter-bad');
});

test('bad offers and offers out of turn are refused without moving the shift', async () => {
  const f = fixture();
  await f.call('open');
  const idle = f.storedVersion();
  assert.equal((await f.call('ask', { pct: 50 })).r.error, 'counter-bad');
  assert.equal(f.storedVersion(), idle);
  await f.call('next');
  const dealt = f.storedVersion();
  for (const pct of [7, 205, 'x']) assert.equal((await f.call('ask', { pct })).r.error, 'counter-bad', String(pct));
  assert.equal(f.storedVersion(), dealt);
});

test('the counter opens only at the character\'s own trader in the home they stand in', async () => {
  const away = fixture({ building: 43 });
  assert.equal((await away.call('open')).r.error, 'counter-place');
  const f = fixture();
  assert.equal((await f.call('open', { vendor: { map: MAP, id: 'stall2' } })).r.error, 'counter-not-yours');
  assert.equal((await f.call('open', { vendor: { map: MAP, id: 'nostall' } })).r.error, 'counter-place');
  f.ctx.runs = () => false;
  assert.equal((await f.call('open')).r.error, 'counter-off');
  f.ctx.runs = () => true;
  f.sql.prepare("UPDATE market_listings SET state = 'cancelled'").run();
  assert.equal((await f.call('open')).r.error, 'counter-empty');
});

test('the lease, the revision and the hour of the shift are enforced', async () => {
  const f = fixture();
  const { body } = await f.call('open');
  assert.equal((await counterShiftAct(f.ctx, f.player, { ...body, txn: 'another_one', op: 'next', lease: 'c'.repeat(32) }, f.env)).error, 'lease');
  assert.equal((await counterShiftAct(f.ctx, f.player, { ...body, txn: 'another_one', op: 'next', version: 0 }, f.env)).error, 'counter-version');
  f.ctx.nowS += 3601;
  assert.equal((await f.call('next')).r.error, 'counter-expired');
  // Phase B: the account reopens 600 seconds after the shift ran out its hour.
  f.ctx.nowS += 599;
  const again = await f.call('open');
  assert.equal(again.r.ok, true, JSON.stringify(again.r)); assert.equal(again.r.view.index, 0);
});

test('a shift marks its shelf as reckoned for patrons through the hour it runs', async () => {
  const f = fixture();
  await f.call('open');
  for (const row of f.sql.prepare('SELECT patron_hour FROM market_listings').all()) assert.equal(row.patron_hour, Math.floor(NOW / 3600));
});

test('two offers sent at once with different request ids sell the piece once', async () => {
  const f = fixture();
  const { body } = await f.call('open'); await f.call('next');
  const c = f.state().customer;
  const ask = { ...body, op: 'ask', pct: down5(c.budget), version: f.storedVersion() };
  const results = await Promise.allSettled(['parallel_1', 'parallel_2'].map((txn) => counterShiftAct(f.ctx, f.player, { ...ask, txn }, f.env)));
  assert.equal(results.filter((r) => r.status === 'fulfilled' && r.value.outcome === 'sale').length, 1, JSON.stringify(results));
  // The loser's batch ran and failed its own guards (the realm record's seq or the shift's version), then answered so.
  const lost = results.find((r) => r.status !== 'fulfilled' || r.value.outcome !== 'sale');
  assert.equal(lost.status, 'fulfilled', String(lost.reason)); assert.ok(['seq', 'counter-version'].includes(lost.value.error), JSON.stringify(lost.value));
  assert.equal(f.shelfGold(), goldSaleOf(0, counterGold(c.cap, c.worth, ask.pct)).gets);
  assert.equal(f.sql.prepare('SELECT COUNT(*) AS n FROM counter_sales').get().n, 1);
});

test('a closed shop reopens fresh once the cooldown has run (Phase B: 600 s, longer than the walk-in gap)', async () => {
  const f = fixture();
  await f.call('open');
  assert.equal((await f.call('next')).r.ok, true);
  assert.equal((await f.call('close')).r.ok, true);
  assert.equal((await f.call('open')).r.error, 'counter-cooldown');
  f.ctx.nowS += 600;
  const reopened = await f.call('open');
  assert.equal(reopened.r.ok, true, JSON.stringify(reopened.r)); assert.equal(reopened.r.view.index, 0);
  const { r } = await f.call('next');
  assert.equal(r.ok, true, JSON.stringify(r)); assert.equal(r.view.phase, 'haggle');
});

// Runs the next batch only after `tamper` has changed the world, as another request landing between the service's
// reads and its batch would: the guards inside the batch are all that stands in the way.
function raceBatch(f, tamper) {
  const real = f.ctx.db.batch;
  f.ctx.db.batch = async (steps) => { f.ctx.db.batch = real; tamper(); return real(steps); };
}
for (const [what, tamper, ended] of [
  ['the piece sells elsewhere', (f, c) => f.sql.prepare("UPDATE market_listings SET state = 'sold' WHERE id = ?").run(c.want), undefined],
  ['the day\'s counter gold runs out', (f) => f.sql.prepare("UPDATE players SET counter_day = ?, counter_today = 49990 WHERE id = 'player'").run(utcDay(NOW)), 'cap'],
]) {
  test(`a sale is refused inside its batch when ${what} after the offer was read, and its retry answers gone`, async () => {
    const f = fixture();
    await f.call('open'); await f.call('next');
    const s = f.state(); s.customer.budget = 150; f.setState(s);
    const version = f.storedVersion();
    const before = f.sql.prepare('SELECT seq, obj FROM realm_characters WHERE id = ?').get(f.id);
    raceBatch(f, () => tamper(f, s.customer));
    const body = { id: f.id, lease: f.lease, seq: 1, version, txn: 'raced_offer', op: 'ask', pct: 150, vendor: { map: MAP, id: 'stall1' } };
    await assert.rejects(counterShiftAct(f.ctx, f.player, body, f.env), /CHECK constraint/);
    assert.equal(f.shelfGold(), 0);
    assert.equal(f.sql.prepare('SELECT COUNT(*) AS n FROM counter_sales').get().n, 0);
    assert.equal(f.sql.prepare("SELECT COUNT(*) AS n FROM realm_faucets WHERE kind = 'counter'").get().n, 0);
    assert.equal(f.sql.prepare("SELECT counter_ledger FROM players WHERE id = 'player'").get().counter_ledger, 0);
    assert.equal(f.storedVersion(), version, 'the shift did not move');
    assert.deepEqual(f.sql.prepare('SELECT seq, obj FROM realm_characters WHERE id = ?').get(f.id), before, 'no reputation was written');
    assert.equal([...f.blobs.keys()].length, 1, 'the unwritten record was dropped');
    const retry = await counterShiftAct(f.ctx, f.player, body, f.env);
    assert.equal(retry.ok, true, JSON.stringify(retry)); assert.equal(retry.outcome, 'gone'); assert.equal(retry.ended, ended);
    assert.equal(f.shelfGold(), 0);
    assert.equal(f.sql.prepare('SELECT COUNT(*) AS n FROM counter_sales').get().n, 0);
  });
}
