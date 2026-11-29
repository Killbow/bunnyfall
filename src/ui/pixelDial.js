import { injectEnhancedStyle, injectEnhancedFonts } from './enhancedStyle.js';
import { closeTopOverlay, registerOverlay } from './enhancedOverlays.js';
import { isEnhanced } from './uiSkin.js';
import { requestLook } from '../player/pointerLock.js';
import { eventMeans } from './input.js';
import { t } from './textManager.js';

const el = (t, cls, txt) => {
  const n = document.createElement(t);
  if (cls) n.className = cls;
  if (txt != null) n.textContent = txt;
  return n;
};

const DIRS = Object.freeze({
  n: { keys: ['ArrowUp', 'w', 'W'] },
  e: { keys: ['ArrowRight', 'd', 'D'] },
  s: { keys: ['ArrowDown', 's', 'S'] },
  w: { keys: ['ArrowLeft', 'a', 'A'] },
});

export function mountPixelDial(hostEl, { entries = [], onClose = () => {} } = {}) {
  injectEnhancedStyle();
  injectEnhancedFonts();

  let selected = null;
  let keyHandler = null;
  let unregister = null;

  const root = el('div', 'px-dial');
  const rose = el('div', 'px-rose');
  for (const c of ['tl', 'tr', 'bl', 'br']) rose.append(el('span', `px-gem px-corner px-${c}`));
  const knot = el('div', 'px-knotwrap');
  knot.append(el('span', 'px-knot px-knot-outer', '\u25c7'));
  knot.append(el('span', 'px-knot px-knot-mid', '\u25c6'));
  knot.append(el('span', 'px-knot px-knot-core', '\u25c6'));
  rose.append(knot);

  const byDir = {};
  for (const entry of entries) {
    if (!DIRS[entry.dir] || byDir[entry.dir]) continue;
    byDir[entry.dir] = entry;
    const arm = el('button', `px-arm px-${entry.dir}`);
    arm.append(el('span', 'px-term', '\u25c7'));
    arm.append(el('span', 'px-c', '\u25c6'), document.createTextNode(entry.label));
    arm.onmouseenter = () => select(entry.dir);
    arm.onclick = () => commit(entry.dir);
    rose.append(arm);
  }
  root.append(rose);
  root.append(el('p', 'px-dialhint', t('dial.hint', 'Arrows choose \u00b7 Enter opens \u00b7 Tab closes')));
  requestAnimationFrame(() => requestAnimationFrame(() => root.classList.add('on')));

  root.onclick = (e) => { if (e.target === root) close(); };

  function select(dir) {
    selected = dir;
    for (const d of Object.keys(byDir)) {
      rose.querySelector(`.px-${d}`)?.classList.toggle('on', d === dir);
    }
  }

  function commit(dir) {
    const entry = byDir[dir ?? selected];
    if (!entry) return;
    // Closes before opening, so the window it opens does not find the dial still taking keys.
    close();
    entry.open();
  }

  function close() { unmount(); onClose(); }

  function unmount() {
    if (keyHandler) globalThis.removeEventListener('keydown', keyHandler, { capture: true });
    keyHandler = null;
    unregister?.(); unregister = null;
    root.remove();
  }

  keyHandler = (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); return; }
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); commit(); return; }
    if (eventMeans(e, 'QuickDial')) { e.preventDefault(); e.stopPropagation(); if (!e.repeat) close(); return; }
    for (const [dir, { keys }] of Object.entries(DIRS)) {
      if (keys.includes(e.key)) {
        e.preventDefault(); e.stopPropagation();
        if (byDir[dir]) select(dir);
        return;
      }
    }
  };
  globalThis.addEventListener('keydown', keyHandler, { capture: true });
  // Registered after the key handler, so on Tab the dial closes itself before the stack's Tab arm runs.
  unregister = registerOverlay(close);

  hostEl.append(root);
  return { unmount };
}

let _open = null;
let _onOpen = null;
export function setDialOpenHook(fn) { _onOpen = typeof fn === 'function' ? fn : null; }

export function openPixelDial(entries) {
  if (!isEnhanced() || typeof document === 'undefined') return false;
  if (_open) { _open.unmount(); _open = null; return true; }
  // Tab puts away what the dial opened before it raises the dial again.
  if (closeTopOverlay()) return true;
  try { _onOpen?.(); } catch (e) { console.warn('[dial] open hook:', e?.message ?? e); }
  const lockEl = document.pointerLockElement;
  document.exitPointerLock?.();
  const handle = mountPixelDial(document.body, {
    entries,
    onClose: () => { _open = null; if (lockEl) requestLook(lockEl); },
  });
  const inner = handle.unmount;
  handle.unmount = () => { inner(); _open = null; };
  _open = handle;
  return true;
}
