import test from 'node:test';
import assert from 'node:assert/strict';

await import('../src/items/itemLaw.js');
const { LAND_GOODS, landGoodTemplate, landGoodOfTemplate, climateKeyOf, mintLandGood, isLandGood, packFrom, unpackFrom, TIER_LEVEL, TIER_STOCK } = await import('../src/trade/overland/landGoods.js');
const { templateByIndex, customTemplateRows } = await import('../src/items/itemTemplates.js');
const { validItemField } = await import('../src/items/itemFields.js');
const { addItem } = await import('../src/items/inventory.js');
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

test('packFrom round-trips', () => {
  assert.deepEqual(unpackFrom(packFrom(17, 412, 203)), { region: 17, px: 412, py: 203 });
  assert.equal(packFrom(17, 412, 203), 17_203_412);
  assert.equal(unpackFrom(-1), null);
  assert.equal(unpackFrom(1.5), null);
  assert.deepEqual(unpackFrom(0), { region: 0, px: 0, py: 0 });
  assert.deepEqual(unpackFrom(packFrom(0, 412, 203)), { region: 0, px: 412, py: 203 }, "region 0 (the Alik'r Desert) round-trips");
  assert.equal(packFrom(0, 412, 203), 203_412);
  assert.equal(unpackFrom(packFrom(31, 1, 1)), null, 'region 31 is the sea');
  assert.deepEqual(unpackFrom(packFrom(61, 999, 499)), { region: 61, px: 999, py: 499 });
  assert.equal(unpackFrom(62_000_000), null);
  assert.equal(unpackFrom('5'), null);
});

test('bad tradeFrom is rejected', () => {
  assert.equal(validItemField('tradeFrom', -1), undefined);
  assert.equal(validItemField('tradeFrom', 1.5), undefined);
  assert.equal(validItemField('tradeFrom', 62_000_000), undefined);
  assert.equal(validItemField('tradeFrom', 5_000_000), 5_000_000);
});

test('crates from two regions never merge', () => {
  const list = [];
  addItem(list, mintLandGood('timber', 5, packFrom(17, 1, 1)));
  addItem(list, mintLandGood('timber', 5, packFrom(18, 1, 1)));
  assert.deepEqual(list.map((i) => i.stackCount), [5, 5]);
  const same = [];
  addItem(same, mintLandGood('timber', 5, packFrom(17, 1, 1)));
  addItem(same, mintLandGood('timber', 5, packFrom(17, 1, 1)));
  assert.deepEqual(same.map((i) => i.stackCount), [10]);
});

test('mintLandGood throws on an unknown good', () => {
  assert.throws(() => mintLandGood('nope', 1, 0), /unknown land good/);
});
