import { eventMeans } from './input.js';

const stack = [];

let _listening = false;

function onTab(e) {
  if (e.metaKey || !eventMeans(e, 'QuickDial')) return;
  const t = e.target;
  if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return;
  if (!stack.length) return;
  if (e.code === 'Tab' && !stack.at(-1).tabCloses) return;
  e.preventDefault();
  e.stopPropagation();
  if (e.repeat) return;
  closeTopOverlay();
}

function listen() {
  if (_listening || typeof window === 'undefined') return;
  window.addEventListener('keydown', onTab, true);
  _listening = true;
}

function unlisten() {
  if (!_listening || typeof window === 'undefined') return;
  window.removeEventListener('keydown', onTab, true);
  _listening = false;
}

export function registerOverlay(close, { tabCloses = true } = {}) {
  if (typeof close !== 'function') return () => {};
  const entry = { close, tabCloses };
  stack.push(entry);
  listen();
  return () => {
    const i = stack.indexOf(entry);
    if (i >= 0) stack.splice(i, 1);
    if (!stack.length) unlisten();
  };
}

export const overlayOpen = () => stack.length > 0;

export function closeTopOverlay() {
  const entry = stack.pop();
  if (!entry) { unlisten(); return false; }
  try { entry.close(); } catch { }
  if (!stack.length) unlisten();
  return true;
}

export function clearOverlays() { stack.length = 0; unlisten(); }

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
