import assert from 'node:assert/strict';
import test from 'node:test';
import { shownStaffEvent } from '../server-account/src/staffEvents.js';
import { staffBossWords } from '../src/tools/staffEventWords.js';

test('panel words for a standing boss', () => {
  assert.equal(staffBossWords({ boss: 'up', bossAt: [120, -40], runner: 'Rae', swapped: false, ev: { b: 20 } }), 'boss up · 120 m east, 40 m south of the pillar · run by Rae');
  assert.equal(staffBossWords({ boss: 'up', bossAt: [0, 3], runner: 'Rae', swapped: true, ev: { b: 20, mt: [24] } }), 'boss up · at the pillar · run by Rae · stood as Orc Warlord');
  assert.equal(staffBossWords({ boss: 'due', bossAt: null, runner: null, swapped: false, ev: { b: 20 } }), 'boss due · waiting for a player to stand it');
  assert.equal(staffBossWords({ boss: 'none', bossAt: null, runner: null, swapped: false, ev: { b: 20 } }), 'boss not yet called');
  assert.equal(staffBossWords({ boss: 'fallen', bossAt: null, runner: null, swapped: false, ev: { b: 20 } }), 'boss fallen');
});

const row = { id: 'abc123', at: 1, staff_id: 's', staff_name: 'Owner', ev: JSON.stringify({ nm: 'Testburg', n: 60, b: 20, fb: 0 }), state: 'live', kills: 0, boss: 'none' };

test('event row carries where the boss stands and who runs it', () => {
  const r = shownStaffEvent(row, { fb: 0, live: { n: 40, bd: 1, bu: 1, bk: 0, f: 2, bo: [120, -40], rn: 'Rae', sw: 1 } });
  assert.equal(r.boss, 'up');
  assert.deepEqual(r.bossAt, [120, -40]);
  assert.equal(r.runner, 'Rae');
  assert.equal(r.swapped, true);
});

test('event row without a live boss report says nothing of one', () => {
  const r = shownStaffEvent(row, null);
  assert.equal(r.bossAt, null);
  assert.equal(r.runner, null);
  assert.equal(r.swapped, false);
});
