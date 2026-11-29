// @ts-check
import { mountEnhancedChunk } from './enhancedChunk.js';
import { registerOverlay } from './enhancedOverlays.js';
import { imbuePiece } from '../items/reforge.js';
import { noteFirstUse } from './tutorials.js';

let _open = null;
export const reforgeDoorOpen = () => !!_open && !_open.done;
export function closeReforgeDoor() {
  const was = reforgeDoorOpen();
  _open?.dispose();
  return was;
}

/**
 * @param {any} deps
 * @returns {any}
 */
export function createReforgeOverlay(deps) {
  noteFirstUse('reforge');
  if (typeof document === 'undefined') return null;
  _open?.dispose();
  let fired = false;
  let view = null;
  const host = document.createElement('div');
  host.id = 'reforge-host';
  host.style.cssText = 'position:fixed;inset:0;z-index:13;background:transparent;overflow:hidden';
  document.body.append(host);
  let unregister = () => {};
  const close = () => {
    if (fired) return;
    unregister();
    view?.unmount();
    view = null;
    host.remove();
    // Set after the DOM is removed, so done never reads true while it is still up.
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
    load: () => import('./reforgeWindow.js'),
    mount: ({ mountReforgeWindow }) => { view = mountReforgeWindow(host, { imbue: (it, choices, flavour) => imbuePiece(it, deps.payer(), choices, flavour), ...deps, onExit: close }); },
    alive: () => !fired, host, onDismiss: () => { close(); }, label: 'reforge',
  });
  return overlay;
}
