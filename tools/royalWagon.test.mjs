import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ROYAL_TRACKS, ROYAL_COSTS, ROYAL_TEXT, royalRuns, validTiers, nextTierCost, royalSpeedMult, royalAvoid, royalHoldUpFactor,
  homingCooldownMs, homingBringsParty, gatesOpen,
} from '../src/net/royalWagon/royalWagonLaw.js';
import { wagonKindCode, wagonKindOfCode, newWagonItem, hasWagonRoom, WAGON_KINDS } from '../src/travel/wagonKinds.js';
import { isBound } from '../src/items/itemBound.js';
import { seatsFor, doorFor } from '../src/world/wagonModels.js';
import { itemFindings, worthCeiling } from '../src/items/itemLaw.js';
import { tradeRefusal } from '../src/trade/tradePack.js';
import { tradeableRecord } from '../src/net/realmTradeLaw.js';
import { outsideLooksOf, outsideLookName, LOOK_COUNT } from '../src/travel/wagonLooks.js';
import { validParkData, relaySupportsRoyal, ROYAL_WAGON_RELAY_MIN, RELAY_VERSION } from '../src/net/wire.js';
import { validPassengers } from '../src/travel/wagonSeats.js';
import { wagonSoldWhole } from '../src/travel/wagonUpkeep.js';
import { yardStock, yardBuysItem } from '../src/world/merchantYards/merchantYards.js';


test('the tracks add up to the spec totals', () => {
  let gold = 0, cinders = 0, hearts = 0;
  for (const k of ROYAL_TRACKS) for (const c of ROYAL_COSTS[k]) { gold += c.gold; cinders += c.cinders; hearts += c.hearts; }
  assert.deepEqual([gold, cinders, hearts], [1_030_000, 2_900, 25]);
  assert.deepEqual(ROYAL_COSTS.security.slice(7).map((c) => c.hearts), [2, 3, 5]);
  assert.deepEqual(ROYAL_COSTS.homing.map((c) => c.hearts), [0, 0, 0, 5, 10]);
});
test('next tier cost walks the table and stops at the top', () => {
  assert.deepEqual(nextTierCost('speed', 0), { gold: 20_000, cinders: 60, hearts: 0 });
  assert.equal(nextTierCost('speed', 5), null);
  assert.equal(nextTierCost('gates', 0), null);
});
test('effects scale with the tier', () => {
  assert.equal(royalSpeedMult(5), 1.3);
  assert.deepEqual(royalAvoid(10), { bonus: 40, cap: 40, safeS: 30 });
  assert.ok(Math.abs(royalHoldUpFactor(10) - 0.4) < 1e-9);
  assert.deepEqual([0, 1, 2, 3, 4, 5].map(homingCooldownMs), [null, 21_600_000, 10_800_000, 3_600_000, 3_600_000, 1_200_000]);
  assert.equal(homingBringsParty(3), false);
  assert.equal(homingBringsParty(4), true);
});
test('tiers from the wire are clamped and gates need Security 6 and Homing 3', () => {
  assert.deepEqual(validTiers({ speed: 9, security: -1, homing: 2.7 }), { speed: 5, security: 0, homing: 0 });
  assert.deepEqual(validTiers(null), { speed: 0, security: 0, homing: 0 });
  assert.equal(gatesOpen({ speed: 0, security: 6, homing: 3 }), true);
  assert.equal(gatesOpen({ speed: 5, security: 5, homing: 5 }), false);
});
test('refusal words exist for every reason', () => {
  for (const k of ['guest', 'offline', 'short-gold', 'short-cinders', 'short-hearts', 'stale', 'max', 'cooldown', 'no-wagon', 'no-tier', 'event', 'realm-only']) {
    assert.equal(typeof ROYAL_TEXT[k], 'string');
  }
});
test('the switch is off', () => assert.equal(royalRuns(), false));

test('royal is the fourth kind, code 3, bound, with six seats and a room', () => {
  assert.equal(wagonKindCode('royal'), 3);
  assert.equal(wagonKindOfCode(3), 'royal');
  const it = newWagonItem('royal');
  assert.equal(it.bound, true);
  assert.equal(isBound(it), true);
  assert.equal(hasWagonRoom('royal'), true);
  assert.equal(hasWagonRoom('caravan'), true);
  assert.equal(hasWagonRoom('openWagon'), false);
  assert.equal(seatsFor('royal').length, 6);
  assert.equal(seatsFor('openWagon').length, 4);
  assert.ok(doorFor('royal'));
  assert.equal(WAGON_KINDS.royal.seats, 6);
});
test('a royal wagon item passes item law and has the wagon worth ceiling', () => {
  const it = newWagonItem('royal');
  assert.deepEqual(itemFindings(it).filter((f) => f !== 'bound'), []);
  assert.ok(worthCeiling(it) >= 400_000);
});
test('a bound royal wagon is refused by trade, market, vault, stable and yard', () => {
  const it = newWagonItem('royal');
  assert.ok(tradeRefusal(it));
  assert.equal(tradeableRecord({ ...it }), false);
  assert.equal(wagonSoldWhole(it, null), false);
  assert.equal(wagonSoldWhole(newWagonItem('caravan'), null), true);
  assert.equal(yardBuysItem('transport', it), false);
  assert.equal(yardBuysItem('transport', newWagonItem('caravan')), true);
});
test('park words carry kind 3 and six riders on world283', () => {
  // parkWord is private to horseCartPool's closure, so this is built with the field names validParkData checks.
  const word = { c: 'char1234', a: [100, 100], r: { w: [2, 100, 5, 100, 0, 0, 0, 1, 0, 0], wk: wagonKindCode('royal') } };
  assert.equal(validParkData(word).r.wk, 3);
  assert.equal(validParkData({ ...word, r: { ...word.r, wk: 4 } }).r.wk, undefined);
  assert.ok(validPassengers(new Array(6).fill(0).map((_, i) => [`acct${i}`, i])));
  assert.equal(validPassengers(new Array(7).fill(0).map((_, i) => [`acct${i}`, i])), null);
  assert.equal(RELAY_VERSION, 'world283');
  assert.equal(ROYAL_WAGON_RELAY_MIN, 283);
  assert.equal(relaySupportsRoyal('world282'), false);
  assert.equal(relaySupportsRoyal('world283'), true);
});
test('royal has outside looks of the same shape and repaints by name', () => {
  assert.equal(outsideLooksOf('royal').length, LOOK_COUNT);
  assert.equal(outsideLooksOf('royal').length, outsideLooksOf('caravan').length);
  for (let i = 0; i < LOOK_COUNT; i++) assert.equal(typeof outsideLookName('royal', i), 'string');
});
test('the transport yard does not sell the royal wagon and the other kinds stand', () => {
  const kinds = yardStock('transport').filter((it) => it.templateIndex === newWagonItem('cart').templateIndex).map((it) => it.wagonKind ?? 'cart');
  assert.deepEqual(kinds, ['cart', 'openWagon', 'caravan']);
});
