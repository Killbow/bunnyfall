import assert from 'node:assert/strict';
import test from 'node:test';
import { eventBossMark, EVENT_BOSS_MARK_M } from '../src/worldEvents/eventBossMark.js';

test('compass points at the nearest standing boss', () => {
  const me = [0, 0, 0];
  assert.deepEqual(eventBossMark([[500, 2, 0], [100, 1, 50]], me), [100, 50]);
});

test('no boss, or every boss too far, gives no mark', () => {
  assert.equal(eventBossMark([], [0, 0, 0]), null);
  assert.equal(eventBossMark([[EVENT_BOSS_MARK_M + 1, 0, 0]], [0, 0, 0]), null);
  assert.equal(eventBossMark([[10, 0, 0]], null), null);
});
