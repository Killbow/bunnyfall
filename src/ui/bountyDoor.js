// @ts-check
import { mountEnhancedChunk } from './enhancedChunk.js';
import { registerOverlay } from './enhancedOverlays.js';
import { noteFirstUse } from './tutorials.js';

/** @type {any} */ let _open = null;
export const bountyDoorOpen = () => !!_open && !_open.done;
export function closeBountyDoor() { const was = bountyDoorOpen(); _open?.dispose(); return was; }

/**
 * @param {'board'|'notice'} kind
 * @param {any} deps
 * @returns {any}
 */
export function createBountyOverlay(kind, deps) {
  if (kind === 'board') noteFirstUse('bounties');
  if (typeof document === 'undefined') return null;
  _open?.dispose();
  let fired = false;
  let view = null;
  const host = document.createElement('div');
  host.id = `bounty-${kind}-host`;
  host.style.cssText = 'position:fixed;inset:0;z-index:13;background:transparent;overflow:hidden';
  document.body.append(host);
  let unregister = () => {};
  const close = (read = false) => {
    if (fired) return;
    unregister();
    deps.detach?.();
    view?.unmount();
    view = null;
    host.remove();
    fired = true;
    if (_open === overlay) _open = null;
    deps.onClose?.(read);
  };
  unregister = registerOverlay(() => close(true));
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
    load: () => import('./bountyWindow.js'),
    mount: (m) => {
      view = kind === 'notice' ? m.mountBountyNotice(host, { ...deps, onExit: () => close(true) }) : m.mountBountyBoard(host, { ...deps, onExit: () => close(true) });
      deps.attach?.(view);
    },
    alive: () => !fired, host, onDismiss: () => { close(false); }, label: `bounty-${kind}`,
  });
  return overlay;
}
