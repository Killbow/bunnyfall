// @ts-check
// BUNNYFALL: the Merchant's Counter's windows (ui/counterWindow.js, ui/counterClerkWindow.js) as kit windows standing in
// the game's overlay slot. The kit (ui/kit/kit.js openWindow) builds and stacks the window, so whichever theme the
// player wears paints it, Escape and the controller's back close it once, and focus returns where it was. This adds
// what the world's slot (talk/townTalk.js showOverlay) asks of a window: `done`, `input`, `dispose`, the game's
// close-the-top-window key (ui/enhancedOverlays.js registerOverlay), and the window's own keys while it has focus.
// The windows bring no sheet: kit roles and tokens paint them, and their few layout rules are written on the pieces.
import { openWindow } from './kit/kit.js';
import { registerOverlay } from './enhancedOverlays.js';
import { releaseLook } from '../player/pointerLock.js';

/**
 * @param {{ id: string, title: string, sub?: string | null, size?: 'sm' | 'md' | 'lg', foot?: any, keys?: string[], onClose?: () => void }} o
 * `foot`: the window's buttons, the primary last. `keys`: the codes the window answers while focus is in it (Escape
 * is the kit's); each goes to `overlay.input`. `onClose`: called once, however the window closes.
 * @returns {{ win: any, overlay: any, close: () => void, keepFocus: () => void } | null}
 * `keepFocus()`: after a repaint that disabled the focused button, gives focus back to the window, so its keys answer.
 */
export function openCounterWindow({ id, title, sub = null, size = 'md', foot = null, keys = [], onClose = () => {} }) {
  const doc = globalThis.document;
  if (!doc?.body) return null;
  let done = false, unregister = () => {};
  /** @type {any} */ let win = null;
  const keepFocus = () => { if (!done && win && !win.node.contains(doc.activeElement)) win.node.focus({ preventScroll: true }); };
  const overlay = {
    isChoiceWindow: true,
    get done() { return done; },
    /** @param {string} code */
    input(code) { if (code === 'Escape') close(); },
    draw() {}, click() { return true; }, wheel() {}, hover() {}, tick() {},
    dispose() { close(); },
  };
  function close() { win?.close('closed'); }
  win = openWindow({
    doc, modal: true, size, id, title, sub, foot,
    onClose: () => { if (done) return; done = true; unregister(); onClose(); },
  });
  // A press on the window is the window's, not the game's (no mouselook grab, no swing).
  for (const type of ['pointerdown', 'pointerup', 'mousedown', 'mouseup', 'click', 'wheel', 'contextmenu']) {
    win.shell.addEventListener(type, (/** @type {Event} */ e) => { e.stopPropagation(); if (type === 'contextmenu') e.preventDefault(); });
  }
  // A press on the dimmed backdrop around the window keeps focus where it was (in the window), so its keys still
  // answer; the modal layer would otherwise drop focus on the page and keep every key from the window.
  for (const type of ['pointerdown', 'mousedown']) {
    win.shell.addEventListener(type, (/** @type {Event} */ e) => { if (!win.node.contains(/** @type {Node} */ (e.target))) { e.preventDefault(); keepFocus(); } });
  }
  // A press on the window's paper keeps focus in the window, so its keys still answer.
  win.node.tabIndex = -1;
  win.node.style.outline = 'none';
  // A narrow screen wraps the title rather than cutting it.
  win.titleEl.style.whiteSpace = 'normal';
  win.shell.addEventListener('keydown', (/** @type {KeyboardEvent} */ e) => {
    if (e.repeat || e.altKey || e.ctrlKey || e.metaKey || !keys.includes(e.code)) return;
    e.preventDefault();
    overlay.input(e.code);
  });
  unregister = registerOverlay(close);
  releaseLook();
  return { win, overlay, close, keepFocus };
}
