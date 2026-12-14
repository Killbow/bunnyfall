// Character names fit the online limit wherever they are typed (roadmap RP3, decision D4 in work/RP-PRESENCE.md).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { NAME_FULL_MAX, nameFits, nameRoomLeft, setNames, fittingName } from '../src/characters/names.js';
import { srand } from '../src/formats/dfRandom.js';
import { PLAYABLE_RACE_TEMPLATES } from '../src/characters/races.js';
import { NAME_MAX } from '../src/net/wire.js';
import { fullName, getNameBank, GENDERS } from '../src/characters/nameHelper.js';
import { ChargenFlow } from '../src/ui/chargen.js';

test('the whole-name limit is the online limit the account service enforces', () => {
  assert.equal(NAME_FULL_MAX, NAME_MAX);
});

test('a first and last name longer than the online limit is refused and nothing changes', () => {
  const entity = { name: 'Old Name', firstName: 'Old', lastName: 'Name' };
  assert.equal(nameFits('Alexandrine', 'Montgomery-Vale'), false);
  assert.equal(nameRoomLeft('Alexandrine', 'Montgomery-Vale'), -3);
  assert.equal(setNames(entity, 'Alexandrine', 'Montgomery-Vale'), false);
  assert.deepEqual(entity, { name: 'Old Name', firstName: 'Old', lastName: 'Name' });
  assert.equal(setNames(entity, 'Alexandrine', 'Montgomery'), true);
  assert.equal(entity.name, 'Alexandrine Montgomery');
  assert.equal(setNames(entity, 'Abcdefghijk', 'Lmnopqrstuvw'), true, '11 + space + 12 = 24 fits');
});

test('classic character creation takes no more letters than the limit', () => {
  const flow = new ChargenFlow();
  flow.state = 'name';
  for (let i = 0; i < 40; i++) flow.input('char:a');
  assert.equal(flow.name.length, NAME_FULL_MAX);
  flow.state = 'summary';
  flow.sumName = '';
  for (let i = 0; i < 40; i++) flow.input('char:b');
  assert.equal(flow.sumName.length, NAME_FULL_MAX);
});

test('a suggested name always fits, even when the High Elf banks draw 25 letters', () => {
  // Seed 8045 makes the female High Elf banks draw "Vallisephona Larethbinder", 25 letters.
  const bank = getNameBank('HighElf');
  srand(8045);
  assert.equal(fullName(bank, GENDERS.Female).length, 25);
  const flow = new ChargenFlow();
  flow.raceIndex = PLAYABLE_RACE_TEMPLATES.findIndex((r) => r.key === 'HighElf');
  flow.gender = 'female';
  srand(8045);
  assert.ok(flow.applyHit({ randomName: true }));
  assert.ok(flow.name.length > 0 && flow.name.length <= NAME_FULL_MAX, `"${flow.name}" is ${flow.name.length}`);
});

test('fittingName draws again, then keeps the first name alone', () => {
  const long = 'Vallisephona Larethbinder';
  const draws = [long, 'Ada Lin'];
  assert.equal(fittingName(() => draws.shift() ?? ''), 'Ada Lin');
  assert.equal(fittingName(() => long, 3), 'Vallisephona');
});
