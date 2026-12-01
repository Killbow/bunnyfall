import test from 'node:test';
import assert from 'node:assert/strict';
import { createTradeHost, townRumorFor } from '../src/trade/overland/tradeHost.js';
import { wagonInReach } from '../src/trade/overland/cargoLock.js';
import { LOCATION_TYPES } from '../src/formats/mapsFile.js';
import { STORAGE_CONTEXT } from '../src/travel/horseCartLaw.js';

const towns = new Map([
  [1, { name: 'Daggerfall', px: 200, py: 150, region: 17, type: LOCATION_TYPES.TownCity }],
  [2, { name: 'Glenpoint', px: 210, py: 160, region: 17, type: LOCATION_TYPES.TownCity }],
]);

function host(wagon = () => null) {
  let calls = 0;
  const h = createTradeHost({
    politicAt: () => { calls++; return 17; }, climateAt: () => 0, towns: () => towns, entity: () => ({ items: [], wagonItems: [] }),
    wagon, show: () => {},
  });
  return { h, calls: () => calls };
}

test('a town rumor reads the city list only: the region graph is not built mid-frame', () => {
  const { calls } = host();
  for (let d = 900; d < 960; d++) townRumorFor({ mapId: 1, px: 200, py: 150 }, d);
  assert.equal(calls(), 0);
});

test('the wagon reach probe follows the live (mod-on) runtime: none while the mod is off', () => {
  let rt = null;
  const asked = [];
  host(() => rt);
  assert.equal(wagonInReach(), false, 'no runtime, no reach');
  rt = { canAccessWagonStorage: (ctx) => { asked.push(ctx); return { allowed: true }; } };
  assert.equal(wagonInReach(), true);
  assert.deepEqual(asked, [STORAGE_CONTEXT.NormalInventory]);
  rt = { canAccessWagonStorage: () => ({ allowed: false }) };
  assert.equal(wagonInReach(), false);
});
