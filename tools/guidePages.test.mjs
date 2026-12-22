// The in-game reference (Tutorials): its pages match the game that is switched on.
import test from 'node:test';
import assert from 'node:assert/strict';

globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} };

const { TUTORIALS, ALL_TUTORIALS, TUTORIAL_GROUPS, TUTORIAL_TOUR } = await import('../src/ui/tutorialCatalogue.js');
const { CONTENT } = await import('../src/mods/contentOff.js');
const { RARITY_ORDER } = await import('../src/items/lootRarity.js');
const { CAMPS_MAX } = await import('../src/net/campLaw.js');
const { EF_WAVES } = await import('../src/net/engineFall/engineFallLaw.js');

const words = (p) => [p.title, ...p.body, ...(p.points ?? [])].join(' ');
const byId = (id) => ALL_TUTORIALS.find((p) => p.id === id);

test('every page has an id of its own, a known group, and words', () => {
  const groups = new Set(TUTORIAL_GROUPS.map((g) => g.id));
  const seen = new Set();
  for (const p of ALL_TUTORIALS) {
    assert.equal(seen.has(p.id), false, `${p.id} twice`);
    seen.add(p.id);
    assert.ok(groups.has(p.group), `${p.id}: group ${p.group}`);
    assert.ok(p.title && p.trigger && p.body.length, p.id);
    for (const line of [...p.body, ...(p.points ?? [])]) assert.equal(/[—!]/.test(line), false, `${p.id}: plain words, no dashes or shouting`);
  }
  for (const id of TUTORIAL_TOUR) assert.ok(TUTORIALS.some((p) => p.id === id), `the tour's ${id}`);
});

test('a page for content that is switched off is left out, and comes back with its switch', () => {
  for (const p of ALL_TUTORIALS) {
    if (!p.content) { assert.ok(TUTORIALS.includes(p), p.id); continue; }
    assert.ok(Object.hasOwn(CONTENT, p.content), `${p.id}: ${p.content} is not a content switch`);
    assert.equal(TUTORIALS.includes(p), CONTENT[p.content] === true, p.id);
  }
  for (const [id, key] of [['oblivion-gate', 'dagonBreaches'], ['abyss', 'abyssDungeons'], ['sky-ketch', 'skyKetch'], ['engine-fall', 'engineFall'], ['sea-serpent', 'seaSerpent'], ['elite-dungeons', 'eliteDungeons']]) {
    assert.equal(byId(id).content, key);
  }
});

test('the pages state what the rules say', () => {
  const loot = words(byId('loot')).toLowerCase();
  for (const tier of RARITY_ORDER) assert.ok(loot.includes(tier), `the loot page names ${tier}`);
  assert.ok(words(byId('camps')).includes(`up to ${CAMPS_MAX} camps`));
  assert.ok(words(byId('engine-fall')).includes(`${EF_WAVES} waves`));
  const themes = words(byId('interface'));
  for (const name of ['Classic', 'Enhanced Plus', 'GrimoireUI', 'Embertales Grimoire']) assert.ok(themes.includes(name), name);
});
