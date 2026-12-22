import assert from 'node:assert/strict';
import test from 'node:test';
import { ENEMY_BASICS } from '../src/characters/enemyBasics.js';
import { MOBILE_TYPES } from '../src/characters/mobileTypes.js';
import { installCromwarkRoster } from '../src/world/wild/cromwarkInstall.js';
import { CROMWARK_ROSTER } from '../src/world/wild/cromwarkRoster.js';

test('no Cromwark creature leaves the Orc row\'s corpse', () => {
  installCromwarkRoster();
  const orc = ENEMY_BASICS[MOBILE_TYPES.Orc].corpseTexture;
  for (const p of CROMWARK_ROSTER) {
    const c = ENEMY_BASICS[p.id].corpseTexture;
    assert.ok(c && !(c.archive === orc.archive && c.record === orc.record), `${p.name} leaves ${JSON.stringify(c)}`);
  }
});

test('the Enemy Expansion Scamp barks and attacks with sounds the game has', async () => {
  const { dexRead } = await import('../src/mods/enemyExpansion/dexInstall.js');
  for (const mudex of [false, true]) {
    const row = dexRead({ mudex, log: () => {} }).enemies.get(288)?.row;
    assert.ok(row, 'the Scamp row');
    for (const k of ['moveSound', 'barkSound', 'attackSound']) assert.ok(row[k] >= 0 && row[k] <= 386, `${k} ${row[k]} (mudex ${mudex})`);
  }
});

test('MUDEX encounter tables name only enemies that exist, and Subtropical is no longer a shifted Desert', async () => {
  const { dexRead } = await import('../src/mods/enemyExpansion/dexInstall.js');
  const { tables } = dexRead({ mudex: true, log: () => {} }).encounters;
  for (const name of ['MUDEX_Mine_Animals', 'MUDEX_NatCave_Animals']) {
    const ids = tables.get(name).enemyIds;
    assert.ok(!ids.includes(334), name);
    assert.equal(ids[19], 34);
  }
  for (const [sub, desert] of [['DefaultSubtropicalCityNight', 'DefaultDesertCityNight'], ['DefaultSubtropicalDay', 'DefaultDesertDay'], ['DefaultSubtropicalNight', 'DefaultDesertNight']]) {
    assert.deepEqual(tables.get(sub).enemyIds, tables.get(desert).enemyIds, sub);
  }
});
