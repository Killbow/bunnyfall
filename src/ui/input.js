import {
  loadOrCreateBindings, actionLive,
  getCombo, comboCode, comboModifiers, modifierHeldFirstDict,
  actionsForCode,
} from './inputActions.js';
import { hudShortcutKey, retroToggleKey } from './hudShortcuts.js';
import { hotbarInForce } from './hotbarStyle.js';
import { statusReadoutTakesAction, setStatusBindings } from './statusReadout.js';
import { printScreen } from './screenshot.js';
import { getInt, getFloat } from '../platform/settings.js';
import { requestSpellbookPage } from './spellbookPage.js';

let _bindings = null;
export function bindings() {
  if (_bindings) return _bindings;
  _bindings = loadOrCreateBindings();
  setStatusBindings(_bindings);
  saySwingChain();
  deliverCarried();
  return _bindings;
}

let _carriedSink = null;
function deliverCarried() {
  const r = _bindings?.carried;
  if (!r || !_carriedSink) return;
  _bindings.carried = null;
  _carriedSink(r);
}
export function setKeybindNoticeSink(fn) { _carriedSink = fn; deliverCarried(); }
export function setBindings(b) { _bindings = b; setStatusBindings(b); }

let _hostInput = null;
/** @param {any} hooks */
export function noteHostInput(hooks) { if (hooks && typeof hooks === 'object') _hostInput = hooks; }
export function hostPaused() {
  const paused = _hostInput?.paused;
  if (typeof paused !== 'function') return null;
  try { return !!paused(); } catch { return null; }
}

export function swingChainState({ width = globalThis.innerWidth ?? 0, height = globalThis.innerHeight ?? 0 } = {}) {
  const b = _bindings ?? bindings();
  const codes = [];
  for (const dict of [b.primary, b.secondary]) for (const [code, a] of dict) if (a === 'SwingWeapon') codes.push(code);
  const button = swingButton();
  const mode = swingMode();
  const threshold = getFloat('Controls', 'WeaponAttackThreshold', 0.001, 1.0);
  return {
    codes,
    button,
    reachable: codes.some((c) => !c.startsWith('Joystick')),
    mode,
    modeName: ['Vanilla', 'Click', 'Hold'][mode] ?? String(mode),
    threshold,
    travelPx: Math.round(threshold * Math.max(width, height)),
  };
}
export function swingMode() { return getInt('Controls', 'WeaponSwingMode', 0, 2); }
let _said = false;
export function _resetSwingSay() { _said = false; }
export function saySwingChain() {
  if (_said || typeof console === 'undefined') return;
  _said = true;
  try {
    const s = swingChainState();
    const broken = s.mode !== 0 || s.button < 0 || !s.reachable;
    (broken ? console.warn : console.log)(
      `[swing] SwingWeapon=${s.codes.join('+') || 'NOTHING'} button=${s.button} reachable=${s.reachable} `
      + `mode=${s.modeName}(${s.mode}) threshold=${s.threshold} (~${s.travelPx}px of drag)`
      + (s.mode !== 0 ? ' - only Vanilla tracks a drag' : '')
      + (s.button < 0 ? ' - no mouse button holds the swing; the drag cannot start' : ''));
  } catch { }
}

// Combos are stored with the left modifier (controlsConfig.js); the right one holds them too.
const MODIFIER_TWIN = Object.freeze({
  ShiftLeft: 'ShiftRight', ShiftRight: 'ShiftLeft',
  ControlLeft: 'ControlRight', ControlRight: 'ControlLeft',
  AltLeft: 'AltRight', AltRight: 'AltLeft',
});
const modDown = (keys, mod) => keys.has(mod) || (MODIFIER_TWIN[mod] != null && keys.has(MODIFIER_TWIN[mod]));

function heldModifier(store, keys) {
  let hm = null;
  for (const m of comboModifiers(store)) if (modDown(keys, m)) hm = m;
  return hm;
}

// Daggerfall Unity means "a combo with this key is bound" here but reads a table of actions bound in both the primary
// and the secondary set, so its Shift + Space never held Jump back. The port reads the bindings themselves.
const comboBound = (store, mod, k) => {
  const cc = comboCode(mod, k);
  return cc != null && (store.primary.has(cc) || store.secondary.has(cc));
};

function modifierOnlyHeld(store, keys, mod) {
  const mods = comboModifiers(store);
  for (const k of keys) {
    if (k === mod || k === MODIFIER_TWIN[mod]) continue;
    if (comboBound(store, mod, k) || mods.has(k) || mods.has(MODIFIER_TWIN[k])) return false;
  }
  return true;
}

function pollModifier(store, keys, mod) {
  const dict = modifierHeldFirstDict(store);
  if (modDown(keys, mod)) {
    if (modifierOnlyHeld(store, keys, mod)) dict.set(mod, true);
  } else {
    dict.set(mod, false);
  }
  return dict.get(mod) === true;
}

const modifierHeldFirst = (store, mod) => modifierHeldFirstDict(store).get(mod) === true;

function pollLatch(store, keys) {
  for (const m of comboModifiers(store)) pollModifier(store, keys, m);
}

function codeDown(store, keys, code, ring = keys) {
  const c = getCombo(code);
  if (c) {
    const [mod, key] = c;
    if (!pollModifier(store, keys, mod)) return false;
    return ring.has(key);
  }
  if (!ring.has(code)) return false;
  const hm = heldModifier(store, keys);
  if (hm != null && modifierHeldFirst(store, hm) && comboBound(store, hm, code)) return false;
  return true;
}

export function eventAction(e) {
  return eventActions(e)[0] ?? null;
}
export function eventActions(e) {
  if (!e?.code) return [];
  const b = bindings();
  for (const [flag, mod] of [['shiftKey', 'ShiftLeft'], ['ctrlKey', 'ControlLeft'], ['altKey', 'AltLeft']]) {
    if (!e[flag] || e.code === mod) continue;
    const as = actionsForCode(b, comboCode(mod, e.code));
    if (as.length) return as.filter(actionLive);
  }
  return actionsForCode(b, e.code).filter(actionLive);
}
export const eventMeans = (e, action) => eventActions(e).includes(action);

export function actionOf(e, keys = null) {
  return actionsOf(e, keys)[0] ?? null;
}
export function actionsOf(e, keys = null) {
  const b = bindings();
  if (keys) {
    const down = keys.has(e.code) ? keys : new Set([...keys, e.code]);
    pollLatch(b, down);
    for (const m of comboModifiers(b)) {
      if (!modDown(keys, m)) continue;
      const cc = comboCode(m, e.code);
      const as = actionsForCode(b, cc);
      if (as.length && codeDown(b, down, cc)) return as.filter(actionLive);
    }
    if (!codeDown(b, down, e.code)) return [];
  }
  return actionsForCode(b, e.code).filter(actionLive);
}

export function held(keys, action) {
  if (!actionLive(action)) return false;
  const b = bindings();
  pollLatch(b, keys);
  return actionDown(b, keys, action);
}

function actionDown(b, keys, action, ring) {
  const codes = actionCodes(b, action);
  for (let i = 0; i < codes.length; i++) if (codeDown(b, keys, codes[i], ring)) return true;
  return false;
}
function actionCodes(b, action) {
  const rev = b.rev ?? 0;
  if (b._codesRev !== rev || !b._codes) { b._codes = new Map(); b._codesRev = rev; }
  let codes = b._codes.get(action);
  if (codes) return codes;
  codes = [];
  for (const [code, a] of b.primary) if (a === action) codes.push(code);
  if (b.sharedPrimary?.size) for (const [code, list] of b.sharedPrimary) if (list.includes(action)) codes.push(code);
  for (const [code, a] of b.secondary) if (a === action) codes.push(code);
  if (b.sharedSecondary?.size) for (const [code, list] of b.sharedSecondary) if (list.includes(action)) codes.push(code);
  b._codes.set(action, codes);
  return codes;
}

export function keyEdges() { return { down: new Set(), up: new Set(), downFrame: new Set(), upFrame: new Set(), own: new Set() }; }
export function noteKeyDown(edges, code, repeat = false) { if (edges && !repeat) { edges.down.add(code); edges.own?.add(code); } }
export function noteKeyUp(edges, code) { if (!edges) return; if (edges.own && !edges.own.delete(code)) return; edges.up.add(code); }
export function beginInputFrame(edges) {
  if (!edges) return;
  const d = edges.downFrame; const u = edges.upFrame;
  edges.downFrame = edges.down; edges.upFrame = edges.up;
  d.clear(); u.clear();
  edges.down = d; edges.up = u;
}
function edgeAction(ring, keys, action) {
  if (!ring || !ring.size || !actionLive(action)) return false;
  const b = bindings();
  pollLatch(b, keys);
  return actionDown(b, keys, action, ring);
}
export function pressed(edges, keys, action) { return edgeAction(edges?.downFrame, keys, action); }
export function released(edges, keys, action) { return edgeAction(edges?.upFrame, keys, action); }

const MODIFIER_UP = Object.freeze({
  ShiftLeft: (e) => !e.shiftKey, ShiftRight: (e) => !e.shiftKey,
  ControlLeft: (e) => !e.ctrlKey, ControlRight: (e) => !e.ctrlKey,
  AltLeft: (e) => !e.altKey, AltRight: (e) => !e.altKey && !e.getModifierState?.('AltGraph'),
  MetaLeft: (e) => !e.metaKey, MetaRight: (e) => !e.metaKey,
});
/** @param {Set<string>} keys @param {ReturnType<typeof keyEdges>} edges */
export function watchModifierKeys(keys, edges, win = globalThis) {
  const real = new Set();
  const reconcile = (e) => {
    if (e.code in MODIFIER_UP) {
      if (e.type === 'keydown' && e.isTrusted) real.add(e.code); else real.delete(e.code);
    }
    if (!e.isTrusted) return;
    for (const code of real) {
      if (code === e.code || !MODIFIER_UP[code](e)) continue;
      real.delete(code); keys.delete(code); edges.own.delete(code);
    }
  };
  for (const type of ['keydown', 'keyup', 'mousedown', 'mouseup']) win.addEventListener(type, reconcile, true);
}

export const MOUSE_CODES = Object.freeze(['Mouse0', 'Mouse2', 'Mouse1', 'Mouse3', 'Mouse4']);
export function mouseCode(button) { return MOUSE_CODES[button] ?? null; }

export function swingButton() {
  const b = bindings();
  for (const dict of [b.primary, b.secondary]) {
    for (const [code, a] of dict) if (a === 'SwingWeapon' && MOUSE_CODES.includes(code)) return MOUSE_CODES.indexOf(code);
  }
  return -1;
}
export const isSwingButton = (button) => button === swingButton();
const BUTTONS_BIT = Object.freeze([1, 4, 2]);
export function swingHeld(buttons, keys = null) {
  const b = swingButton();
  if (b >= 0 && (buttons & BUTTONS_BIT[b]) !== 0) return true;
  return swingKeyHeld(keys);
}
export function swingKeyHeld(keys) {
  if (!keys) return false;
  const b = bindings();
  pollLatch(b, keys);
  for (const dict of [b.primary, b.secondary]) {
    for (const [code, a] of dict) if (a === 'SwingWeapon' && !MOUSE_CODES.includes(code) && codeDown(b, keys, code)) return true;
  }
  return false;
}

export function keyboardLook(keys) {
  return {
    x: (held(keys, 'TurnRight') ? 1 : 0) - (held(keys, 'TurnLeft') ? 1 : 0),
    y: (held(keys, 'LookUp') ? 1 : 0) - (held(keys, 'LookDown') ? 1 : 0),
  };
}

export function moveHeld(keys) {
  return {
    forwards: held(keys, 'MoveForwards'),
    backwards: held(keys, 'MoveBackwards'),
    left: held(keys, 'MoveLeft'),
    right: held(keys, 'MoveRight'),
  };
}
export const anyMove = (mv) => mv.forwards || mv.backwards || mv.left || mv.right;

export function overlayAction(e) {
  if (e.key.length === 1 && /[a-zA-Z0-9 '-]/.test(e.key)) return 'char:' + e.key;
  return ({
    ArrowUp: 'up', ArrowDown: 'down', Enter: 'confirm', Backspace: 'backspace',
    Escape: 'back', '+': 'plus', '=': 'plus',
  })[e.key] ?? null;
}

export function typedChar(code, e = null) {
  if (typeof code === 'string' && code.startsWith('char:')) return code.slice(5);
  if (e && e.key?.length === 1) return e.key;
  const d = /^(?:Digit|Numpad)([0-9])$/.exec(code ?? '');
  return d ? d[1] : null;
}

export function routeKeyUp(e, ctx) {
  if (!ctx?.uiOverlayActive) return false;
  ctx.overlayKeyUp?.(e.code, e);
  return true;
}

export function isTextEntryTarget(t) {
  return !!t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable === true);
}

export function isDomControlTarget(t) {
  return !!t && (t.tagName === 'BUTTON' || t.tagName === 'SELECT' || t.tagName === 'SUMMARY' || (t.tagName === 'A' && !!t.href));
}

export function isDomFocusWalk(e) {
  return e?.key === 'Tab' && !!e.target?.closest?.('[data-dom-focus]');
}

export function isPageTarget(t) {
  return !t || !t.tagName || t.tagName === 'BODY' || t.tagName === 'HTML';
}

export function isPageFocusWalk(e) {
  return (e?.key === 'Tab' || e?.code === 'Tab') && !e.ctrlKey && !e.altKey && !e.metaKey && isPageTarget(e.target);
}

/**
 * @template {{ tabIndex?: number, addEventListener?: Function, blur?: Function }} T
 * @param {T} n
 * @returns {T}
 */
export function neverTheFocus(n) {
  if (!n) return n;
  n.tabIndex = -1;
  n.addEventListener?.('mousedown', (/** @type {any} */ e) => e?.preventDefault?.());
  n.addEventListener?.('focus', () => n.blur?.());
  return n;
}

const CONTEXT_GUARD = new WeakSet();
export function installContextMenuGuard(doc = (typeof document !== 'undefined' ? document : null)) {
  if (!doc || CONTEXT_GUARD.has(doc)) return false;
  CONTEXT_GUARD.add(doc);
  doc.addEventListener('contextmenu', (e) => {
    if (isTextEntryTarget(e.target)) return;
    e.preventDefault();
  }, true);
  return true;
}

export function routeKey(e, ctx, setPlayerPos = null, keys = null) {
  if (isTextEntryTarget(e?.target)) return false;
  if (ctx.uiOverlayActive && isDomFocusWalk(e)) return false;
  if (ctx.uiOverlayActive) {
    if (ctx.overlayIsNative) { ctx.overlayInput(e.code, e); return true; }
    const a = overlayAction(e);
    if (a) { ctx.overlayInput(a); return true; }
    if (ctx.overlayWindow?.()?.loadsUnder === true && actionsOf(e, keys).includes('QuickLoad') && !retroToggleKey(e, keys)) { ctx.quickLoad?.(setPlayerPos); return true; }
    return false;
  }
  if (hudShortcutKey(e, keys)) return true;
  let used = false;
  for (const act of actionsOf(e, keys)) {
    used = routeKeyAction(e, act, ctx, setPlayerPos) || used;
    if (ctx.uiOverlayActive) break;
  }
  return used;
}
function routeKeyAction(e, act, ctx, setPlayerPos) {
  if (act === 'QuickDial') { return ctx.toggleDial?.() === true; }
  if (POLLED_ACTIONS.has(act)) return false;
  if (e.repeat && act) return true;
  return routeAction(act, ctx, setPlayerPos);
}

export const POLLED_ACTIONS = new Set(['ReadyWeapon', 'SwitchHand', 'SwitchLoadout', 'QuickUse1', 'QuickUse2', 'QuickSpell']);

export const QUICKSLOT_ACTIONS = new Set(['QuickUse1', 'QuickUse2', 'QuickSwap', 'QuickOffHand', 'QuickSpell']);

export const BROWSER_STEALS = Object.freeze(['F1', 'F3', 'F5', 'F6', 'F7', 'F10', 'F11', 'AltRight']);

// A player-bound Ctrl or Alt combo (Ctrl + D) belongs to the game, not the browser. Text fields keep theirs.
// Browsers block pages from overriding Ctrl + W, Ctrl + T, and Ctrl + N, though those work in the desktop app.
// When pointer-locked, a modifier bound alone (Ctrl to crouch) also keeps single-bound keys (W, A, S, D) in-game.
function boundBrowserCombo(e) {
  if (!(e?.ctrlKey || e?.altKey) || isTextEntryTarget(e.target)) return false;
  const b = bindings();
  const locked = !!globalThis.document?.pointerLockElement;
  for (const [flag, mod] of [['ctrlKey', 'ControlLeft'], ['altKey', 'AltLeft']]) {
    if (!e[flag] || e.code === mod || e.code === MODIFIER_TWIN[mod]) continue;
    if (actionsForCode(b, comboCode(mod, e.code)).length) return true;
    if (locked && (actionsForCode(b, mod).length || actionsForCode(b, MODIFIER_TWIN[mod]).length) && actionsForCode(b, e.code).length) return true;
  }
  return false;
}

export function swallowBrowserKey(e) {
  if (!BROWSER_STEALS.includes(e.code) && !isPageFocusWalk(e) && !boundBrowserCombo(e)) return false;
  e.preventDefault();
  return true;
}

export function routeAction(action, ctx, setPlayerPos = null) {
  if (statusReadoutTakesAction(action)) return true;
  switch (action) {
    case 'Escape': return ctx.togglePause ? (ctx.togglePause({ setPlayerPos }), true) : false;
    case 'CharacterSheet': ctx.toggleCharSheet({ setPlayerPos }); return true;
    case 'Inventory': ctx.toggleInventory(); return true;
    case 'Professions': return ctx.togglePause && ctx.sailing?.() !== true ? (ctx.togglePause({ at: 'professions', setPlayerPos }), true) : false;
    case 'LegacyFamily': return ctx.togglePause ? (ctx.togglePause({ at: 'family', setPlayerPos }), true) : false;
    case 'CastSpell': ctx.toggleSpellbook(); return true;
    case 'Abilities': requestSpellbookPage('abilities'); ctx.toggleSpellbook(); return true;
    case 'RecastSpell': return ctx.recastSpell ? (ctx.recastSpell(), true) : false;
    case 'AbortSpell': return ctx.abortSpell ? (ctx.abortSpell(), true) : false;
    case 'Rest': return ctx.toggleRest ? (ctx.toggleRest(), true) : false;
    case 'LogBook': return ctx.toggleLogbook ? (ctx.toggleLogbook(), true) : false;
    case 'NoteBook': return ctx.toggleNotebook ? (ctx.toggleNotebook(), true) : false;
    case 'AutoMap': return ctx.toggleAutomap ? (ctx.toggleAutomap(), true) : false;
    case 'QuickSave': return ctx.quickSave ? (ctx.quickSave(), true) : false;
    case 'QuickLoad': return ctx.quickLoad ? (ctx.quickLoad(setPlayerPos), true) : false;
    case 'DebugOverlay': return ctx.toggleDebugHud ? (ctx.toggleDebugHud(), true) : false;
    case 'PrintScreen': return printScreen();
    case 'Status': return ctx.showStatus ? (ctx.showStatus(), true) : false;
    case 'TravelMap': return ctx.openTravelMap ? (ctx.openTravelMap(), true) : false;
    case 'ReadyWeapon': return ctx.toggleSheath ? (ctx.toggleSheath(), true) : false;
    case 'UseMagicItem': return ctx.openUseMagicItem ? (ctx.openUseMagicItem(), true) : false;
    case 'Transport': return ctx.openTransport ? (ctx.openTransport(), true) : false;
    case 'CycleModeForward': return ctx.cycleMode ? (ctx.cycleMode(1), true) : false;
    case 'CycleModeBackward': return ctx.cycleMode ? (ctx.cycleMode(-1), true) : false;
    case 'SocialInteract': return ctx.socialInteract?.() === true;
    case 'QuickUse1': return !hotbarInForce() && ctx.quickUse?.(1) === true;
    case 'QuickUse2': return !hotbarInForce() && ctx.quickUse?.(2) === true;
    case 'QuickSwap': return !hotbarInForce() && ctx.quickSwap?.() === true;
    case 'QuickOffHand': return !hotbarInForce() && ctx.quickOffHand?.() === true;
    case 'QuickSpell': return !hotbarInForce() && ctx.quickSpell?.() === true;
    default: return false;
  }
}
