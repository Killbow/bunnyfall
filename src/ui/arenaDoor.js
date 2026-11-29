// @ts-check
import { mountEnhancedChunk } from './enhancedChunk.js';
import { registerOverlay } from './enhancedOverlays.js';
import { noteFirstUse } from './tutorials.js';

let _open = null;
export const ARENA_DOOR_REFRESH_S = 1;
export const arenaDoorOpen = () => !!_open && !_open.done;
export function closeArenaDoor() {
  const was = arenaDoorOpen();
  _open?.dispose();
  return was;
}

/**
 * @param {any} deps
 * @returns {any}
 */
export function createArenaOverlay(deps) {
  noteFirstUse('arena');
  if (typeof document === 'undefined') return null;
  _open?.dispose();
  let fired = false;
  let view = null;
  let since = 0;
  const host = document.createElement('div');
  host.id = 'arena-window-host';
  host.style.cssText = 'position:fixed;inset:0;z-index:13;background:transparent;overflow:hidden';
  document.body.append(host);
  let unregister = () => {};
  const close = () => {
    if (fired) return;
    unregister();
    view?.unmount();
    view = null;
    host.remove();
    fired = true;
    if (_open === overlay) _open = null;
    deps.onClose?.();
  };
  unregister = registerOverlay(close);
  const overlay = {
    isChoiceWindow: true,
    get done() { return fired; },
    input() { },
    click() { },
    wheel() { },
    hover() { },
    tick(dt = 0) {
      since += Number(dt) || 0;
      if (since < ARENA_DOOR_REFRESH_S) return;
      since = 0;
      view?.refresh?.();
    },
    draw() { },
    dispose() { close(); },
    repaint() { view?.repaint(); },
    page() { return view?.page?.() ?? null; },
  };
  _open = overlay;
  mountEnhancedChunk({
    load: () => import('./arenaWindow.js'),
    mount: ({ mountArenaWindow }) => { view = mountArenaWindow(host, { ...deps, onExit: close }); },
    alive: () => !fired, host, onDismiss: () => { close(); }, label: 'arena',
  });
  return overlay;
}
