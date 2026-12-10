// Saved spell flags across a reload (sanitizeSavedSpell). A renamed stock spell from an older save becomes `edited`.
// A classic import and the vampire and werebeast spells share a stock index and stay custom.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sanitizeSavedSpell, snapshotPlayer, restorePlayer } from '../src/saves/save.js';
import { classicSpellsFromContainer } from '../src/saves/classicSave.js';
import { LYCANTHROPY_SPELL_TAG, VAMPIRE_SPELL_TAG } from '../src/afflictions/lycanthropy.js';

const effect = (mag) => ({ type: 4, subType: 0, durationBase: 0, durationMod: 0, durationPerLevel: 1, chanceBase: 0, chanceMod: 0,
  chancePerLevel: 1, magnitudeBaseLow: mag, magnitudeBaseHigh: mag + 10, magnitudeLevelBase: 1, magnitudeLevelHigh: 1, magnitudePerLevel: 1 });
const fireball = { name: 'Fireball', index: 17, element: 0, rangeType: 4, icon: 1, effects: [effect(5)] };
const stock = new Map([[17, fireball]]);
const player = (spells) => ({
  isPlayer: true, name: 'Tester', characterId: 'char_test_01', level: 10, goldPieces: 0, magicka: 100, maxMagicka: 100,
  health: 100, maxHealth: 100, stats: { strength: 50, intelligence: 50, willpower: 50, agility: 50, endurance: 50, personality: 50, speed: 50, luck: 50 },
  skills: Array(35).fill(50), skillUses: Array(35).fill(0), career: {}, items: [], wagonItems: [], bagItems: [], furnishings: [],
  otherItems: [], activeEffects: [], spells,
});
const reload = (spells) => {
  const loaded = player([]);
  restorePlayer(loaded, snapshotPlayer(player(spells), { classicMinutes: 100 }), stock);
  return loaded.spells;
};

test('a renamed stock spell from an older save becomes edited; affliction spells stay custom', () => {
  const renamed = sanitizeSavedSpell({ ...fireball, name: 'My Fireball', custom: true, effects: [effect(5)] }, stock);
  assert.equal(renamed.custom, undefined);
  assert.equal(renamed.edited, true);
  const vampire = sanitizeSavedSpell({ ...fireball, custom: true, tag: VAMPIRE_SPELL_TAG, minimumCastingCost: true }, stock);
  assert.equal(vampire.custom, true);
  const were = sanitizeSavedSpell({ ...fireball, custom: true, tag: LYCANTHROPY_SPELL_TAG, minimumCastingCost: true }, stock);
  assert.equal(were.custom, true);
  assert.equal(sanitizeSavedSpell({ index: -1, name: 'Made', custom: true, effects: [] }, stock).custom, true);
  assert.equal(sanitizeSavedSpell({ ...fireball, name: 'My Fireball', custom: true }).custom, true, 'without the stock table it stays custom');
});

test('a classic-imported custom spell with a stock index keeps custom through sanitize and two save and load round trips', () => {
  const rec = { name: 'Inferno', index: 17, element: 0, rangeType: 4, icon: 3, effects: [effect(40)] };
  const book = { children: [{ children: [{ parsedData: rec }] }] };
  const [imported] = classicSpellsFromContainer(book, stock);
  assert.equal(imported.custom, true);
  assert.deepEqual(sanitizeSavedSpell(imported, stock), imported);
  const once = reload([imported]);
  assert.deepEqual(once[0], imported);
  const twice = reload(once);
  assert.deepEqual(twice[0], imported, 'unchanged: name, effects, and the custom mark that keeps it an object on export');
});
