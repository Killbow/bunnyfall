// The account service's Argent burn for removing an enchantment: price by tier, and the Master price only at rank 100.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import test from 'node:test';
import { payGearUpgrade } from '../server-account/src/marks.js';
import { xpForRank, PROF_RANK_MAX } from '../src/net/professionLaw.js';

test('removing an enchantment burns 200 Argents, 100 only for a Master Enchanter character of the account', async () => {
  const sqlite = new DatabaseSync(':memory:');
  try {
    sqlite.exec(`
      CREATE TABLE players (id TEXT PRIMARY KEY);
      CREATE TABLE guilds (id TEXT PRIMARY KEY);
      CREATE TABLE rate_limits (key TEXT PRIMARY KEY, window_start INTEGER, count INTEGER);
      CREATE TABLE prof_tracks (player TEXT, char_id TEXT, profession TEXT, xp INTEGER);
      INSERT INTO players VALUES ('player');
    `);
    sqlite.exec(readFileSync(new URL('../server-account/migrations/0025_marks.sql', import.meta.url), 'utf8'));
    sqlite.prepare('INSERT INTO prof_tracks VALUES (?1, ?2, ?3, ?4)').run('player', 'master', 'enchanting', xpForRank(PROF_RANK_MAX));
    sqlite.prepare('INSERT INTO prof_tracks VALUES (?1, ?2, ?3, ?4)').run('player', 'novice', 'enchanting', xpForRank(PROF_RANK_MAX - 1));
    const db = {
      prepare(sql) {
        const statement = sqlite.prepare(sql);
        return { bind(...values) {
          const args = /\?\d+/.test(sql) ? [Object.fromEntries(values.map((value, i) => ['?' + (i + 1), value]))] : values;
          return { first: async () => statement.get(...args), run: async () => ({ meta: statement.run(...args) }) };
        } };
      },
      batch: async (statements) => Promise.all(statements.map(async (s) => ({ results: [await s.first()] }))),
    };
    const player = { id: 'player', handle: 'Tester', registered_at: 0 };
    const env = { MARKS_OPEN: 'on' };
    const ctx = { db, nowS: 864000, rand: () => 0.99 };
    sqlite.prepare("INSERT INTO marks_ledger VALUES (NULL,'mint',NULL,'account','player','find',350,10,864000,'seed',NULL,'funds-00')").run();
    const balance = () => sqlite.prepare("SELECT balance FROM marks WHERE account='player'").get().balance;
    assert.equal(balance(), 350);
    assert.equal((await payGearUpgrade(ctx, player, env, { service: 'unenchant', tier: 'master', rid: 'unench-novice', character: 'novice' })).error, 'prof-rank');
    assert.equal((await payGearUpgrade(ctx, player, env, { service: 'unenchant', tier: 'master', rid: 'unench-nochar' })).error, 'prof-rank');
    assert.equal((await payGearUpgrade(ctx, player, env, { service: 'unenchant', tier: 'master', rid: 'unench-other', character: 'someone' })).error, 'prof-rank');
    assert.equal(balance(), 350);
    assert.equal((await payGearUpgrade(ctx, player, env, { service: 'unenchant', tier: 'master', rid: 'unench-master', character: 'master' })).ok, true);
    assert.equal(balance(), 250);
    assert.equal((await payGearUpgrade(ctx, player, env, { service: 'unenchant', tier: 'plain', rid: 'unench-plain1' })).ok, true);
    assert.equal(balance(), 50);
    assert.equal((await payGearUpgrade(ctx, player, env, { service: 'unenchant', tier: 'plain', rid: 'unench-plain1' })).repeat, true);
    assert.equal((await payGearUpgrade(ctx, player, env, { service: 'unenchant', tier: 'plain', rid: 'unench-plain2' })).error, 'marks-short');
    assert.equal((await payGearUpgrade(ctx, player, env, { service: 'unenchant', tier: 'free', rid: 'unench-free01' })).error, 'bad-piece');
    assert.equal(balance(), 50);
  } finally {
    sqlite.close();
  }
});
