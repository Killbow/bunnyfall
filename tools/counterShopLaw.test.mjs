import test from 'node:test';
import assert from 'node:assert/strict';
import {
  COUNTER_LEVEL_XP, COUNTER_XP_DAY, COUNTER_REOPEN_S, COUNTER_SHELF_BASE, COUNTER_SHELF_STEP, COUNTER_UPGRADES, COUNTER_FLEX, COUNTER_SIGN_MODEL,
  counterLevelOf, counterNextLevel, counterDayCap, counterSaleXp, counterStreakXp, counterXpAdd, counterUpgradeOf, counterUpgradeRefusal,
  counterCustomersFor, counterShopDraw, counterShelfMax, counterFlexOf, counterFlexRefusal, counterFlexForPiece, counterStreakRep,
} from '../src/net/counterShopLaw.js';
import { COUNTER_TITLES } from '../src/net/counterLaw.js';

test('constants', () => {
  assert.deepEqual([...COUNTER_LEVEL_XP], [0, 1750, 5250, 8750, 14000]);
  assert.deepEqual([COUNTER_XP_DAY, COUNTER_REOPEN_S, COUNTER_SHELF_BASE, COUNTER_SHELF_STEP], [250, 600, 60, 20]);
});

test('counterLevelOf and counterNextLevel', () => {
  for (const [xp, lv] of [[0, 1], [1749, 1], [1750, 2], [5250, 3], [8750, 4], [14000, 5], [99999, 5]]) assert.equal(counterLevelOf(xp), lv, `xp ${xp}`);
  assert.equal(counterNextLevel(14000), null);
  assert.deepEqual(counterNextLevel(0), { level: 2, xp: 1750 });
  assert.deepEqual(counterNextLevel(5250), { level: 4, xp: 8750 });
});

test('counterDayCap grows 12,500 a level', () => {
  assert.deepEqual([1, 2, 3, 4, 5].map(counterDayCap), [50000, 62500, 75000, 87500, 100000]);
});

test('experience of a sale and a streak', () => {
  assert.equal(counterSaleXp(1000, 90), 10);
  assert.equal(counterSaleXp(1000, 100), 15);
  assert.equal(counterSaleXp(99, 200), 0);
  assert.equal(counterStreakXp(4999), 4);
});

test('counterXpAdd clamps to the daily limit and resets on a new day', () => {
  assert.deepEqual(counterXpAdd({ xpDay: 5, xpToday: 240 }, 5, 30), { add: 10, xpDay: 5, xpToday: 250 });
  assert.deepEqual(counterXpAdd({ xpDay: 5, xpToday: 240 }, 6, 30), { add: 30, xpDay: 6, xpToday: 30 });
  assert.deepEqual(counterXpAdd({ xpDay: 5, xpToday: 250 }, 5, 30), { add: 0, xpDay: 5, xpToday: 250 });
  assert.deepEqual(counterXpAdd({ xpDay: -1, xpToday: 0 }, 5, 1000), { add: 250, xpDay: 5, xpToday: 250 });
});

test('COUNTER_UPGRADES is the table and sums to a million', () => {
  assert.deepEqual(COUNTER_UPGRADES.map((u) => [u.id, u.level, u.gold, u.requires]), [
    ['customers1', 2, 20_000, null], ['clientele1', 2, 40_000, null], ['sign', 3, 80_000, null], ['shelf1', 3, 60_000, null],
    ['customers2', 4, 150_000, 'customers1'], ['clientele2', 4, 200_000, 'clientele1'], ['shelf2', 5, 450_000, 'shelf1'],
  ]);
  assert.equal(COUNTER_UPGRADES.reduce((n, u) => n + u.gold, 0), 1_000_000);
  assert.equal(counterUpgradeOf('sign').name, 'Shop sign');
  assert.equal(counterUpgradeOf('nope'), undefined);
});

test('counterUpgradeRefusal', () => {
  assert.equal(counterUpgradeRefusal({ level: 1, owned: [] }, 'customers1'), 'counter-level');
  assert.equal(counterUpgradeRefusal({ level: 4, owned: [] }, 'customers2'), 'counter-requires');
  assert.equal(counterUpgradeRefusal({ level: 4, owned: ['customers1', 'customers2'] }, 'customers2'), 'counter-owned');
  assert.equal(counterUpgradeRefusal({ level: 9, owned: [] }, 'nope'), 'counter-no-upgrade');
  assert.equal(counterUpgradeRefusal({ level: 2, owned: [] }, 'customers1'), null);
  assert.equal(counterUpgradeRefusal({ level: 4, owned: ['customers1'] }, 'customers2'), null);
});

test('customers, draw inputs and shelf limit follow the upgrades', () => {
  assert.deepEqual([[], ['customers1'], ['customers1', 'customers2']].map(counterCustomersFor), [6, 8, 10]);
  assert.deepEqual(counterShopDraw([]), { clientele: 0, sign: false });
  assert.deepEqual(counterShopDraw(['clientele1', 'sign']), { clientele: 1, sign: true });
  assert.deepEqual(counterShopDraw(['clientele1', 'clientele2']), { clientele: 2, sign: false });
  assert.deepEqual([0, 1, 2, 9].map(counterShelfMax), [60, 80, 100, 100]);
});

test('COUNTER_FLEX is the table', () => {
  assert.deepEqual(COUNTER_FLEX.map((f) => [f.id, f.name, f.title, f.gold, f.model]), [
    ['coinpiles', 'Coin piles', 'peddler', 10_000, 991900], ['scales', "Merchant's scales", 'peddler', 25_000, 991901],
    ['strongbox', 'Strongbox', 'shopkeeper', 50_000, 991902], ['tapestry', 'Rich tapestry', 'shopkeeper', 75_000, 991903],
    ['charter', 'League charter frame', 'tradesmerchant', 150_000, 991904], ['gildedcounter', 'Gilded counter', 'merchantprince', 250_000, 991905],
  ]);
  const titles = COUNTER_TITLES.map(([t]) => t);
  for (const f of COUNTER_FLEX) assert.ok(titles.includes(f.title), f.id);
  assert.equal(counterFlexOf('scales').gold, 25_000);
  assert.equal(counterFlexOf('nope'), undefined);
});

test('counterFlexRefusal', () => {
  assert.equal(counterFlexRefusal({ titles: [], owned: [] }, 'coinpiles'), 'counter-title');
  assert.equal(counterFlexRefusal({ titles: ['peddler'], owned: ['coinpiles'] }, 'coinpiles'), 'counter-owned');
  assert.equal(counterFlexRefusal({ titles: ['peddler'], owned: [] }, 'coinpiles'), null);
  assert.equal(counterFlexRefusal({ titles: ['peddler'], owned: [] }, 'strongbox'), 'counter-title');
  assert.equal(counterFlexRefusal({ titles: ['peddler'], owned: [] }, 'nope'), 'counter-no-flex');
});

test('counterFlexForPiece maps a decor piece by its model', () => {
  for (const f of COUNTER_FLEX) assert.equal(counterFlexForPiece({ model: f.model }), f);
  assert.deepEqual(counterFlexForPiece({ model: COUNTER_SIGN_MODEL }), { id: 'sign', model: 991906 });
  assert.equal(counterFlexForPiece({ model: 123 }), null);
  assert.equal(counterFlexForPiece({ flat: [1, 2] }), null);
  assert.equal(counterFlexForPiece(null), null);
  assert.equal(counterFlexForPiece(undefined), null);
});

test('counterStreakRep', () => {
  assert.deepEqual([1, 2, 9].map(counterStreakRep), [0, 2, 5]);
});
