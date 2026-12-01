import test from 'node:test';
import assert from 'node:assert/strict';
import {
  goodsMadeIn, buyPrice, stockToday, demandOf, distanceBonus, bargainOf, salePrice, rumorsOf, rumorFresh,
  tradeXpFor, tradeLevelOf, xpForTradeLevel, tierOpen, LINK_PAY, RUMOR_REACH_PX,
} from '../src/trade/overland/tradeMarket.js';
import { LAND_GOODS, landGoodById } from '../src/trade/overland/landGoods.js';

test('same day same market', () => {
  assert.equal(demandOf(1234, 'salt', 900), demandOf(1234, 'salt', 900));
  let differs = false;
  for (let d = 901; d <= 930; d++) if (demandOf(1234, 'salt', d) !== demandOf(1234, 'salt', 900)) differs = true;
  assert.ok(differs);
});

test('demand stays in range', () => {
  let s = 12345;
  const rnd = () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 2 ** 32; };
  for (let i = 0; i < 500; i++) {
    const g = LAND_GOODS[Math.floor(rnd() * LAND_GOODS.length)].id;
    const d = demandOf(Math.floor(rnd() * 100000), g, Math.floor(rnd() * 5000), Math.floor(rnd() * 101));
    assert.ok(d >= 0.7 && d <= 1.5, String(d));
  }
});

test('each good has its own demand', () => {
  const vals = new Set(LAND_GOODS.map((g) => demandOf(77, g.id, 10)));
  assert.ok(vals.size > 1);
});

test('distance bonus capped', () => {
  assert.equal(distanceBonus({ px: 0, py: 0 }, { px: 600, py: 0 }), 1);
  assert.equal(distanceBonus({ px: 0, py: 0 }, { px: 100, py: 0 }), 0.4);
});

test('selling where you bought', () => {
  const good = landGoodById('salt');
  const p = { px: 40, py: 40 };
  const r = salePrice({ good, from: p, to: p, linked: true, demand: 1, level: 1, n: 1 });
  assert.equal(r.each, Math.floor(good.base * 1 * 1 * 1.01));
});

test('unlinked pays 30%', () => {
  const good = landGoodById('timber');
  const p = { px: 1, py: 1 };
  const r = salePrice({ good, from: p, to: p, linked: false, demand: 1, level: 0, n: 3 });
  assert.equal(r.each, Math.floor(8 * 0.3));
  assert.equal(r.each, 2);
  assert.equal(r.total, 6);
  assert.equal(LINK_PAY, 0.3);
});

test('price parts add up', () => {
  const good = landGoodById('clay');
  const r = salePrice({ good, from: { px: 0, py: 0 }, to: { px: 100, py: 0 }, linked: false, demand: 1.2, level: 10, n: 2 });
  assert.equal(r.parts.linked, false);
  assert.equal(r.parts.distance, 0.4);
  assert.equal(r.parts.demand, 1.2);
  assert.equal(r.parts.bargain, bargainOf(10));
  assert.equal(r.parts.base, good.base);
});

test('minimum price 1', () => {
  const r = salePrice({ good: landGoodById('salt'), from: { px: 0, py: 0 }, to: { px: 0, py: 0 }, linked: false, demand: 0.7, level: 0, n: 1 });
  assert.equal(r.each, 1);
});

test('rumors are strong wants only', () => {
  let seen = 0;
  for (let c = 1; c < 300; c++) {
    const r = rumorsOf(c, 900, 50 + (c % 50));
    assert.ok(r.length <= 2);
    seen += r.length;
    for (const x of r) assert.ok(x.demand >= 1.3);
    if (r.length === 2) assert.ok(r[0].demand >= r[1].demand);
  }
  assert.ok(seen > 0);
});

test('rumorFresh', () => {
  assert.ok(rumorFresh(10, 10) && rumorFresh(10, 11) && !rumorFresh(10, 12));
  assert.equal(RUMOR_REACH_PX, 60);
});

test('level curve', () => {
  assert.equal(tradeLevelOf(0), 1);
  assert.equal(tradeLevelOf(99), 1);
  assert.equal(xpForTradeLevel(2), 100);
  assert.equal(tradeLevelOf(100), 2);
  assert.equal(tradeLevelOf(1e9), 50);
});

test('tiers', () => {
  assert.equal(tierOpen(4, 34), false);
  assert.equal(tierOpen(4, 35), true);
});

test('xp', () => {
  assert.equal(tradeXpFor({ total: 100, linked: true, tier: 1 }), 10);
  assert.equal(tradeXpFor({ total: 100, linked: false, tier: 1 }), 5);
  assert.equal(tradeXpFor({ total: 100, linked: true, tier: 4 }), 17);
});

test('goods, price and stock', () => {
  assert.ok(goodsMadeIn('desert').every((g) => g.climates.includes('desert')));
  assert.ok(goodsMadeIn('desert').length > 0);
  assert.equal(buyPrice(landGoodById('salt')), 6);
  assert.equal(stockToday(1, 'salt', 5), 40);
  assert.equal(stockToday(1, 'saffron', 5), 5);
});
