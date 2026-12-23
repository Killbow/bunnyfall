// The layer stack: the one keeper of the interface pieces that stand over the game outside the game's own window
// stack (ui/windowStack.js keeps those): dialogs, pickers, menus, the kit's own windows. It answers for their
// order, their focus, Escape, Tab, the controller's back (ui/menuPad.js and ui/gamepadInput.js send it as Escape)
// and their cleanup, so no piece keeps listeners of its own for these. Older windows that close themselves
// (ui/enhancedOverlays.js registerOverlay) share its order through `nextOrder`, so the newest piece decides a key.
//
// It decides nothing about the game: a layer's onClose says what closing means.

import { Z, LAYERS_PER_RUNG } from './layers.js';
import { play } from './motion.js';

const _stacks = new WeakMap();
const FOCUSABLE = 'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

function stackOf(doc) {
  let s = _stacks.get(doc);
  if (!s) {
    s = { layers: [], onKey: null, onDown: null };
    _stacks.set(doc, s);
  }
  return s;
}

const isEscape = (e) => e.key === 'Escape' || e.code === 'Escape';
const isTextEntry = (t) => !!t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable === true);

// One order for kit layers and registered windows: whichever opened (or came to the front) last is on top.
let _order = 0;
export const nextOrder = () => ++_order;
// The registered windows (ui/enhancedOverlays.js) say whether they hold anything and how the newest one closes.
let _overlays = { top: () => null, close: () => false };
export function bridgeOverlays(o) { _overlays = o; }
// Whether a key means the quick dial (Tab by default); ui/enhancedOverlays.js sets it from the bindings.
let _quickDial = (e) => e.key === 'Tab' || e.code === 'Tab';
export function setQuickDialKey(fn) { if (typeof fn === 'function') _quickDial = fn; }

// The newest piece over the game: a kit layer or a registered window.
function newest(s) {
  const layer = s.layers[s.layers.length - 1] ?? null;
  const entry = _overlays.top();
  if (!entry) return layer ? { layer } : null;
  return !layer || entry.order > layer.order ? { entry } : { layer };
}

// The first hearing, in capture on the window, before any window's own key listener: the newest piece decides.
// A kit layer on top takes Escape and Tab here, so a dialog over the pack closes before the pack hears the key.
// A registered window on top takes Tab here; its Escape goes on to its own listener, which steps back first.
function onFirstKey(doc, e) {
  const top = newest(stackOf(doc));
  if (!top) return;
  if (isEscape(e)) {
    if (!top.layer) return;
    // A modal layer that refuses Escape (the name window) keeps it from what is under it too.
    if (top.layer.escape === false) { if (top.layer.modal) e.stopImmediatePropagation(); return; }
    e.preventDefault();
    e.stopImmediatePropagation();
    top.layer.handle.close('escape');
    return;
  }
  if (e.metaKey || isTextEntry(e.target) || !_quickDial(e)) return;
  const literalTab = e.key === 'Tab' || e.code === 'Tab';
  const closes = top.entry ? (top.entry.tabCloses || !literalTab) : top.layer.tab;
  if (!closes) return;
  e.preventDefault();
  e.stopImmediatePropagation();
  if (e.repeat) return;
  if (top.entry) _overlays.close();
  else top.layer.handle.close('tab');
}

// Installs the first hearing on a window. The page's entry (src/main.js) imports this module first, so this
// listener is the window's first capture listener for keydown and hears every key before the windows do.
const _installed = new WeakSet();
export function installCloseStack(win = globalThis.window) {
  if (!win?.addEventListener || !win.document || _installed.has(win)) return false;
  _installed.add(win);
  win.addEventListener('keydown', (e) => onFirstKey(win.document, e), true);
  return true;
}
installCloseStack();

function listen(doc, s) {
  if (s.onKey) return;
  // The second hearing, in capture on the document: what no window's own listener took. A registered window on
  // top that let its Escape through leaves it to the newest kit layer under it (a kit window that also registers).
  s.onKey = (e) => {
    const top = s.layers[s.layers.length - 1];
    if (!top) return;
    if (isEscape(e)) {
      if (top.escape === false) return;
      // The top layer takes it: nothing under it, the game's pause included, hears this Escape.
      e.preventDefault();
      e.stopImmediatePropagation();
      top.handle.close('escape');
      return;
    }
    if (e.key === 'Tab' && top.modal) trapTab(e, top.node, doc);
    // A modal layer keeps the game's keys from the game while it stands.
    if (top.modal && !top.node.contains(e.target)) e.stopImmediatePropagation();
  };
  s.onDown = (e) => {
    const top = s.layers[s.layers.length - 1];
    if (!top || !top.outside) return;
    const inside = top.node.contains(e.target) || top.anchor?.contains?.(e.target);
    if (!inside) top.handle.close('outside');
  };
  doc.addEventListener('keydown', s.onKey, true);
  doc.addEventListener('pointerdown', s.onDown, true);
}

function unlisten(doc, s) {
  if (!s.onKey || s.layers.length) return;
  doc.removeEventListener('keydown', s.onKey, true);
  doc.removeEventListener('pointerdown', s.onDown, true);
  s.onKey = null; s.onDown = null;
}

function trapTab(e, node, doc) {
  const items = [...node.querySelectorAll(FOCUSABLE)].filter((n) => n.offsetParent !== null || n === doc.activeElement);
  if (!items.length) { e.preventDefault(); return; }
  const first = items[0], last = items[items.length - 1];
  const at = doc.activeElement;
  if (e.shiftKey && (at === first || !node.contains(at))) { e.preventDefault(); last.focus(); }
  else if (!e.shiftKey && (at === last || !node.contains(at))) { e.preventDefault(); first.focus(); }
}

// Stands a node over the game and keeps it until closed. `modal` holds focus inside and keeps keys from what is
// under it; `escape` (on by default) lets Escape and the controller's back close it; `outside` lets a press outside
// close it, `anchor` aside (a menu's own button); `tab` lets the quick dial key (Tab) close it, by default a window
// that is not modal. `rung` names its place on the ladder (ui/kit/layers.js). onClose is called once as it closes
// with why ('escape', 'tab', 'outside', ...), and returning false keeps it open. `focus` takes focus as it opens.
/**
 * @param {{ node: HTMLElement, host?: HTMLElement | null, modal?: boolean, escape?: boolean, outside?: boolean, anchor?: HTMLElement | null, tab?: boolean, rung?: keyof typeof Z, onClose?: ((why: string) => (void | false)) | null, focus?: HTMLElement | string | null, motion?: string | null }} o
 * @returns {{ node: HTMLElement, close: (why?: string) => boolean, isOpen: () => boolean, toFront: () => void }}
 */
export function openLayer({ node, host = null, modal = false, escape = true, outside = false, anchor = null, tab = !modal,
  rung = modal ? 'modal' : 'window', onClose = null, focus = null, motion = null } = {}) {
  const doc = node.ownerDocument;
  const s = stackOf(doc);
  const before = doc.activeElement;
  const layer = { node, modal, escape, outside, anchor, tab, rung, handle: null, open: true, order: nextOrder() };
  const place = () => {
    // Four may share a rung (LAYERS_PER_RUNG) without reaching the next one.
    const order = s.layers.filter((l) => l.rung === rung).indexOf(layer);
    node.style.zIndex = String((Z[rung] ?? Z.window) + Math.max(0, Math.min(order, LAYERS_PER_RUNG - 1)));
  };
  layer.handle = {
    node,
    isOpen: () => layer.open,
    toFront() {
      if (!layer.open) return;
      const i = s.layers.indexOf(layer);
      layer.order = nextOrder();
      if (i >= 0 && i !== s.layers.length - 1) { s.layers.splice(i, 1); s.layers.push(layer); for (const l of s.layers) l.place(); }
    },
    close(why = 'closed') {
      if (!layer.open) return false;
      if (onClose?.(why) === false) return false;
      layer.open = false;
      const i = s.layers.indexOf(layer);
      if (i >= 0) s.layers.splice(i, 1);
      unlisten(doc, s);
      node.remove();
      // Focus goes back where it was, so the keyboard and the pad carry on from there.
      if (before?.isConnected && typeof before.focus === 'function') { try { before.focus({ preventScroll: true }); } catch { /* gone */ } }
      return true;
    },
  };
  layer.place = place;
  s.layers.push(layer);
  if (!node.isConnected) (host ?? doc.body).append(node);
  if (modal) {
    node.setAttribute('aria-modal', 'true');
    if (!node.getAttribute('role')) node.setAttribute('role', 'dialog');
    // What is typed in a modal layer is the layer's: the game under it hears none of it.
    for (const type of ['keydown', 'keyup', 'keypress']) node.addEventListener(type, (e) => { if (!isEscape(e)) e.stopPropagation(); });
    // And so is a press on it: the game hears the mouse on the window itself (ui/worldKeys.js), so a press on a reply
    // reached the world under the window, which used whatever stood under the crosshair (a quest character's
    // conversation opened again behind its own window). The release still goes through, so a held button lets go.
    node.addEventListener('mousedown', (e) => { e.stopPropagation(); });
  }
  place();
  listen(doc, s);
  if (motion) play(node.querySelector('.ui-window') ?? node, motion);
  const target = typeof focus === 'string' ? node.querySelector(focus) : focus;
  const first = target ?? (modal ? node.querySelector(FOCUSABLE) : null);
  if (first) { try { first.focus({ preventScroll: true }); } catch { /* not focusable */ } }
  return layer.handle;
}

export const openLayerCount = (doc = globalThis.document) => (doc ? stackOf(doc).layers.length : 0);
// True while a window stands open (a window, a dialog or a question; not a menu): the controller then drives the cursor,
// not the character (ui/gamepadInput.js).
const WINDOW_RUNGS = new Set(['window', 'windowOver', 'modal', 'system']);
export const windowLayerOpen = (doc = globalThis.document) => !!doc && stackOf(doc).layers.some((l) => WINDOW_RUNGS.has(l.rung));
export const topLayer = (doc = globalThis.document) => { const l = stackOf(doc).layers; return l.length ? l[l.length - 1].handle : null; };

// Closes every layer, top first: a scene change, a sign-out. A layer whose onClose refuses stays.
export function closeAllLayers(doc = globalThis.document, why = 'cleared') {
  if (!doc) return 0;
  const s = stackOf(doc);
  let n = 0;
  for (const l of [...s.layers].reverse()) if (l.handle.close(why)) n++;
  return n;
}
