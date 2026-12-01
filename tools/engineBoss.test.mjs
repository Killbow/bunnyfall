import test from 'node:test';
import assert from 'node:assert/strict';
import { bossSoloHealth } from '../src/combat/balance/foes.js';
import {
  EF_BOSS_PHASES, EF_ARRIVE_MS, EF_SKY_MS, EF_CRASH_MS, EF_HOP_MS, EF_RISE_AT,
  engineBossHp, newEngineBoss, stepEngineBoss, engineBossHurts, engineBossTake,
} from '../src/net/engineFall/engineBossLaw.js';

const mk = () => newEngineBoss({ lv: 30, n: 2, seed: 7 }, 1000);
/** Step to the first ground phase. */
function toGround(b) {
  stepEngineBoss(b, b.at + EF_ARRIVE_MS);
  stepEngineBoss(b, b.at + EF_SKY_MS);
  stepEngineBoss(b, b.at + EF_CRASH_MS);
  assert.equal(b.ph, 'ground');
}

test('solo health is the solo share', () => {
  assert.equal(engineBossHp(30, 1), bossSoloHealth(30, true));
});
test('more fighters, more health', () => {
  assert.ok(engineBossHp(30, 4) > engineBossHp(30, 1));
});
test('new boss starts arriving at full health', () => {
  const b = mk();
  assert.deepEqual([b.ph, b.at, b.sky, b.rose], ['arrive', 1000, 0, [false, false]]);
  assert.equal(b.hp, b.max);
  assert.equal(b.max, engineBossHp(30, 2));
  assert.ok(EF_BOSS_PHASES.includes(b.ph));
});
test('arrive, sky, crash, ground in order, casts set at sky start', () => {
  const b = mk();
  const calls = [];
  const cf = (s, seed, now) => { calls.push([s, seed, now]); return [{ s }]; };
  stepEngineBoss(b, 1000 + EF_ARRIVE_MS - 1, cf);
  assert.equal(b.ph, 'arrive');
  stepEngineBoss(b, 1000 + EF_ARRIVE_MS, cf);
  assert.equal(b.ph, 'sky'); assert.equal(b.sky, 1);
  assert.deepEqual(b.casts, [{ s: 1 }]);
  assert.deepEqual(calls, [[1, 7, 1000 + EF_ARRIVE_MS]]);
  stepEngineBoss(b, b.at + EF_SKY_MS, cf);
  assert.equal(b.ph, 'crash');
  stepEngineBoss(b, b.at + EF_CRASH_MS, cf);
  assert.equal(b.ph, 'ground');
});
test('coarse step catches up without drift', () => {
  const b = mk();
  stepEngineBoss(b, 1000 + EF_ARRIVE_MS + EF_SKY_MS + 5);
  assert.equal(b.ph, 'crash');
  assert.equal(b.at, 1000 + EF_ARRIVE_MS + EF_SKY_MS);
});
test('no damage in the sky', () => {
  const b = mk();
  assert.equal(engineBossHurts(b), false);
  assert.equal(engineBossTake(b, 100), 0);
  stepEngineBoss(b, b.at + EF_ARRIVE_MS);
  assert.equal(engineBossTake(b, 100), 0);
  assert.equal(b.hp, b.max);
  stepEngineBoss(b, b.at + EF_SKY_MS);
  assert.equal(engineBossHurts(b), true);
  assert.equal(engineBossTake(b, 100), 100);
});
test('rises at two thirds and one third, once each', () => {
  const b = mk();
  toGround(b);
  b.hp = Math.floor(b.max * EF_RISE_AT[0]);
  stepEngineBoss(b, b.at + 1);
  assert.equal(b.ph, 'sky'); assert.equal(b.sky, 2);
  b.hp = b.max; // healed past the mark
  stepEngineBoss(b, b.at + EF_SKY_MS);
  stepEngineBoss(b, b.at + EF_CRASH_MS);
  assert.equal(b.ph, 'ground');
  b.hp = Math.floor(b.max * 0.5);
  stepEngineBoss(b, b.at + 1);
  assert.equal(b.ph, 'ground'); assert.equal(b.sky, 2);
  b.hp = Math.floor(b.max / 3);
  stepEngineBoss(b, b.at + 1);
  assert.equal(b.ph, 'sky'); assert.equal(b.sky, 3);
  assert.deepEqual(b.rose, [true, true]);
  stepEngineBoss(b, b.at + EF_SKY_MS);
  stepEngineBoss(b, b.at + EF_CRASH_MS);
  b.hp = 1;
  stepEngineBoss(b, b.at + 1);
  assert.equal(b.ph, 'ground'); assert.equal(b.sky, 3);
});
test('a mark crossed in the crash rises after the crash', () => {
  const b = mk();
  stepEngineBoss(b, b.at + EF_ARRIVE_MS);
  stepEngineBoss(b, b.at + EF_SKY_MS);
  engineBossTake(b, Math.ceil(b.max * 0.4));
  stepEngineBoss(b, b.at + 1);
  assert.equal(b.ph, 'crash');
  stepEngineBoss(b, b.at + EF_CRASH_MS);
  assert.equal(b.ph, 'sky'); assert.equal(b.sky, 2);
});
test('both marks at once rise one sky at a time', () => {
  const b = mk();
  toGround(b);
  b.hp = 1;
  stepEngineBoss(b, b.at + 1);
  assert.equal(b.sky, 2);
  stepEngineBoss(b, b.at + EF_SKY_MS);
  stepEngineBoss(b, b.at + EF_CRASH_MS);
  assert.equal(b.ph, 'ground'); assert.equal(b.sky, 2); // the second mark was not crossed in the crash
  stepEngineBoss(b, b.at + 1);
  assert.equal(b.ph, 'sky'); assert.equal(b.sky, 3);
});
test('damage is clamped, ignores junk, and zero is fallen for good', () => {
  const b = mk();
  toGround(b);
  assert.equal(engineBossTake(b, NaN), 0);
  assert.equal(engineBossTake(b, -5), 0);
  assert.equal(engineBossTake(b, Infinity), 0);
  assert.equal(engineBossTake(b, b.max + 999), b.max);
  assert.equal(b.hp, 0); assert.equal(b.ph, 'fallen');
  assert.equal(engineBossHurts(b), false);
  stepEngineBoss(b, b.at + 10 * EF_SKY_MS);
  assert.equal(b.ph, 'fallen');
});
test('ground spot hops every EF_HOP_MS and never stays put', () => {
  const b = mk();
  toGround(b);
  assert.ok(b.spot >= 0 && b.spot <= 3);
  let last = b.spot;
  const at = b.at;
  for (let i = 1; i <= 12; i++) {
    stepEngineBoss(b, at + i * EF_HOP_MS);
    assert.equal(b.ph, 'ground');
    assert.notEqual(b.spot, last);
    assert.ok(b.spot >= 0 && b.spot <= 3);
    last = b.spot;
  }
});
test('same seed, same run', () => {
  const run = () => {
    const b = mk(); toGround(b);
    for (let i = 1; i <= 5; i++) stepEngineBoss(b, b.at + EF_HOP_MS);
    return JSON.stringify(b);
  };
  assert.equal(run(), run());
});
test('survives a JSON round trip mid-fight', () => {
  const b = mk();
  toGround(b);
  b.hp = Math.floor(b.max * 0.6);
  stepEngineBoss(b, b.at + 1, () => [{ x: 1 }]);
  const c = JSON.parse(JSON.stringify(b));
  assert.deepEqual(c, b);
  stepEngineBoss(b, b.at + EF_SKY_MS);
  stepEngineBoss(c, c.at + EF_SKY_MS);
  assert.deepEqual(c, b);
});
