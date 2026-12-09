import { test } from 'node:test';
import assert from 'node:assert/strict';
import { doItemEnchantmentPayloads, PAYLOAD, nextStrikeSpell, strikeSpells, DURABILITY_LOSS_ON_STRIKE } from '../src/magic/enchantments.js';
import { magicPowersLines, strikeLine } from '../src/items/itemPowers.js';
import { ENCHANTMENT_TYPES as T } from '../src/formats/magicDef.js';

const cws = (param) => ({ type: T.CastWhenStrikes, param });

function rig(rows) {
  const item = { enchantments: rows, currentCondition: 1000, maxCondition: 1000 };
  const entity = { isPlayer: true, items: [item] };
  const cast = [];
  const ctx = {
    spellsByIndex: () => new Map(rows.map((r) => [r.param, { index: r.param }])),
    applySpellToTarget: (rec, _e, target) => cast.push([rec.index, target.id]),
    say() {},
  };
  const strike = (target, { swing = null, damage = 5 } = {}) => doItemEnchantmentPayloads(PAYLOAD.Strikes, item, { entity, target, damage, swing, ctx, nowMinutes: 0 });
  return { item, cast, strike };
}

test('distinct strike spells fire one per swing, in stored order, then wrap', () => {
  const { cast, strike } = rig([cws(7), cws(16), cws(53)]);
  for (let i = 0; i < 4; i++) strike({ id: 'a' });
  assert.deepEqual(cast.map((c) => c[0]), [7, 16, 53, 7]);
});

test('duplicate rows fold into one entry', () => {
  assert.deepEqual(strikeSpells([cws(7), cws(7), cws(16), cws(7)]), [7, 16]);
  const { cast, strike } = rig([cws(7), cws(7), cws(7)]);
  strike({ id: 'a' });
  strike({ id: 'a' });
  assert.deepEqual(cast.map((c) => c[0]), [7, 7]);
});

test('one swing that strikes several foes casts the same spell on each and wears the item once', () => {
  const { item, cast, strike } = rig([cws(7), cws(16)]);
  const swing = {};
  strike({ id: 'a' }, { swing });
  strike({ id: 'b' }, { swing });
  strike({ id: 'c' }, { swing });
  assert.deepEqual(cast, [[7, 'a'], [7, 'b'], [7, 'c']]);
  assert.equal(item.currentCondition, 1000 - DURABILITY_LOSS_ON_STRIKE);
  strike({ id: 'a' }, { swing: {} });
  assert.deepEqual(cast.at(-1), [16, 'a']);
});

test('a strike that casts nothing does not use up a turn', () => {
  const { cast, strike, item } = rig([cws(7), cws(16)]);
  strike({ id: 'a', warded: true });
  strike({ id: 'a' }, { damage: 0 });
  assert.equal(nextStrikeSpell(item), 7);
  strike({ id: 'a' });
  assert.deepEqual(cast.map((c) => c[0]), [7]);
  assert.equal(nextStrikeSpell(item), 16);
});

test('an unknown row ends the strike list, as the classic walk stops there', () => {
  assert.deepEqual(strikeSpells([cws(7), { type: 9999, param: 0 }, cws(16)]), [7]);
});

test('the tooltip folds strike rows into one line', () => {
  assert.equal(strikeLine('Cast when strikes:', ['Ice Bolt']), 'Cast when strikes: Ice Bolt');
  assert.equal(strikeLine('Cast when strikes:', ['Ice Bolt', 'Fire Storm']), 'Cast when strikes, in turn: Ice Bolt, Fire Storm');
  const lines = magicPowersLines({ enchantments: [cws(7), cws(7), cws(16)] });
  assert.equal(lines.filter((l) => l.startsWith('Cast when strikes')).length, 1);
  assert.match(lines[0], /^Cast when strikes, in turn: /);
});
