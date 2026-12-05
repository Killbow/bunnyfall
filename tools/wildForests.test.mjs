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

test('species roles: tree-like roles are trees or modelled, giants have big crowns, winter maps to summer', async () => {
  const { FOREST_ROLES, rolesOf } = await import('../src/world/forest/forestRoles.js');
  const { TREE_RECORDS } = await import('../src/world/terrainNature.js');
  const { LPT_CROWNS } = await import('../src/world/lptCrowns.js');
  for (const a of [500, 501, 502, 504, 506, 508, 510]) {
    const r = FOREST_ROLES[a];
    assert.ok(r, `roles for ${a}`);
    for (const role of ['broad', 'conifer', 'giant', 'twisted', 'wet', 'snag']) {
      for (const rec of r[role]) assert.ok(TREE_RECORDS[a].includes(rec) || LPT_CROWNS[`${a}_${rec}`] !== undefined, `${a}_${rec} (${role})`);
    }
    for (const rec of r.giant) {
      const crown = LPT_CROWNS[`${a}_${rec}`];
      assert.ok(crown === undefined || crown >= 4, `giant ${a}_${rec} crown ${crown}`);
    }
    assert.ok(r.broad.length + r.conifer.length > 0);
  }
  assert.equal(rolesOf(505), rolesOf(504));
  assert.equal(rolesOf(509), rolesOf(508));
  assert.equal(rolesOf(503), null);
  assert.equal(rolesOf(511), rolesOf(510));
});
