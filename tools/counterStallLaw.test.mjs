import test from 'node:test';
import assert from 'node:assert/strict';
import {
  STALL_FEES, STALL_RENT_S, STALL_AHEAD_S, STALL_HOLD_S, STALL_GAP_M, STALL_DOOR_M, STALL_REACH_M, STALL_SLOTS, STALL_CUSTOMERS,
  STALL_MARKET_CUSTOMERS, STALL_MARKET_BUDGET, STALL_NOBLE,
  isStallId, stallFeeOf, stallMarketDay, stallDrawOf, stallBestShop, stallRenewRefusal, stallSpotOf, stallSpotOfWorld,
  stallReaches, stallTooNear, stallGroundRefusal, stallOf,
} from '../src/net/counterStallLaw.js';
import { vendorOf } from '../src/net/vendorLaw.js';
import { skyClassicMinutes } from '../src/net/skyLaw.js';
import { marketDay } from '../src/systems/livingWorld/trips.js';

const NOW = 1_800_000_000;

test('constants', () => {
  assert.deepEqual([STALL_RENT_S, STALL_AHEAD_S, STALL_HOLD_S, STALL_GAP_M, STALL_DOOR_M, STALL_REACH_M], [10800, 21600, 600, 8, 4, 6]);
  assert.deepEqual([STALL_SLOTS, STALL_CUSTOMERS, STALL_MARKET_CUSTOMERS, STALL_MARKET_BUDGET], [12, 6, 2, 5]);
  assert.ok(Object.isFrozen(STALL_FEES) && Object.isFrozen(STALL_NOBLE));
});

test('stall fees follow the band', () => {
  for (const [b, g] of [['Booming', 2000], ['Thriving', 1500], ['Steady', 1000], ['Struggling', 600], ['Destitute', 300]]) assert.equal(stallFeeOf(b), g);
  assert.equal(stallFeeOf('Rich'), null);
  assert.equal(stallFeeOf(undefined), null);
  assert.equal(stallFeeOf('toString'), null);
});

test('stall ids fit vendorOf', () => {
  assert.equal(isStallId('cstall-0123456789abcdef'), true);
  assert.equal(isStallId('cstall-XYZ'), false);
  assert.equal(isStallId('stall1'), false);
  assert.equal(isStallId(5), false);
  assert.notEqual(vendorOf({ map: 5, id: 'cstall-0123456789abcdef' }), null);
});

test('the service\'s market day is the plain weekly one', () => {
  for (const map of [1, 77, 1001, 4242, 123456]) {
    let n = 0;
    for (let d = 0; d < 60; d++) {
      const nowS = 1_700_000_000 + d * 86400;
      const day = Math.floor(skyClassicMinutes(nowS * 1000) / 1440);
      assert.equal(stallMarketDay(map, nowS), marketDay({ mapId: map }, day, null), `map ${map} day ${d}`);
    }
    // one market day in any 7 consecutive classic days (classic days follow the sky clock, so step by day number)
    const days = Array.from({ length: 14 }, (_, d) => marketDay({ mapId: map }, d, null));
    for (let s = 0; s + 7 <= days.length; s++) n = Math.max(n, days.slice(s, s + 7).filter(Boolean).length);
    assert.equal(n, 1);
  }
});

test('the crowd follows the band and market day', () => {
  assert.deepEqual(stallDrawOf('Booming', false), { customers: 6, budget: 0, noble: 1.5 });
  assert.deepEqual(stallDrawOf('Destitute', true), { customers: 8, budget: 5, noble: 0.5 });
  assert.equal(stallDrawOf('Steady', true).noble, 1);
  assert.equal(stallDrawOf('Thriving', false).noble, 1.5);
  assert.equal(stallDrawOf('Struggling', false).noble, 0.5);
  assert.equal(stallDrawOf(undefined, false).noble, 1);
});

test('the best shop is the highest level, then the most experience', () => {
  const a = { map: 1, building: 1, xp: 1800 }, b = { map: 2, building: 2, xp: 1700 }, c = { map: 3, building: 3, xp: 5300 };
  assert.equal(stallBestShop([a, b, c]), c);
  const x = { map: 1, building: 1, xp: 1800 }, y = { map: 2, building: 2, xp: 2000 };
  assert.equal(stallBestShop([x, y]), y);
  assert.equal(stallBestShop([y, x]), y);
  assert.equal(stallBestShop([]), null);
  const m2 = { map: 2, building: 1, xp: 1800 }, m1 = { map: 1, building: 2, xp: 1800 };
  assert.equal(stallBestShop([m2, m1]), m1);
  assert.equal(stallBestShop([m1, m2]), m1);
  const b1 = { map: 4, building: 1, xp: 1800 }, b2 = { map: 4, building: 2, xp: 1800 };
  assert.equal(stallBestShop([b2, b1]), b1);
  assert.equal(stallBestShop([b1, b2]), b1);
});

test('renewing reaches at most six hours ahead', () => {
  assert.equal(stallRenewRefusal(NOW + 10800, NOW), null);
  assert.equal(stallRenewRefusal(NOW + 10801, NOW), 'stall-ahead');
  assert.equal(stallRenewRefusal(NOW, NOW), 'stall-gone');
});

test('the checkpoint converts into the camp frame', () => {
  assert.deepEqual(stallSpotOfWorld({ pixel: { x: 10, y: 20 }, nativeX: 10 * 32768 + 400, nativeZ: (499 - 20) * 32768 + 800, y: 3 }), { px: 10, py: 20, at: [10, 3, 20] });
  assert.equal(stallSpotOfWorld({ nativeX: 1, nativeZ: 1, y: 0 }), null);
  assert.equal(stallSpotOfWorld({ pixel: { x: 10, y: 20 }, nativeZ: 1, y: 0 }), null);
  assert.equal(stallSpotOfWorld({ pixel: { x: 10, y: 20 }, nativeX: 0, nativeZ: 0, y: 0 }), null, 'natives outside the pixel');
  assert.equal(stallSpotOfWorld(null), null);
});

test('stallSpotOf', () => {
  assert.deepEqual(stallSpotOf({ px: 3, py: 4, at: [1, 2, 3], yaw: 1.5 }), { px: 3, py: 4, at: [1, 2, 3], yaw: 1.5 });
  assert.equal(stallSpotOf({ px: 3, py: 4, at: [1, 2, 3] }).yaw, 0);
  assert.equal(stallSpotOf({ px: -1, py: 4, at: [1, 2, 3] }), null);
  assert.equal(stallSpotOf({ px: 3, py: 4, at: [1, 2] }), null);
  assert.equal(stallSpotOf(null), null);
});

test('reach and spacing', () => {
  const s = { px: 10, py: 20, at: [100, 0, 100] };
  assert.equal(stallReaches({ px: 10, py: 20, at: [105.9, 0, 100] }, s), true);
  assert.equal(stallReaches({ px: 10, py: 20, at: [106.1, 0, 100] }, s), false);
  assert.equal(stallTooNear({ px: 10, py: 20, at: [107.9, 0, 100] }, [s]), true);
  assert.equal(stallTooNear({ px: 10, py: 20, at: [108.1, 0, 100] }, [s]), false);
  const edge = { px: 10, py: 20, at: [818, 0, 100] };
  assert.equal(stallTooNear({ px: 11, py: 20, at: [2, 0, 100] }, [edge]), true);
  assert.equal(stallTooNear({ px: 11, py: 20, at: [10.5, 0, 100] }, [edge]), false);
  assert.equal(stallTooNear(s, []), false);
});

test('the ghost refuses in order', () => {
  assert.equal(stallGroundRefusal({ inTown: false, inBuilding: true, doorM: 1, water: true }), 'stall-town');
  assert.equal(stallGroundRefusal({ inTown: true, inBuilding: true, doorM: 1, water: true }), 'stall-building');
  assert.equal(stallGroundRefusal({ inTown: true, inBuilding: false, doorM: 3.9, water: false }), 'stall-door');
  assert.equal(stallGroundRefusal({ inTown: true, inBuilding: false, doorM: 5, water: true }), 'stall-water');
  assert.equal(stallGroundRefusal({ inTown: true, inBuilding: false, doorM: 4, water: false }), null);
});

test('stallOf sanitizes a service row', () => {
  const row = { id: 'cstall-0123456789abcdef', map: 5, region: 17, owner: 'Ann', mine: true, px: 3, py: 4, at: [1, 2, 3], yaw: 0.5, until: NOW };
  assert.deepEqual(stallOf(row), row);
  assert.equal(stallOf({ ...row, id: 'x' }), null);
  assert.equal(stallOf({ ...row, map: 0 }), null);
  assert.equal(stallOf({ ...row, px: 9999 }), null);
  assert.equal(stallOf({ ...row, until: 'soon' }), null);
  assert.equal(stallOf({ ...row, mine: 1, owner: 7 }).mine, false);
  assert.equal(stallOf({ ...row, owner: 7 }).owner, '');
  assert.equal(stallOf(null), null);
});
