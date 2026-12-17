import {
  DEFAULT_SECONDARY_BINDINGS, setBinding, dropBinding, getBinding, getJoystickUIBinding, setJoystickUIBinding,
  addRemovedSecondaryAction, isPadCode, saveKeyBinds,
} from './inputActions.js';
import { PIXEL_FONT_CSS } from './pixelifyFive.js';
import { getPref, setPref } from './uiPrefs.js';
import { hdGlyphSvg, hdGlyphName } from './padGlyphsHD.js';
import { t } from './textManager.js';

export function plusPadActive() {
  try { return true; } catch { return false; }
}

export const PLUS_PAD_LAYOUT_VERSION = 3;

export const PLUS_PAD_LAYOUT = Object.freeze([
  ['JoystickButton3', 'Jump'],
  ['JoystickButton2', 'ReadyWeapon'],
  ['JoystickButton1', 'Inventory'],
  ['JoystickButton6', 'CastSpell'],
  ['JoystickButton7', 'Escape'],
  ['JoystickButton8', 'Run'],
  ['JoystickButton9', 'Crouch'],
  ['JoystickAxis9Button0', 'Interact'],
  ['JoystickAxis7Button0', 'QuickUse1'],
  ['JoystickAxis7Button1', 'QuickUse2'],
  ['JoystickAxis6Button1', 'QuickSpell'],
  ['JoystickAxis6Button0', 'QuickOffHand'],
  ['JoystickButton4', 'Guard'],
]);
// The layout version that added a row (2 for the first rows); a pad already on layout 2 or later gets only newer rows.
const PLUS_PAD_SINCE = Object.freeze({ Guard: 3 });
export const PLUS_PAD_UI = Object.freeze([
  ['JoystickButton0', 'LeftClick'], ['JoystickAxis10Button0', 'RightClick'], ['JoystickButton19', 'MiddleClick'], ['JoystickButton1', 'Back'],
]);
const PAD1_UI = Object.freeze({ LeftClick: 'JoystickButton0', RightClick: 'JoystickButton3', MiddleClick: 'JoystickButton2', Back: 'JoystickButton1' });
export const PLUS_PAD_RETIRED = Object.freeze([['JoystickAxis9Button0', 'RecastSpell']]);

export function applyPlusPadLayout(store, { force = false, from = 0 } = {}) {
  const changed = [];
  if (!store?.secondary) return changed;
  for (const [code, action] of [...DEFAULT_SECONDARY_BINDINGS, ...PLUS_PAD_RETIRED]) {
    if (store.secondary.get(code) === action) { dropBinding(store, code, action, false); changed.push(`${action} off ${code}`); }
  }
  if (force) {
    for (const [, action] of PLUS_PAD_LAYOUT) {
      const had = getBinding(store, action, false);
      if (had && isPadCode(had)) dropBinding(store, had, action, false);
    }
  }
  for (const [code, action] of PLUS_PAD_LAYOUT) {
    if (!force && (PLUS_PAD_SINCE[action] ?? 2) <= from) continue;
    // Without force, a pad button or an action already on a pad button is left alone; force rewrites every row.
    if (!force) {
      if (store.secondary.has(code)) continue;
      const mine = getBinding(store, action, false);
      if (mine && isPadCode(mine)) continue;
    }
    setBinding(store, code, action, false);
    changed.push(`${action} on ${code}`);
  }
  if (store.secondary.get('JoystickAxis10Button0') === 'SwingWeapon') dropBinding(store, 'JoystickAxis10Button0', 'SwingWeapon', false);
  if (!getBinding(store, 'SwingWeapon', false)) addRemovedSecondaryAction(store, 'SwingWeapon');
  for (const [code, ui] of PLUS_PAD_UI) {
    const now = getJoystickUIBinding(store, ui);
    if (force || now == null || now === PAD1_UI[ui]) { if (now !== code) { setJoystickUIBinding(store, code, ui); changed.push(`${ui} on ${code}`); } }
  }
  store.rev = (store.rev ?? 0) + 1;
  return changed;
}

export function ensurePlusPadLayout(store, { save = saveKeyBinds } = {}) {
  const from = Number(getPref('plusPadLayout')) || 0;
  if (from >= PLUS_PAD_LAYOUT_VERSION) return false;
  const changed = applyPlusPadLayout(store, { from });
  setPref('plusPadLayout', PLUS_PAD_LAYOUT_VERSION);
  if (changed.length) { console.info(`[plusPad] controller layout: ${changed.join(', ')}`); try { save(store); } catch { } }
  return true;
}

export function resetPlusPadLayout(store, { save = saveKeyBinds } = {}) {
  const changed = applyPlusPadLayout(store, { force: true });
  setPref('plusPadLayout', PLUS_PAD_LAYOUT_VERSION);
  try { save(store); } catch { }
  return changed;
}

export const plusCrossbarMode = () => { const v = getPref('plusCrossbar'); return v === 'on' || v === 'off' ? v : 'auto'; };
export const plusToggleRun = () => getPref('plusToggleRun') !== false;

export const CROSSBAR_SIZE = 16;
export const CROSSBAR_SET = 8;
export const CROSSBAR_POS = Object.freeze({
  JoystickAxis7Button0: 0, JoystickAxis7Button1: 1, JoystickAxis6Button1: 2, JoystickAxis6Button0: 3,
  JoystickButton3: 4, JoystickButton1: 5, JoystickButton0: 6, JoystickButton2: 7,
});
export const CROSSBAR_CODES = Object.freeze(Object.keys(CROSSBAR_POS));
export const crossbarCodeOf = (i) => CROSSBAR_CODES.find((c) => CROSSBAR_POS[c] === i % CROSSBAR_SET) ?? null;
export const crossbarSlot = (set, code) => (CROSSBAR_POS[code] === undefined ? -1 : set * CROSSBAR_SET + CROSSBAR_POS[code]);
export const CROSSBAR_HOLD = Object.freeze(['JoystickButton4', 'JoystickButton5']);
export const PLUS_DPAD_ACTIONS = Object.freeze({
  JoystickAxis7Button0: 'SwitchHand',
  JoystickAxis7Button1: 'AutoMap',
  JoystickAxis6Button1: 'LogBook',
  JoystickAxis6Button0: 'Rest',
});

export const DPAD_CODES = Object.freeze({ up: 'JoystickAxis7Button0', down: 'JoystickAxis7Button1', left: 'JoystickAxis6Button1', right: 'JoystickAxis6Button0' });
export const NEXT_MODE = 'NextMode';
export const PLUS_DPAD_DEFAULTS = Object.freeze({
  up: Object.freeze({ tap: 'SwitchHand', hold: NEXT_MODE }),
  down: Object.freeze({ tap: 'AutoMap', hold: 'TravelMap' }),
  left: Object.freeze({ tap: 'LogBook', hold: 'Transport' }),
  right: Object.freeze({ tap: 'Rest', hold: 'RecastSpell' }),
});
export const DPAD_CHOICES = Object.freeze([
  [null, '\u2014'], ['SwitchHand', 'Swap hands'], [NEXT_MODE, 'Next mode (Steal/Grab/Info/Talk)'], ['AutoMap', 'Map'],
  ['TravelMap', 'Travel map'], ['LogBook', 'Chronicle: Quests'], ['Transport', 'Transport'], ['Rest', 'Rest'],
  ['CharacterSheet', 'Character sheet'], ['CastSpell', 'Spellbook'], ['RecastSpell', 'Recast spell'], ['Inventory', 'Inventory'],
  ['StealMode', 'Steal mode'], ['GrabMode', 'Grab mode'], ['InfoMode', 'Info mode'], ['TalkMode', 'Talk mode'],
  ['Jump', 'Jump'], ['Crouch', 'Crouch'], ['ReadyWeapon', 'Draw / sheathe'],
  ['FreeMouse', 'Mouselook on / off'], ['WalkMode', 'Walk mode on / off'],
  ['QuickDial', 'Quick dial'], ['TravelView', 'Overworld'],
  ['Spyglass', 'Spyglass (aboard)'],
]);
export const dpadChoiceWord = (a) => DPAD_CHOICES.find(([v]) => v === (a ?? null))?.[1] ?? String(a);
const DPAD_ACTION_OK = new Set(DPAD_CHOICES.map(([v]) => v));
export function plusDpadMap() {
  let stored = null;
  try { stored = getPref('plusDpad'); } catch { stored = null; }
  const out = {};
  for (const [dir, def] of Object.entries(PLUS_DPAD_DEFAULTS)) {
    const mine = stored && typeof stored === 'object' ? stored[dir] : null;
    const pick = (k) => (mine && Object.hasOwn(mine, k) && DPAD_ACTION_OK.has(mine[k] ?? null) ? (mine[k] ?? null) : def[k]);
    out[dir] = { tap: pick('tap'), hold: pick('hold') };
  }
  return out;
}
export function plusDpadByCode() {
  const m = plusDpadMap(), out = {};
  for (const [dir, code] of Object.entries(DPAD_CODES)) out[code] = m[dir];
  return out;
}
export function setPlusDpad(dir, which, action) {
  if (!Object.hasOwn(PLUS_DPAD_DEFAULTS, dir) || (which !== 'tap' && which !== 'hold') || !DPAD_ACTION_OK.has(action ?? null)) return false;
  const m = plusDpadMap();
  m[dir] = { ...m[dir], [which]: action ?? null };
  return setPref('plusDpad', m);
}
export const resetPlusDpad = () => setPref('plusDpad', null);

export const STICK_SENS_MIN = 0.25, STICK_SENS_MAX = 2.5;
const clampSens = (v) => { const n = Number(v); return Number.isFinite(n) ? Math.min(STICK_SENS_MAX, Math.max(STICK_SENS_MIN, n)) : 1; };
export const plusStickSens = (side) => { try { return clampSens(getPref(side === 'right' ? 'plusStickRight' : 'plusStickLeft')); } catch { return 1; } };
export const setPlusStickSens = (side, v) => setPref(side === 'right' ? 'plusStickRight' : 'plusStickLeft', clampSens(v));
export function scaleStick(x, y, k) {
  if (k === 1) return [x, y];
  let sx = x * k, sy = y * k;
  const m = Math.hypot(sx, sy);
  if (m > 1) { sx /= m; sy /= m; }
  return [sx, sy];
}

let _bindCapture = false;
export const plusBindCapturing = () => _bindCapture;
export function setPlusBindCapture(on) { _bindCapture = !!on; }
let _bindsOpen = false;
export const plusBindsOpen = () => _bindsOpen;
export function setPlusBindsOpen(on) { _bindsOpen = !!on; }

let _quick = null;
export function registerQuickAct(api) { _quick = api ?? null; }
export const quickActApi = () => _quick;

export const LOOT_DPAD = Object.freeze({
  JoystickAxis7Button0: 'up', JoystickAxis7Button1: 'down',
  JoystickAxis6Button0: 'QuickLootAll', JoystickAxis6Button1: 'QuickLootOpen',
});
export const HELM_DPAD = Object.freeze({
  JoystickAxis7Button0: 'up', JoystickAxis7Button1: 'down', JoystickAxis6Button1: 'left', JoystickAxis6Button0: 'right',
});
let _lock = null;
export function registerLockArm(api) {
  _lock = api ?? null;
  return () => { if (_lock === api) _lock = null; };
}
export function lockArm() { try { return _lock?.up?.() ? _lock : null; } catch { return null; } }
export function lockPrompts({ gentle = false, click = 'JoystickButton0', back = 'JoystickButton1' } = {}) {
  const rows = gentle ? [] : [[['JoystickAxis6Button1', 'JoystickAxis6Button0'], t('lock.pad.choose', 'Choose a pin')], [[click], t('lock.pad.press', 'Lift / set')]];
  rows.push([['JoystickButton2'], t('lock.act.auto', 'Auto attempt')], [[back], t('lock.act.leave', 'Leave')]);
  if (!gentle) rows.push([['StickL'], t('lock.pad.cursor', 'Move the cursor')]);
  return rows;
}
export function lootPrompts({ take = 'JoystickButton0' } = {}) {
  return [[['JoystickAxis7Button0', 'JoystickAxis7Button1'], 'Choose'], [[take], 'Take'],
    [['JoystickAxis6Button0'], t('pad.prompt.takeAll', 'Take all')], [['JoystickAxis6Button1'], 'Open']];
}

let _xb = null;
export function registerCrossbar(api) { _xb = api ?? null; }
export const crossbarApi = () => _xb;
export function crossbarInForce() { try { return !!_xb?.inForce?.(); } catch { return false; } }

const doc = () => globalThis.document ?? null;
const visible = (n) => !!n && n.isConnected !== false && !n.closest?.('[inert]') && typeof n.getClientRects === 'function' && n.getClientRects().length > 0
  && (globalThis.getComputedStyle?.(n)?.visibility ?? 'visible') !== 'hidden';

export const TAB_GROUPS = Object.freeze([
  ['.packtabs', '.packtab'],
  ['.px-tabs', 'button'],
  ['[role="tablist"]', '[role="tab"]'],
  ['nav.rail', '.railbtn'],
]);
const isOn = (b) => b.classList?.contains('on') || b.getAttribute?.('aria-selected') === 'true' || b.getAttribute?.('aria-pressed') === 'true';

export function activeTabStrip(d = doc()) {
  if (!d?.querySelectorAll) return null;
  for (const [strip, tab] of TAB_GROUPS) {
    for (const s of d.querySelectorAll(strip)) {
      if (!visible(s)) continue;
      const tabs = [...s.querySelectorAll(tab)].filter((b) => visible(b) && !b.disabled);
      if (tabs.length > 1) return tabs;
    }
  }
  return null;
}
export function cycleTab(dir, d = doc()) {
  const tabs = activeTabStrip(d);
  if (!tabs) return null;
  const at = Math.max(0, tabs.findIndex(isOn));
  const next = tabs[(at + dir + tabs.length) % tabs.length];
  next?.click?.();
  return next ?? null;
}

const INTERACTIVE = 'button, a[href], input, select, textarea, [role="button"], [role="tab"], [role="option"], [role="menuitem"], [role="checkbox"], [role="switch"], [tabindex]:not([tabindex="-1"]), .sb-fold-head, .itemrow, .hb-slot, .px-qrow';
export function interactiveAt(x, y, d = doc()) {
  const n = d?.elementFromPoint?.(x, y);
  return n?.closest?.(INTERACTIVE) ?? null;
}

export function controlRectNear(x, y, radius, d = doc()) {
  let n = interactiveAt(x, y, d);
  if (!n && radius > 0) {
    for (let i = 0; i < 8 && !n; i++) {
      const a = (i / 8) * Math.PI * 2;
      n = interactiveAt(x + Math.cos(a) * radius, y + Math.sin(a) * radius, d);
    }
  }
  if (!n || n.closest?.('.hud, .hb:not(.dropping)')) return null;
  const r = n.getBoundingClientRect?.();
  return r && r.width > 0 && r.height > 0 ? { x: r.left, y: r.top, w: r.width, h: r.height } : null;
}

export function spatialStep(from, dir, d = doc()) {
  if (!d?.querySelectorAll || !from) return null;
  const [vx, vy] = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] }[dir] ?? [0, 0];
  if (!vx && !vy) return null;
  const here = interactiveAt(from[0], from[1], d);
  let best = null, bestScore = Infinity;
  for (const n of d.querySelectorAll(INTERACTIVE)) {
    if (n === here || n.disabled || !visible(n) || n.closest?.('.hud, .hb:not(.dropping)')) continue;
    const r = n.getBoundingClientRect();
    if (r.width < 4 || r.height < 4) continue;
    const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    if (cx < 0 || cy < 0 || cx > (globalThis.innerWidth ?? 1e9) || cy > (globalThis.innerHeight ?? 1e9)) continue;
    const top = d.elementFromPoint?.(cx, cy);
    if (top && top !== n && !n.contains(top)) continue;
    const dx = cx - from[0], dy = cy - from[1];
    const along = dx * vx + dy * vy;
    if (along <= 4) continue;
    const across = Math.abs(dx * vy - dy * vx);
    const score = along + across * 2;
    if (score < bestScore) { bestScore = score; best = [cx, cy]; }
  }
  return best;
}

export function scrollAt(x, y, dy, d = doc()) {
  let n = d?.elementFromPoint?.(x, y) ?? null;
  while (n && n !== d.documentElement) {
    const cs = globalThis.getComputedStyle?.(n);
    if (cs && /(auto|scroll)/.test(cs.overflowY) && n.scrollHeight > n.clientHeight + 1) {
      const was = n.scrollTop;
      n.scrollTop += dy;
      return n.scrollTop !== was;
    }
    n = n.parentElement;
  }
  return false;
}

export function domTargetAt(x, y, canvas, d = doc()) {
  const n = d?.elementFromPoint?.(x, y) ?? null;
  if (!n || n === canvas || n === d.body || n === d.documentElement) return null;
  return n;
}

export function domPointer(el, phase, { x, y, button = 0, buttons: held, makeEvent }) {
  if (!el?.dispatchEvent) return;
  const buttons = phase === 'up' ? 0 : (phase === 'move' && held != null) ? held : button === 0 ? 1 : button === 2 ? 2 : 4;
  const init = { clientX: x, clientY: y, button, buttons, pointerType: 'mouse', pointerId: 1, isPrimary: true, bubbles: true, cancelable: true, composed: true, view: globalThis.window };
  const fire = (type) => { try { el.dispatchEvent(makeEvent(type, init)); } catch { } };
  if (phase === 'move') { fire('pointermove'); fire('mousemove'); return; }
  if (phase === 'down') {
    fire('pointerdown'); fire('mousedown');
    if (button === 0) el.closest?.('input, select, textarea, [tabindex], button')?.focus?.({ preventScroll: true });
    return;
  }
  fire('pointerup'); fire('mouseup');
  if (button === 0) fire('click');
  else if (button === 2) fire('contextmenu');
}

export function domHoverChange(from, to, { x, y, makeEvent }) {
  if (from === to) return;
  const init = { clientX: x, clientY: y, pointerType: 'mouse', pointerId: 1, isPrimary: true, cancelable: true, view: globalThis.window };
  const fire = (el, type, bubbles) => { try { el.dispatchEvent(makeEvent(type, { ...init, bubbles })); } catch { } };
  const chain = (n) => { const out = []; for (let c = n; c && c.nodeType === 1; c = c.parentElement) out.push(c); return out; };
  const a = chain(from), b = chain(to);
  if (from?.isConnected) { fire(from, 'pointerout', true); fire(from, 'mouseout', true); }
  for (const n of a) if (!b.includes(n) && n.isConnected) { fire(n, 'pointerleave', false); fire(n, 'mouseleave', false); }
  if (to) { fire(to, 'pointerover', true); fire(to, 'mouseover', true); }
  for (const n of b.reverse()) if (!a.includes(n)) { fire(n, 'pointerenter', false); fire(n, 'mouseenter', false); }
}

const PROMPT_ID = 'plus-pad-prompts';
const PROMPT_CSS = `
#${PROMPT_ID} { position: fixed; left: 50%; bottom: calc(10px + env(safe-area-inset-bottom, 0px)); transform: translateX(-50%);
  z-index: 39; display: none; gap: 14px; align-items: center; padding: 6px 14px; pointer-events: none;
  width: max-content; max-width: calc(100vw - 24px); box-sizing: border-box; flex-wrap: wrap; justify-content: center;
  background: linear-gradient(180deg, rgba(34,31,26,0.94), rgba(14,13,11,0.94));
  border: 2px solid; border-color: #b08a4a #5c4526 #3a2c18 #8a6c3c; box-shadow: 0 0 0 1px #000, 0 6px 18px rgba(0,0,0,0.55);
  ${PIXEL_FONT_CSS} font-size: 13px; line-height: 1; letter-spacing: 0.06em; color: #ece3c8;   /* FONT3: --pixel-font was never declared, so this was bare Pixelify - no Silkscreen five, smoothed, ligatures on */
  text-shadow: 1px 1px 0 #000; white-space: nowrap; }
#${PROMPT_ID}.on { display: flex; }
#${PROMPT_ID} .pp { display: inline-flex; align-items: center; gap: 5px; max-width: 100%; min-width: 0; }
#${PROMPT_ID} .pp > span { min-width: 0; white-space: normal; overflow-wrap: anywhere; line-height: 1.25; }
#${PROMPT_ID} .pp img { flex-shrink: 0; width: 22px; height: 22px; display: block; }
#${PROMPT_ID} .pp img + img { margin-left: -2px; }
.plus-pad-hover { outline: 2px solid #e8c374 !important; outline-offset: 1px; box-shadow: 0 0 0 4px rgba(232,195,116,0.25) !important; }
@media (max-width: 640px) { #${PROMPT_ID} { gap: 9px; padding: 5px 9px; font-size: 11px; } #${PROMPT_ID} .pp img { width: 18px; height: 18px; } }
`;
let promptEl = null, promptSig = '', promptObserver = null;
function promptClearance() {
  const d = doc(), on = !!promptEl?.classList?.contains('on');
  const top = promptEl?.getBoundingClientRect?.().top;
  const pixels = on && Number.isFinite(top) ? Math.max(0, Math.ceil((globalThis.innerHeight ?? 0) - top)) : 0;
  d?.documentElement?.style?.setProperty?.('--plus-pad-clearance', `${pixels}px`);
  d?.documentElement?.classList?.toggle?.('plus-pad-prompts-visible', on);
}
function promptNode() {
  const d = doc();
  if (!d?.body) return null;
  if (promptEl?.isConnected) return promptEl;
  if (!d.getElementById(`${PROMPT_ID}-style`)) {
    const st = d.createElement('style'); st.id = `${PROMPT_ID}-style`; st.textContent = PROMPT_CSS; d.head.append(st);
  }
  promptEl = d.createElement('div');
  promptEl.id = PROMPT_ID;
  promptEl.setAttribute('aria-hidden', 'true');
  d.body.append(promptEl);
  promptObserver?.disconnect();
  if (typeof globalThis.ResizeObserver === 'function') {
    promptObserver = new globalThis.ResizeObserver(promptClearance);
    promptObserver.observe(promptEl);
  }
  return promptEl;
}
export const HOTBAR_ARRANGE_CODE = 'JoystickAxis9Button0';
export function windowPrompts({ tabs = false, quick = false, uiBack = 'JoystickButton1', uiClick = 'JoystickButton0', hotbar = null, back = true } = {}) {
  const rows = [[[uiClick], 'Select']];
  if (quick) rows.push([['JoystickButton2'], t('pad.prompt.equipUse', 'Equip / Use')]);
  rows.push([['JoystickButton3'], 'Options']);
  if (back) rows.push([[uiBack], 'Back']);
  if (hotbar === 'handxb') rows.push([['JoystickButton4', 'JoystickButton5'], t('pad.prompt.hotbarHold', 'Hold + a slot\'s button: put it there')]);
  else if (tabs) rows.push([['JoystickButton4', 'JoystickButton5'], 'Tabs']);
  if (hotbar) rows.push([[HOTBAR_ARRANGE_CODE], hotbar === 'off' ? t('pad.prompt.hotbarArrange', 'Arrange hotbar') : t('pad.prompt.hotbarDone', 'Hotbar done')]);
  rows.push([['Dpad'], t('pad.prompt.jumpTo', 'Jump to')], [['StickR'], 'Scroll']);
  return rows;
}
export function showPrompts(rows, family = 'xbox') {
  const sig = rows ? `${family}|${rows.map(([c, w]) => `${c.join('+')}:${w}`).join('|')}` : '';
  if (sig === promptSig) return;
  promptSig = sig;
  const n = promptNode();
  if (!n) return;
  n.textContent = '';
  n.classList.toggle('on', !!rows);
  for (const [codes, words] of rows ?? []) {
    const p = d_el('span', 'pp');
    for (const c of codes) {
      const img = d_el('img');
      img.alt = hdGlyphName(family, c);
      img.src = hdGlyphSvg(family, c, { size: 44 }) ?? '';
      p.append(img);
    }
    p.append(d_el('span', null, words));
    n.append(p);
  }
  promptClearance();
}
function d_el(tag, cls, text) { const e = doc().createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }

let hoverEl = null;
export function markHover(el) {
  if (hoverEl === el) return;
  hoverEl?.classList?.remove('plus-pad-hover');
  hoverEl = el ?? null;
  hoverEl?.classList?.add('plus-pad-hover');
}
