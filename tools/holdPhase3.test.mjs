// Run: node --test tools/holdPhase3.test.mjs
// Hoper's Hold phase three in the account service: the stricter pool, the daily cap an account, and the meter from zero.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { randomUUID } from 'node:crypto';
import { hopersHold } from '../server-account/src/hopersHold.js';
import { HOLD_DAILY_CAP } from '../src/net/hopersHold.js';
import { material } from '../src/net/nodeLaw.js';

const migration = (name) => readFileSync(new URL(`../server-account/migrations/${name}`, import.meta.url), 'utf8');
function fixture() {
  const sql = new DatabaseSync(':memory:');
  sql.exec(`CREATE TABLE players (id TEXT PRIMARY KEY, handle TEXT);
    CREATE TABLE prof_stores (player TEXT, char_id TEXT, material TEXT, origin TEXT, qty INTEGER);
    INSERT INTO players (id, handle) VALUES ('a', 'a'), ('b', 'b')`);
  sql.exec(migration('0226_hopers_hold.sql'));
  // a phase-two donation from before: 400,000 points of Arcane Essence
  sql.exec(`INSERT INTO prof_stores VALUES ('a', 'c1', 'essence:arcane', 'own', 589);
    INSERT INTO hold_donations VALUES ('a', 'old-receipt', 'c1', 'essence:arcane', 'own', 589, 400520)`);
  sql.exec(migration('0230_hold_votes.sql'));
  sql.exec(migration('0231_hold_phase3.sql'));
  const prepare = (text, args = []) => ({
    bind: (...a) => prepare(text, a),
    run: async () => ({ meta: { changes: Number(sql.prepare(text).run(...args).changes) } }),
    first: async () => sql.prepare(text).get(...args) ?? null,
    results: () => sql.prepare(text).all(...args),
  });
  const db = { prepare, batch: async (stmts) => stmts.map((s) => ({ results: s.results() })) };
  return { sql, db };
}
const stock = (f, player, key, origin, qty) => f.sql.prepare('INSERT INTO prof_stores VALUES (?, ?, ?, ?, ?)').run(player, 'c1', key, origin, qty);
const give = (f, player, key, origin, qty, receipt = randomUUID()) =>
  hopersHold({ db: f.db }, { id: player, handle: player }, { action: 'give', character: 'c1', key, origin, qty, receipt });
const status = (f, player) => hopersHold({ db: f.db }, { id: player, handle: player }, { action: 'status', character: 'c1' });

test('the meter starts from zero; old donations stay phase two', async () => {
  const f = fixture();
  const s = await status(f, 'a');
  assert.equal(s.total, 0); assert.equal(s.units, 0); assert.equal(s.phase, 3); assert.equal(s.today, 0);
  assert.equal(s.dailyCap, HOLD_DAILY_CAP);
  assert.equal(f.sql.prepare('SELECT phase FROM hold_donations').get().phase, 2);
});

test('only the pool, only what the character gathered or made', async () => {
  const f = fixture();
  stock(f, 'a', 'essence:arcane', 'own', 50); stock(f, 'a', 'log:oak', 'bought', 50); stock(f, 'a', 'log:oak', 'own', 50);
  assert.equal((await give(f, 'a', 'essence:arcane', 'own', 5)).error, 'hold-not-accepted');
  assert.equal((await give(f, 'a', 'log:oak', 'bought', 5)).error, 'hold-not-accepted');
  const ok = await give(f, 'a', 'log:oak', 'own', 5);
  assert.equal(ok.total, 5 * material('log:oak').value);
  assert.deepEqual(ok.stores.map((r) => [r.material, r.origin]), [['log:oak', 'own']], 'the window lists only what is accepted');
});

test('one account gives at most the daily cap; a repeated receipt is not a refusal; others still give', async () => {
  const f = fixture();
  const value = material('ingot:daedric').value, most = Math.floor(HOLD_DAILY_CAP / value);
  stock(f, 'a', 'ingot:daedric', 'own', most + 10); stock(f, 'b', 'ingot:daedric', 'own', 10);
  const receipt = randomUUID();
  const first = await give(f, 'a', 'ingot:daedric', 'own', most, receipt);
  assert.equal(first.today, most * value);
  const again = await give(f, 'a', 'ingot:daedric', 'own', most, receipt);
  assert.equal(again.error, undefined, 'the same delivery sent twice is the one recorded');
  assert.equal(again.today, most * value);
  assert.equal((await give(f, 'a', 'ingot:daedric', 'own', 1)).error, 'hold-daily-cap');
  assert.equal(f.sql.prepare("SELECT qty FROM prof_stores WHERE player = 'a' AND material = 'ingot:daedric'").get().qty, 10, 'a refused delivery takes nothing');
  const b = await give(f, 'b', 'ingot:daedric', 'own', 1);
  assert.equal(b.total, (most + 1) * value);
  // yesterday's deliveries do not count against today
  f.sql.exec("UPDATE hold_donations SET at = at - 86400 WHERE player = 'a' AND phase = 3");
  assert.equal((await give(f, 'a', 'ingot:daedric', 'own', 1)).today, value);
  f.sql.close();
});
