// Where a key press on the hotbar goes, read once for both the key handler and the bar's picture, so the set the bar
// shows while Shift, Ctrl, or Alt is held is the set a press uses (remapped and combo-bound slot keys included).
import { getPref } from './uiPrefs.js';
import { eventActions, bindings } from './input.js';
import { HOTBAR_SLOT_ACTIONS, LEFT_SKILL_ACTIONS, dictEntries, getCombo } from './inputActions.js';

export const MODIFIER_FLAGS = Object.freeze(['shiftKey', 'ctrlKey', 'altKey']);
const FLAG_OF_MODIFIER = Object.freeze({
  ShiftLeft: 'shiftKey', ShiftRight: 'shiftKey', ControlLeft: 'ctrlKey', ControlRight: 'ctrlKey', AltLeft: 'altKey', AltRight: 'altKey',
});

// The set a single held modifier sends a hotbar key to (Shift II, Ctrl III, Alt IV), or -1.
export function modifierSet(e) {
  if (getPref('hotbarModifiers') !== true) return -1;
  const held = MODIFIER_FLAGS.map((f) => !!e?.[f]);
  if (held.filter(Boolean).length !== 1) return -1;
  return held.indexOf(true) + 1;
}

export const slotOfActions = (acts) => acts.map((a) => HOTBAR_SLOT_ACTIONS.indexOf(a)).find((i) => i >= 0) ?? -1;

// A key press, in the order the hotbar's key handler reads it: the left-hand bank (when shown), the next-set key, a
// slot in the held modifier's set, then a slot in the bar's own set. null when the hotbar does not take the key.
export function hotbarRoute(e, { leftShown = false, preset = 0, size = HOTBAR_SLOT_ACTIONS.length } = {}) {
  const actions = eventActions(e);
  const left = LEFT_SKILL_ACTIONS.findIndex((a) => actions.includes(a));
  if (left >= 0 && leftShown) return { kind: 'left', left };
  if (actions.includes('HotbarPreset')) return { kind: 'preset' };
  const k = modifierSet(e);
  if (k >= 0) {
    const j = slotOfActions(eventActions({ code: e.code }));
    if (j >= 0 && j < size) return { kind: 'slot', slot: j, set: k };
  }
  const i = slotOfActions(actions);
  if (i < 0 || i >= size) return null;
  return { kind: 'slot', slot: i, set: preset };
}

// The keyboard keys bound to slot i (either set of bindings), each as the press that sends it: a combo binding is
// its key with its modifier held.
function slotPresses(store, i) {
  const action = HOTBAR_SLOT_ACTIONS[i];
  const out = [];
  for (const primary of [true, false]) {
    for (const [code, a] of dictEntries(store, primary)) {
      if (a !== action || /^Mouse|^Joystick/.test(code)) continue;
      const c = getCombo(code);
      if (!c) { out.push({ code, need: null }); continue; }
      const flag = FLAG_OF_MODIFIER[c[0]];
      if (flag) out.push({ code: c[1], need: flag });
    }
  }
  return out;
}

// For each slot, the set its own key reaches while these modifiers are held: the bar shows that set's entry there.
// A slot whose keys do not reach it under these modifiers keeps the bar's own set, and is marked unreached.
export function slotSetsHeld(mods, { leftShown = false, preset = 0, size = HOTBAR_SLOT_ACTIONS.length, store = bindings() } = {}) {
  const held = {};
  for (const f of MODIFIER_FLAGS) held[f] = !!mods?.[f];
  const out = [];
  for (let i = 0; i < size; i++) {
    let reach = null;
    for (const p of slotPresses(store, i)) {
      if (p.need && !held[p.need]) continue;
      const r = hotbarRoute({ code: p.code, ...held }, { leftShown, preset, size });
      if (r?.kind === 'slot' && r.slot === i) { reach = r.set; break; }
    }
    out.push({ set: reach ?? preset, reached: reach != null });
  }
  return out;
}

// The modifiers a keyboard or pointer event says are held now. A modifier key's own keyup already reads it as let go.
export function heldModifiers(e) {
  const out = {};
  for (const f of MODIFIER_FLAGS) out[f] = !!e?.[f];
  return out;
}
