// Run: node --test tools/nyxExchange.test.mjs
// Nyx's shard trade on the account service: the week's cap, the ledger, the turn of the week.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { nyxExchange } from '../server-account/src/nyx.js';
import { NYX_EXCHANGE_WEEK_MAX, nyxExchangeWeek, nyxExchangeRoom } from '../src/net/nyxExchangeLaw.js';

function fixture() {
  const sql = new DatabaseSync(':memory:');
  sql.exec("CREATE TABLE players (id TEXT PRIMARY KEY, nyx_found INTEGER NOT NULL DEFAULT 0, nyx_spent INTEGER NOT NULL DEFAULT 0, last_seen INTEGER); INSERT INTO players (id) VALUES ('p1'), ('p2')");
  sql.exec(readFileSync(new URL('../server-account/migrations/0260_nyx_exchange.sql', import.meta.url), 'utf8'));
  const prepare = (text, args = []) => ({
    bind: (...a) => prepare(text, a),
    first: async () => sql.prepare(text).get(...args) ?? null,
    all: async () => ({ results: sql.prepare(text).all(...args) }),
    run: async () => ({ meta: { changes: Number(sql.prepare(text).run(...args).changes) } }),
  });
  const db = { prepare, batch: async (stmts) => { sql.exec('BEGIN'); try { const out = []; for (const st of stmts) out.push(await st.run()); sql.exec('COMMIT'); return out; } catch (e) { sql.exec('ROLLBACK'); throw e; } } };
  return { sql, db, nyx: (id) => sql.prepare('SELECT nyx_found FROM players WHERE id = ?').get(id).nyx_found };
}
const MON = 1_800_230_400;   // a Monday, 00:00 UTC

test('the week turns on Monday at midnight UTC', () => {
  assert.equal(new Date(MON * 1000).getUTCDay(), 1);
  assert.equal(nyxExchangeWeek(MON) - nyxExchangeWeek(MON - 1), 1);
  assert.equal(nyxExchangeWeek(MON + 7 * 86400 - 1), nyxExchangeWeek(MON));
  assert.equal(nyxExchangeRoom(5, NYX_EXCHANGE_WEEK_MAX - 2), 2);
  assert.equal(nyxExchangeRoom(5, NYX_EXCHANGE_WEEK_MAX + 3), 0);
});

test('trades fill the week up to its cap, the last one partly, and the ledger moves with them', async () => {
  const f = fixture();
  const ctx = { db: f.db, nowS: MON + 100 };
  assert.deepEqual(await nyxExchange(ctx, { id: 'p1' }, { n: 0 }), { ok: true, given: 0, taken: 0, max: NYX_EXCHANGE_WEEK_MAX });
  let total = 0;
  while (total + 5 <= NYX_EXCHANGE_WEEK_MAX) { const r = await nyxExchange(ctx, { id: 'p1' }, { n: 5 }); assert.equal(r.given, 5); total += 5; }
  if (total < NYX_EXCHANGE_WEEK_MAX) { const r = await nyxExchange(ctx, { id: 'p1' }, { n: 5 }); assert.equal(r.given, NYX_EXCHANGE_WEEK_MAX - total, 'the last trade takes what room is left'); }
  const over = await nyxExchange(ctx, { id: 'p1' }, { n: 1 });
  assert.equal(over.given, 0); assert.equal(over.taken, NYX_EXCHANGE_WEEK_MAX);
  assert.equal(f.nyx('p1'), NYX_EXCHANGE_WEEK_MAX, 'the ledger holds exactly the week\'s cap');
  assert.equal((await nyxExchange(ctx, { id: 'p2' }, { n: 5 })).given, 5, 'each account has its own week');
  const next = await nyxExchange({ db: f.db, nowS: MON + 7 * 86400 }, { id: 'p1' }, { n: 5 });
  assert.equal(next.given, 5, 'a new week, new room');
  assert.equal(f.nyx('p1'), NYX_EXCHANGE_WEEK_MAX + 5);
  f.sql.close();
});

test('a bad ask is refused, and no guest is paid', async () => {
  const f = fixture();
  const ctx = { db: f.db, nowS: MON };
  for (const n of [-1, NYX_EXCHANGE_WEEK_MAX + 1, 'x']) assert.equal((await nyxExchange(ctx, { id: 'p1' }, { n })).error, 'bad-nyx', String(n));
  assert.equal((await nyxExchange(ctx, null, { n: 1 })).error, 'bad-nyx');
  assert.equal(f.nyx('p1'), 0);
  f.sql.close();
});
