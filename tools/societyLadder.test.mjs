// BUNNYFALL (2026-12-04, kit ladder): the page's side of the Mining Society's upgrades - the desk's Upgrades rows
// (src/guilds/societyLadder.js) and Bright lamps' wider light in the mine (src/systems/mine/mineHost.js).
import assert from 'node:assert/strict';
import test from 'node:test';
import { ladderRows } from '../src/guilds/societyLadder.js';

test('rows: held, next, locked', () => {
  const rows = ladderRows(1, () => 9999);
  assert.deepEqual(rows.map((r) => r.state), ['held', 'next', 'locked', 'locked']);
  assert.deepEqual(rows.map((r) => r.buyable), [false, true, false, false]);
  assert.match(rows[1].cost, /400/);
  assert.match(rows[1].cost, /200/);
  assert.ok(rows.every((r) => r.name && r.effect));
  assert.deepEqual(ladderRows(4, () => 9999).map((r) => r.state), ['held', 'held', 'held', 'held']);
});

test('the next rung is not buyable when an ore is short', () => {
  assert.equal(ladderRows(0, () => 0)[0].buyable, false);
  assert.equal(ladderRows(0, (ore) => (ore === 'metal:iron' ? 300 : 0))[0].buyable, true);
});

test('a mine host lights lamps 22 m with Bright lamps, 14 without', async () => {
  const { createMineHost } = await import('../src/systems/mine/mineHost.js');
  const { mineLocation } = await import('../src/world/mine/mineLocation.js');
  for (const [ladder, range] of [[2, 22], [0, 14]]) {
    const host = createMineHost({ renderer: { createMesh: (model) => model }, link: () => ({ kit: async () => ({ lamp: 1, ladder }) }) });
    const ctx = { dynamicDraws: [], addTeardown: () => {} };
    host.stand(ctx, mineLocation({ px: 100, py: 100 }));
    await new Promise((go) => setTimeout(go, 0));
    const [x, y, z] = host.layout().sections[0].chambers[0].c;
    host.heard({ k: 'st', st: { reset: 0, lamps: [{ s: 0, c: 0 }] } });
    assert.equal(host.lampLights([x, y + 1, z])[0].range, range, `ladder ${ladder}`);
  }
});

test('a rung bought forgets the held identity token, so the next mine sees it', async () => {
  const { ladderBoughtAfter } = await import('../src/guilds/societyLadder.js');
  const did = [];
  ladderBoughtAfter('/v1/society/ladder', { stores: () => did.push('stores'), rung: () => did.push('rung') });
  assert.deepEqual(did, ['stores', 'rung']);
  did.length = 0;
  ladderBoughtAfter('/v1/society/turnin', { stores: () => did.push('stores'), rung: () => did.push('rung') });
  assert.deepEqual(did, ['stores']);
  ladderBoughtAfter('/v1/society/kit', { stores: null, rung: null });
});

test('the self-hosted account service reports the version this tree builds', async () => {
  const { readFileSync } = await import('node:fs');
  const { ACCOUNT_VERSION } = await import('../server-account/src/service.js');
  const toml = readFileSync(new URL('../selfhost/accounts.toml', import.meta.url), 'utf8');
  assert.equal(toml.match(/ACCOUNT_VERSION\s*=\s*"([^"]+)"/)?.[1], ACCOUNT_VERSION);
});
