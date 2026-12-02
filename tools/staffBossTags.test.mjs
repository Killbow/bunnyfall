import assert from 'node:assert/strict';
import test from 'node:test';
import { validStaffBossTags, staffBossTagOf, staffBossTagIsMid } from '../src/world/raidShared.js';

test('a mid boss travels as a negative size and reads back as a mid', () => {
  assert.equal(staffBossTagOf({ size: 2, mid: true }), -200);
  assert.equal(staffBossTagOf({ size: 2.5 }), 250);
  const tags = validStaffBossTags([[7, 250], [8, -150]]);
  assert.equal(tags.get(7), 250);
  assert.equal(tags.get(8), -150);
  assert.equal(staffBossTagIsMid(tags.get(8)), true);
  assert.equal(staffBossTagIsMid(tags.get(7)), false);
});

test('the boss and its mids are all tagged in one frame', () => {
  const tags = validStaffBossTags([[1, 200], [2, -150], [3, -150], [4, -150], [5, -150], [6, -150], [7, -150]]);
  assert.equal(tags.size, 6, 'one boss and five mids');
});

test('out-of-range sizes are refused', () => {
  assert.equal(validStaffBossTags([[1, 120], [2, -400], [3, 0]]).size, 0);
});
