// Run: node --test tools/holdVotes.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { hopersHold } from '../server-account/src/hopersHold.js';
import { campChoiceOf, CAMP_CHOICES } from '../src/net/hopersHold.js';

function fixture() {
  const sql = new DatabaseSync(':memory:');
  sql.exec(`CREATE TABLE players (id TEXT PRIMARY KEY, handle TEXT, hold_earned INTEGER NOT NULL DEFAULT 0, hold_spent INTEGER NOT NULL DEFAULT 0, hold_rewards TEXT NOT NULL DEFAULT '');
    CREATE TABLE hold_donations (player TEXT, receipt TEXT, character TEXT, material TEXT, origin TEXT, qty INTEGER, points INTEGER, phase INTEGER NOT NULL DEFAULT 2, at INTEGER NOT NULL DEFAULT 0);
    CREATE TABLE prof_stores (player TEXT, char_id TEXT, material TEXT, origin TEXT, qty INTEGER);
    INSERT INTO players (id, handle) VALUES ('a', 'Alice'), ('b', 'Bob'), ('g', NULL)`);
  sql.exec(readFileSync(new URL('../server-account/migrations/0230_hold_votes.sql', import.meta.url), 'utf8'));
  const prepare = (text, args = []) => ({
    bind: (...a) => prepare(text, a),
    run: async () => ({ meta: { changes: Number(sql.prepare(text).run(...args).changes) } }),
    results: () => sql.prepare(text).all(...args),
  });
  const db = { prepare, batch: async (stmts) => stmts.map((s) => ({ results: s.results() })) };
  return { sql, db };
}
const vote = (f, id, choice) => hopersHold({ db: f.db }, { id, handle: id === 'g' ? '' : id }, { action: 'vote', character: 'c1', id: choice });

test('three choices, and only those', () => {
  assert.deepEqual(CAMP_CHOICES.map((c) => c.id), ['fishing', 'weapons', 'transport']);
  assert.equal(campChoiceOf('forge'), null);
});

test('one vote an account: counted once, never changed, guests and unknown choices refused', async () => {
  const f = fixture();
  const first = await vote(f, 'a', 'fishing');
  assert.deepEqual(first.votes, { fishing: 1, weapons: 0, transport: 0 }); assert.equal(first.voted, 'fishing');
  assert.equal((await vote(f, 'a', 'weapons')).error, 'already-voted', 'a second vote changes nothing');
  assert.equal((await hopersHold({ db: f.db }, { id: 'a', handle: 'a' }, { action: 'status', character: 'c1' })).votes.weapons, 0);
  const second = await vote(f, 'b', 'fishing');
  assert.deepEqual(second.votes, { fishing: 2, weapons: 0, transport: 0 });
  assert.equal((await vote(f, 'b', 'transport')).error, 'already-voted');
  assert.equal((await vote(f, 'g', 'weapons')).error, 'need-account');
  assert.equal((await vote(f, 'a', 'forge')).error, 'bad-vote');
  f.sql.close();
});
