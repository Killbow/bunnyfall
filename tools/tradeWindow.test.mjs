import test from 'node:test';
import assert from 'node:assert/strict';
import { tradeView, amountOf } from '../src/trade/overland/tradeView.js';
import { quoteSale } from '../src/trade/overland/tradeDesk.js';
import { createTradeBook } from '../src/trade/overland/tradeBook.js';
import { mintLandGood, packFrom } from '../src/trade/overland/landGoods.js';
import { REGION_NAMES } from '../src/formats/mapsTables.js';

const graph = new Map([[1, new Set([2])], [2, new Set([1, 3])], [3, new Set([2])]]);
const COST = { 1: 2, 2: 3, 3: 1 };
const mountain = { mapId: 100, region: 1, px: 100, py: 100, climate: 'mountain', isCity: false, prosperity: 50 };
const city = { mapId: 300, region: 3, px: 400, py: 300, climate: 'desert', isCity: true, prosperity: 50 };

function mk(over = {}) {
  return {
    entity: { goldPieces: 10000, items: [], wagonItems: [] },
    book: createTradeBook(), graph, town: mountain, day: 50,
    wagonNear: true, persistence: true, wagonKg: 1000, earnedPoints: 10,
    costOf: (/** @type {number} */ r) => COST[r] ?? 1, cityName: (/** @type {number} */ id) => `City ${id}`, ...over,
  };
}

test('locked tiers show the level needed', () => {
  const v = tradeView(mk());
  const row = (id) => v.buy.find((r) => r.id === id);
  assert.equal(row('curios').locked, 35);
  assert.equal(row('copper').locked, 10);
  assert.equal(row('hides').locked, null);
  assert.equal(row('timber'), undefined, 'a mountain town makes no timber');
  assert.equal(row('curios').max, 0, 'a locked good cannot be bought');
  assert.equal(row('hides').max, 40);
  assert.equal(v.notes.buy, null);
});

test('buy rows clamp max to gold and room, and note a missing wagon', () => {
  const v = tradeView(mk({ entity: { goldPieces: 25, items: [], wagonItems: [] } }));
  assert.equal(v.buy.find((r) => r.id === 'hides').max, 2);
  assert.equal(tradeView(mk({ wagonKg: 30 })).buy.find((r) => r.id === 'hides').max, 2);
  assert.equal(tradeView(mk({ wagonNear: false })).notes.buy, 'reach');
  assert.equal(tradeView(mk({ persistence: false })).notes.buy, 'persistence');
});

test('sell rows explain the price', () => {
  const book = createTradeBook();
  for (const r of [1, 2, 3]) assert.equal(book.invest(r, { earned: 99, costOf: () => 1 }).ok, true);
  const linked = mintLandGood('hides', 4, packFrom(1, 100, 100));
  const stray = mintLandGood('hides', 2, packFrom(5, 200, 200));
  const sword = { templateIndex: 1, stackCount: 1 };
  const ctx = mk({ book, town: city, entity: { goldPieces: 0, items: [], wagonItems: [linked, stray, sword] } });
  const v = tradeView(ctx);
  assert.equal(v.sell.length, 2, 'only trade goods are listed');
  const [a, b] = v.sell;
  assert.equal(a.item, linked);
  assert.equal(a.n, 4);
  assert.equal(a.linked, true);
  assert.deepEqual(a.path, [REGION_NAMES[1], REGION_NAMES[2], REGION_NAMES[3]]);
  assert.equal(a.each, quoteSale(ctx, linked).each);
  assert.deepEqual(Object.keys(a.parts).sort(), ['bargain', 'base', 'demand', 'distance', 'linked', 'local']);
  assert.equal(a.from, REGION_NAMES[1]);
  assert.equal(b.linked, false);
  assert.equal(b.path, null);
  assert.equal(b.parts.linked, false);
  assert.equal(v.notes.sell, null);
});

test('regions list shows earned and spent', () => {
  const book = createTradeBook();
  const costOf = (/** @type {number} */ r) => COST[r];
  assert.equal(book.invest(1, { earned: 17, costOf }).ok, true);
  assert.equal(book.invest(2, { earned: 17, costOf }).ok, true);
  const v = tradeView(mk({ book, earnedPoints: 17 }));
  assert.equal(v.regions.earned, 17);
  assert.equal(v.regions.spent, 5);
  assert.deepEqual(v.regions.rows.map((r) => r.region).sort(), [1, 2, 3]);
  const one = v.regions.rows.find((r) => r.region === 1);
  assert.deepEqual(one, { region: 1, name: REGION_NAMES[1], cost: 2, held: true, canInvest: false, neighbours: [REGION_NAMES[2]] });
  const three = v.regions.rows.find((r) => r.region === 3);
  assert.equal(three.held, false);
  assert.equal(three.canInvest, true);
  assert.equal(tradeView(mk({ book, earnedPoints: 5 })).regions.rows.find((r) => r.region === 3).canInvest, false);
});

test('sell tab empty outside cities', () => {
  const crate = mintLandGood('hides', 4, packFrom(1, 100, 100));
  const v = tradeView(mk({ entity: { goldPieces: 0, items: [], wagonItems: [crate] } }));
  assert.deepEqual(v.sell, []);
  assert.equal(v.notes.sell, 'notCity');
  assert.equal(tradeView(mk({ town: city, wagonNear: false, entity: { goldPieces: 0, items: [], wagonItems: [crate] } })).notes.sell, 'reach');
});

test('rumors list the heard wants by city name, strongest first', () => {
  const book = createTradeBook();
  book.hearRumors([{ city: 7, goodId: 'furs', demand: 1.35, day: 50 }, { city: 9, goodId: 'salt', demand: 1.45, day: 49 }], 50);
  const v = tradeView(mk({ book }));
  assert.deepEqual(v.rumors.map((r) => [r.city, r.good, r.pct]), [['City 9', 'Salt', 145], ['City 7', 'Furs', 135]]);
});

test("the Alik'r Desert (region 0) trades like any region", () => {
  const g = new Map([[0, new Set([1])], [1, new Set([0])]]);
  const book = createTradeBook();
  const costOf = () => 1;
  assert.equal(book.invest(0, { earned: 9, costOf }).ok, true);
  assert.equal(book.invest(1, { earned: 9, costOf }).ok, true);
  const desert = { mapId: 5, region: 0, px: 50, py: 400, climate: 'desert', isCity: true, prosperity: 50 };
  const crate = mintLandGood('hides', 3, packFrom(1, 100, 100));
  const v = tradeView(mk({ book, graph: g, costOf, town: desert, entity: { goldPieces: 0, items: [], wagonItems: [crate] } }));
  const row0 = v.regions.rows.find((r) => r.region === 0);
  assert.deepEqual(row0, { region: 0, name: "Alik'r Desert", cost: 1, held: true, canInvest: false, neighbours: [REGION_NAMES[1]] });
  assert.equal(v.sell[0].linked, true);
  assert.deepEqual(v.sell[0].path, [REGION_NAMES[1], "Alik'r Desert"]);
  const back = mintLandGood('hides', 1, packFrom(0, 50, 400));
  const w = tradeView(mk({ book, graph: g, costOf, town: { ...city, region: 1 }, entity: { goldPieces: 0, items: [], wagonItems: [back] } }));
  assert.equal(w.sell[0].from, "Alik'r Desert");
  assert.deepEqual(w.sell[0].path, ["Alik'r Desert", REGION_NAMES[1]]);
});

test('rows carry unit and units for the messages', () => {
  const r = tradeView(mk()).buy.find((x) => x.id === 'hides');
  assert.equal(r.unit, 'bundle');
  assert.equal(r.units, 'bundles');
});

test('a typed amount must be a whole number of 1 or more; empty takes the default', () => {
  assert.equal(amountOf('', 7, 7), 7, 'empty sells the whole stack');
  assert.equal(amountOf('  ', 7, 1), 1);
  assert.equal(amountOf('3', 7, 7), 3);
  assert.equal(amountOf('30', 7, 7), 7, 'clamped to what there is');
  for (const bad of ['0', '-3', 'abc', '1.5']) assert.equal(amountOf(bad, 7, 7), null, bad);
});

test('region cost says 1 point, 2 points; a local sale and a switched-off mod explain themselves', async () => {
  const { pointsText, localSaleText, TRADE_REFUSAL } = await import('../src/ui/tradeWindow.js');
  assert.equal(pointsText(1), '1 point');
  assert.equal(pointsText(2), '2 points');
  assert.equal(localSaleText(), 'Sold too close to where it was bought: no profit');
  assert.equal(typeof TRADE_REFUSAL.modOff, 'string');
  assert.equal(tradeView(mk({ modOn: false })).notes.buy, 'modOff');
});
