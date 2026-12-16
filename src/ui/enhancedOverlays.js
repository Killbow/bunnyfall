import { eventMeans } from './input.js';
import { bridgeOverlays, nextOrder, setQuickDialKey } from './kit/layerStack.js';

// Windows that close themselves and keep their own Escape (it steps back through the window's states first). They
// share one order with the kit's layers, and the layer stack's first hearing (ui/kit/layerStack.js) closes the newest
// with the quick dial key: Tab only for those that ask for it, a rebound quick dial key for any.
const stack = [];

bridgeOverlays({ top: () => stack[stack.length - 1] ?? null, close: () => closeTopOverlay() });
setQuickDialKey((e) => eventMeans(e, 'QuickDial'));

export function registerOverlay(close, { tabCloses = true } = {}) {
  if (typeof close !== 'function') return () => {};
  const entry = { close, tabCloses, order: nextOrder() };
  stack.push(entry);
  return () => {
    const i = stack.indexOf(entry);
    if (i >= 0) stack.splice(i, 1);
  };
}

export const overlayOpen = () => stack.length > 0;

export function closeTopOverlay() {
  const entry = stack.pop();
  if (!entry) return false;
  try { entry.close(); } catch { }
  return true;
}

export function clearOverlays() { stack.length = 0; }

export function closeOnOutsideTap(shell, keep, close, { swallow = false } = {}) {
  if (!shell?.addEventListener) return () => {};
  const onDown = (e) => {
    if (e.button != null && e.button !== 0) return;
    const t = e.target;
    if (t && t !== shell && typeof t.closest === 'function' && t.closest(keep)) return;
    e.preventDefault?.();
    close(e);
    if (swallow) swallowTapClick(shell.ownerDocument ?? globalThis.document);
  };
  shell.addEventListener('pointerdown', onDown);
  return () => shell.removeEventListener('pointerdown', onDown);
}
export const TAP_CLICK_MS = 700;
export function swallowTapClick(doc) {
  if (!doc?.addEventListener) return;
  let timer = null, over = false;
  const done = () => { over = true; doc.removeEventListener('click', eat, true); doc.removeEventListener('pointerdown', done, true); if (timer) clearTimeout(timer); };
  const eat = (e) => { e.preventDefault?.(); e.stopPropagation?.(); e.stopImmediatePropagation?.(); done(); };
  doc.addEventListener('click', eat, true);
  setTimeout(() => { if (!over) doc.addEventListener('pointerdown', done, true); }, 0);
  timer = setTimeout(done, TAP_CLICK_MS);
}
