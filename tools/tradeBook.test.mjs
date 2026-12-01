import test from 'node:test';
import assert from 'node:assert/strict';
import {
  TRADE_VENDOR, CP_START, CP_PER_LEVEL, pointsEarned, createTradeBook, tradeBook, _resetTradeBookForTests,
} from '../src/trade/overland/tradeBook.js';
import { modSaveRecords, restoreModSaveRecords } from '../src/saves/modSaveData.js';

const cost2 = () => 2;

test('pointsEarned', () => {
  assert.equal(CP_START, 5);
  assert.equal(CP_PER_LEVEL, 1);
  assert.equal(pointsEarned(null, 12), 17);
  assert.equal(pointsEarned(50, 3), 55);
});

test('invest within points', () => {
  const b = createTradeBook();
  assert.deepEqual(b.invest(1, { earned: 5, costOf: cost2 }), { ok: true });
  assert.deepEqual(b.invest(2, { earned: 5, costOf: cost2 }), { ok: true });
  assert.equal(b.spent(cost2), 4);
  assert.deepEqual(b.invest(3, { earned: 5, costOf: cost2 }), { ok: false, reason: 'points' });
  assert.deepEqual([...b.invested()].sort(), [1, 2]);
});

test('investing a held region is refused as held', () => {
  const b = createTradeBook();
  b.invest(1, { earned: 9, costOf: cost2 });
  assert.deepEqual(b.invest(1, { earned: 9, costOf: cost2 }), { ok: false, reason: 'held' });
});

test('withdraw is free and always allowed', () => {
  const b = createTradeBook();
  b.invest(1, { earned: 9, costOf: cost2 });
  b.invest(2, { earned: 9, costOf: cost2 });
  assert.deepEqual(b.withdraw(1), { ok: true });
  assert.deepEqual([...b.invested()], [2]);
  assert.deepEqual(b.withdraw(1), { ok: false });
});

test('earned falling below spent keeps investments, refuses new ones', () => {
  const b = createTradeBook();
  for (const r of [1, 2, 3]) assert.equal(b.invest(r, { earned: 6, costOf: cost2 }).ok, true);
  assert.deepEqual(b.invest(4, { earned: 3, costOf: cost2 }), { ok: false, reason: 'points' });
  assert.deepEqual([...b.invested()].sort(), [1, 2, 3]);
});

test('xp and level', () => {
  const b = createTradeBook();
  assert.equal(b.level(), 1);
  b.addXp(140);
  b.addXp(-50);
  b.addXp(NaN);
  assert.equal(b.xp(), 140);
  assert.ok(b.level() >= 2);
});

test('round-trip deep-equals', () => {
  const b = createTradeBook();
  b.invest(1, { earned: 9, costOf: cost2 });
  b.invest(5, { earned: 9, costOf: cost2 });
  b.addXp(140);
  b.noteBought(7, 'salt', 20, 3);
  b.hearRumors([{ city: 7, goodId: 'wine', demand: 1.4, day: 20 }], 20);
  b.noteStolen('cave', [{ id: 'crate', n: 2 }], 20);
  const save = b.toSave();
  assert.equal(save.v, 1);
  const again = createTradeBook(JSON.parse(JSON.stringify(save)));
  assert.deepEqual(again.toSave(), save);
  assert.equal(again.boughtToday(7, 'salt', 20), 3);
  assert.deepEqual(again.heardRumors(), [{ city: 7, goodId: 'wine', demand: 1.4, day: 20 }]);
  assert.deepEqual(again.stolen(), [{ hideout: 'cave', item: { id: 'crate', n: 2 }, day: 20 }]);
});

test('bad save rows dropped, never thrown on', () => {
  const b = createTradeBook({ v: 1, inv: [1, 'x', 999, 31, 1.5], xp: -5 });
  assert.deepEqual([...b.invested()], [1]);
  assert.equal(b.xp(), 0);
  for (const junk of [null, undefined, 7, 'x', [], { v: 2 }, { v: 1, bought: 5, rumors: [1, null, {}], stolen: [{}, 'x'] }]) {
    const j = createTradeBook(junk);
    assert.deepEqual([...j.invested()], []);
    assert.deepEqual(j.heardRumors(), []);
    assert.deepEqual(j.stolen(), []);
  }
});

test('old days forgotten', () => {
  const b = createTradeBook();
  b.noteBought(1, 'salt', 10, 5);
  assert.equal(b.boughtToday(1, 'salt', 10), 5);
  assert.equal(b.boughtToday(1, 'salt', 11), 0);
  b.noteBought(2, 'ale', 11, 1);
  assert.equal(b.toSave().bought.length, 1);
});

test('rumors merge newest, drop stale, cap 24', () => {
  const b = createTradeBook();
  b.hearRumors([{ city: 1, goodId: 'a', demand: 1, day: 5 }, { city: 2, goodId: 'a', demand: 1, day: 1 }], 5);
  assert.deepEqual(b.heardRumors().map((r) => r.city), [1]);
  b.hearRumors([{ city: 1, goodId: 'a', demand: 2, day: 6 }], 6);
  assert.deepEqual(b.heardRumors(), [{ city: 1, goodId: 'a', demand: 2, day: 6 }]);
  b.hearRumors([{ city: 1, goodId: 'a', demand: 9, day: 5 }], 6);
  assert.equal(b.heardRumors()[0].demand, 2);
  const many = Array.from({ length: 30 }, (_, i) => ({ city: 100 + i, goodId: 'g', demand: i, day: 6 }));
  b.hearRumors(many, 6);
  const h = b.heardRumors();
  assert.equal(h.length, 24);
  assert.ok(h.every((r) => r.demand >= 6));
  h.pop();
  assert.equal(b.heardRumors().length, 24);
});

test('stolen kept 14 days, at most 40, taken by hideout', () => {
  const b = createTradeBook();
  b.noteStolen('old', [{ id: 1 }], 1);
  b.noteStolen('new', [{ id: 2 }], 20);
  assert.deepEqual(b.stolen().map((s) => s.hideout), ['new']);
  assert.deepEqual(b.takeStolen('new'), [{ id: 2 }]);
  assert.deepEqual(b.takeStolen('new'), []);
  b.noteStolen('big', Array.from({ length: 50 }, (_, i) => ({ id: i })), 20);
  assert.equal(b.stolen().length, 40);
  assert.equal(b.stolen()[0].item.id, 10);
});

test('registered save hooks round-trip the live book', () => {
  _resetTradeBookForTests();
  tradeBook().addXp(77);
  tradeBook().invest(4, { earned: 9, costOf: cost2 });
  const saved = JSON.parse(JSON.stringify(modSaveRecords()[TRADE_VENDOR]));
  _resetTradeBookForTests();
  assert.equal(tradeBook().xp(), 0);
  restoreModSaveRecords({ [TRADE_VENDOR]: saved });
  assert.equal(tradeBook().xp(), 77);
  assert.deepEqual([...tradeBook().invested()], [4]);
});

test('invest refuses invalid regions and non-finite numbers', () => {
  const b = createTradeBook();
  for (const r of [-1, 31, 62, 1.5, NaN, '3']) {
    assert.deepEqual(b.invest(/** @type {any} */ (r), { earned: 99, costOf: cost2 }), { ok: false, reason: 'region' });
  }
  assert.deepEqual(b.invest(1, { earned: NaN, costOf: cost2 }), { ok: false, reason: 'points' });
  assert.deepEqual(b.invest(1, { earned: 99, costOf: () => NaN }), { ok: false, reason: 'points' });
  assert.equal(b.invested().size, 0);
});

test("region 0 (the Alik'r Desert) can be invested in and saved", () => {
  const b = createTradeBook();
  assert.deepEqual(b.invest(0, { earned: 9, costOf: cost2 }), { ok: true });
  assert.deepEqual([...createTradeBook(b.toSave()).invested()], [0]);
  assert.deepEqual(b.withdraw(0), { ok: true });
});

test('pointsEarned falls back on bad renown and level', () => {
  assert.equal(pointsEarned(NaN, 4), 9);
  assert.equal(pointsEarned(0, 4), 9);
  assert.equal(pointsEarned(null, NaN), 6);
  assert.equal(pointsEarned(null, 0), 6);
  assert.equal(pointsEarned(2.7, 4), 7);
  assert.equal(pointsEarned(-3, -3), 6);
});

test('noteBought floors n and ignores bad keys', () => {
  const b = createTradeBook();
  b.noteBought(1, 'salt', 5, 0.5);
  b.noteBought(1.5, 'salt', 5, 1);
  b.noteBought(1, /** @type {any} */ (7), 5, 1);
  b.noteBought(1, 'salt', 5.5, 1);
  assert.equal(b.toSave().bought.length, 0);
  b.noteBought(1, 'salt', 5, 2.9);
  assert.equal(b.boughtToday(1, 'salt', 5), 2);
});

test('noteStolen ignores a bad hideout', () => {
  const b = createTradeBook();
  b.noteStolen('', [{ id: 1 }], 3);
  b.noteStolen(/** @type {any} */ (null), [{ id: 1 }], 3);
  assert.equal(b.stolen().length, 0);
});
