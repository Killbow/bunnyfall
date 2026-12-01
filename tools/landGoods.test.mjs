import test from 'node:test';
import assert from 'node:assert/strict';

await import('../src/items/itemLaw.js');
const { LAND_GOODS, landGoodTemplate, landGoodOfTemplate, climateKeyOf, mintLandGood, isLandGood, TIER_LEVEL, TIER_STOCK } = await import('../src/trade/overland/landGoods.js');
const { templateByIndex, customTemplateRows } = await import('../src/items/itemTemplates.js');
const { shopBuysItem } = await import('../src/trade/shopStock.js');
const { BUILDING_TYPES } = await import('../src/world/buildingNames.js');

const CLIMATES = ['desert', 'mountain', 'rainforest', 'swamp', 'subtropical', 'mountainWoods', 'woodland', 'hauntedWoodland'];

test('every climate has a good of every tier', () => {
  for (const c of CLIMATES) for (const tier of [1, 2, 3, 4]) {
    assert.ok(LAND_GOODS.some((g) => g.tier === tier && g.climates.includes(c)), `${c} tier ${tier}`);
  }
});

test('templates are 2200 onward in list order', () => {
  assert.equal(LAND_GOODS.length, 17);
  assert.equal(landGoodTemplate('timber'), 2200);
  assert.equal(landGoodTemplate('nightshade'), 2216);
  assert.equal(landGoodOfTemplate(2217), null);
  assert.equal(landGoodOfTemplate(2200).id, 'timber');
  assert.deepEqual(TIER_LEVEL, { 1: 1, 2: 10, 3: 20, 4: 35 });
  assert.deepEqual(TIER_STOCK, { 1: 40, 2: 20, 3: 10, 4: 5 });
});

test('templates are registered and stackable', () => {
  assert.equal(templateByIndex(2200).name, 'Timber');
  assert.equal(templateByIndex(2200).stackable, true);
});

test('no other module claims 2200..2216', () => {
  const names = new Set(LAND_GOODS.map((g) => g.name));
  const rows = customTemplateRows().filter((r) => r.index >= 2200 && r.index <= 2216);
  assert.equal(rows.length, 17);
  for (const r of rows) assert.ok(names.has(r.name), r.name);
});

test('climateKeyOf', () => {
  assert.equal(climateKeyOf(224), 'desert');
  assert.equal(climateKeyOf(225), 'desert');
  assert.equal(climateKeyOf(231), 'woodland');
  assert.equal(climateKeyOf(232), 'hauntedWoodland');
  assert.equal(climateKeyOf(223), null);
  assert.equal(climateKeyOf(233), null);
});

test('mintLandGood stamps the stack and its origin', () => {
  const it = mintLandGood('salt', 3, 7);
  assert.equal(it.templateIndex, landGoodTemplate('salt'));
  assert.equal(it.stackCount, 3);
  assert.equal(it.tradeFrom, 7);
  assert.ok(isLandGood(it));
  assert.ok(!isLandGood({ templateIndex: 1 }));
});

test('shops refuse land goods', () => {
  const salt = mintLandGood('salt', 1, 0);
  assert.equal(shopBuysItem(BUILDING_TYPES.GeneralStore, salt), false);
  assert.equal(shopBuysItem(BUILDING_TYPES.PawnShop, salt), false);
});
