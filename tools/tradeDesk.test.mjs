import test from 'node:test';
import assert from 'node:assert/strict';
import { buyGoods, sellGoods, quoteSale } from '../src/trade/overland/tradeDesk.js';
import { createTradeBook } from '../src/trade/overland/tradeBook.js';
import { mintLandGood, packFrom, landGoodById } from '../src/trade/overland/landGoods.js';
import { salePrice, demandOf, LINK_PAY, tradeXpFor } from '../src/trade/overland/tradeMarket.js';

const graph = new Map([[1, new Set([2])], [2, new Set([1, 3])], [3, new Set([2])]]);
const woodTown = { mapId: 100, region: 1, px: 100, py: 100, climate: 'woodland', isCity: false, prosperity: 50 };
const city = { mapId: 300, region: 3, px: 400, py: 300, climate: 'desert', isCity: true, prosperity: 50 };

function mk(over = {}) {
  return {
    entity: { goldPieces: 10000, items: [], wagonItems: [] },
    book: createTradeBook(), graph, town: woodTown, day: 50,
    wagonNear: true, persistence: true, wagonKg: 1000, earnedPoints: 10, ...over,
  };
}
const crates = (id, n, from = packFrom(1, 100, 100)) => mintLandGood(id, n, from);

test('buy needs the wagon near and persistence', () => {
  assert.deepEqual(buyGoods(mk({ wagonNear: false }), 'timber', 1), { ok: false, reason: 'reach' });
  assert.deepEqual(buyGoods(mk({ persistence: false }), 'timber', 1), { ok: false, reason: 'persistence' });
});

test('buy respects tier', () => {
  const ctx = mk({ town: { ...woodTown, climate: 'subtropical' } });
  assert.equal(buyGoods(ctx, 'saffron', 1).reason, 'tier');
});

test('buy only what the town makes', () => {
  assert.equal(buyGoods(mk(), 'salt', 1).reason, 'notMade');
  assert.equal(buyGoods(mk(), 'nope', 1).reason, 'notMade');
});

test('buy clamps to stock and room', () => {
  const ctx = mk({ wagonKg: 150 });
  const r = buyGoods(ctx, 'timber', 40);
  assert.deepEqual(r, { ok: true, bought: 10, cost: 80 });
  assert.equal(ctx.entity.goldPieces, 9920);
  assert.equal(ctx.entity.wagonItems[0].stackCount, 10);
  assert.equal(ctx.entity.wagonItems[0].tradeFrom, packFrom(1, 100, 100));
  assert.equal(buyGoods(ctx, 'timber', 1).reason, 'room');
});

test('buy clamps to gold', () => {
  const ctx = mk({ entity: { goldPieces: 20, items: [], wagonItems: [] } });
  assert.equal(buyGoods(ctx, 'timber', 40).bought, 2);
  assert.equal(buyGoods(ctx, 'timber', 40).reason, 'gold');
});

test('second buy same day sees the lower stock', () => {
  const ctx = mk();
  assert.equal(buyGoods(ctx, 'timber', 30).bought, 30);
  assert.equal(buyGoods(ctx, 'timber', 30).bought, 10);
  assert.equal(buyGoods(ctx, 'timber', 1).reason, 'stock');
  ctx.day = 51;
  assert.equal(buyGoods(ctx, 'timber', 5).bought, 5);
});

test('sell only in a city, and with the wagon near', () => {
  const ctx = mk();
  const item = crates('timber', 5); ctx.entity.wagonItems.push(item);
  assert.deepEqual(sellGoods(ctx, item, 5), { ok: false, reason: 'notCity' });
  const c2 = mk({ town: city, wagonNear: false }); c2.entity.wagonItems.push(item);
  assert.deepEqual(sellGoods(c2, item, 5), { ok: false, reason: 'reach' });
});

test('sell what is not in the wagon is missing', () => {
  const ctx = mk({ town: city });
  assert.equal(sellGoods(ctx, crates('timber', 2), 2).reason, 'missing');
  const junk = { templateIndex: 1, stackCount: 1 }; ctx.entity.wagonItems.push(junk);
  assert.equal(sellGoods(ctx, junk, 1).reason, 'missing');
});

test('sell linked pays the quote, adds xp', () => {
  const ctx = mk({ town: city });
  for (const r of [1, 2, 3]) ctx.book.invest(r, { earned: 10, costOf: () => 1 });
  const item = crates('timber', 10); ctx.entity.wagonItems.push(item);
  const q = quoteSale(ctx, item);
  assert.equal(q.linked, true);
  assert.deepEqual(q.path, [1, 2, 3]);
  const g0 = ctx.entity.goldPieces, xp0 = ctx.book.xp();
  const r = sellGoods(ctx, item, 10);
  assert.equal(r.ok, true);
  assert.equal(r.linked, true);
  assert.equal(r.sold, 10);
  assert.equal(r.gold, q.each * 10);
  assert.equal(ctx.entity.goldPieces - g0, q.each * 10);
  assert.equal(ctx.book.xp() - xp0, tradeXpFor({ total: q.each * 10, linked: true, tier: 1 }));
  assert.ok(ctx.book.xp() > xp0);
});

test('sell unlinked pays 30%', () => {
  const ctx = mk({ town: city });
  const item = crates('timber', 10); ctx.entity.wagonItems.push(item);
  const q = quoteSale(ctx, item);
  assert.equal(q.linked, false);
  assert.equal(q.path, null);
  const ref = salePrice({ good: landGoodById('timber'), from: { px: 100, py: 100 }, to: city, linked: false, demand: demandOf(300, 'timber', 50, 50), level: 1, n: 1 });
  assert.equal(q.each, ref.each);
  const linked = salePrice({ good: landGoodById('timber'), from: { px: 100, py: 100 }, to: city, linked: true, demand: demandOf(300, 'timber', 50, 50), level: 1, n: 1 });
  assert.equal(q.each, Math.max(1, Math.floor(linked.each * LINK_PAY)) , 'about 30% of the linked price');
  const r = sellGoods(ctx, item, 10);
  assert.equal(r.linked, false);
  assert.equal(r.gold, q.each * 10);
});

test('selling removes crates and partial sells leave the rest', () => {
  const ctx = mk({ town: city });
  const item = crates('timber', 10); ctx.entity.wagonItems.push(item);
  assert.equal(sellGoods(ctx, item, 4).sold, 4);
  assert.equal(ctx.entity.wagonItems.length, 1);
  assert.equal(item.stackCount, 6);
  assert.equal(sellGoods(ctx, item).sold, 6);
  assert.equal(ctx.entity.wagonItems.length, 0);
});

test('a crate without a valid origin sells unlinked and never throws', () => {
  const ctx = mk({ town: city });
  const item = crates('timber', 3, 0); delete item.tradeFrom; ctx.entity.wagonItems.push(item);
  const q = quoteSale(ctx, item);
  assert.equal(q.linked, false);
  assert.equal(q.parts.distance, 0);
  assert.equal(sellGoods(ctx, item, 3).ok, true);
});

test('selling in the town of purchase makes no profit, and says so', () => {
  const book = createTradeBook();
  for (const r of [1, 2, 3]) book.invest(r, { earned: 99, costOf: () => 1 });
  const ctx = mk({ book, town: city });
  const c = crates('salt', 4, packFrom(3, city.px, city.py));
  ctx.entity.wagonItems.push(c);
  const q = quoteSale(ctx, c);
  assert.ok(q.each <= landGoodById('salt').base);
  assert.equal(q.parts.local, true);
  const r = sellGoods(ctx, c, 4);
  assert.equal(r.ok, true);
  assert.ok(r.gold <= 4 * landGoodById('salt').base);
});

test('buy refuses while Horse Cart and Cargo is off', () => {
  assert.deepEqual(buyGoods(mk({ modOn: false }), 'timber', 1), { ok: false, reason: 'modOff' });
});
