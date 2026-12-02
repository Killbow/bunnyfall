// Royal Wagon at the account service: the tiers, the tier sale (gold from the save, cinders from the account, once)
// and the homing star's stamp (server-account/src/royalWagon.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { d1Sqlite, seedPlayer } from './lib/d1Sqlite.mjs';
import { royalOf, buyRoyalTier, useHoming } from '../server-account/src/royalWagon.js';

const CHAR = 'r' + 'a'.repeat(20), LEASE = 'b'.repeat(32);
const PLAYER = { id: 'p1', handle: 'Royal' };
const GUEST = { id: 'g1', handle: null };

/** The whole schema, a registered player, a guest, a realm character with `gold` in its purse, and an R2 bucket. */
function fixture({ gold = 25_000, cinders = 100, hearts = 0 } = {}) {
  const { db, sqlite } = d1Sqlite();
  seedPlayer(sqlite, PLAYER.id, PLAYER.handle);
  sqlite.prepare("INSERT INTO players (id, handle, guest_name, created_at, last_seen) VALUES ('g1', NULL, 'Guest', 1, 1)").run();
  const blobs = new Map();
  const bucket = {
    async get(key) { const text = blobs.get(key); return text == null ? null : { arrayBuffer: async () => new TextEncoder().encode(text).buffer, text: async () => text }; },
    async put(key, text) { blobs.set(key, text); },
    async delete(keys) { for (const k of Array.isArray(keys) ? keys : [keys]) blobs.delete(k); },
  };
  blobs.set('save', JSON.stringify({ level: 1, goldPieces: gold, items: [] }));
  sqlite.prepare('INSERT INTO realm_characters (id, player, name, seq, lease, obj, bytes, created_at, updated_at, judged_seq) VALUES (?, ?, ?, 1, ?, ?, 1, 1, 1, 1)')
    .run(CHAR, PLAYER.id, 'Royal', LEASE, 'save');
  if (cinders || hearts) sqlite.prepare('INSERT INTO engine_cinders (account, cinders, hearts) VALUES (?, ?, ?)').run(PLAYER.id, cinders, hearts);
  const ctx = { db, bucket, nowS: 1000, rand: (a) => crypto.getRandomValues(a), runs: () => true };
  let seq = 1;
  const f = {
    ctx, sqlite, blobs,
    at: () => ({ id: CHAR, lease: LEASE, seq }),
    /** Buys and follows the record's new seq, as the client does. */
    async buy(track, from, player = PLAYER) {
      const r = await buyRoyalTier(ctx, player, { track, from, character: CHAR, realm: f.at() });
      if (r.ok) seq = r.realm.seq;
      return r;
    },
    goldInSave() {
      const row = sqlite.prepare('SELECT obj FROM realm_characters WHERE id = ?').get(CHAR);
      return JSON.parse(blobs.get(row.obj)).goldPieces;
    },
    cindersRow: () => sqlite.prepare('SELECT cinders, hearts FROM engine_cinders WHERE account = ?').get(PLAYER.id),
    wagonRow: () => sqlite.prepare('SELECT * FROM royal_wagon WHERE account = ?').get(PLAYER.id) ?? null,
    setTiers(t) {
      sqlite.prepare('INSERT INTO royal_wagon (account, speed, security, homing) VALUES (?, ?, ?, ?) ON CONFLICT (account) DO UPDATE SET speed = excluded.speed, security = excluded.security, homing = excluded.homing')
        .run(PLAYER.id, t.speed ?? 0, t.security ?? 0, t.homing ?? 0);
    },
  };
  return f;
}

test('a tier costs gold from the save and cinders from the account, once', async () => {
  const f = fixture();
  const r = await f.buy('speed', 0);
  assert.equal(r.ok, true);
  assert.deepEqual(r.tiers, { speed: 1, security: 0, homing: 0 });
  assert.equal(r.realm.seq, 2);
  assert.equal(f.goldInSave(), 5_000);
  assert.equal(f.cindersRow().cinders, 40);
  assert.deepEqual([r.cinders, r.hearts], [40, 0]);
  assert.equal(f.blobs.size, 2, 'the new save and the one before it, kept as prev');
  const again = await f.buy('speed', 0);
  assert.deepEqual([again.ok, again.why], [false, 'stale']);
  assert.equal(f.cindersRow().cinders, 40);
  assert.equal(f.goldInSave(), 5_000);
  assert.deepEqual(await royalOf(f.ctx, PLAYER.id), { tiers: { speed: 1, security: 0, homing: 0 }, cinders: 40, hearts: 0, homingAt: 0 });
});

test('a replayed sale at the old seq takes nothing', async () => {
  const f = fixture();
  const old = f.at();
  assert.equal((await f.buy('speed', 0)).ok, true);
  const r = await buyRoyalTier(f.ctx, PLAYER, { track: 'speed', from: 0, character: CHAR, realm: old });
  assert.equal(r.error, 'seq');
  assert.deepEqual([f.goldInSave(), f.cindersRow().cinders, f.wagonRow().speed], [5_000, 40, 1]);
});

test('short gold spends no cinders; short cinders spends no gold', async () => {
  const poor = fixture({ gold: 19_999 });
  const r = await poor.buy('speed', 0);
  assert.deepEqual([r.ok, r.why], [false, 'short-gold']);
  assert.equal(poor.cindersRow().cinders, 100);
  assert.equal(poor.goldInSave(), 19_999);
  assert.equal(poor.wagonRow()?.speed ?? 0, 0);
  assert.equal(poor.blobs.size, 1, 'the prepared save is dropped');

  const cold = fixture({ cinders: 59 });
  const c = await cold.buy('speed', 0);
  assert.deepEqual([c.ok, c.why], [false, 'short-cinders']);
  assert.equal(cold.goldInSave(), 25_000);
  assert.equal(cold.cindersRow().cinders, 59);

  const none = fixture({ cinders: 0 });
  assert.equal((await none.buy('speed', 0)).why, 'short-cinders');
  assert.equal(none.goldInSave(), 25_000);
});

test('cinders spent elsewhere between the check and the batch roll the whole sale back', async () => {
  const f = fixture();
  const { db } = f.ctx;
  // The balance drops after buyRoyalTier read it: the guarded UPDATE in the batch finds too few and the save stays.
  const batch = db.batch;
  db.batch = async (list) => { f.sqlite.prepare('UPDATE engine_cinders SET cinders = 10 WHERE account = ?').run(PLAYER.id); return batch(list); };
  const r = await f.buy('speed', 0);
  db.batch = batch;
  assert.deepEqual([r.ok, r.why], [false, 'short-cinders']);
  assert.deepEqual([f.goldInSave(), f.cindersRow().cinders, f.wagonRow()?.speed ?? 0], [25_000, 10, 0]);
  assert.equal(f.blobs.size, 1, 'the prepared save is dropped');
});

test('hearts are needed from Security 8', async () => {
  const f = fixture({ gold: 200_000, cinders: 1000, hearts: 0 });
  f.setTiers({ security: 7 });
  const r = await f.buy('security', 7);
  assert.deepEqual([r.ok, r.why], [false, 'short-hearts']);
  assert.equal(f.goldInSave(), 200_000);
  f.sqlite.prepare('UPDATE engine_cinders SET hearts = 3 WHERE account = ?').run(PLAYER.id);
  const ok = await f.buy('security', 7);
  assert.equal(ok.ok, true);
  assert.equal(ok.tiers.security, 8);
  assert.deepEqual([ok.cinders, ok.hearts], [1000 - 180, 1]);
  assert.equal(f.goldInSave(), 200_000 - 70_000);
});

test('a guest is refused and the max tier is refused', async () => {
  const f = fixture();
  const g = await buyRoyalTier(f.ctx, GUEST, { track: 'speed', from: 0, character: CHAR, realm: f.at() });
  assert.deepEqual([g.ok, g.why], [false, 'guest']);
  assert.deepEqual(await royalOf(f.ctx, GUEST.id), { tiers: { speed: 0, security: 0, homing: 0 }, cinders: 0, hearts: 0, homingAt: 0 });
  f.setTiers({ speed: 5 });
  const m = await f.buy('speed', 5);
  assert.deepEqual([m.ok, m.why], [false, 'max']);
  assert.equal(f.goldInSave(), 25_000);
});

test('a bad track or tier is a bad request; a non-realm character is realm-only', async () => {
  const f = fixture();
  for (const [track, from] of [['wings', 0], ['toString', 0], ['speed', '0'], ['speed', 0.5], ['speed', null]]) {
    assert.equal((await f.buy(track, from)).error, 'bad-royal', `${track} ${from}`);
  }
  assert.equal((await f.buy('speed', -1)).why, 'stale');
  assert.equal((await f.buy('speed', 3)).why, 'stale');
  const r = await buyRoyalTier(f.ctx, PLAYER, { track: 'speed', from: 0, character: 'char-0001', realm: null });
  assert.equal(r.error, 'realm-only');
  assert.equal((await buyRoyalTier(f.ctx, PLAYER, { track: 'speed', from: 0, character: CHAR, realm: null })).error, 'realm-needed');
  assert.equal(f.goldInSave(), 25_000);
});

test('the sale is rate-limited per account', async () => {
  const f = fixture({ gold: 0 });
  let last;
  for (let i = 0; i < 31; i++) last = await f.buy('speed', 0);
  assert.equal(last.error, 'royal-rate');
});

test('homing stamps the cooldown of the account tier', async () => {
  const f = fixture();
  f.setTiers({ homing: 1 });
  const r = await useHoming(f.ctx, PLAYER);
  assert.deepEqual(r, { ok: true, at: 1000, readyAt: 1000 + 21600 });
  f.ctx.nowS = 2000;
  const again = await useHoming(f.ctx, PLAYER);
  assert.deepEqual(again, { ok: false, why: 'cooldown', readyAt: 1000 + 21600 });
  assert.equal((await royalOf(f.ctx, PLAYER.id)).homingAt, 1000);
  f.ctx.nowS = 1000 + 21600;
  assert.deepEqual(await useHoming(f.ctx, PLAYER), { ok: true, at: 22600, readyAt: 22600 + 21600 });
});

test('homing with no tier is refused; a guest is refused', async () => {
  const f = fixture();
  assert.deepEqual(await useHoming(f.ctx, PLAYER), { ok: false, why: 'no-tier', readyAt: null });
  f.setTiers({ speed: 2 });
  assert.equal((await useHoming(f.ctx, PLAYER)).why, 'no-tier');
  assert.deepEqual(await useHoming(f.ctx, GUEST), { ok: false, why: 'guest', readyAt: null });
});

// Final review 4: with the switch off the service sells no tier and stamps no homing.
test('with the switch off a buy and a homing are refused as off and nothing is spent', async () => {
  const f = fixture();
  f.setTiers({ homing: 1 });
  const off = { ...f.ctx, runs: () => false };
  const r = await buyRoyalTier(off, PLAYER, { track: 'speed', from: 0, character: CHAR, realm: f.at() });
  assert.deepEqual(r, { ok: false, why: 'off' });
  assert.deepEqual([f.goldInSave(), f.cindersRow().cinders, f.wagonRow().speed], [25_000, 100, 0]);
  assert.deepEqual(await useHoming(off, PLAYER), { ok: false, why: 'off', readyAt: null });
  assert.equal(f.wagonRow().homing_at, 0);
  assert.deepEqual((await royalOf(off, PLAYER.id)).tiers, { speed: 0, security: 0, homing: 1 }, 'the read stays');
});

// Final review 8: a batch that fails with the tier and the balances unchanged is a server fault the realm retries.
test('a batch that fails for no reason the rows show answers server, not stale', async () => {
  const f = fixture();
  const { db } = f.ctx;
  const batch = db.batch;
  db.batch = async () => { throw new Error('D1_ERROR: network connection lost'); };
  const r = await f.buy('speed', 0);
  db.batch = batch;
  assert.deepEqual(r, { error: 'server' });
  assert.deepEqual([f.goldInSave(), f.cindersRow().cinders, f.wagonRow()?.speed ?? 0], [25_000, 100, 0]);
  assert.equal(f.blobs.size, 1, 'the prepared save is dropped');
  assert.equal((await f.buy('speed', 0)).ok, true, 'the retry lands');
});
test('a batch that fails because the tier moved still answers stale', async () => {
  const f = fixture();
  const { db } = f.ctx;
  const batch = db.batch;
  db.batch = async () => { f.setTiers({ speed: 1 }); throw new Error('mustChange'); };
  const r = await f.buy('speed', 0);
  db.batch = batch;
  assert.deepEqual([r.ok, r.why], [false, 'stale']);
});
