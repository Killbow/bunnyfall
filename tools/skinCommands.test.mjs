// Run: node --test tools/skinCommands.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseSkinCommand, pickSkinByName } from '../src/net/skinCommands.js';

const approved = [{ id: 'a1', name: 'Red Cloak' }, { id: 'a2', name: 'Red Cloak Mk2' }, { id: 'a3', name: 'Blue Hood' }, { id: 'a4', name: 'Blue Helm' }];

test('/skin parses to wear, off, auto and mine', () => {
  assert.deepEqual(parseSkinCommand('/skin Blue Hood'), { op: 'wear', name: 'Blue Hood' });
  assert.deepEqual(parseSkinCommand('/skin off'), { op: 'off' });
  assert.deepEqual(parseSkinCommand('/SKIN auto'), { op: 'auto' });
  assert.deepEqual(parseSkinCommand('/skin'), { op: 'mine' });
  assert.deepEqual(parseSkinCommand('/skin  '), { op: 'mine' });
});

test('/skin does not swallow other commands', () => {
  assert.equal(parseSkinCommand('/skins'), null);
  assert.deepEqual(parseSkinCommand('/hiddenskins'), { op: 'list', name: '' });
});

test('an exact name beats a longer prefix match, case-insensitively', () => {
  assert.deepEqual(pickSkinByName('red cloak', approved), { id: 'a1' });
});

test('a unique prefix picks, none and many report', () => {
  assert.deepEqual(pickSkinByName('blue ho', approved), { id: 'a3' });
  assert.deepEqual(pickSkinByName('green', approved), { error: 'none' });
  assert.deepEqual(pickSkinByName('blue', approved), { error: 'many' });
});
