import { isEnhanced } from './uiSkin.js';
import { mountEnhancedChunk } from './enhancedChunk.js';
import { registerOverlay } from './enhancedOverlays.js';
import { TavernWindow, preloadTavernArt, tavernArtLoaded } from './tavernWindow.js';
import { noteFirstUse } from './tutorials.js';

export { preloadTavernArt };

export function tavernDoorReady() {
  return isEnhanced() || tavernArtLoaded();
}

export function createTavernWindow(hooks = {}) {
  noteFirstUse('tavern');
  if (isEnhanced() && typeof document !== 'undefined') {
    return enhancedTavernOverlay(hooks);
  }
  return new TavernWindow(hooks);
}

function enhancedTavernOverlay(hooks) {
  let fired = false;
  let view = null;

  const host = document.createElement('div');
  host.id = 'enhanced-tavern';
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
    hooks.onClose?.();
  };
  unregister = registerOverlay(close);

  hooks.onExit = close;
  const overlay = {
    isChoiceWindow: true,
    hooks,
    get done() { return fired; },
    input() { },
    click() { },
    wheel() { },
    hover() { },
    tick() { },
    draw() { },
    dispose() { close(); },
  };

  mountEnhancedChunk({
    load: () => import('./enhancedTavern.js'),
    mount: ({ mountEnhancedTavern }) => {
      view = mountEnhancedTavern(host, hooks);
    },
    alive: () => !fired, host, onDismiss: () => { host.remove(); fired = true; }, label: 'tavern',
  });

  return overlay;
}
