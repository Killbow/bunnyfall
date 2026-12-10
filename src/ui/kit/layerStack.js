// The layer stack: the one keeper of the interface pieces that stand over the game outside the game's own window
// stack (ui/windowStack.js keeps those): dialogs, pickers, menus, the kit's own windows. It answers for their
// order, their focus, Escape, the controller's back (ui/menuPad.js and ui/gamepadInput.js send it as Escape) and
// their cleanup, so no piece keeps listeners of its own for these.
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

function listen(doc, s) {
  if (s.onKey) return;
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
// close it, `anchor` aside (a menu's own button). `rung` names its place on the ladder (ui/kit/layers.js). onClose
// is called once as it closes, and returning false keeps it open. `focus` takes focus as it opens.
/**
 * @param {{ node: HTMLElement, host?: HTMLElement | null, modal?: boolean, escape?: boolean, outside?: boolean, anchor?: HTMLElement | null, rung?: keyof typeof Z, onClose?: ((why: string) => (void | false)) | null, focus?: HTMLElement | string | null, motion?: string | null }} o
 * @returns {{ node: HTMLElement, close: (why?: string) => boolean, isOpen: () => boolean, toFront: () => void }}
 */
export function openLayer({ node, host = null, modal = false, escape = true, outside = false, anchor = null,
  rung = modal ? 'modal' : 'window', onClose = null, focus = null, motion = null } = {}) {
  const doc = node.ownerDocument;
  const s = stackOf(doc);
  const before = doc.activeElement;
  const layer = { node, modal, escape, outside, anchor, rung, handle: null, open: true };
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
export const topLayer = (doc = globalThis.document) => { const l = stackOf(doc).layers; return l.length ? l[l.length - 1].handle : null; };

// Closes every layer, top first: a scene change, a sign-out. A layer whose onClose refuses stays.
export function closeAllLayers(doc = globalThis.document, why = 'cleared') {
  if (!doc) return 0;
  const s = stackOf(doc);
  let n = 0;
  for (const l of [...s.layers].reverse()) if (l.handle.close(why)) n++;
  return n;
}
