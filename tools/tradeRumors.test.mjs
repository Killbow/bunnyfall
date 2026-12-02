import test from 'node:test';
import assert from 'node:assert/strict';
import { rumorLine, newsScript } from '../src/systems/livingWorld/lines.js';
import { rumorForTown, hearOnce, TRADE_NEWS_DAYS } from '../src/trade/overland/townRumors.js';
import { RUMOR_REACH_PX, rumorsOf } from '../src/trade/overland/tradeMarket.js';
import { landGoodById } from '../src/trade/overland/landGoods.js';

test('rumor line names a city and a good', () => {
  const line = rumorLine({ city: 'Wayrest', good: 'silk', seed: 7 });
  assert.match(line, /Wayrest/);
  assert.match(line, /silk/);
  assert.ok(!/\{/.test(line));
});

test('rumor line pick is deterministic for a seed and varies across seeds', () => {
  assert.equal(rumorLine({ city: 'A', good: 'b', seed: 3 }), rumorLine({ city: 'A', good: 'b', seed: 3 }));
  const set = new Set(Array.from({ length: 20 }, (_, s) => rumorLine({ city: 'A', good: 'b', seed: s })));
  assert.ok(set.size > 1);
});

test('a trade news item speaks the rumor through newsScript', () => {
  const item = { kind: 'trade', trade: true, city: 'Wayrest', good: 'silk', who: '', foe: '', place: '' };
  let told = null;
  for (let s = 0; s < 400 && !told; s++) told = newsScript(s, [item]);
  assert.ok(told);
  assert.equal(told.item, item);
  assert.match(told.script[0], /\{city\}/);
});

const cities = [
  { mapId: 1, px: 100, py: 100, name: 'Near One' },
  { mapId: 2, px: 130, py: 100, name: 'Near Two' },
  { mapId: 3, px: 900, py: 900, name: 'Far' },
];
const town = { mapId: 50, px: 110, py: 100 };

test('rumorForTown only uses cities within reach', () => {
  for (let day = 0; day < 40; day++) {
    const r = rumorForTown({ cities, town, day, prosperityOf: () => 50 });
    if (!r) continue;
    assert.ok([1, 2].includes(r.city));
    assert.ok(Math.hypot(cities[r.city - 1].px - town.px, cities[r.city - 1].py - town.py) <= RUMOR_REACH_PX);
    assert.ok(rumorsOf(r.city, day, 50).some((x) => x.goodId === r.goodId));
    assert.equal(r.goodName, landGoodById(r.goodId).name);
  }
});

test('rumorForTown is deterministic and null with no city near', () => {
  const a = rumorForTown({ cities, town, day: 12, prosperityOf: () => 50 });
  assert.deepEqual(a, rumorForTown({ cities, town, day: 12, prosperityOf: () => 50 }));
  assert.equal(rumorForTown({ cities: [cities[2]], town, day: 12, prosperityOf: () => 50 }), null);
  assert.ok(TRADE_NEWS_DAYS >= 1);
});

test('hearOnce reports a spoken rumor once however many frames it stays up', () => {
  const seen = { key: '' };
  const got = [];
  const r = { city: 1, goodId: 'silk', demand: 1.4, day: 5 };
  for (let frame = 0; frame < 300; frame++) hearOnce(seen, r, (x) => got.push(x));
  assert.equal(got.length, 1);
  hearOnce(seen, { ...r, day: 6 }, (x) => got.push(x));
  assert.equal(got.length, 2);
  hearOnce(seen, { ...r, day: 6, goodId: 'salt' }, (x) => got.push(x));
  assert.equal(got.length, 3);
});
