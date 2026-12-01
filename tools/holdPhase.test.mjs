// Run: node --test tools/holdPhase.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { holdPhase, holdAccepts, holdDayStart, SUPPLY_TARGET_3, HOLD_PHASE } from '../src/net/hopersHold.js';
import { material } from '../src/net/nodeLaw.js';

test('phase three counts its own total from zero to 500,000', () => {
  assert.equal(HOLD_PHASE, 3);
  assert.equal(SUPPLY_TARGET_3, 500000);
  assert.deepEqual(holdPhase(0), { phase: 3, value: 0, target: 500000, done: false });
  assert.equal(holdPhase(250000).value, 250000);
  assert.equal(holdPhase(499999).done, false);
  assert.deepEqual(holdPhase(500009), { phase: 3, value: 500000, target: 500000, done: true });
  assert.deepEqual(holdPhase(undefined), { phase: 3, value: 0, target: 500000, done: false });
});

test('the pool: building materials the character gathered or made, nothing bought', () => {
  for (const key of ['metal:iron', 'ore:mithril', 'ingot:steel', 'log:oak', 'plank:pine', 'wood:charcoal', 'stone:cut', 'stone:mortar',
    'hide:bear', 'leather:cured', 'cloth:wool', 'food:fish', 'food:cheese']) {
    assert.ok(holdAccepts(key, 'own'), key);
    assert.ok(material(key)?.value >= 1, key + ' has a catalogue value');
  }
  for (const key of ['essence:arcane', 'reagent:unicorn-horn', 'gem:ruby', 'gem:siege', 'part:daedra-heart', 'part:tooth', 'work:ram', 'p1:8'])
    assert.equal(holdAccepts(key, 'own'), false, key);
  for (const origin of ['bought', 'gold', 'loose', undefined]) assert.equal(holdAccepts('log:oak', origin), false, String(origin));
});

test('the day starts at UTC midnight', () => {
  assert.equal(holdDayStart(Date.UTC(2026, 11, 1, 23, 59)), Date.UTC(2026, 11, 1) / 1000);
});
