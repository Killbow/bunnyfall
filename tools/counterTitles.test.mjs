import { test } from 'node:test';
import assert from 'node:assert/strict';
import { titlesHeld } from '../server-account/src/titles.js';
import { COUNTER_TITLES } from '../src/net/counterLaw.js';
import { TITLES, AURAS } from '../src/net/identityToken.js';
import { TITLE_TEXT, TITLE_RGBA, AURA_TEXT } from '../src/ui/playerBadge.js';
import { COUNTER_AURAS, counterAurasFor } from '../src/net/counterShopLaw.js';
import { AURA_LOOK, auraLookOf } from '../src/render/auraRing.js';

test('ledger titles follow counter_ledger for accounts with a handle', () => {
  const held = titlesHeld({ handle: 'a', counter_ledger: 600_000 }, {});
  for (const t of ['peddler', 'shopkeeper', 'tradesmerchant']) assert.ok(held.includes(t), t);
  for (const t of ['merchantprince', 'coinsovereign']) assert.ok(!held.includes(t), t);
});

test('guests hold no ledger titles', () => {
  const held = titlesHeld({ counter_ledger: 600_000 }, {});
  for (const [t] of COUNTER_TITLES) assert.ok(!held.includes(t), t);
});

test('every ledger title is registered with text and a colour', () => {
  for (const [t] of COUNTER_TITLES) {
    assert.ok(TITLES.includes(t), `TITLES has ${t}`);
    assert.ok(TITLE_TEXT[t], `TITLE_TEXT has ${t}`);
    assert.ok(TITLE_RGBA[t], `TITLE_RGBA has ${t}`);
  }
});

test('ledger auras follow counter_ledger', async () => {
  const { aurasHeld, auraRefusal } = await import('../server-account/src/titles.js');
  assert.deepEqual(aurasHeld({ handle: 'a', counter_ledger: 1_999_999 }, {}).filter((a) => COUNTER_AURAS.some(([x]) => x === a)), []);
  assert.ok(aurasHeld({ handle: 'a', counter_ledger: 2_000_000 }, {}).includes('gildedledger'));
  assert.ok(!aurasHeld({ handle: 'a', counter_ledger: 2_000_000 }, {}).includes('goldenscales'));
  const both = aurasHeld({ handle: 'a', counter_ledger: 10_000_000 }, {});
  assert.ok(both.includes('gildedledger') && both.includes('goldenscales'));
  assert.equal(auraRefusal('goldenscales', { handle: 'a', counter_ledger: 10_000_000 }, {}), null);
  assert.equal(auraRefusal('goldenscales', { handle: 'a', counter_ledger: 2_000_000 }, {}), 'not-held');
  assert.deepEqual(counterAurasFor(10_000_000), ['gildedledger', 'goldenscales']);
  assert.deepEqual(aurasHeld({ counter_ledger: 10_000_000 }, {}).filter((a) => a === 'gildedledger'), []);
});

test('ledger auras are registered, with a name and their own look', () => {
  for (const [a] of COUNTER_AURAS) {
    assert.ok(AURAS.includes(a), `AURAS has ${a}`);
    assert.ok(AURA_TEXT[a], `AURA_TEXT has ${a}`);
    assert.notEqual(auraLookOf(a), AURA_LOOK.dagonfire, `${a} look`);
  }
  // each new look differs from every other entry in kind or tint
  for (const [a] of COUNTER_AURAS) {
    const mine = AURA_LOOK[a];
    for (const [other, look] of Object.entries(AURA_LOOK)) {
      if (other === a) continue;
      assert.ok(look.kind !== mine.kind || (look.tint ?? 0) !== (mine.tint ?? 0), `${a} differs from ${other}`);
    }
  }
  assert.deepEqual(AURAS.slice(0, 19), ['dagonfire', 'oblivionward', 'radiance', 'shadowcloak', 'seraphwings', 'resonance', 'turninghour', 'firsthour', 'maelstrom', 'beaconlight', 'burningstair', 'firstlight', 'lilacwarren', 'witchfire', 'sagesmoke', 'nyxveil', 'islandhero', 'sentinelbanner', 'hearthfire']);
  assert.deepEqual(AURAS.slice(19, 21), ['gildedledger', 'goldenscales']);
});
