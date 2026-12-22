// Run: node --test tools/realmEventsRead.test.mjs
// The realm events read for staff (server-account/src/staffRealmEvents.js) and the Sentinel status read
// (server-account/src/sentinel.js sentinelStatus) write nothing: they never begin the month or settle its outcome.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { staffRealmEvents, sentinelView } from '../server-account/src/staffRealmEvents.js';
import { sentinelStatus, sentinelGive } from '../server-account/src/sentinel.js';
import { SENTINEL_DAYS } from '../src/net/sentinelLaw.js';

const DAY = 86400;
const mig = (name) => readFileSync(new URL(`../server-account/migrations/${name}`, import.meta.url), 'utf8');

function fixture() {
  const sql = new DatabaseSync(':memory:');
  sql.exec(`CREATE TABLE players (id TEXT PRIMARY KEY, handle TEXT, last_seen INTEGER NOT NULL DEFAULT 0);
    CREATE TABLE hold_donations (player TEXT, receipt TEXT, character TEXT, material TEXT, origin TEXT, qty INTEGER, points INTEGER, phase INTEGER NOT NULL DEFAULT 2, at INTEGER NOT NULL DEFAULT 0);
    INSERT INTO players (id, handle) VALUES ('a', 'Alice'), ('b', 'Bob')`);
  for (const m of ['0190_cannon.sql', '0191_cannon_nyx.sql', '0228_sentinel_event.sql', '0229_sentinel_rewards.sql', '0230_hold_votes.sql']) sql.exec(mig(m));
  const prepare = (text, args = []) => ({
    bind: (...a) => prepare(text, a),
    run: async () => ({ meta: { changes: Number(sql.prepare(text).run(...args).changes) } }),
    first: async () => sql.prepare(text).get(...args) ?? null,
    all: async () => ({ results: sql.prepare(text).all(...args) }),
  });
  return { sql, db: { prepare, batch: async (s) => Promise.all(s.map((x) => x.run())) } };
}
const sentinelRow = (f) => f.sql.prepare('SELECT * FROM sentinel_event').get() ?? null;

test('status and the staff read leave a month never begun unbegun', async () => {
  const f = fixture();
  const s = await sentinelStatus({ db: f.db, nowS: 1_000_000 }, { id: 'a' });
  assert.equal(s.ok, true); assert.equal(s.started, false); assert.equal(s.over, false);
  const r = await staffRealmEvents({ db: f.db, nowS: 1_000_000 }, {}, '/v1/staff/realm-events');
  assert.equal(r.sentinel.started, false);
  assert.equal(sentinelRow(f), null, 'no read began the month');
  await sentinelGive({ db: f.db, nowS: 1_000_000 }, { id: 'a' }, { side: 'stay', n: 1 });
  assert.equal(sentinelRow(f)?.started_at, 1_000_000, 'the first gift begins it');
});

test('a finished month reads its outcome without writing it, for every branch', async () => {
  for (const [stay, leave, want] of [[100, 0, 'stay'], [0, 100, 'leave'], [30, 0, 'divided'], [0, 0, 'divided'], [40, 0, 'stay'], [39, 0, 'divided']]) {
    const f = fixture();
    f.sql.prepare('INSERT INTO sentinel_event (id, started_at, stay_pts, leave_pts) VALUES (1, 0, ?, ?)').run(stay, leave);
    const nowS = SENTINEL_DAYS * DAY + 5;
    const s = await sentinelStatus({ db: f.db, nowS }, { id: 'a' });
    assert.equal(s.over, true); assert.equal(s.outcome, want, `${stay}/${leave}`);
    const r = await staffRealmEvents({ db: f.db, nowS }, {}, '/v1/staff/realm-events');
    assert.equal(r.sentinel.outcome, want); assert.equal(r.sentinel.written, false);
    assert.equal(sentinelRow(f).outcome, null, 'still unwritten after both reads');
  }
});

test('a written outcome is reported as written, and a running month has none', () => {
  assert.deepEqual([sentinelView({ started_at: 0, stay_pts: 0, leave_pts: 50, outcome: 'leave' }, 99 * DAY).outcome, true],
    [sentinelView({ started_at: 0, stay_pts: 0, leave_pts: 50, outcome: 'leave' }, 99 * DAY).outcome, sentinelView({ started_at: 0, stay_pts: 0, leave_pts: 50, outcome: 'leave' }, 99 * DAY).written]);
  const run = sentinelView({ started_at: 0, stay_pts: 80, leave_pts: 0, outcome: null }, 2 * DAY);
  assert.equal(run.over, false); assert.equal(run.outcome, null); assert.equal(run.leaning, 'stay');
});

test('the cannon, the Hold and the votes as staff read them', async () => {
  const f = fixture();
  f.sql.exec(`UPDATE cannon SET round = 3, fired_at = 1234567890, nyx_bonus = 1000 WHERE id = 1;
    INSERT INTO hold_donations (player, points, phase) VALUES ('a', 100, 3), ('b', 50, 3), ('a', 7, 2);
    INSERT INTO hold_votes (player, choice, at) VALUES ('a', 'fishing', 1), ('b', 'fishing', 1)`);
  const r = await staffRealmEvents({ db: f.db, nowS: 5 }, {}, '/v1/staff/realm-events');
  assert.deepEqual([r.cannon.shots, r.cannon.lastFiredAt, r.cannon.nyxBonus], [2, 1234567890, 1000]);
  assert.deepEqual(r.hold.phases.find((p) => p.phase === 3), { phase: 3, points: 150, donors: 2, target: 500000 });
  assert.deepEqual(r.hold.votes.map((v) => v.n), [2, 0, 0]);
});
