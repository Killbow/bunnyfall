// Save slots and their card summaries, over an in-memory storage.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  saveSlot, restorableCards, deleteSave, saveInfoOf, SAVE_DATA_PREFIX, SAVE_INFO_PREFIX,
} from '../src/saves/saveSlots.js';
import { summaryOf } from '../src/saves/saveSummary.js';
import { SAVE_VERSION } from '../src/saves/save.js';

function memStorage() {
  const m = new Map();
  return {
    m,
    get length() { return m.size; },
    key: (i) => [...m.keys()][i] ?? null,
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => { m.set(k, String(v)); },
    removeItem: (k) => { m.delete(k); },
  };
}

const snapOf = (name, extra = {}) => ({
  v: SAVE_VERSION, name, classicMinutes: 1000, race: 'Breton', gender: 'female', faceIndex: 3,
  career: { name: 'Mage' }, level: 4, health: 20, maxHealth: 30, goldPieces: 77, ...extra,
});

test('saveSlot stores a summary and restorableCards lists it, newest first', () => {
  const s = memStorage();
  const a = saveSlot('Ana', 'one', snapOf('Ana'), { storage: s, now: 100 });
  const b = saveSlot('Bo', 'two', snapOf('Bo', { level: 9 }), { storage: s, now: 200 });
  assert.ok(a.ok && b.ok);
  assert.deepEqual(saveInfoOf(a.key, s).summary, summaryOf(snapOf('Ana')));
  const cards = restorableCards(s);
  assert.deepEqual(cards.map((c) => c.key), [b.key, a.key]);
  assert.equal(cards[0].summary.name, 'Bo');
  assert.equal(cards[0].summary.level, 9);
  assert.equal(cards[1].summary.career, 'Mage');
  assert.equal(cards[1].summary.goldPieces, 77);
  assert.equal(cards[1].info.saveName, 'one');
});

function oldSlot(s, key, snap, realTime, info = {}) {
  s.setItem(SAVE_DATA_PREFIX + key, JSON.stringify(snap));
  s.setItem(SAVE_INFO_PREFIX + key, JSON.stringify({
    saveName: 'old', characterName: snap.name, dateAndTime: { gameTime: 1, realTime }, ...info,
  }));
}

test('an info with no summary is listed from the save and gains the summary', () => {
  const s = memStorage();
  oldSlot(s, 0, snapOf('Old'), 50);
  assert.equal(saveInfoOf(0, s).summary, undefined);
  const cards = restorableCards(s);
  assert.equal(cards.length, 1);
  assert.equal(cards[0].summary.name, 'Old');
  assert.deepEqual(saveInfoOf(0, s).summary, summaryOf(snapOf('Old')));
  assert.equal(saveInfoOf(0, s).saveName, 'old');
  assert.equal(restorableCards(s).length, 1);
});

test('a summary without v falls back to the full read', () => {
  const s = memStorage();
  oldSlot(s, 0, snapOf('Nov'), 60, { summary: { name: 'stale' } });
  const cards = restorableCards(s);
  assert.equal(cards.length, 1);
  assert.equal(cards[0].summary.v, SAVE_VERSION);
  assert.equal(cards[0].summary.name, 'Nov');
});

test('a missing or truncated save is not listed', () => {
  const s = memStorage();
  oldSlot(s, 0, snapOf('Gone'), 10);
  s.removeItem(SAVE_DATA_PREFIX + 0);
  oldSlot(s, 1, snapOf('Cut'), 20);
  const whole = s.getItem(SAVE_DATA_PREFIX + 1);
  s.setItem(SAVE_DATA_PREFIX + 1, whole.slice(0, whole.length - 5));
  const good = saveSlot('Fine', 'ok', snapOf('Fine'), { storage: s, now: 30 });
  assert.deepEqual(restorableCards(s).map((c) => c.key), [good.key]);
});

test('the backfill does not overwrite an info that changed under it', () => {
  const s = memStorage();
  oldSlot(s, 0, snapOf('Race'), 70);
  const newer = JSON.stringify({ saveName: 'renamed', characterName: 'Race', dateAndTime: { gameTime: 1, realTime: 71 } });
  const infoKey = SAVE_INFO_PREFIX + 0;
  let reads = 0;
  const wrapped = {
    get length() { return s.length; },
    key: (i) => s.key(i),
    getItem: (k) => {
      if (k === infoKey && ++reads === 2) { s.setItem(infoKey, newer); }
      return s.getItem(k);
    },
    setItem: (k, v) => s.setItem(k, v),
    removeItem: (k) => s.removeItem(k),
  };
  const cards = restorableCards(wrapped);
  assert.equal(cards[0].summary.name, 'Race');
  assert.equal(s.getItem(infoKey), newer);
  assert.equal(JSON.parse(s.getItem(infoKey)).summary, undefined);
});

test('deleteSave removes the slot from the list', () => {
  const s = memStorage();
  const a = saveSlot('Ana', 'one', snapOf('Ana'), { storage: s, now: 1 });
  assert.equal(restorableCards(s).length, 1);
  assert.equal(deleteSave(a.key, s), true);
  assert.deepEqual(restorableCards(s), []);
  assert.equal(s.length, 0);
  assert.equal(deleteSave(a.key, s), false);
});

test('a save with another version is not listed', () => {
  const s = memStorage();
  saveSlot('Old', 'v', snapOf('Old', { v: SAVE_VERSION + 1 }), { storage: s, now: 1 });
  oldSlot(s, 5, snapOf('Older', { v: SAVE_VERSION + 1 }), 2);
  assert.deepEqual(restorableCards(s), []);
});
