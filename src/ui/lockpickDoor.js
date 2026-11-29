// @ts-check
import { registerOverlay } from './enhancedOverlays.js';
import { mountLockpickWindow, lockKeyAct } from './lockpickWindow.js';

let _open = null;
export const lockpickDoorOpen = () => !!_open && !_open.done;
export function closeLockpickDoor() {
  const was = lockpickDoorOpen();
  _open?.dispose();
  return was;
}

/**
 * @param {any} deps
 * @returns {any}
 */
export function createLockpickOverlay(deps) {
  if (typeof document === 'undefined') return null;
  _open?.dispose();
  let fired = false;
  /** @type {any} */
  let view = null;
  const host = document.createElement('div');
  host.id = 'lockpick-host';
  document.body.append(host);
  try { if (document.pointerLockElement) document.exitPointerLock?.(); } catch { }
  let unregister = () => {};
  const close = (self = false) => {
    if (fired) return;
    unregister();
    view?.unmount();
    view = null;
    host.remove();
    fired = true;
    if (_open === overlay) _open = null;
    deps.onClose?.(self);
  };
  unregister = registerOverlay(() => close(true));
  const overlay = {
    isChoiceWindow: true,
    get done() { return fired; },
    input(a) {
      if (a === 'back' || a === 'Escape') { close(true); return; }
      const k = a === 'up' || a === 'confirm' || a === 'select' ? 'press' : a === 'left' || a === 'right' ? a : lockKeyAct(String(a ?? ''));
      if (k) view?.act(k);
    },
    click() { },
    wheel() {},
    hover() {},
    tick() { },
    draw() { },
    dispose() { close(false); },
    shut() { close(true); },
    repaint() { view?.repaint(); },
    out() { view?.out(); },
  };
  _open = overlay;
  view = mountLockpickWindow(host, { ...deps, onExit: () => close(true), onGone: () => close(false) });
  return overlay;
}
