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

// A pixel's samples from a height function of world tiles (x east, y north), in samples' units (height / 1539 m).
const D = 129;
function samplesOf(f, px = 0, py = 0) {
  const s = new Float32Array(D * D);
  for (let x = 0; x < D; x++) for (let y = 0; y < D; y++) s[x * D + y] = f(px * 128 + x, -py * 128 + y);
  return s;
}
const ghostOf = (f, px = 0, py = 0) => (x, y) => f(px * 128 + x, -py * 128 + y);
const M = 1539 * 1.25;   // metres a sample unit stands for (MAX_TERRAIN_HEIGHT * STREAMING_TERRAIN_SCALE)

test('forestLand: flat ground is level, no hollow, no rock', async () => {
  const { forestLand } = await import('../src/world/forest/forestLand.js');
  const f = () => 100 / M;
  const land = forestLand(ghostOf(f));
  for (const [x, y] of [[0, 0], [64, 64], [128, 30], [17.5, 99.2]]) {
    const a = land.at(x, y);
    assert.ok(Math.abs(a.hollow) < 1e-9 && Math.abs(a.ny - 1) < 1e-9 && a.rock === 0, JSON.stringify(a));
  }
});

test('forestLand: a bowl is a hollow at its heart and a crest at its rim', async () => {
  const { forestLand } = await import('../src/world/forest/forestLand.js');
  const f = (x, y) => (100 + 0.004 * ((x - 64) ** 2 + (y - 64) ** 2) * 6.4) / M;
  const land = forestLand(ghostOf(f));
  assert.ok(land.at(64, 64).hollow < -0.5, `heart ${land.at(64, 64).hollow}`);
  const g = (x, y) => (100 + 30 * Math.exp(-(((x - 64) ** 2 + (y - 64) ** 2) / 400))) / M;   // a knoll
  assert.ok(forestLand(ghostOf(g)).at(64, 64).hollow > 0.5);
});

test('forestLand: two neighbouring pixels agree on their shared edge', async () => {
  const { forestLand } = await import('../src/world/forest/forestLand.js');
  const f = (x, y) => (120 + 25 * Math.sin(x / 17) * Math.cos(y / 23) + 0.3 * x) / M;
  const left = forestLand(ghostOf(f, 0, 0)), right = forestLand(ghostOf(f, 1, 0));
  for (let y = 0; y <= 128; y += 4) {
    const a = left.at(128, y), b = right.at(0, y);
    for (const k of ['ny', 'hollow', 'north', 'rock']) assert.ok(Math.abs(a[k] - b[k]) < 1e-9, `${k} at y ${y}: ${a[k]} vs ${b[k]}`);
  }
});

test('forestLand: a slope facing north reads north, a cliff reads rock', async () => {
  const { forestLand } = await import('../src/world/forest/forestLand.js');
  const falling = (x, y) => (300 - 0.25 * 6.4 * y) / M;   // down toward the north, about 14 degrees
  assert.ok(forestLand(ghostOf(falling)).at(64, 64).north > 0.9);
  const cliff = (x, y) => (300 + 1.2 * 6.4 * x) / M;      // about 50 degrees
  assert.ok(forestLand(ghostOf(cliff)).at(64, 64).rock > 0.99);
});
