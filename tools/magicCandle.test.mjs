// The Light effect's candle (src/magic/magicCandle.js): the sprite wobbles as DFU's does, the light holds still above
// the head, one record frame after frame, so a dark mine does not shimmer round it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createMagicCandle, candleBase, CANDLE, withoutOwnCandle } from '../src/magic/magicCandle.js';

const candle = () => {
  let seed = 7;
  const rolls = () => ((seed = (seed * 1103515245 + 12345) >>> 0) / 4294967296);
  return createMagicCandle({ renderer: {}, getTexture: () => new Promise(() => {}), rolls });
};

test('the light stays at the candle base while the wobble moves the candle', () => {
  const c = candle(), feet = [10, 2, -4], height = 1.75;
  const base = candleBase(feet, height, null);
  let moved = 0;
  for (let i = 0; i < 120; i++) {
    c.update(1 / 60, { active: true, feet, height, forward: [0, 0, 1] });
    const l = c.light();
    assert.deepEqual([l.x, l.y, l.z], base);
    assert.equal(l.range, CANDLE.range);
    assert.equal(l.carried, true);
    moved = Math.max(moved, Math.hypot(c._pos[0] - base[0], c._pos[1] - base[1], c._pos[2] - base[2]));
  }
  assert.ok(moved > 0.01 && moved <= CANDLE.jitterRadius + 1e-9, `the sprite wobbles: ${moved}`);
});

test('the light is one record frame to frame, follows the feet, and goes out with the effect', () => {
  const c = candle();
  c.update(1 / 60, { active: true, feet: [0, 0, 0], height: 1.75, forward: null });
  const a = c.light();
  c.update(1 / 60, { active: true, feet: [1, 0.5, 2], height: 1.75, forward: null });
  assert.equal(c.light(), a);
  assert.deepEqual([a.x, a.y, a.z], candleBase([1, 0.5, 2], 1.75, null));
  c.update(1 / 60, { active: false, feet: [1, 0.5, 2], height: 1.75, forward: null });
  assert.equal(c.light(), null);
});

test("the caster's own candle is left out in first person and kept in third person", () => {
  const own = { id: 'own' }, peer = { id: 'peer' }, missile = { id: 'missile' }, list = [missile, own, peer];
  assert.deepEqual(withoutOwnCandle(list, own, false), [missile, peer]);
  assert.equal(withoutOwnCandle(list, own, true), list);
  assert.equal(withoutOwnCandle(list, null, false), list);
  assert.equal(withoutOwnCandle([missile, peer], own, false).length, 2);
  assert.deepEqual(list, [missile, own, peer]);
});
