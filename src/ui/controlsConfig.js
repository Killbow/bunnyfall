import {
  ACTIONS, getBinding, addRemovedPrimaryAction, addRemovedSecondaryAction, resetDefaults,
  isCombo, getCombo, comboCode, actionLabel, actionLive, createBindings, serializeKeyBinds, loadKeyBinds,
  MOD_ACTIONS, ACTION_GROUPS, codeForAction, actionsAt, shareBinding, dropBinding, clearBinding, applyMmoBindings,
} from './inputActions.js';
import { shortcutBinding, MOD } from './dialogShortcuts.js';
import { localizedText, formatText, t } from './textManager.js';

export const INTERNAL_DUPE_COLOR = Object.freeze([1, 0, 0, 1]);
export const CROSS_DUPE_COLOR = Object.freeze([0, 0.58, 1, 1]);
export const SHARED_KEY_COLOR = Object.freeze([0.44, 0.81, 0.54, 1]);

export const MAX_BUTTON_TEXT = 10;
export const ELONGATED_TEXT = '...';

export function createUnsavedKeybinds(store) {
  const primary = new Map(), secondary = new Map();
  for (const a of ACTIONS) {
    primary.set(a, getBinding(store, a, true));
    secondary.set(a, getBinding(store, a, false));
  }
  return { primary, secondary, usingPrimary: true };
}

export const currentDict = (u) => (u.usingPrimary ? u.primary : u.secondary);

export function unsavedEdits(store, u) {
  const out = [];
  if (!u) return out;
  for (const a of ACTIONS) {
    for (const primary of [true, false]) {
      if (((primary ? u.primary : u.secondary).get(a) ?? null) !== (getBinding(store, a, primary) ?? null)) out.push({ action: a, primary });
    }
  }
  return out;
}

export function setUnsavedBinding(u, action, code) {
  currentDict(u).set(action, code);
}

// A combo and a bare bind of its modifier can stand together (Run on Left Shift, Inventory on Shift + K): in play a
// modifier held first gives its key to the combo (input.js codeDown). Daggerfall Unity calls that pair a duplicate.
export function getDuplicates(codes) {
  const recorded = new Set();
  const dupes = new Set();
  const modifiers = new Map();
  const list = [...codes];

  const isComboCode = list.map((c) => {
    if (c == null || !isCombo(c)) return false;
    const [mod] = getCombo(c);
    if (!modifiers.has(mod)) modifiers.set(mod, new Set());
    modifiers.get(mod).add(c);
    return true;
  });
  const sorted = [
    ...list.filter((_, i) => isComboCode[i]),
    ...list.filter((_, i) => !isComboCode[i]),
  ];

  for (const c of sorted) {
    if (c == null) continue;
    if (!recorded.has(c)) recorded.add(c);
    else dupes.add(c);
  }

  for (const c of sorted) {
    if (c == null || !isCombo(c)) continue;
    const [, key] = getCombo(c);
    const mods = modifiers.get(key);
    if (mods) { for (const m of mods) dupes.add(m); dupes.add(c); }
  }
  return dupes;
}

export const internalDuplicatesExist = (u) =>
  getDuplicates([...currentDict(u).values()]).size > 0;

export function checkDuplicates(u, { yield: yielded = [] } = {}) {
  if (yielded.length) yieldDuplicates(u, yielded);
  const internal = getDuplicates(distinct(currentDict(u).values()));
  const cross = getDuplicates(distinct([...u.primary.values(), ...u.secondary.values()]));
  return { internal, cross, shared: sharedStagedCodes(u), ok: internal.size === 0 && cross.size === 0 };
}
const distinct = (codes) => [...new Set([...codes].filter((c) => c != null))];

export function sharedStagedCodes(u) {
  const by = new Map();
  for (const dict of [u.primary, u.secondary]) {
    for (const [action, code] of dict) if (code != null) (by.get(code) ?? by.set(code, new Set()).get(code)).add(action);
  }
  return new Set([...by].filter(([, actions]) => actions.size > 1).map(([code]) => code));
}
export function keySharers(u, action, code) {
  if (code == null) return [];
  const out = [];
  for (const dict of [u.primary, u.secondary]) {
    for (const [a, c] of dict) if (c === code && a !== action && !out.includes(a)) out.push(a);
  }
  return out;
}

function yieldDuplicates(u, yielded) {
  const give = new Set(yielded);
  for (const dict of [u.primary, u.secondary]) {
    const kept = new Set();
    for (const [action, code] of dict) if (code != null && !give.has(action)) kept.add(code);
    for (const action of give) {
      const code = dict.get(action);
      if (code != null && [...kept].some((k) => k !== code && clashes(code, k))) dict.set(action, null);
    }
  }
}

export function applyUnsavedKeybinds(store, u) {
  const before = new Map();
  for (const primary of [true, false]) {
    for (const action of (primary ? u.primary : u.secondary).keys()) before.set(`${primary}:${action}`, getBinding(store, action, primary));
  }
  for (const primary of [true, false]) {
    const dict = primary ? u.primary : u.secondary;
    for (const [action, code] of dict) {
      const cur = before.get(`${primary}:${action}`);
      if (cur !== code) {
        if (primary && code == null) addRemovedPrimaryAction(store, action);
        if (!primary && code == null) addRemovedSecondaryAction(store, action);
        if (code == null) { clearBinding(store, action, primary); continue; }
        for (const p of [true, false]) {
          for (const holder of actionsAt(store, code, p)) {
            if (holder === action && p === primary) continue;
            if ((p ? u.primary : u.secondary).get(holder) !== code) dropBinding(store, code, holder, p);
          }
        }
        shareBinding(store, code, action, primary);
      }
    }
  }
}

export function resetUnsavedToDefaults(store, u) {
  resetDefaults(store);
  const fresh = createUnsavedKeybinds(store);
  u.primary = fresh.primary;
  u.secondary = fresh.secondary;
}

export function stagedDefaults(store) {
  const copy = createBindings();
  loadKeyBinds(copy, serializeKeyBinds(store));
  resetDefaults(copy);
  return createUnsavedKeybinds(copy);
}

export function stagedMmo(store) {
  const copy = createBindings();
  loadKeyBinds(copy, serializeKeyBinds(store));
  applyMmoBindings(copy);
  return createUnsavedKeybinds(copy);
}

const CLASSIC_NAMES = Object.freeze({
  AltLeft: 'LALT', AltRight: 'RALT',
  ControlLeft: 'LCTRL', ControlRight: 'RCTRL',
  ShiftLeft: 'LSHIFT', ShiftRight: 'RSHIFT',
  PageUp: 'PG UP', PageDown: 'PG DN',
  Insert: 'INS', Delete: 'DEL',
  Backspace: 'BCKSPC', CapsLock: 'CAPS',
  Backquote: '`', Minus: '-', Equal: '=',
  BracketLeft: '[', BracketRight: ']',
  Semicolon: ';', Quote: "'", Comma: ',', Period: '.', Slash: '/', Backslash: '\\',
});

const MOUSE_NAMES = Object.freeze({
  Mouse0: ['L CLICK', 'LEFT CLICK'],
  Mouse1: ['R CLICK', 'RIGHT CLICK'],
  Mouse2: ['M CLICK', 'MIDDLE CLICK'],
});

export function swingHint(code, mode, readyCode) {
  if (code == null) return t('controls.swingUnbound', 'Unbound. Nothing can swing your weapon.');
  const side = { Mouse0: 'left', Mouse1: 'right', Mouse2: 'middle' }[code];
  const btn = side ? `the ${side} mouse button` : buttonText(code, true);
  const how = mode === 1 ? `Press ${btn} to swing.`
    : mode === 2 ? `Press or hold ${btn} to swing.`
      : `Hold ${btn} and move the mouse to swing. The direction you move picks the attack. Holding it without moving does nothing.`;
  return readyCode == null ? how : `${how} Draw your weapon first with ${buttonText(readyCode, true)} (Ready Weapon).`;
}

const FLOAT_PARTNERS = Object.freeze({
  FloatUp: Object.freeze({ partner: 'Jump', name: 'Jump', verb: 'rises' }),
  FloatDown: Object.freeze({ partner: 'Crouch', name: 'Crouch', verb: 'sinks' }),
});
export function floatHint(action, dict) {
  const f = FLOAT_PARTNERS[action];
  const code = f ? dict?.get(f.partner) : null;
  if (code == null) return null;
  return `${f.name} (${buttonText(code, true)}) ${f.verb} too while you swim or levitate.`;
}

export function sharedFloatNote(action, holders, usingPrimary = true) {
  const f = FLOAT_PARTNERS[action];
  if (!f || !holders?.length || !holders.every((h) => h.action === f.partner)) return null;
  return `${f.name} already ${f.verb} while you swim or levitate, so this key already does both without ${SHARE_KEY_LABEL}. Answer No to keep it on ${f.name}${usingPrimary ? '' : ' (secondary)'}.`;
}

export function buttonText(code, full = false) {
  if (code == null) return 'NONE';
  if (isCombo(code)) {
    const [mod, key] = getCombo(code);
    return formatButtonText(`${buttonText(mod)} + ${buttonText(key)}`, full);
  }
  if (CLASSIC_NAMES[code]) return CLASSIC_NAMES[code];
  if (MOUSE_NAMES[code]) return MOUSE_NAMES[code][full ? 1 : 0];
  let t = code;
  const digit = /^Digit(\d)$/.exec(code);
  if (digit) t = `A${digit[1]}`;
  const pad = /^Numpad(\w+)$/.exec(code);
  if (pad) t = `KPAD${pad[1]}`;
  else if (/^Key([A-Z])$/.test(code)) t = code.slice(3);
  else if (/^Arrow(\w+)$/.test(code)) t = code.slice(5);
  return formatButtonText(t, full);
}

function formatButtonText(text, full) {
  if (text.length <= MAX_BUTTON_TEXT || full) {
    return text.replace(/([a-z])([A-Z])/g, '$1 $2').trim().toUpperCase();
  }
  return ELONGATED_TEXT;
}

const EVENT_MODIFIERS = Object.freeze([
  ['ctrlKey', 'ControlLeft', ['ControlLeft', 'ControlRight']],
  ['shiftKey', 'ShiftLeft', ['ShiftLeft', 'ShiftRight']],
  ['altKey', 'AltLeft', ['AltLeft', 'AltRight']],
]);
export function comboFromEvent(code, e) {
  if (!e) return null;
  for (const [flag, mod, own] of EVENT_MODIFIERS) {
    if (e[flag] && !own.includes(code)) return comboCode(mod, code);
  }
  return null;
}

// A combo is stored with the left modifier; in play either side holds it (input.js).
const COMBO_MODIFIER = Object.freeze(Object.fromEntries(EVENT_MODIFIERS.flatMap(([flag, left, sides]) => sides.map((s) => [s, { left, flag }]))));
export const isComboModifierKey = (code) => code != null && Object.hasOwn(COMBO_MODIFIER, code);

// Key capture for the bind screens. A modifier pressed alone waits: the next key or button while it is held binds the
// combo (Shift + K), and releasing it with nothing else pressed binds the modifier itself (Run on Left Shift).
export const createKeyCapture = () => ({ mod: null });
export const captureWaitingOn = (cap) => cap?.mod ?? null;

/** The code to bind for this press, or null while a modifier waits for the next key. */
export function captureDown(cap, code, e = null) {
  if (code == null) return null;
  if (isComboModifierKey(code)) {
    if (cap.mod == null) cap.mod = code;
    return null;
  }
  const mod = cap.mod;
  cap.mod = null;
  // A modifier released where the screen never saw it (the window lost focus) no longer counts.
  if (mod != null && (!e || e[COMBO_MODIFIER[mod].flag] !== false)) return comboCode(COMBO_MODIFIER[mod].left, code);
  return comboFromEvent(code, e) ?? code;
}

/** The modifier to bind when it is released with nothing pressed after it, else null. */
export function captureUp(cap, code) {
  if (cap.mod == null || code !== cap.mod) return null;
  cap.mod = null;
  return code;
}

export const captureWaitText = (cap) => `${buttonText(cap.mod, true)} + ...`;

export const splitCamel = (s) => s.replace(/([a-z])([A-Z])/g, '$1 $2').trim();

export function removeKeybindPromptRows(action, code) {
  const prompt = localizedText('removeKeybind', "Are you sure you want to remove the keybind for {0} ('{1}')?");
  const at = prompt.lastIndexOf(' ', prompt.indexOf('{0}') - 2);
  const rows = at > 0 ? [prompt.slice(0, at), prompt.slice(at + 1)] : [prompt];
  return rows.map((row) => formatText(row, splitCamel(action), buttonText(code, true)));
}

const clashes = (a, b) => a != null && b != null && getDuplicates([a, b]).size > 0;
export function bindingHolders(u, action, code) {
  if (code == null) return [];
  const out = [];
  for (const [a, c] of currentDict(u)) if (a !== action && clashes(code, c)) out.push({ action: a, primary: u.usingPrimary });
  const other = u.usingPrimary ? u.secondary : u.primary;
  for (const [a, c] of other) if (clashes(code, c)) out.push({ action: a, primary: !u.usingPrimary });
  return out;
}

export function replaceKeybindPromptRows(action, code, holders, usingPrimary = true) {
  const key = buttonText(code, true);
  if (holders.length === 1 && holders[0].action === action) {
    return [
      `${key} is already ${actionLabel(action)}'s ${holders[0].primary ? 'primary' : 'secondary'} key.`,
      `Make it the ${usingPrimary ? 'primary' : 'secondary'} key instead?`,
    ];
  }
  const who = holders.map((h) => `${actionLabel(h.action)}${h.primary ? '' : ' (secondary)'}`).join(' and ');
  return [
    `${key} is used by ${who}.`,
    `Give it to ${actionLabel(action)} instead?`,
  ];
}

export function stageReplace(u, action, code, holders) {
  for (const h of holders) (h.primary ? u.primary : u.secondary).set(h.action, null);
  currentDict(u).set(action, code);
}

export function canShareKey(u, action, code, holders) {
  return code != null && holders.length > 0
    && holders.every((h) => h.action !== action && (h.primary ? u.primary : u.secondary).get(h.action) === code);
}
export function stageShare(u, action, code) {
  currentDict(u).set(action, code);
}
export const SHARE_KEY_LABEL = 'Use for both';
export const SHARE_KEY_ROW = 'Or press B to use it for both.';
export function replacePromptRows(u, { action, code, holders }) {
  const rows = replaceKeybindPromptRows(action, code, holders, u.usingPrimary);
  return canShareKey(u, action, code, holders) ? [...rows, SHARE_KEY_ROW] : rows;
}

export const FIXED_KEY_ROWS = Object.freeze([
  Object.freeze({ button: 'LargeHUDToggle', label: 'Large HUD on or off' }),
  Object.freeze({ button: 'HUDToggle', label: 'Hide or show the HUD' }),
  Object.freeze({ button: 'ToggleRetroPP', label: 'Retro Mode\u2019s post-processing on or off' }),
]);
export const TRANSPORT_KEY_ROWS = Object.freeze([
  Object.freeze({ button: 'TransportFoot', label: 'Transport: go on foot' }),
  Object.freeze({ button: 'TransportHorse', label: 'Transport: ride your horse' }),
  Object.freeze({ button: 'TransportCart', label: 'Transport: drive your cart' }),
  Object.freeze({ button: 'TransportShip', label: 'Transport: sail your ship' }),
]);

export function shortcutKeyText(button) {
  const seq = shortcutBinding(button);
  if (!seq?.code) return buttonText(null);
  const mods = [];
  if (seq.modifiers & (MOD.Ctrl | MOD.LeftCtrl | MOD.RightCtrl)) mods.push('CTRL');
  if (seq.modifiers & (MOD.Alt | MOD.LeftAlt | MOD.RightAlt)) mods.push('ALT');
  if (seq.modifiers & (MOD.Shift | MOD.LeftShift | MOD.RightShift)) mods.push('SHIFT');
  return [...mods, buttonText(seq.code, true)].join(' + ');
}

export function fixedKeyRows(transport) {
  const opener = transport == null ? t('controls.transportUnbound', 'Transport (unbound)') : buttonText(transport, true);
  return [
    ...FIXED_KEY_ROWS.map((r) => ({ label: r.label, key: shortcutKeyText(r.button) })),
    ...TRANSPORT_KEY_ROWS.map((r) => ({ label: r.label, key: `${opener}, then ${shortcutKeyText(r.button)}` })),
  ];
}

export function modKeyRows(vendor, store) {
  const labels = new Map(ACTION_GROUPS.flatMap((g) => g.rows.map((r) => [r.action, r.label])));
  return (MOD_ACTIONS[vendor] ?? []).map(({ action }) => {
    const code = codeForAction(store, action);
    return { action, label: labels.get(action) ?? actionLabel(action), key: buttonText(code, true) };
  });
}

export function keybindCarryNotes(report, live = actionLive) {
  const out = [];
  const holderText = (h) => (h ? actionLabel(h) : t('controls.anotherKey', 'another key'));
  for (const l of report?.lost ?? []) {
    if (!live(l.action)) continue;
    out.push(`${actionLabel(l.action)} has no key: ${buttonText(l.code, true)} is ${holderText(l.holder)}'s. Set one in Controls.`);
  }
  for (const k of report?.kept ?? []) {
    if (!live(k.action)) continue;
    out.push(`${actionLabel(k.action)} stays on its new key: ${buttonText(k.code, true)} is ${holderText(k.holder)}'s. Change it in Controls.`);
  }
  return out;
}
