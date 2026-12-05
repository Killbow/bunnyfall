// Wild Forests: the switch, the species roles, the land reader, the forest law and its wiring.
// Run: node --test tools/wildForests.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';

test('wildForestsOn: on by default, off by ?wildforests=off offline only', async () => {
  const { wildForestsOn } = await import('../src/scenes/shared.js');
  assert.equal(wildForestsOn(''), true);
  assert.equal(wildForestsOn('?wildforests=off'), false);
  assert.equal(wildForestsOn('?online&wildforests=off'), true);
});

test('the wild-forests feature row is online-forced and on at first', async () => {
  const { FEATURES } = await import('../src/mods/features.js');
  const row = FEATURES.find((r) => r.id === 'wild-forests');
  assert.ok(row);
  assert.deepEqual({ ...row.control }, { store: 'prefs', key: 'wildForests', initial: true, online: true });
});
