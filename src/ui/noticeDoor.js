// @ts-check
import { mountEnhancedChunk } from './enhancedChunk.js';
import { registerOverlay } from './enhancedOverlays.js';
import { noteFirstUse } from './tutorials.js';
import { lineBoard } from '../systems/quest/questlineOffers.js';

/** @type {any} */ let _open = null;
export const noticeDoorOpen = () => !!_open && !_open.done;
export function closeNoticeDoor() { const was = noticeDoorOpen(); _open?.dispose(); return was; }

/**
 * @param {any} deps
 * @returns {any}
 */
export function createNoticeOverlay(deps) {
  noteFirstUse('notice-board');
  if (typeof document === 'undefined') return null;
  _open?.dispose();
  let fired = false;
  let view = null;
  const host = document.createElement('div');
  host.id = 'notice-board-host';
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
    wheel() {},
    hover() {},
    tick() {},
    draw() { },
    dispose() { close(); },
    repaint() { view?.repaint(); },
  };
  _open = overlay;
  mountEnhancedChunk({
    load: () => import('./noticeWindow.js'),
    mount: (m) => { view = m.mountNoticeBoard(host, { questlines: lineBoard, ...deps, onExit: close }); },
    alive: () => !fired, host, onDismiss: () => { close(); }, label: 'notice-board',
  });
  return overlay;
}
