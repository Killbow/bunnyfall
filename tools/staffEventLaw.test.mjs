import assert from 'node:assert/strict';
import test from 'node:test';
import { validStaffEvent, staffEventFault, validStaffEventIn, newStaffLedger, foldStaffWord, staffEventDone, staffEventTell, validStaffEventTell } from '../src/net/staffEvent/staffEventLaw.js';
import { eventOf, T0 } from './staffEventHarness.mjs';

const e = /** @type {any} */ (validStaffEvent(eventOf()));
const word = (/** @type {any} */ over = {}) => /** @type {any} */ (validStaffEventIn({ k: 'w', id: e.id, px: e.px, py: e.py, n: 0, ...over }));
/** A ledger whose cell has credited `n` kills. */
function ledgerAt(n) {
  const led = newStaffLedger(e, T0);
  foldStaffWord(led, e, 'acct1', 'Rae', word({ n }), T0 + 60_000);
  assert.equal(led.n, n);
  return led;
}

test('exhausted word calls the boss once', () => {
  const led = ledgerAt(10);
  const out = foldStaffWord(led, e, 'acct1', 'Rae', word({ n: 10, ex: 1 }), T0 + 61_000);
  assert.equal(led.bd, 1);
  assert.ok(out.boss);
  foldStaffWord(led, e, 'acct1', 'Rae', word({ n: 10, bu: 1, fb: led.fc }), T0 + 62_000);
  foldStaffWord(led, e, 'acct1', 'Rae', word({ n: 10, bu: 1, bk: 1, fb: led.fc }), T0 + 63_000);
  assert.equal(led.bk, 1);
  const fc = led.fc;
  foldStaffWord(led, e, 'acct1', 'Rae', word({ n: 10, ex: 1 }), T0 + 64_000);
  assert.equal(led.fc, fc, 'a second exhausted word calls nothing');
  assert.equal(led.bk, 1);
});

test('exhausted word calls the boss even with no credit at all', () => {
  const led = newStaffLedger(e, T0);
  foldStaffWord(led, e, 'acct1', 'Rae', word({ n: 0, ex: 1 }), T0 + 61_000);
  assert.equal(led.bd, 1);
  assert.equal(led.xc, 1);
});

test('an event that does not end at its boss ends when the exhausted boss falls', () => {
  const e0 = /** @type {any} */ (validStaffEvent(eventOf({ eb: 0 })));
  const led = newStaffLedger(e0, T0);
  foldStaffWord(led, e0, 'acct1', 'Rae', word({ n: 10 }), T0 + 60_000);
  foldStaffWord(led, e0, 'acct1', 'Rae', word({ n: 10, ex: 1 }), T0 + 61_000);
  foldStaffWord(led, e0, 'acct1', 'Rae', word({ n: 10, bu: 1, fb: led.fc }), T0 + 62_000);
  assert.equal(staffEventDone(led, e0), null, 'not done while the boss stands');
  foldStaffWord(led, e0, 'acct1', 'Rae', word({ n: 10, bu: 1, bk: 1, fb: led.fc }), T0 + 63_000);
  assert.equal(staffEventDone(led, e0), 'done');
});

test('exhausted word does nothing while a boss is due', () => {
  const led = ledgerAt(40);
  assert.equal(led.bd, 1, 'the meter called the boss');
  foldStaffWord(led, e, 'acct1', 'Rae', word({ n: 40, ex: 1 }), T0 + 61_000);
  assert.equal(led.xc, undefined);
  assert.equal(led.fc, 0);
});

test('boss falling after an exhausted call does not re-call at once', () => {
  const led = ledgerAt(10);
  foldStaffWord(led, e, 'acct1', 'Rae', word({ n: 10, ex: 1 }), T0 + 61_000);
  foldStaffWord(led, e, 'acct1', 'Rae', word({ n: 10, bu: 1, fb: 0 }), T0 + 62_000);
  foldStaffWord(led, e, 'acct1', 'Rae', word({ n: 10, bu: 1, bk: 1, fb: 0 }), T0 + 63_000);
  foldStaffWord(led, e, 'acct1', 'Rae', word({ n: 10 }), T0 + 64_000);
  assert.equal(led.bk, 1, 'no new boss called');
  assert.equal(led.fc, 0);
});

test('boss report rides the tell', () => {
  const led = ledgerAt(40);
  foldStaffWord(led, e, 'acct1', 'Rae', word({ n: 40, bu: 1, fb: 0, bo: [120, -40], sw: 1 }), T0 + 61_000);
  const tell = /** @type {any} */ (staffEventTell(led, T0 + 61_000));
  assert.deepEqual(tell.bo, [120, -40]);
  assert.equal(tell.rn, 'Rae');
  assert.equal(tell.sw, 1);
  const back = /** @type {any} */ (validStaffEventTell(tell));
  assert.deepEqual(back.bo, [120, -40]);
  assert.equal(back.rn, 'Rae');
  assert.equal(back.sw, 1);
  assert.deepEqual(word({ bo: [9999, -9999] }).bo, [4000, -4000], 'far offsets are clamped');
  assert.equal(word({ bo: ['x', 1] }).bo, undefined, 'a malformed offset is dropped, the word kept');
});

test('event without dc validates', () => {
  const v = /** @type {any} */ (validStaffEvent(eventOf()));
  assert.ok(v);
  assert.equal(v.dc, '');
});

test('dc gold passes, a junk colour is refused', () => {
  assert.equal(/** @type {any} */ (validStaffEvent(eventOf({ dc: 'gold' })))?.dc, 'gold');
  assert.equal(/** @type {any} */ (validStaffEvent(eventOf({ dc: '#B46CFF' })))?.dc, '#b46cff');
  assert.equal(staffEventFault(eventOf({ dc: 'javascript:x' })), 'colour');
  assert.equal(staffEventFault(eventOf({ dc: 7 })), 'colour');
});

test('old word folds as before', () => {
  const a = ledgerAt(12), b = ledgerAt(12);
  const w = { k: 'w', id: e.id, px: e.px, py: e.py, n: 20, s: 1, h: 5 };
  foldStaffWord(a, e, 'acct1', 'Rae', /** @type {any} */ (validStaffEventIn(w)), T0 + 70_000);
  foldStaffWord(b, e, 'acct1', 'Rae', /** @type {any} */ (validStaffEventIn({ ...w, ex: 0 })), T0 + 70_000);
  assert.deepEqual(a, b);
  assert.equal(a.n, 20);
  assert.equal(staffEventTell(a, T0 + 70_000).bo, undefined);
});
