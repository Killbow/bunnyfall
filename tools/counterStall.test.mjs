// The Merchant's Counter, Phase C, the market stall on the account service (server-account/src/counterStall.js): a
// stall is rented at the yard for nothing, paid for when set down outdoors within reach and apart from the others,
// renewed, repriced and packed up; "near" lists the standing ones. Runs on every real migration in node:sqlite.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { readFileSync, readdirSync } from 'node:fs';
import { counterStallAct } from '../server-account/src/counterStall.js';
import { STALL_HOLD_S, STALL_RENT_S } from '../src/net/counterStallLaw.js';

const MIGRATIONS = new URL('../server-account/migrations/', import.meta.url);
const NOW = 1_800_000_000;
const MAP = 1001;
const PX = 100, PY = 200;
// A and B are one account's characters; O is another account's.
const A = 'r' + 'a'.repeat(20), B = 'r' + 'b'.repeat(20), O = 'r' + 'e'.repeat(20);
const LEASE = 'f'.repeat(32);
const GOLD = 10_000;
/** The save's world checkpoint for a spot `at` (metres from the pixel's corner) in pixel (px, py). */
const worldAt = ([x, y, z], px = PX, py = PY) => ({ pixel: { x: px, y: py }, nativeX: px * 32768 + x * 40, nativeZ: (499 - py) * 32768 + z * 40, y });
const spot = (at, px = PX, py = PY) => ({ px, py, at, yaw: 0.5 });

function fixture() {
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
  const saveOf = () => ({ level: 1, goldPieces: GOLD, items: [], skills: Array(35).fill(20), stats: { personality: 50 },
    locationKey: 'world', interior: null, world: worldAt([400, 12, 400]) });
  for (const id of [A, B, O]) blobs.set(`save-${id}`, JSON.stringify(saveOf()));
  // Fresh bytes on every draw, so each minted id differs.
  let draw = 0;
  const rand = (a) => { draw++; for (let i = 0; i < a.length; i++) a[i] = (draw * 131 + i * 17 + 3) & 255; return a; };
  const ctx = { db, bucket, nowS: NOW, rand, runs: () => true };
  const seqs = new Map([[A, 1], [B, 1], [O, 1]]);
  let serial = 0;
  /** Sends a stall request for character `who`; a fresh txn unless one is given. */
  async function call(op, extra = {}, who = A, as = player) {
    const body = { op, txn: `stall_txn_${++serial}`, character: who, realm: { id: who, lease: LEASE, seq: seqs.get(who) }, ...extra };
    const r = await counterStallAct(ctx, as, body, {});
    if (r.ok && r.realm) seqs.set(who, r.realm.seq);
    return { r, body };
  }
  const rent = (band = 'Thriving', who = A, as = player) => call('rent', { map: MAP, region: 17, band }, who, as);
  const objOf = (who) => sql.prepare('SELECT obj FROM realm_characters WHERE id = ?').get(who).obj;
  const purse = (who = A) => JSON.parse(blobs.get(objOf(who))).goldPieces;
  const editSave = (who, fn) => { const save = JSON.parse(blobs.get(objOf(who))); fn(save); blobs.set(objOf(who), JSON.stringify(save)); };
  const stalls = () => sql.prepare('SELECT * FROM counter_stalls ORDER BY rented_at, id').all();
  const spends = () => sql.prepare('SELECT * FROM counter_spends ORDER BY at, txn').all();
  const list = (id, stallId, { seller = 'player', charId = A, expires = NOW + STALL_RENT_S, price = 500 } = {}) => sql.prepare(`INSERT INTO market_listings
    (id, seller, char_id, region, kind, units, own, bought, price, fee, at, expires_at, state, rid, n, currency, item, vendor_map, vendor_id)
    VALUES (?, ?, ?, 17, 'item', 1, 1, 0, ?, 5, ?, ?, 'open', ?, 1, 'gold', '{"templateIndex":102,"name":"Cuirass"}', ?, ?)`)
    .run(id, seller, charId, price, NOW - 10, expires, `rid-${id}`, MAP, stallId);
  const listing = (id) => sql.prepare('SELECT * FROM market_listings WHERE id = ?').get(id);
  /** A stall row written straight to the table, as another account's standing stall. */
  const standing = (id, { player: p = 'other', charId = O, at = [393, 12, 400], px = PX, py = PY, state = 'up', until = NOW + 3600 } = {}) => sql.prepare(`INSERT INTO counter_stalls
    (id, player, char_id, owner_name, map_id, region, band, px, py, x, y, z, yaw, state, rented_at, placed_at, until)
    VALUES (?, ?, ?, 'Rival', ?, 17, 'Steady', ?, ?, ?, ?, ?, 0, ?, ?, ?, ?)`).run(id, p, charId, MAP, px, py, at[0], at[1], at[2], state, NOW - 100, NOW - 90, until);
  return { ctx, sql, player, other, blobs, call, rent, purse, editSave, stalls, spends, list, listing, standing };
}

test('renting holds a stall for ten minutes and takes nothing', async () => {
  const f = fixture();
  const { r } = await f.rent();
  assert.equal(r.ok, true, JSON.stringify(r));
  const [row] = f.stalls();
  assert.equal(row.state, 'held'); assert.equal(row.until, NOW + STALL_HOLD_S); assert.equal(row.until, NOW + 600);
  assert.equal(row.char_id, A); assert.equal(row.map_id, MAP); assert.equal(row.band, 'Thriving');
  assert.equal(f.purse(), GOLD);
  const read = await f.call('read');
  assert.deepEqual(read.r.held, { map: MAP, until: NOW + 600 }); assert.equal(read.r.stall, null);
  const again = await f.rent();
  assert.equal(again.r.repeat, true, 'a live hold in the same town answers again'); assert.equal(f.stalls().length, 1);
  f.ctx.nowS = NOW + 601;
  const late = await f.call('place', { spot: spot([402, 12, 400]) });
  assert.equal(late.r.error, 'stall-unrented');
  assert.equal(f.purse(), GOLD); assert.equal(f.spends().length, 0);
});

test('setting down pays the band\'s fee once', async () => {
  const f = fixture();
  await f.rent('Thriving');
  const first = await f.call('place', { spot: spot([402, 12, 400]) });
  assert.equal(first.r.ok, true, JSON.stringify(first.r));
  assert.equal(f.purse(), GOLD - 1500);
  const [row] = f.stalls();
  assert.equal(row.state, 'up'); assert.equal(row.until, NOW + 10800); assert.equal(row.placed_at, NOW);
  assert.deepEqual([row.px, row.py, row.x, row.z], [PX, PY, 402, 400]);
  assert.equal(first.r.stall.id, row.id); assert.equal(first.r.stall.mine, true); assert.equal(first.r.gold, 1500);
  const spends = f.spends();
  assert.equal(spends.length, 1);
  assert.deepEqual([spends[0].what, spends[0].item, spends[0].gold, spends[0].map_id], ['stall', 'place', 1500, MAP]);
  const replay = await counterStallAct(f.ctx, f.player, first.body, {});
  assert.deepEqual(replay, { ...first.r, replayed: true });
  assert.equal(f.purse(), GOLD - 1500, 'a replay pays nothing more'); assert.equal(f.spends().length, 1);
});

test('one stall per account', async () => {
  const f = fixture();
  await f.rent();
  const second = await f.rent('Thriving', B);
  assert.equal(second.r.error, 'stall-have');
  const g = fixture();
  const both = await Promise.all([g.rent('Thriving', A), g.rent('Steady', B)]);
  assert.equal(g.stalls().filter((s) => s.state === 'held').length, 1, 'the unique index keeps one');
  assert.deepEqual(both.map((x) => x.r.ok === true ? 'ok' : x.r.error).sort(), ['ok', 'stall-have']);
});

test('a stall is set down within reach, outdoors, apart', async () => {
  const f = fixture();
  await f.rent();
  assert.equal((await f.call('place', { spot: spot([407, 12, 400]) })).r.error, 'stall-place', '7 m from the checkpoint');
  f.editSave(A, (s) => { s.interior = { building: { buildingKey: 1 } }; });
  assert.equal((await f.call('place', { spot: spot([402, 12, 400]) })).r.error, 'stall-place', 'indoors');
  f.editSave(A, (s) => { s.interior = null; });
  f.standing('cstall-00112233445566ff');
  assert.equal((await f.call('place', { spot: spot([400, 12, 400]) })).r.error, 'stall-too-near', '7 m from another stall');
  assert.equal(f.purse(), GOLD);
  const ok = await f.call('place', { spot: spot([402, 12, 400]) });
  assert.equal(ok.r.ok, true, JSON.stringify(ok.r));
  assert.equal(f.purse(), GOLD - 1500);
});

test('renewing extends the stall and its stock', async () => {
  const f = fixture();
  await f.rent('Thriving');
  const placed = await f.call('place', { spot: spot([402, 12, 400]) });
  const id = placed.r.stall.id;
  f.list('stall-listing-1', id);
  assert.equal(f.listing('stall-listing-1').expires_at, f.stalls()[0].until);
  const renew = await f.call('renew', { band: 'Struggling' });
  assert.equal(renew.r.ok, true, JSON.stringify(renew.r));
  assert.equal(renew.r.gold, 600);
  assert.equal(f.purse(), GOLD - 1500 - 600);
  const [row] = f.stalls();
  assert.equal(row.until, NOW + 10800 + 10800); assert.equal(row.band, 'Struggling');
  assert.equal(f.listing('stall-listing-1').expires_at, NOW + 21600);
  assert.deepEqual(f.spends().map((s) => [s.item, s.gold]).sort(), [['place', 1500], ['renew', 600]]);
  assert.equal((await f.call('renew', { band: 'Struggling' })).r.error, 'stall-ahead');
  assert.equal(f.purse(), GOLD - 2100);
});

test('reprice holds a stack to the worth cap as listing does', async () => {
  const f = fixture();
  await f.rent();
  const id = (await f.call('place', { spot: spot([402, 12, 400]) })).r.stall.id;
  f.list('stall-listing-1', id);
  f.sql.prepare("UPDATE market_listings SET own = 19, bought = 1 WHERE id = 'stall-listing-1'").run();
  const big = await f.call('reprice', { listing: 'stall-listing-1', price: 600_000 });
  assert.equal(big.r.error, 'stall-bad', '20 pieces at 600,000 is past the cap');
  assert.equal(f.listing('stall-listing-1').price, 500);
  const fine = await f.call('reprice', { listing: 'stall-listing-1', price: 500_000 });
  assert.equal(fine.r.ok, true, JSON.stringify(fine.r));
  assert.equal(f.listing('stall-listing-1').fee, fine.r.fee);
});

test('a renewal that lapses before its batch takes no gold', async () => {
  const f = fixture();
  await f.rent('Thriving');
  await f.call('place', { spot: spot([402, 12, 400]) });
  const before = f.purse();
  const until = f.stalls()[0].until;
  f.ctx.nowS = until - 3600;
  // The stall's end passes between the read and the batch: the request's clock is read again when the batch is built.
  let reads = 0;
  const ctx = f.ctx;
  const lapsing = { ...ctx, get nowS() { return reads++ < 1 ? until - 3600 : until + 1; } };
  const body = { op: 'renew', txn: 'stall_txn_lapse', character: A, realm: { id: A, lease: LEASE, seq: 2 }, band: 'Struggling' };
  const r = await counterStallAct(lapsing, f.player, body, {});
  assert.equal(r.ok === true, false, JSON.stringify(r));
  assert.equal(f.purse(), before); assert.equal(f.stalls()[0].until, until);
  assert.equal(f.spends().filter((s) => s.item === 'renew').length, 0);
});

test('packing up ends the stall', async () => {
  const f = fixture();
  await f.rent();
  const id = (await f.call('place', { spot: spot([402, 12, 400]) })).r.stall.id;
  f.list('stall-listing-1', id);
  assert.equal((await f.call('near', { px: PX, py: PY })).r.stalls.length, 1);
  const pack = await f.call('pack');
  assert.equal(pack.r.ok, true, JSON.stringify(pack.r));
  const [row] = f.stalls();
  assert.equal(row.state, 'down'); assert.equal(row.until, NOW);
  assert.equal(f.listing('stall-listing-1').expires_at, NOW);
  assert.deepEqual((await f.call('near', { px: PX, py: PY })).r.stalls, []);
  assert.equal((await f.call('pack')).r.error, 'stall-gone');
});

test('near shows standing stalls only', async () => {
  const f = fixture();
  f.standing('cstall-0000000000000001', { px: PX + 1 });
  f.standing('cstall-0000000000000002', { player: 'player', charId: A, py: PY - 1 });
  f.standing('cstall-0000000000000003', { player: 'p3', until: NOW, at: [100, 0, 100] });
  f.standing('cstall-0000000000000004', { player: 'p4', state: 'held', at: [200, 0, 200] });
  f.standing('cstall-0000000000000005', { player: 'p5', px: PX + 2 });
  const { r } = await f.call('near', { px: PX, py: PY });
  assert.equal(r.ok, true, JSON.stringify(r));
  assert.deepEqual(r.stalls.map((s) => s.id).sort(), ['cstall-0000000000000001', 'cstall-0000000000000002']);
  const mine = r.stalls.find((s) => s.id === 'cstall-0000000000000002');
  assert.equal(mine.mine, true); assert.equal(mine.map, MAP); assert.deepEqual(mine.at, [393, 12, 400]);
  assert.equal(r.stalls.find((s) => s.id === 'cstall-0000000000000001').mine, false);
  assert.equal((await f.call('near', { px: -1, py: PY })).r.error, 'stall-bad');
});

test('reprice needs the stall\'s own listing and reach', async () => {
  const f = fixture();
  await f.rent();
  const id = (await f.call('place', { spot: spot([402, 12, 400]) })).r.stall.id;
  f.list('stall-listing-1', id);
  f.list('stall-listing-2', 'trader1', { seller: 'other', charId: O });
  assert.equal((await f.call('reprice', { listing: 'stall-listing-2', price: 900 })).r.error, 'stall-not-yours');
  f.editSave(A, (s) => { s.world = worldAt([409, 12, 400]); });
  assert.equal((await f.call('reprice', { listing: 'stall-listing-1', price: 900 })).r.error, 'stall-place', '7 m from the stall');
  f.editSave(A, (s) => { s.world = worldAt([404, 12, 401]); });
  const ok = await f.call('reprice', { listing: 'stall-listing-1', price: 2500 });
  assert.equal(ok.r.ok, true, JSON.stringify(ok.r));
  const l = f.listing('stall-listing-1');
  assert.equal(l.price, 2500); assert.equal(l.fee, 25);
  assert.equal(f.listing('stall-listing-2').price, 500);
});

test('off means no stall work', async () => {
  const f = fixture();
  f.ctx.runs = () => false;
  assert.equal((await f.rent()).r.error, 'counter-off');
  assert.equal(f.stalls().length, 0);
  for (const op of ['place', 'renew', 'pack', 'reprice']) assert.equal((await f.call(op)).r.error, 'counter-off', op);
  const near = await f.call('near', { px: PX, py: PY });
  assert.equal(near.r.ok, true); assert.deepEqual(near.r.stalls, []);
  assert.equal((await f.call('read')).r.ok, true);
});
