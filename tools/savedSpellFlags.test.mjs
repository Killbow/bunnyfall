// Saved spell flags across a reload (sanitizeSavedSpell). An edited stock spell becomes `edited`.
// Vampire and werebeast spells carry a stock index, a tag, and a minimum cost, and stay custom.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sanitizeSavedSpell } from '../src/saves/save.js';
import { LYCANTHROPY_SPELL_TAG, VAMPIRE_SPELL_TAG } from '../src/afflictions/lycanthropy.js';

test('an edited stock spell loses custom for edited; a granted affliction spell keeps custom', () => {
  const edited = sanitizeSavedSpell({ index: 12, name: 'My Fireball', custom: true, effects: [] });
  assert.equal(edited.custom, undefined);
  assert.equal(edited.edited, true);
  const vampire = sanitizeSavedSpell({ index: 31, name: 'Vampire Spell', custom: true, tag: VAMPIRE_SPELL_TAG, minimumCastingCost: true, effects: [] });
  assert.equal(vampire.custom, true, 'still custom after a reload');
  assert.equal(vampire.edited, undefined);
  const were = sanitizeSavedSpell({ index: 40, name: 'Lycanthropy', custom: true, tag: LYCANTHROPY_SPELL_TAG, minimumCastingCost: true, effects: [] });
  assert.equal(were.custom, true);
  const made = sanitizeSavedSpell({ index: -1, name: 'Made', custom: true, effects: [] });
  assert.equal(made.custom, true, 'a player\'s own spell (no stock index) stays custom');
});
