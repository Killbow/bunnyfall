// @ts-check
import { mountEnhancedChunk } from './enhancedChunk.js';
import { registerOverlay } from './enhancedOverlays.js';
import { noteFirstUse } from './tutorials.js';

let _open = null;
export const brokerDoorOpen = () => !!_open && !_open.done;
export function closeBrokerDoor() {
  const was = brokerDoorOpen();
  _open?.dispose();
  return was;
}
export const repaintBrokerDoor = () => { _open?.repaint(); };

/**
 * @param {any} deps
 * @returns {any}
 */
export function createBrokerOverlay(deps) {
  noteFirstUse('sigil-sets');
  if (typeof document === 'undefined') return null;
  _open?.dispose();
  let fired = false;
  let view = null;
  const host = document.createElement('div');
  host.id = 'broker-host';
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
    load: () => import('./brokerWindow.js'),
    mount: ({ mountBrokerWindow }) => { view = mountBrokerWindow(host, { ...deps, onExit: close }); },
    alive: () => !fired, host, onDismiss: () => { close(); }, label: 'broker',
  });
  return overlay;
}
