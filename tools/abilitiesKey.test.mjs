// UX-06: an Abilities action opens the Spellbook on its Abilities page; the Spellbook remembers the last page for the
// session; a character with no spells starts on Abilities; a mage still lands on Spells.
import test from 'node:test';
import assert from 'node:assert/strict';
import { routeAction } from '../src/ui/input.js';
import { ACTIONS } from '../src/ui/inputActions.js';
import { openingSpellbookPage, noteSpellbookPage, requestSpellbookPage, clearSpellbookRequest, _resetSpellbookPage } from '../src/ui/spellbookPage.js';

test('the Abilities action asks for the Abilities page and opens the book', () => {
  _resetSpellbookPage();
  assert.ok(ACTIONS.includes('Abilities'));
  let opened = 0;
  assert.equal(routeAction('Abilities', { toggleSpellbook: () => { opened++; } }), true);
  assert.equal(opened, 1);
  assert.equal(openingSpellbookPage({ hasSpells: true }), 'abilities');
  assert.equal(openingSpellbookPage({ hasSpells: true }), 'spells', 'the request is spent once');
});

test('the Spellbook key still opens on Spells for a mage, and on Abilities with no spells', () => {
  _resetSpellbookPage();
  let opened = 0;
  routeAction('CastSpell', { toggleSpellbook: () => { opened++; } });
  assert.equal(opened, 1);
  assert.equal(openingSpellbookPage({ hasSpells: true }), 'spells');
  assert.equal(openingSpellbookPage({ hasSpells: false }), 'abilities');
});

test('the last page is remembered for the session; abilities off means Spells', () => {
  _resetSpellbookPage();
  noteSpellbookPage('abilities');
  assert.equal(openingSpellbookPage({ hasSpells: true }), 'abilities');
  noteSpellbookPage('spells');
  assert.equal(openingSpellbookPage({ hasSpells: false }), 'spells', 'a page chosen by hand wins over the default');
  requestSpellbookPage('abilities');
  assert.equal(openingSpellbookPage({ abilities: false }), 'spells');
  requestSpellbookPage('abilities');
  clearSpellbookRequest();
  assert.equal(openingSpellbookPage({ hasSpells: true }), 'spells', 'closing the book drops a request it did not use');
});

test('the enhanced Spellbook reads and notes the page', async () => {
  const { readFileSync } = await import('node:fs');
  const src = readFileSync(new URL('../src/ui/enhancedSpellbook.js', import.meta.url), 'utf8');
  assert.match(src, /abilityPage = openingSpellbookPage\(/);
  assert.match(src, /noteSpellbookPage\(active \? 'abilities' : 'spells'\)/);
});

test('the Abilities action has a default key no other default holds, and a player\'s own key stays theirs', async () => {
  const { DEFAULT_BINDINGS, createBindings, resetDefaults, setBinding, getBinding, actionForCode } = await import('../src/ui/inputActions.js');
  const held = DEFAULT_BINDINGS.filter(([code]) => code === 'Numpad2');
  assert.deepEqual(held.map(([, a]) => a), ['Abilities']);
  const fresh = createBindings();
  resetDefaults(fresh);
  assert.equal(getBinding(fresh, 'Abilities', true), 'Numpad2');
  // A saved file from before the key: the load's autofill gives it, unless the player put Numpad2 to other use.
  const old = createBindings();
  resetDefaults(old, true);
  assert.equal(actionForCode(old, 'Numpad2'), 'Abilities');
  const mine = createBindings();
  setBinding(mine, 'Numpad2', 'Jump', true);
  resetDefaults(mine, true);
  assert.equal(actionForCode(mine, 'Numpad2'), 'Jump');
  assert.equal(getBinding(mine, 'Abilities', true), null);
});
