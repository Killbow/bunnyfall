// The moment keys players may set (src/quests/momentKeys.js) are exactly the keys the shipped quest files set.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { QUEST_FILES } from '../src/quests/index.js';
import { DECLARED_MOMENTS, momentDeclared } from '../src/quests/momentKeys.js';

/** Every `moment: [key, value?]` effect anywhere in a quest file. */
function momentKeysOf(node, out = new Set()) {
  if (Array.isArray(node)) for (const x of node) momentKeysOf(x, out);
  else if (node && typeof node === 'object') {
    if (Array.isArray(node.moment) && typeof node.moment[0] === 'string') out.add(node.moment[0]);
    for (const v of Object.values(node)) momentKeysOf(v, out);
  }
  return out;
}

test('every moment a quest file sets is declared, and every declared moment is set by a quest file', () => {
  const used = new Set();
  for (const f of QUEST_FILES) momentKeysOf(f, used);
  assert.ok(used.size >= 2, 'the walker finds the shipped moments');
  assert.deepEqual([...used].sort(), [...DECLARED_MOMENTS].sort(), 'update src/quests/momentKeys.js to match the quest files');
  assert.equal(momentDeclared('wayrest.ferry-closed'), true);
  assert.equal(momentDeclared('daggerfall.crown.heir'), false);
  assert.equal(momentDeclared(undefined), false);
});
