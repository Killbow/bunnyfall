// The main quest's opener repair (systems/quest/mainSpine.js openersOwed): it starts a missing _BRISIEN and Curse
// for games that never got them, but never while the character is still being made.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { openersOwed, SPINE_OPENER, SPINE_CURSE } from '../src/systems/quest/mainSpine.js';

const machine = (playerEntity) => ({
  quests: new Map(), questsToInvoke: [], storyStarted: new Set(), globalVars: new Map(),
  spine: { opened: false, ran: false, cursed: false },
  deps: playerEntity === undefined ? {} : { playerEntity },
});

test('nothing is owed while character creation is still open', () => {
  assert.deepEqual(openersOwed(machine({ chargenDone: undefined })), []);
  assert.deepEqual(openersOwed(machine({ chargenDone: false })), []);
});

test('a made character with no opener is owed both openers', () => {
  assert.deepEqual(openersOwed(machine({ chargenDone: true })), [SPINE_OPENER, SPINE_CURSE]);
});

test('a machine with no player (tools, tests) is not held back', () => {
  assert.deepEqual(openersOwed(machine(undefined)), [SPINE_OPENER, SPINE_CURSE]);
});

test('a held opener is not owed again', () => {
  const m = machine({ chargenDone: true });
  m.questsToInvoke.push({ questName: SPINE_OPENER }, { questName: SPINE_CURSE });
  assert.deepEqual(openersOwed(m), []);
});
