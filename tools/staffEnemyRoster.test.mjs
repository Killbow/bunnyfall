import assert from 'node:assert/strict';
import test from 'node:test';
import { STAFF_ENEMY_ROSTER, STAFF_ENEMY_FAMILIES, staffEnemyName } from '../src/net/staffEvent/staffEnemyRoster.js';
import { STAFF_EVENT_BOSS_BARRED, staffEventFault } from '../src/net/staffEvent/staffEventLaw.js';
import { DEX_ENEMY_IDS } from '../src/mods/enemyExpansion/dexIds.js';

const good = { id: 'abc123', rg: 17, loc: 5, px: 100, py: 100, nm: 'Testburg', ct: 1, mt: [24], n: 60, m: 40, b: 20, bs: 200, bh: 10, hp: 0, at: 1000, ue: 0, eb: 1, fb: 0, by: 'me' };

test('roster holds every enemy', () => {
  const ids = STAFF_ENEMY_ROSTER.map((e) => e.id);
  assert.equal(new Set(ids).size, ids.length, 'ids are unique');
  for (const id of [...DEX_ENEMY_IDS, 3072, 3143, 3144, 3136, 3137, 3138, 3139, 3140, 3141, 3142]) assert.ok(ids.includes(id), `roster has ${id}`);
  assert.ok(!ids.includes(39) && !ids.includes(146), 'invalid horse and city watch are left out');
  for (const e of STAFF_ENEMY_ROSTER) {
    assert.ok(STAFF_ENEMY_FAMILIES.includes(e.family), `${e.name} has a known family`);
    assert.ok(e.name && !e.name.startsWith('#'), `${e.id} has a name`);
  }
  assert.equal(staffEnemyName(3072), 'Sifrit the Forbidden One');
  assert.equal(staffEnemyName(4000), '#4000');
});

test('water kinds are not bosses', () => {
  for (const id of [11, 41, 42]) {
    const e = STAFF_ENEMY_ROSTER.find((x) => x.id === id);
    assert.equal(e?.land, false, `${id} is water-only`);
    assert.equal(e?.boss, false, `${id} cannot be the boss`);
  }
  assert.deepEqual(STAFF_ENEMY_ROSTER.filter((e) => !e.land).map((e) => e.id).sort((a, b) => a - b), [...STAFF_EVENT_BOSS_BARRED].sort((a, b) => a - b));
});

test('law refuses a water boss but allows water raiders', () => {
  assert.equal(staffEventFault(good), null);
  assert.equal(staffEventFault({ ...good, b: 41 }), 'boss');
  assert.equal(staffEventFault({ ...good, mt: [41] }), null);
});
