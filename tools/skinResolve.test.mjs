// Run: node --test tools/skinResolve.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { matchedSituation, resolveSkin } from '../src/characters/skinResolve.js';

const none = { beast: false, swim: false, ride: false, drawn: false, rest: false, inside: false, dungeon: false, town: false, night: false };
const sit = (/** @type {object} */ o) => ({ ...none, ...o });
const base = { rules: {}, defaultSkin: null, accountWorn: null, approved: new Set(['R', 'N', 'I', 'D', 'A', 'H', 'X']), hand: undefined };

test('beast always wins', () => {
  const args = { ...base, situation: sit({ beast: true, ride: true }), rules: { ride: 'R' } };
  assert.deepEqual(resolveSkin(args), { id: null, why: 'beast' });
  assert.deepEqual(resolveSkin({ ...args, hand: 'H' }), { id: null, why: 'beast' });
});

test('first matching set rule wins', () => {
  const rules = { night: 'N', ride: 'R' };
  assert.deepEqual(resolveSkin({ ...base, rules, situation: sit({ ride: true, town: true, night: true }) }), { id: 'R', why: 'ride' });
  assert.deepEqual(resolveSkin({ ...base, rules, situation: sit({ town: true, night: true }) }), { id: 'N', why: 'night' });
});

test('the spec example', () => {
  const rules = { ride: 'R', night: 'N', inside: 'I' };
  assert.deepEqual(resolveSkin({ ...base, rules, situation: sit({ ride: true, town: true, night: true }) }), { id: 'R', why: 'ride' });
  assert.deepEqual(resolveSkin({ ...base, rules, situation: sit({ town: true, night: true }) }), { id: 'N', why: 'night' });
  assert.deepEqual(resolveSkin({ ...base, rules, situation: sit({ inside: true }) }), { id: 'I', why: 'inside' });
});

test('falls through default, account, usual', () => {
  const situation = sit({ town: true });
  assert.deepEqual(resolveSkin({ ...base, situation, defaultSkin: 'D', accountWorn: 'A' }), { id: 'D', why: 'default' });
  assert.deepEqual(resolveSkin({ ...base, situation, accountWorn: 'A' }), { id: 'A', why: 'account' });
  assert.deepEqual(resolveSkin({ ...base, situation }), { id: null, why: 'usual' });
});

test('skips ids that are no longer approved', () => {
  const situation = sit({ ride: true });
  const approved = new Set(['D']);
  assert.deepEqual(resolveSkin({ ...base, situation, approved, rules: { ride: 'X' }, defaultSkin: 'D' }), { id: 'D', why: 'default' });
  assert.deepEqual(resolveSkin({ ...base, situation, approved, rules: { ride: 'X' }, defaultSkin: 'Y', accountWorn: 'Z' }), { id: null, why: 'usual' });
});

test('a hand pick overrides rules', () => {
  const args = { ...base, situation: sit({ ride: true }), rules: { ride: 'R' } };
  assert.deepEqual(resolveSkin({ ...args, hand: 'H' }), { id: 'H', why: 'hand' });
  assert.deepEqual(resolveSkin({ ...args, hand: null }), { id: null, why: 'hand' });
});

test('matchedSituation reports the first true key, set or not', () => {
  assert.equal(matchedSituation(sit({ town: true, night: true })), 'town');
  assert.equal(matchedSituation(sit({ beast: true, swim: true })), 'beast');
  assert.equal(matchedSituation(none), null);
});
