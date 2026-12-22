// Run: node --test tools/realmEventLaws.test.mjs
// The realm events' shared rules: the Sentinel month and its aftermath, the Great Cannon's build and pay, Rodney's blight
// growth and pushes, and the Heart's stay timer for Warden of the Heart.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SENTINEL_DAYS, SENTINEL_DARK_DAYS, sentinelPhase, sentinelLeaning, sentinelPct, sentinelTokens, cleanSide, cleanGive,
  SENTINEL_GIVE_MAX, SENTINEL_AFTERMATH, sentinelAftermath } from '../src/net/sentinelLaw.js';
import { CANNON_NEED, CANNON_KEYS, cleanGot, cannonWhole, cannonShare, cannonCoins, CANNON_POINTS_PER_COIN } from '../src/net/cannonLaw.js';
import { BLIGHT_SECTORS, BLIGHT_EXTRA_MAX, BLIGHT_EXTRA_START, BLIGHT_GROW_MIN_PX_DAY, BLIGHT_PUSH_PX, blightExtrasOf, blightGrown, blightPushed, sectorOf, sectorAngle } from '../src/net/blightLaw.js';
import { heartStayStep } from '../src/world/wild/cromwark.js';
import { HEART_WARDEN_S } from '../src/world/wild/nyxShop.js';

const DAY = 86400;

test('Sentinel month: running, dark for the last days, then over', () => {
  assert.deepEqual(sentinelPhase(0, 0), { endsAt: SENTINEL_DAYS * DAY, over: false, dark: false, daysLeft: SENTINEL_DAYS });
  assert.equal(sentinelPhase((SENTINEL_DAYS - SENTINEL_DARK_DAYS) * DAY + 1, 0).dark, true);
  assert.equal(sentinelPhase((SENTINEL_DAYS - SENTINEL_DARK_DAYS) * DAY - 1, 0).dark, false);
  const end = sentinelPhase(SENTINEL_DAYS * DAY, 0);
  assert.equal(end.over, true); assert.equal(end.dark, false); assert.equal(end.daysLeft, 0);
});

test('Sentinel outcome: a side needs 55%, the band between divides, percentages sum to 100', () => {
  assert.equal(sentinelLeaning(0, 0), 'divided');
  assert.equal(sentinelLeaning(40, 0), 'stay'); assert.equal(sentinelLeaning(39, 0), 'divided');
  assert.equal(sentinelLeaning(0, 40), 'leave'); assert.equal(sentinelLeaning(0, 39), 'divided');
  for (const [a, b] of [[0, 0], [1, 2], [999, 3], [17, 4000]]) { const p = sentinelPct(a, b); assert.equal(p.stay + p.leave, 100); }
});

test('Sentinel gifts and tokens are read back strictly', () => {
  assert.equal(cleanSide('stay'), 'stay'); assert.equal(cleanSide('home'), null);
  assert.equal(cleanGive(0), 0); assert.equal(cleanGive(SENTINEL_GIVE_MAX + 1), 0); assert.equal(cleanGive('3'), 3);
  assert.equal(sentinelTokens(10, 5), 15); assert.equal(sentinelTokens(1, 50), 0);
});

test('every Sentinel outcome has its own court, envoy and notice text, and nothing shows before the outcome', () => {
  assert.deepEqual(Object.keys(SENTINEL_AFTERMATH).sort(), ['divided', 'leave', 'stay']);
  for (const o of ['stay', 'leave', 'divided']) {
    const a = sentinelAftermath(o);
    for (const k of ['court', 'envoy', 'notice']) assert.ok(typeof a[k] === 'string' && a[k].length > 20, `${o}.${k}`);
    assert.match(a.envoy, /\{name\}/);
  }
  assert.equal(sentinelAftermath(null), null); assert.equal(sentinelAftermath('running'), null);
});

test('the cannon: share, whole, and pay in Dusk Tokens', () => {
  const none = cleanGot({}), full = cleanGot(Object.fromEntries(CANNON_KEYS.map((k) => [k, 1e9])));
  assert.equal(cannonShare(none), 0); assert.equal(cannonWhole(none), false);
  assert.deepEqual(full, { ...CANNON_NEED }); assert.equal(cannonShare(full), 1); assert.equal(cannonWhole(full), true);
  assert.deepEqual(cannonCoins(CANNON_POINTS_PER_COIN * 3 + 1), { coins: 3, rest: 1 });
  assert.deepEqual(cannonCoins(-5), { coins: 0, rest: 0 });
});

test('the blight grows by sector, never past its cap, and a push takes from three sectors', () => {
  const start = blightExtrasOf(null);
  assert.equal(start.length, BLIGHT_SECTORS); assert.ok(start.every((e) => e === BLIGHT_EXTRA_START));
  assert.ok(blightGrown(start, 1e6).every((e) => e === BLIGHT_EXTRA_MAX));
  assert.ok(blightGrown(start, 1, Array(BLIGHT_SECTORS).fill(99)).every((e) => e === BLIGHT_EXTRA_START + BLIGHT_GROW_MIN_PX_DAY));
  const pushed = blightPushed(start, 0);
  assert.equal(pushed[0], BLIGHT_EXTRA_START - BLIGHT_PUSH_PX);
  assert.equal(pushed[1], BLIGHT_EXTRA_START - BLIGHT_PUSH_PX / 2); assert.equal(pushed[BLIGHT_SECTORS - 1], BLIGHT_EXTRA_START - BLIGHT_PUSH_PX / 2);
  assert.equal(pushed[2], BLIGHT_EXTRA_START);
  for (let i = 0; i < BLIGHT_SECTORS; i++) assert.equal(sectorOf(Math.cos(sectorAngle(i)), Math.sin(sectorAngle(i))), i);
});

test('Warden of the Heart: ten minutes in the Heart without leaving, haze or not', () => {
  let s = 0;
  for (let i = 0; i < HEART_WARDEN_S; i++) s = heartStayStep(s, 4, 1);
  assert.ok(s >= HEART_WARDEN_S);
  assert.equal(heartStayStep(s, 3, 1), 0, 'leaving starts it again');
  assert.equal(heartStayStep(10, 4, 6), 10, 'a long frame gap adds nothing');
});
