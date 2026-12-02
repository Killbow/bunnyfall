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

test('failing boss kind swaps after six tries a second apart', async () => {
  const ev = eventOf({ b: 20, mt: [24, 7] });
  const heard = [];
  const run = await runEvent({ ev, failKinds: [20], host: { sayEvent: (line) => { heard.push(line); return true; } } });
  const tries = run.stands.filter((s) => s.kind === 20);
  assert.ok(tries.length >= 6, 'at least six tries with the boss kind');
  const boss = run.foes.find((f) => f.entity.staffBoss && !f.entity.staffBoss.mid);
  assert.ok(boss, 'a boss stood');
  assert.equal(boss.mobileType, 24, 'the first raider kind stands in');
  const firstTry = tries[0].t;
  const stoodAt = run.stands.filter((s) => s.kind === 24).find((s) => s.t > tries.at(-1).t)?.t ?? Infinity;
  assert.ok(stoodAt - firstTry >= 5000, `the swap waited about five seconds, not ${stoodAt - firstTry} ms`);
  assert.ok(heard.some((l) => /Orc Warlord/.test(l)), `the boss line names the stand-in: ${heard.join(' | ')}`);
  assert.ok(run.words.some((w) => w.bu === 1), 'the cell heard the boss is up');
});

test('the stand-in boss is never a water creature', async () => {
  const run = await runEvent({ ev: eventOf({ b: 20, mt: [41, 7] }), failKinds: [20] });
  const boss = run.foes.find((f) => f.entity.staffBoss && !f.entity.staffBoss.mid);
  assert.ok(boss, 'a boss stood');
  assert.equal(boss.mobileType, 7, 'the first land raider kind stands in');
});

test('spent event calls its boss', async () => {
  // The cell credits at most 5 kills (credit lost on the way); every monster still stands and falls.
  const run = await runEvent({ ev: eventOf({ n: 30, m: 30 }), cellWord: (w) => ({ ...w, n: Math.min(w.n, 5) }), seconds: 300 });
  assert.ok(run.led.n <= 5, 'the meter never filled');
  assert.equal(run.led.xc, 1, 'the spent event called its boss');
  assert.ok(run.foes.some((f) => f.entity.staffBoss && !f.entity.staffBoss.mid), 'the boss stood');
});

test('runner reports where its boss stands', async () => {
  const run = await runEvent({ foot: [0, 0, 0], players: [['me', [100, 0, 0], 5]], host: { eventOffset: (_raid, feet) => [Math.round(feet[0]), Math.round(feet[2])] } });
  assert.ok(run.words.some((w) => w.bu === 1 && Array.isArray(w.bo)), 'a word carried the boss offset');
  assert.ok(Array.isArray(run.led.bo), 'the cell kept it');
  assert.equal(run.led.rn, 'Rae');
});

test('staff lines go to sayEvent with the event colour', async () => {
  const heard = [];
  const run = await runEvent({ ev: eventOf({ dc: 'gold', tx: 'They come!', bl: 'The beast wakes.' }), host: { sayEvent: (line, c) => { heard.push([line, c]); return true; } } });
  assert.ok(heard.some(([l, c]) => l === 'They come!' && c === 'gold'), 'attack line in the banner');
  assert.ok(heard.some(([l, c]) => l === 'The beast wakes.' && c === 'gold'), 'boss line in the banner');
  assert.equal(run.said.filter((s) => /They come|beast wakes/.test(s.line)).length, 0, 'not in the raid notice');
});

test('default boss line says where the boss stands', async () => {
  const heard = [];
  await runEvent({ players: [['me', [200, 0, 0], 5]], foot: [0, 0, 0], host: { eventOffset: (_r, feet) => [feet[0], feet[2]], sayEvent: (line) => { heard.push(line); return true; } } });
  const line = heard.find((l) => /A mighty/.test(l));
  assert.ok(line, 'the boss line was said');
  assert.match(line, /m east of the pillar/);
});

test('a staff-written boss line is left as written', async () => {
  const heard = [];
  await runEvent({ ev: eventOf({ bl: 'The beast wakes.' }), foot: [0, 0, 0], host: { eventOffset: (_r, feet) => [feet[0] + 50, feet[2]], sayEvent: (line) => { heard.push(line); return true; } } });
  assert.ok(heard.includes('The beast wakes.'));
});

test('one boss per call across failures and swap', async () => {
  const run = await runEvent({ ev: eventOf({ b: 20, mt: [24] }), failKinds: [20], seconds: 260 });
  assert.equal(run.maxBosses, 1);
});
