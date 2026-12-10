import { test } from 'node:test';
import assert from 'node:assert/strict';
import { strikeCastLevel, stampSpellLevel, attunedPass, itemSpellLevel, strikeLevelNote, STRIKE_LEVEL_MAX, ATTUNED_PER_MILLE } from '../src/items/strikeLevel.js';
import { CAST_LEVEL_MAX } from '../src/net/wire.js';
import { doItemEnchantmentPayloads, PAYLOAD } from '../src/magic/enchantments.js';
import { magicPowersLines } from '../src/items/itemPowers.js';
import { ITEM_FIELDS } from '../src/items/itemFields.js';
import { ENCHANTMENT_TYPES as T } from '../src/formats/magicDef.js';

const cws = (param) => ({ type: T.CastWhenStrikes, param });
const blade = (extra = {}) => ({ group: 'Weapons', rarity: 'rare', enchantments: [cws(7)], ...extra });

test('the cap fits under the wire clamp', () => {
  assert.ok(STRIKE_LEVEL_MAX <= CAST_LEVEL_MAX, `${STRIKE_LEVEL_MAX} > ${CAST_LEVEL_MAX}`);
  assert.equal(STRIKE_LEVEL_MAX, 30);
  assert.deepEqual(ITEM_FIELDS.spellLevel, { kind: 'int', min: 1, max: STRIKE_LEVEL_MAX });
});

test('the cast level is the lower of the item level and the wielder level', () => {
  assert.equal(strikeCastLevel(blade({ spellLevel: 20 }), { level: 5 }), 5);
  assert.equal(strikeCastLevel(blade({ spellLevel: 20 }), { level: 28 }), 20);
});

test('an item minted before spell levels reads as 30, so it casts as before up to level 30', () => {
  assert.equal(itemSpellLevel(blade()), 30);
  for (const level of [1, 12, 30]) assert.equal(strikeCastLevel(blade(), { level }), level);
  assert.equal(strikeCastLevel(blade(), { level: 45 }), 30);
});

test('mentor mode lowers the wielder level', () => {
  assert.equal(strikeCastLevel(blade({ spellLevel: 25 }), { level: 25, _partyLevel: 8 }), 8);
});

test('Attuned lifts the item cap but not the clamp', () => {
  assert.equal(strikeCastLevel(blade({ spellLevel: 5, attuned: true }), { level: 22 }), 22);
  assert.equal(strikeCastLevel(blade({ spellLevel: 5, attuned: true }), { level: 60 }), 30);
});

test('stamping sets a level only on a fresh strike piece', () => {
  const a = blade();
  assert.equal(stampSpellLevel(a, 14.7), true);
  assert.equal(a.spellLevel, 14);
  assert.equal(stampSpellLevel(a, 30), false, 'an existing level stays');
  assert.equal(a.spellLevel, 14);
  const plain = { group: 'Weapons', enchantments: [{ type: T.CastWhenUsed, param: 7 }] };
  assert.equal(stampSpellLevel(plain, 10), false);
  assert.equal(plain.spellLevel, undefined);
  const big = blade();
  stampSpellLevel(big, 99);
  assert.equal(big.spellLevel, 30);
  assert.equal(stampSpellLevel(blade(), null), false, 'no level known, no stamp');
});

test('the Attuned pass draws once per rare strike weapon only', () => {
  let draws = 0;
  const rolls = () => { draws++; return 0; };
  const pieces = [blade(), blade({ rarity: 'magic' }), { group: 'Armor', rarity: 'rare', enchantments: [cws(7)] }, { group: 'Weapons', rarity: 'rare', enchantments: [] }];
  assert.equal(attunedPass(pieces, rolls), 1);
  assert.equal(draws, 1);
  assert.equal(pieces[0].attuned, true);
  const miss = [blade()];
  attunedPass(miss, () => ATTUNED_PER_MILLE / 1000);
  assert.equal(miss[0].attuned, undefined);
});

test('the strike spell is cast at the item level', () => {
  const item = blade({ spellLevel: 12, currentCondition: 100, maxCondition: 100 });
  const levels = [];
  const ctx = { spellsByIndex: () => new Map([[7, { index: 7 }]]), applySpellToTarget: (_r, _e, _t, level) => levels.push(level), say() {} };
  doItemEnchantmentPayloads(PAYLOAD.Strikes, item, { entity: { isPlayer: true, level: 25, items: [item] }, target: { id: 'a' }, damage: 4, ctx, nowMinutes: 0 });
  assert.deepEqual(levels, [12]);
});

test('the tooltip shows the level, or the wielder for an Attuned piece', () => {
  assert.equal(strikeLevelNote(blade()), '');
  assert.equal(strikeLevelNote(blade({ spellLevel: 20 })), ' (level 20)');
  assert.equal(strikeLevelNote(blade({ spellLevel: 20, attuned: true })), ' (your level)');
  const lines = magicPowersLines(blade({ spellLevel: 20 }));
  assert.match(lines[0], /\(level 20\)$/);
});
