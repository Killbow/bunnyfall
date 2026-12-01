import { test } from 'node:test';
import assert from 'node:assert/strict';
import { doItemEnchantmentPayloads, PAYLOAD } from '../src/magic/enchantments.js';
import { ENCHANTMENT_TYPES as T } from '../src/formats/magicDef.js';

const DAY = 1440;
// Rounds two days after the stamp, so a daily or weekly leech that nothing resets is due.
function drain(rows, { from = 2 * DAY, rounds = 40 } = {}) {
  let hurt = 0;
  const item = { enchantments: rows, currentCondition: 100, maxCondition: 100, timeHealthLeechLastUsed: 0 };
  const entity = { isPlayer: true, items: [item] };
  const ctx = { hurtSelf: (n) => { hurt += n; }, say() {} };
  for (let r = from; r < from + rounds; r++) doItemEnchantmentPayloads(PAYLOAD.MagicRound, item, { entity, round: r, nowMinutes: r, ctx });
  return { hurt, item };
}

test('Health Leech unless used daily drains a worn piece nothing uses, as classic does', () => {
  assert.ok(drain([{ type: T.HealthLeech, param: 1 }]).hurt > 0);
});

test('a worn Cast When Held piece counts as used, so its daily or weekly leech never drains', () => {
  for (const param of [1, 2]) {
    const { hurt, item } = drain([{ type: T.CastWhenHeld, param: 0 }, { type: T.HealthLeech, param }]);
    assert.equal(hurt, 0, `param ${param}`);
    assert.ok(item.timeHealthLeechLastUsed >= 2 * DAY, 'the held spell stamps the use');
  }
});

test('the row order does not matter, and Health Leech whenever used is untouched by the round tick', () => {
  assert.equal(drain([{ type: T.HealthLeech, param: 1 }, { type: T.CastWhenHeld, param: 0 }]).hurt, 0);
  assert.equal(drain([{ type: T.HealthLeech, param: 0 }]).hurt, 0);
});
