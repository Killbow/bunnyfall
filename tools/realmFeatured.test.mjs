// The featured note on Notices of the Realm (src/ui/realmFeatured.js): which note is featured, when the board opens
// itself again for it, and that a broken note never breaks the board.
import test from 'node:test';
import assert from 'node:assert/strict';
import { registerFeaturedNotice, featuredNotice, featuredUnseen, markFeaturedSeen, featuredWords, _resetFeaturedForTests, FEATURED_SEEN_KEY } from '../src/ui/realmFeatured.js';

const mem = () => { const m = new Map(); return { get: (k) => m.get(k) ?? null, set: (k, v) => m.set(k, v), m }; };
const note = (id, extra = {}) => ({ id, heading: () => id, body: () => [`${id} body`], ...extra });

test('no note, nothing featured', () => {
  _resetFeaturedForTests();
  assert.equal(featuredNotice(), null);
  assert.equal(featuredUnseen(null, mem()), false);
});

test('the lowest order among the notes switched on is featured', () => {
  _resetFeaturedForTests();
  registerFeaturedNotice(note('b', { order: 5 }));
  registerFeaturedNotice(note('a', { order: 1, isOn: () => false }));
  registerFeaturedNotice(note('c', { order: 5 }));
  assert.equal(featuredNotice()?.id, 'b', 'a is off; b came before c at the same order');
  registerFeaturedNotice(note('d', { order: 0, content: 'no.such.switch' }));
  assert.equal(featuredNotice()?.id, 'b', 'a content switch that is not on hides the note');
  registerFeaturedNotice(note('e', { order: 0, content: 'quests.legend' }));
  assert.equal(featuredNotice()?.id, 'e');
});

test('registering the same id replaces it, and the returned function takes it away', () => {
  _resetFeaturedForTests();
  const off = registerFeaturedNotice(note('x'));
  registerFeaturedNotice(note('x', { heading: () => 'X2' }));
  assert.equal(featuredWords(featuredNotice()).heading, 'X2');
  off();
  assert.equal(featuredNotice()?.id, 'x', 'the replaced note is not the one taken away');
});

test('a device sees a note once, and again when a new note is featured', () => {
  _resetFeaturedForTests();
  const store = mem();
  registerFeaturedNotice(note('watch'));
  assert.equal(featuredUnseen(featuredNotice(), store), true);
  markFeaturedSeen(featuredNotice(), store);
  assert.equal(store.m.get(FEATURED_SEEN_KEY), 'watch');
  assert.equal(featuredUnseen(featuredNotice(), store), false);
  registerFeaturedNotice(note('hunt', { order: -1 }));
  assert.equal(featuredUnseen(featuredNotice(), store), true);
});

test('words: the line reads the board world, a throwing part is left out, an action can be off', () => {
  const w = featuredWords(note('n', { line: (world) => `outcome ${world.sentinel?.outcome}`, kicker: () => { throw new Error('x'); },
    action: { label: () => 'Go', onPress: () => 1, isOn: () => false } }), { sentinel: { outcome: 'stay' } });
  assert.equal(w.line, 'outcome stay');
  assert.equal(w.kicker, '');
  assert.equal(w.action, null);
  const w2 = featuredWords(note('m', { body: () => { throw new Error('y'); }, action: { label: () => 'Go', onPress: () => 1 } }));
  assert.deepEqual(w2.body, []);
  assert.equal(w2.action?.label, 'Go');
  assert.throws(() => registerFeaturedNotice({ id: 'bad' }));
});
