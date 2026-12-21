// Run: node --test tools/nyxExchange.test.mjs
// Nyx's shard trade: Dusk Tokens in, Welkynd Shards out. The account service's daily cap, ledger and turn of the day,
// and the client's pack.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { nyxExchange } from '../server-account/src/nyx.js';
import { NYX_EXCHANGE_DAY_MAX, NYX_SHARDS_PER_TOKEN, nyxExchangeDay, nyxExchangeRoom } from '../src/net/nyxExchangeLaw.js';
import { createCromwarkHost } from '../src/world/wild/cromwarkHost.js';
import { nyxCoins, nyxCoinsHeld } from '../src/world/wild/nyxShop.js';
import { welkyndShards } from '../src/worldEvents/gateSpoils.js';
import { shardsHeld } from '../src/items/reforge.js';

function fixture() {
  const sql = new DatabaseSync(':memory:');
  sql.exec("CREATE TABLE players (id TEXT PRIMARY KEY, nyx_found INTEGER NOT NULL DEFAULT 0, nyx_spent INTEGER NOT NULL DEFAULT 0, last_seen INTEGER); INSERT INTO players (id) VALUES ('p1'), ('p2')");
  sql.exec(readFileSync(new URL('../server-account/migrations/0273_nyx_shard_day.sql', import.meta.url), 'utf8'));
  const prepare = (text, args = []) => ({
    bind: (...a) => prepare(text, a),
    first: async () => sql.prepare(text).get(...args) ?? null,
    all: async () => ({ results: sql.prepare(text).all(...args) }),
    run: async () => ({ meta: { changes: Number(sql.prepare(text).run(...args).changes) } }),
  });
  const db = { prepare, batch: async (stmts) => { sql.exec('BEGIN'); try { const out = []; for (const st of stmts) out.push(await st.run()); sql.exec('COMMIT'); return out; } catch (e) { sql.exec('ROLLBACK'); throw e; } } };
  return { sql, db, nyx: (id) => sql.prepare('SELECT nyx_spent FROM players WHERE id = ?').get(id).nyx_spent, found: (id) => sql.prepare('SELECT nyx_found FROM players WHERE id = ?').get(id).nyx_found };
}
const MON = 1_800_230_400;   // a Monday, 00:00 UTC

test('the day turns at midnight UTC', () => {
  assert.equal(new Date(MON * 1000).getUTCDay(), 1);
  assert.equal(nyxExchangeDay(MON) - nyxExchangeDay(MON - 1), 1);
  assert.equal(nyxExchangeDay(MON + 86400 - 1), nyxExchangeDay(MON));
  assert.equal(NYX_EXCHANGE_DAY_MAX, 100);
  assert.equal(nyxExchangeRoom(5, NYX_EXCHANGE_DAY_MAX - 2), 2);
  assert.equal(nyxExchangeRoom(5, NYX_EXCHANGE_DAY_MAX + 3), 0);
});

test('trades fill the day up to its cap, the last one partly, and the ledger moves with them', async () => {
  const f = fixture();
  const ctx = { db: f.db, nowS: MON + 100 };
  assert.deepEqual(await nyxExchange(ctx, { id: 'p1' }, { n: 0 }), { ok: true, given: 0, taken: 0, max: NYX_EXCHANGE_DAY_MAX });
  let total = 0;
  while (total + 5 <= NYX_EXCHANGE_DAY_MAX) { const r = await nyxExchange(ctx, { id: 'p1' }, { n: 5 }); assert.equal(r.given, 5); total += 5; }
  if (total < NYX_EXCHANGE_DAY_MAX) { const r = await nyxExchange(ctx, { id: 'p1' }, { n: 5 }); assert.equal(r.given, NYX_EXCHANGE_DAY_MAX - total, 'the last trade takes what room is left'); }
  const over = await nyxExchange(ctx, { id: 'p1' }, { n: 1 });
  assert.equal(over.given, 0); assert.equal(over.taken, NYX_EXCHANGE_DAY_MAX);
  assert.equal(f.nyx('p1'), NYX_EXCHANGE_DAY_MAX, 'the spent ledger holds exactly the day\'s cap');
  assert.equal((await nyxExchange(ctx, { id: 'p2' }, { n: 5 })).given, 5, 'each account has its own day');
  const next = await nyxExchange({ db: f.db, nowS: MON + 86400 }, { id: 'p1' }, { n: 5 });
  assert.equal(next.given, 5, 'a new day, new room');
  assert.equal(f.nyx('p1'), NYX_EXCHANGE_DAY_MAX + 5);
  assert.equal(f.found('p1'), 0, 'a trade spends tokens; it never counts them as found');
  f.sql.close();
});

test('a bad ask is refused, and no guest is paid', async () => {
  const f = fixture();
  const ctx = { db: f.db, nowS: MON };
  for (const n of [-1, NYX_EXCHANGE_DAY_MAX + 1, 'x']) assert.equal((await nyxExchange(ctx, { id: 'p1' }, { n })).error, 'bad-nyx', String(n));
  assert.equal((await nyxExchange(ctx, null, { n: 1 })).error, 'bad-nyx');
  assert.equal(f.nyx('p1'), 0);
  f.sql.close();
});

test('the client gives Dusk Tokens and gets Welkynd Shards, only as many as the server granted', async () => {
  let grant = (n) => n;
  const asked = [];
  const fetch = async (_url, init) => {
    const n = JSON.parse(init.body).n;
    asked.push(n);
    return { ok: true, status: 200, headers: { get: () => null }, json: async () => ({ ok: true, given: grant(n), taken: grant(n), max: NYX_EXCHANGE_DAY_MAX }) };
  };
  const items = [nyxCoins(7), welkyndShards(3)];
  const host = createCromwarkHost({ items: () => items, io: () => ({ fetch, base: 'http://nyx.test', secret: 's' }) });
  const r = await host.shardTrade(5);
  assert.equal(r.ok, true, r.text);
  assert.equal(nyxCoinsHeld(items), 2, 'five tokens left the pack');
  assert.equal(shardsHeld(items), 3 + 5 * NYX_SHARDS_PER_TOKEN, 'and their shards came in');
  grant = () => 1;
  assert.equal((await host.shardTrade(2)).ok, true);
  assert.equal(nyxCoinsHeld(items), 1, 'a partial grant takes only the granted tokens');
  assert.equal(shardsHeld(items), 3 + 6 * NYX_SHARDS_PER_TOKEN);
  const before = asked.length;
  const short = await host.shardTrade(5);
  assert.equal(short.ok, false, 'too few tokens is refused');
  assert.equal(asked.length, before, 'and the server is not asked');
  assert.equal(nyxCoinsHeld(items), 1);
});
