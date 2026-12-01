import assert from 'node:assert/strict';
import test from 'node:test';
import { runEvent, eventOf } from './staffEventHarness.mjs';

const bossStands = (run) => run.stands.filter((s) => s.kind === run.e.b || s.isBoss);
const dist = (a, b) => Math.hypot(a[0] - b[0], a[2] - b[2]);

test('boss stands beside the group, not the pillar', async () => {
  const run = await runEvent({ players: [['me', [0, 0, 0], 5], ['p2', [300, 0, 300], 5], ['p3', [305, 0, 300], 5]], foot: [0, 0, 0] });
  const asks = bossStands(run);
  assert.ok(asks.length >= 1, 'the boss was asked to stand');
  assert.ok(dist(asks[0].at.near, [300, 0, 300]) <= 30, `boss near the group, got ${JSON.stringify(asks[0].at.near)}`);
});

test('no group falls back to pillar', async () => {
  const run = await runEvent({ players: [], foot: [50, 0, -20] });
  const asks = bossStands(run);
  assert.ok(asks.length >= 1, 'the boss was asked to stand');
  assert.deepEqual(asks[0].at.near, [50, 0, -20]);
});

test('failing boss kind swaps after six tries', async () => {
  const ev = eventOf({ b: 20, mt: [24, 7] });
  const run = await runEvent({ ev, failKinds: [20] });
  const tries = run.stands.filter((s) => s.kind === 20);
  assert.equal(tries.length, 6, 'six tries with the boss kind');
  const boss = run.foes.find((f) => f.entity.staffBoss && !f.entity.staffBoss.mid);
  assert.ok(boss, 'a boss stood');
  assert.equal(boss.mobileType, 24, 'the first raider kind stands in');
  assert.ok(run.words.some((w) => w.bu === 1), 'the cell heard the boss is up');
});

test('one boss per call across failures and swap', async () => {
  const run = await runEvent({ ev: eventOf({ b: 20, mt: [24] }), failKinds: [20], seconds: 260 });
  assert.equal(run.maxBosses, 1);
});
