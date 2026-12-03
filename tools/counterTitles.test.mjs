import { test } from 'node:test';
import assert from 'node:assert/strict';
import { titlesHeld } from '../server-account/src/titles.js';
import { COUNTER_TITLES } from '../src/net/counterLaw.js';
import { TITLES } from '../src/net/identityToken.js';
import { TITLE_TEXT, TITLE_RGBA } from '../src/ui/playerBadge.js';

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
