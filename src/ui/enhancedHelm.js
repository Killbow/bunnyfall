// @ts-check
import { PIXEL_STACK } from './pixelifyFive.js';
import { injectEnhancedStyle } from './enhancedStyle.js';
import { placeHudPieces } from './hudPlacer.js';
import { isTouchDevice } from './touchDevice.js';
import { t } from './textManager.js';
import { HELM_DPAD } from './plusPad.js';
import { HULL_NAMES } from '../systems/naval/comeSailAwayHulls.js';
import { BOAT_ACTIONS } from '../systems/naval/comeSailAwayActions.js';

export const ENHANCED_HELM_ID = 'enhanced-helm';
const HELM_STYLE_ID = 'enhanced-helm-style';

export const HELM_ACTIONS = Object.freeze({
  sail: BOAT_ACTIONS.toggleSail, light: BOAT_ACTIONS.toggleLight, disembark: BOAT_ACTIONS.disembark,
  trimLeft: BOAT_ACTIONS.trimLeft, trimRight: BOAT_ACTIONS.trimRight, trimModifier: BOAT_ACTIONS.trimModifier,
  slower: BOAT_ACTIONS.timeScaleDown, faster: BOAT_ACTIONS.timeScaleUp, normal: BOAT_ACTIONS.timeScaleReset,
  more: BOAT_ACTIONS.sailUp, less: BOAT_ACTIONS.sailDown,
});
const A = HELM_ACTIONS;
const PAD_CODE = Object.fromEntries(Object.entries(HELM_DPAD).map(([code, dir]) => [dir, code]));

/**
 * @param {'up'|'down'|'left'|'right'} dir
 * @param {'tap'|'hold'|'release'} kind
 * @param {any} h
 * @param {{ press: (a: string, w?: string) => void, hold: (a: string, on: boolean) => void }} io
 */
export function helmPadGesture(dir, kind, h, { press, hold }) {
  if (!h) return false;
  const trim = dir === 'left' ? A.trimLeft : A.trimRight;
  if (kind === 'release') { if (dir === 'left' || dir === 'right') hold(trim, false); return false; }
  if (kind === 'tap') {
    if (dir === 'up') { if (h.hasSails) press(A.sail); }
    else if (dir === 'down') press(A.light);
    else if (h.timeDial === false) return false;
    else if (dir === 'left') press(A.slower);
    else if (dir === 'right') press(A.faster);
    return false;
  }
  if (dir === 'up') { if (h.squareToggle) press(A.sail, A.trimModifier); else if (h.hasSails) press(A.sail); return false; }
  if (dir === 'down') { press(A.disembark); return false; }
  if (h.manualTrim && h.hasSails) { hold(trim, true); return true; }
  if (h.timeDial === false) return false;
  if (dir === 'left') press(A.normal); else press(A.faster);
  return false;
}
export function helmPadPrompts(h, { glass = [], passenger = false } = {}) {
  if (!h) return null;
  const trims = h.manualTrim && h.hasSails;
  if (glass.length || passenger) return glassHelmPrompts(h, glass, trims, passenger);
  const rows = [
    [[PAD_CODE.up], h.squareToggle ? t('helm.pad.sailsSquare', 'Sails (hold: square sails)') : t('helm.pad.sails', 'Sails')],
    [[PAD_CODE.down], t('helm.pad.lanterns', 'Lanterns (hold: leave the helm)')],
  ];
  if (h.timeDial === false) { if (trims) rows.push([[PAD_CODE.left, PAD_CODE.right], t('helm.pad.trimHold', 'Trim (hold)')]); }
  else rows.push([[PAD_CODE.left, PAD_CODE.right], trims ? t('helm.pad.dialTrim', 'Slower / faster (hold: trim)') : t('helm.pad.dialNormal', 'Slower / faster (hold left: normal time)')]);
  return rows;
}
function glassHelmPrompts(h, glass, trims, passenger = false) {
  const dial = h.timeDial !== false;
  const own = {
    up: { tap: 'Sails', hold: h.squareToggle ? t('helm.pad.squareSails', 'square sails') : null },
    down: { tap: 'Lanterns', hold: t('helm.pad.leaveHelm', 'leave the helm') },
    left: { tap: dial ? t('helm.pad.slower', 'Slower') : null, hold: trims ? 'trim' : dial ? t('helm.pad.normalTime', 'normal time') : null },
    right: { tap: dial ? t('helm.pad.faster', 'Faster') : null, hold: trims ? 'trim' : null },
  };
  if (passenger) { own.up = { tap: null, hold: null }; own.down.tap = null; if (trims) own.left.hold = own.right.hold = null; }
  for (const { dir, kind } of glass) if (own[dir]) own[dir][kind] = 'spyglass';
  const rows = [];
  for (const dir of ['up', 'down', 'left', 'right']) {
    const { tap, hold } = own[dir];
    const t = tap === 'spyglass' ? 'Spyglass' : tap;
    if (t) rows.push([[PAD_CODE[dir]], hold ? `${t} (hold: ${hold})` : t]);
    else if (hold) rows.push([[PAD_CODE[dir]], `${hold.replace(/^./, (c) => c.toUpperCase())} (hold)`]);
  }
  return rows;
}

export function helmButtons(h) {
  if (!h) return [];
  const out = [];
  if (h.hasSails) out.push({ act: 'sails', label: h.sailsUp ? t('helm.btn.stowSails', 'Stow sails') : t('helm.btn.raiseSails', 'Raise sails'), kind: 'tap', action: A.sail });
  if (h.squareToggle) out.push({ act: 'square', label: h.squareUp ? t('helm.btn.stowSquare', 'Stow square sails') : t('helm.btn.raiseSquare', 'Raise square sails'), kind: 'tap', action: A.sail, withHeld: A.trimModifier });
  if (h.manualTrim && h.hasSails) {
    out.push({ act: 'trimLeft', label: t('helm.btn.trimLeft', '◀ Trim'), kind: 'hold', action: A.trimLeft }, { act: 'trimRight', label: t('helm.btn.trimRight', 'Trim ▶'), kind: 'hold', action: A.trimRight });
    if (h.hasSquare && !h.squareOnly) out.push({ act: 'squareLeft', label: t('helm.btn.squareLeft', '◀ Square'), kind: 'hold', action: A.trimLeft, withHeld: A.trimModifier }, { act: 'squareRight', label: t('helm.btn.squareRight', 'Square ▶'), kind: 'hold', action: A.trimRight, withHeld: A.trimModifier });
  }
  out.push({ act: 'light', label: h.light ? t('helm.btn.douse', 'Douse lanterns') : t('helm.btn.light', 'Light lanterns'), kind: 'tap', action: A.light });
  out.push(...dialButtons(h));
  if (h.orders) out.push({ act: 'orders', label: 'Orders', kind: 'hook' });
  if (h.cargo) out.push({ act: 'cargo', label: 'Hold', kind: 'hook' });
  if (h.shot) out.push({ act: 'shot', label: h.shot, kind: 'hook' });
  out.push({ act: 'position', label: 'Position', kind: 'hook' });
  out.push(leaveButton());
  return out;
}
const leaveButton = () => ({ act: 'leave', label: t('helm.btn.leave', 'Leave the helm'), kind: 'tap', action: A.disembark });
/** @param {{ timeDial?: boolean, timeScale?: number, timeScaleIndex?: number, timeScaleMax?: number }} h */
function dialButtons(h) {
  if (h.timeDial === false) return [];
  return [{ act: 'slower', label: '−', kind: 'tap', action: A.slower, disabled: !(Number(h.timeScaleIndex) > 0) },
    { act: 'normal', label: `×${h.timeScale ?? 1}`, kind: 'tap', action: A.normal, disabled: !(Number(h.timeScaleIndex) > 0) },
    { act: 'faster', label: '+', kind: 'tap', action: A.faster, disabled: !(Number(h.timeScaleIndex) < Number(h.timeScaleMax)) }];
}
/** @param {{ dial?: any } | null} card */
export function passengerButtons(card) {
  if (!card) return [];
  return [...(card.dial ? dialButtons(card.dial) : []), leaveButton()];
}

export const HELM_CSS = `
/* CSA-L: THE HELM PANEL (ui/enhanced/enhancedHelm.js) - under the compass, above the HUD and below every window */
.helmpanel { position: fixed; inset: 0; z-index: 5; pointer-events: none; font-family: ${PIXEL_STACK}; -webkit-font-smoothing: none;
  font-variant-ligatures: none; color: #d8cfae; --hp-top: calc(18px + 28px * var(--hud-scale, 1) + 20px); }
body:has(.hud-foe.on) .helmpanel { --hp-top: calc(18px + 28px * var(--hud-scale, 1) + 20px + 46px * var(--hud-scale, 1)); }
/* AUDIT NAV1 (the presentation): as wide as its buttons (max-content) - a box placed at left: 50% shrinks to the room
   right of its left edge, so the bar wrapped at half the screen: two rows at 1920x1080, three on a phone */
.helmpanel-bar { position: absolute; left: 50%; top: var(--hp-top); transform: translateX(-50%); display: flex; flex-direction: column;
  align-items: center; gap: 6px; padding: 8px 12px; width: max-content; max-width: calc(100vw - 24px); box-sizing: border-box; border: 2px solid; border-radius: 0; }
.helmpanel-title { display: flex; flex-wrap: wrap; justify-content: center; align-items: baseline; gap: 4px 12px; }
.helmpanel-name { font-size: 15px; letter-spacing: 0.06em; color: var(--ui-text); text-shadow: 1px 1px 0 var(--ui-text-edge); }
.helmpanel-speed { font-size: 13px; letter-spacing: 0.06em; color: #d9c48a; text-shadow: 1px 1px 0 var(--ui-text-edge); font-variant-numeric: lining-nums tabular-nums; }
.helmpanel-speed:empty { display: none; }
.helmpanel-hint { font-size: 11px; letter-spacing: 0.08em; color: #a89f88; text-shadow: 1px 1px 0 var(--ui-text-edge); }
.helmpanel-hint:empty { display: none; }
.helmpanel-btns { display: flex; flex-wrap: wrap; justify-content: center; align-items: center; gap: 6px; }
.helmpanel-btns:empty { display: none; }
.helmpanel-btn { pointer-events: auto; display: inline-flex; align-items: center; gap: 6px; min-height: 32px; padding: 4px 10px;
  border: 2px solid; border-radius: 0; font: inherit; font-size: 13px; letter-spacing: 0.06em; color: #e6dec6; cursor: pointer;
  text-shadow: 1px 1px 0 var(--ui-text-edge); touch-action: none; user-select: none; -webkit-user-select: none; }
.helmpanel-btn[disabled] { opacity: 0.45; cursor: default; }
.helmpanel-btn.held { color: var(--ui-mark); text-shadow: 1px 1px 0 rgb(93,77,12); }
.helmpanel-accel { min-width: 52px; justify-content: center; font-variant-numeric: lining-nums tabular-nums; color: var(--ui-mark);
  text-shadow: 1px 1px 0 rgb(93,77,12); }
.helmpanel-key { font-size: 11px; letter-spacing: 0.04em; color: #a89f88; }
.helmpanel-key:empty { display: none; }
/* AUDIT NAV1 (the presentation): a finger's bar stands centred in the room right of the corner's two presses - the
   dial's and the menu's, 48 px from 16 and 72 (ui/touch/touch.js), 120 px in past the safe area, and 8 of air - to 16 px
   from the right edge: centred on the screen its 60 px reserve left the menu's press under a bar as wide as its
   buttons (width: max-content, above), and a reserve either side wrapped a 667 px phone's buttons to three rows, the
   bar's foot on the crosshair */
.helmpanel.touch .helmpanel-bar { top: calc(8px + env(safe-area-inset-top, 0px)); left: calc(50% + 56px + (env(safe-area-inset-left, 0px) - env(safe-area-inset-right, 0px)) / 2);
  max-width: calc(100vw - 144px - env(safe-area-inset-left, 0px) - env(safe-area-inset-right, 0px)); }
.helmpanel.touch .helmpanel-btn { min-height: 44px; min-width: 44px; }
.helmpanel.touch .helmpanel-key { display: none; }
@media (max-width: 560px) { .helmpanel-btn { padding: 4px 7px; font-size: var(--ui-fs-xs, 12px); } }
`;

let host = null;
/** @type {any} */
let parts = null;
/** @type {any} */
let last = null;
const holding = new Map();

function injectHelmStyle(doc) {
  if (doc.getElementById?.(HELM_STYLE_ID)) return;
  const st = doc.createElement('style');
  st.id = HELM_STYLE_ID;
  st.textContent = HELM_CSS;
  (doc.head ?? doc.body)?.append?.(st);
}
const swallowPresses = (node) => {
  const swallow = (e) => e.stopPropagation();
  for (const t of ['pointerdown', 'mousedown', 'mouseup', 'click', 'touchstart', 'wheel', 'contextmenu']) node.addEventListener(t, swallow);
};

function build(doc) {
  try { injectEnhancedStyle(doc); } catch { }
  injectHelmStyle(doc);
  const root = doc.createElement('div');
  root.className = 'helmpanel';
  const bar = doc.createElement('div');
  bar.className = 'helmpanel-bar';
  const title = doc.createElement('div');
  title.className = 'helmpanel-title';
  const name = doc.createElement('span');
  name.className = 'helmpanel-name';
  const speed = doc.createElement('span');
  speed.className = 'helmpanel-speed';
  const hint = doc.createElement('span');
  hint.className = 'helmpanel-hint';
  title.append(name, speed, hint);
  const btns = doc.createElement('div');
  btns.className = 'helmpanel-btns';
  bar.append(title, btns);
  root.append(bar);
  swallowPresses(root);
  return { root, bar, name, speed, hint, btns, buttons: new Map() };
}

function releaseAll(holds = holding) {
  for (const release of [...holds.values()]) release();
  holds.clear();
}

function makeButtons(doc, parts, list, hooks, holds) {
  releaseAll(holds);
  if (typeof parts.btns.replaceChildren === 'function') parts.btns.replaceChildren(); else parts.btns.textContent = '';
  parts.buttons.clear();
  for (const b of list) {
    const n = doc.createElement('button');
    n.type = 'button';
    n.className = `helmpanel-btn helmpanel-${b.act}${b.act === 'normal' ? ' helmpanel-accel' : ''}`;
    n.dataset.act = b.act;
    const label = doc.createElement('span');
    label.className = 'helmpanel-label';
    const key = doc.createElement('span');
    key.className = 'helmpanel-key';
    n.append(label, key);
    if (b.kind === 'hold') {
      const up = () => {
        if (!holds.has(b.act)) return;
        holds.delete(b.act);
        n.classList?.remove?.('held');
        hooks.hold?.(b.action, false);
        if (b.withHeld) hooks.hold?.(b.withHeld, false);
      };
      n.addEventListener('pointerdown', (e) => {
        e.preventDefault?.();
        if (n.disabled || holds.has(b.act)) return;
        try { n.setPointerCapture?.(e.pointerId); } catch { }
        if (b.withHeld) hooks.hold?.(b.withHeld, true);
        hooks.hold?.(b.action, true);
        holds.set(b.act, up);
        n.classList?.add?.('held');
      });
      for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) n.addEventListener(t, up);
    } else {
      n.addEventListener('mousedown', (e) => e.preventDefault?.());
      n.addEventListener('click', (e) => {
        e.preventDefault?.();
        n.blur?.();
        if (n.disabled) return;
        if (b.kind === 'hook') hooks[b.act]?.();
        else hooks.press?.(b.action, b.withHeld ?? null);
      });
    }
    parts.btns.append(n);
    parts.buttons.set(b.act, { node: n, label, key });
  }
}

export function drawEnhancedHelm(state = {}, hooks = {}, { doc = globalThis.document } = {}) {
  if (!doc?.body) return null;
  const h = state.helm ?? null, aboard = h ? null : (state.aboard ?? null);
  if (!h && !aboard) { hideEnhancedHelm(); return null; }
  if (!host) {
    last = {}; parts = build(doc); host = parts.root;
    host.id = ENHANCED_HELM_ID;
    doc.body.append(host);
    placeHudPieces(doc);
  }
  if (state.covered) {
    if (last.covered !== true) { last.covered = true; parts.root.style.display = 'none'; releaseAll(); }
    return parts.root;
  }
  if (last.covered === true) { last.covered = false; parts.root.style.display = ''; }
  paintHelm(doc, parts, last, state, hooks, holding);
  return parts.root;
}

function paintHelm(doc, parts, last, state, hooks, holds) {
  const h = state.helm ?? null, aboard = h ? null : (state.aboard ?? null);
  const hud = /** @type {any} */ (doc.querySelector?.('.hud'));
  const scale = hud?.style?.getPropertyValue?.('--hud-scale') || '1';
  if (last.scale !== scale) { last.scale = scale; parts.root.style.setProperty?.('--hud-scale', scale); }
  const rootClass = `helmpanel${state.touch ? ' touch' : ''}${aboard ? ' aboard' : ''}`;
  if (last.rootClass !== rootClass) { last.rootClass = rootClass; parts.root.className = rootClass; }
  const title = h ? `At the helm: ${HULL_NAMES[h.hull] ?? t('helm.hull.boat', 'Boat')}` : aboard.passage ? passengerTitle(aboard.passage) : `Aboard ${aboard.owner ? `${aboard.owner}'s` : t('helm.anotherPlayers', "another player's")} ${HULL_NAMES[aboard.hull] ?? 'boat'}`;
  if (last.title !== title) { last.title = title; parts.name.textContent = title; }
  const speed = h ? helmSpeedText(h.way) : '';
  if (last.speed !== speed) { last.speed = speed; parts.speed.textContent = speed; }
  const hint = h ? helmHint(h, state) : '';
  if (last.hint !== hint) { last.hint = hint; parts.hint.textContent = hint; }
  const list = h ? helmButtons(h) : aboard?.passage ? passengerButtons(aboard) : [];
  const sig = list.map((b) => b.act).join(',');
  if (last.sig !== sig) { last.sig = sig; last.labels = {}; makeButtons(doc, parts, list, hooks, holds); }
  for (const b of list) {
    const p = parts.buttons.get(b.act);
    if (!p) continue;
    const key = b.action && !state.touch ? (state.keyOf?.(b.action) ?? '') : '';
    const was = last.labels[b.act];
    if (!was || was.label !== b.label || was.key !== key || was.disabled !== !!b.disabled) {
      last.labels[b.act] = { label: b.label, key, disabled: !!b.disabled };
      p.label.textContent = b.label;
      p.key.textContent = key;
      p.node.disabled = !!b.disabled;
      p.node.setAttribute?.('aria-label', b.label);
    }
  }
}

const passengerTitle = (p) => t('helm.passenger', '{ship}, bound for {port}. The captain is at the helm', { ship: p.ship ?? t('passage.theShip', 'The ship'), port: p.port });

const HELM_PREVIEW = Object.freeze({
  hull: null, hasSails: true, sailsUp: false, squareToggle: false, squareUp: false, hasSquare: false, squareOnly: false,
  manualTrim: false, light: false, timeDial: true, timeScale: 1, timeScaleIndex: 0, timeScaleMax: 3, orders: false,
  inIrons: false, way: 0,
});

export function buildHelmPreview(doc) {
  const p = build(doc);
  paintHelm(doc, p, {}, { helm: HELM_PREVIEW, touch: isTouchDevice(doc.defaultView ?? globalThis.window), mouseFree: true }, {}, new Map());
  p.name.textContent = t('menu.hud.preview.helm', 'At the helm (preview)');
  return p.root;
}

/**
 * @param {any} h
 * @param {{ touch?: boolean, mouseFree?: boolean, freeKey?: string, keyOf?: (a: string) => string }} state
 */
export function helmHint(h, state = {}) {
  const key = (a) => (state.touch ? '' : (state.keyOf?.(a) ?? ''));
  if (h.inIrons) {
    const strike = [key('MoveBackwards'), key(A.less)].filter(Boolean).join(' ');
    return `In irons. Strike sail${strike ? ` (${strike})` : ''} and row to turn`;
  }
  if (state.touch) return '';
  const keys = (label, ...as) => { const ks = [...new Set(as.map(key).filter(Boolean))]; return ks.length ? `${label} ${ks.join(' ')}` : ''; };
  const parts = [keys(h.hasSails ? t('helm.keys.oarsSails', 'Oars & sails') : t('helm.keys.oars', 'Oars'), 'MoveForwards', 'MoveBackwards', A.more, A.less), keys('Steer', 'MoveLeft', 'MoveRight', 'TurnLeft', 'TurnRight')];
  if (!state.mouseFree) parts.push(`Free the mouse (${state.freeKey || 'Y'}) to use these`);
  return parts.filter(Boolean).join(' · ');
}

export const KNOTS_PER_MPS = 3600 / 1852;
export const helmSpeedText = (way) => (Number.isFinite(way) ? `${(Math.max(0, way) * KNOTS_PER_MPS).toFixed(1)} knots` : '');

export function hideEnhancedHelm() {
  if (!host) return;
  releaseAll();
  try { host.remove(); } catch { }
  host = null; parts = null; last = null;
}

export const enhancedHelmMounted = () => !!host;
export const enhancedHelmBar = () => (host && last?.covered !== true ? parts.bar : null);
