// BUNNYFALL (2026-12-03, deep caverns): the reset number carries a mine's generator.
import test from 'node:test';
import assert from 'node:assert/strict';
import { MINE_CAVERN_FROM, mineIsCavern, mineFirstReset, mineNextReset } from '../src/net/mine/mineResets.js';
import { MINE_RESET_MAX } from '../src/net/mine/mineVeins.js';

test('which resets are caverns', () => {
  assert.equal(MINE_CAVERN_FROM, 1000);
  for (const r of [0, 1, 2, 999, 1001, 1003]) assert.equal(mineIsCavern(r), false, String(r));
  for (const r of [1000, 1002, 5000]) assert.equal(mineIsCavern(r), true, String(r));
});
test('a new mine starts on the switch', () => {
  assert.equal(mineFirstReset(true), 1000);
  assert.equal(mineFirstReset(false), 0);
});
test('turning over grows the reset and lands on the switch', () => {
  assert.equal(mineNextReset(3, false), 4);
  assert.equal(mineNextReset(3, true), 1000);
  assert.equal(mineNextReset(1000, true), 1002);
  assert.equal(mineNextReset(1000, false), 1001);
  assert.equal(mineNextReset(1001, false), 1003);
  assert.equal(mineNextReset(1001, true), 1002);
  for (let r = 0; r < 3000; r += 7) for (const on of [true, false]) {
    const n = mineNextReset(r, on);
    assert.ok(n > r && n <= MINE_RESET_MAX);
    if (n >= MINE_CAVERN_FROM) assert.equal(mineIsCavern(n), on);
  }
});
test('a mine never heard of is guessed at the switch\'s first reset', async () => {
  const { mineHeardReset } = await import('../src/systems/mine/mineMouths.js');
  const { contentOn } = await import('../src/mods/contentOff.js');
  assert.equal(mineHeardReset(1, 1), mineFirstReset(contentOn('deepCaverns')));
});
