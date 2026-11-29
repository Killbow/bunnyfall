// @ts-check
import { mountEnhancedChunk } from '../enhancedChunk.js';
import { registerOverlay } from '../enhancedOverlays.js';
import { noteFirstUse } from '../tutorials.js';

let _open = /** @type {any} */ (null);
export const wardrobeDoorOpen = () => !!_open && !_open.done;
export function closeWardrobeDoor() {
  const was = wardrobeDoorOpen();
  _open?.dispose();
  return was;
}

/**
 * @param {any} deps
 * @returns {any}
 */
export function createWardrobeOverlay(deps) {
  noteFirstUse('shops');
  if (typeof document === 'undefined') return null;
  _open?.dispose();
  let fired = false;
  let view = /** @type {any} */ (null);
  const host = document.createElement('div');
  host.id = 'wardrobe-host';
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
    tick() { },
    draw() { },
    dispose() { close(); },
    repaint() { view?.repaint(); },
  };
  _open = overlay;
  mountEnhancedChunk({
    load: () => import('./wardrobeWindow.js'),
    mount: ({ mountWardrobeWindow }) => { view = mountWardrobeWindow(host, { ...deps, onExit: close }); },
    alive: () => !fired, host, onDismiss: () => { close(); }, label: 'wardrobe',
  });
  return overlay;
}
