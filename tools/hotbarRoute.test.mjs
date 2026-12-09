import assert from 'node:assert/strict';
import test from 'node:test';
import { setPref } from '../src/ui/uiPrefs.js';
import { bindings } from '../src/ui/input.js';
import { setBinding, clearBinding, getBinding, HOTBAR_SLOT_ACTIONS } from '../src/ui/inputActions.js';
import { modifierSet, hotbarRoute, slotSetsHeld } from '../src/ui/hotbarRoute.js';
import {
  hotbarPreset, switchHotbarPreset, setHotbarSlot, hotbarViewInSet, hotbarPressInSet, HOTBAR_PRESETS,
} from '../src/items/quickslots.js';

const key = (code, flags = {}) => ({ code, shiftKey: false, ctrlKey: false, altKey: false, ...flags });
const SHIFT = { shiftKey: true }, CTRL = { ctrlKey: true }, ALT = { altKey: true };

// A press in the set the bar shows for slot i, under these modifiers, as the key handler routes it.
function pressRoute(code, mods, opts) { return hotbarRoute(key(code, mods), opts); }

test('with the option off, a modifier routes nowhere and the bar keeps its own set', () => {
  setPref('hotbarModifiers', false);
  assert.equal(modifierSet(key('Digit1', ALT)), -1);
  assert.ok(slotSetsHeld(ALT, { preset: 0 }).every((s) => s.set === 0));
});

test('Shift, Ctrl, and Alt send a slot key to sets II, III, and IV; two modifiers send nothing', () => {
  setPref('hotbarModifiers', true);
  assert.deepEqual(pressRoute('Digit6', SHIFT, { preset: 0 }), { kind: 'slot', slot: 5, set: 1 });
  assert.deepEqual(pressRoute('Digit6', CTRL, { preset: 0 }), { kind: 'slot', slot: 5, set: 2 });
  assert.deepEqual(pressRoute('Digit6', ALT, { preset: 0 }), { kind: 'slot', slot: 5, set: 3 });
  assert.equal(modifierSet(key('Digit6', { shiftKey: true, altKey: true })), -1);
  assert.equal(HOTBAR_PRESETS, 4, 'sets I to IV: Alt reaches IV, the last');
});

test('the set the bar shows under each modifier is the set a press of each slot uses', () => {
  setPref('hotbarModifiers', true);
  for (const mods of [{}, SHIFT, CTRL, ALT, { shiftKey: true, ctrlKey: true }]) {
    for (const preset of [0, 2]) {
      const shown = slotSetsHeld(mods, { preset, size: 10 });
      for (let i = 0; i < 10; i++) {
        const code = getBinding(bindings(), HOTBAR_SLOT_ACTIONS[i], true);
        const r = pressRoute(code, mods, { preset, size: 10 });
        if (r?.kind === 'slot' && r.slot === i) assert.equal(shown[i].set, r.set, `slot ${i + 1} under ${JSON.stringify(mods)} from set ${preset + 1}`);
        else assert.equal(shown[i].reached, false, `slot ${i + 1} is marked unreached when its key goes elsewhere`);
      }
    }
  }
});

test('a remapped slot key follows its new key; a slot bound only to a Shift combo stays in the bar\'s own set', () => {
  setPref('hotbarModifiers', true);
  const b = bindings();
  const was5 = getBinding(b, 'Hotbar5', true), was6 = getBinding(b, 'Hotbar6', true);
  try {
    clearBinding(b, 'Hotbar5', true);
    setBinding(b, 'KeyZ', 'Hotbar5', true);
    assert.deepEqual(pressRoute('KeyZ', ALT, { preset: 0 }), { kind: 'slot', slot: 4, set: 3 });
    assert.equal(slotSetsHeld(ALT, { preset: 0 })[4].set, 3);
    // Hotbar6 on Shift + Q only: Shift + Q is that combo, so it presses the bar's own set, and the bar shows it so.
    clearBinding(b, 'Hotbar6', true);
    setBinding(b, 'ShiftLeft+KeyQ', 'Hotbar6', true);
    assert.deepEqual(pressRoute('KeyQ', SHIFT, { preset: 0 }), { kind: 'slot', slot: 5, set: 0 });
    const shown = slotSetsHeld(SHIFT, { preset: 0 });
    assert.equal(shown[5].set, 0, 'the bar shows set I there, which is what Shift + Q presses');
    assert.equal(shown[5].reached, true);
    // Ctrl + Q is not a hotbar key at all.
    assert.equal(slotSetsHeld(CTRL, { preset: 0 })[5].reached, false);
  } finally {
    clearBinding(b, 'Hotbar5', true); if (was5) setBinding(b, was5, 'Hotbar5', true);
    clearBinding(b, 'Hotbar6', true); if (was6) setBinding(b, was6, 'Hotbar6', true);
  }
});

test('a slot key combo bound to another action is that action\'s, and the bar marks the slot unreached', () => {
  setPref('hotbarModifiers', true);
  const b = bindings();
  const code = getBinding(b, 'Hotbar7', true);
  try {
    setBinding(b, `ShiftLeft+${code}`, 'HotbarPreset', true);
    assert.deepEqual(pressRoute(code, SHIFT, { preset: 0 }), { kind: 'preset' });
    assert.equal(slotSetsHeld(SHIFT, { preset: 0 })[6].reached, false);
  } finally { clearBinding(b, 'HotbarPreset', true); setBinding(b, 'Minus', 'HotbarPreset', true); }
});

test('the bar shows the held set\'s own entries, and a press in it uses the same entry', () => {
  while (hotbarPreset() !== 0) switchHotbarPreset();
  const entry = (name) => ({ type: 'spell', index: name.length, name });
  setHotbarSlot(0, entry('Flare'));
  switchHotbarPreset(3);
  setHotbarSlot(0, entry('Heal Self'));
  switchHotbarPreset(0);
  const entity = { items: [], spellbook: [], spells: [] };
  assert.equal(hotbarViewInSet(3, entity)[0].name, 'Heal Self');
  assert.equal(hotbarViewInSet(0, entity)[0].name, 'Flare', 'the own set reads as itself');
  hotbarPressInSet(3, 0, { entity, doors: {}, say: () => {} });
  assert.equal(hotbarViewInSet(0, entity)[0].name, 'Flare', 'the bar gets its own entry back after the view and the press');
});
