import { isEnhanced } from './uiSkin.js';
import { mountEnhancedChunk } from './enhancedChunk.js';
import { registerOverlay } from './enhancedOverlays.js';
import { NativeTradeWindow, preloadTradeArt, tradeArtLoaded } from './nativeTrade.js';
import { racialSuppressInventory } from '../afflictions/lycanthropy.js';
import { messageBox } from './notify.js';
import { noteFirstUse } from './tutorials.js';
import { windowCovered } from './windowStack.js';

export { preloadTradeArt };

export function tradeDoorReady() {
  return isEnhanced() || tradeArtLoaded();
}

export function createTradeWindow(hooks = {}) {
  const sup = racialSuppressInventory(hooks.entity);
  if (sup) { messageBox(sup.text); return null; }
  noteFirstUse('shops');
  if (isEnhanced() && typeof document !== 'undefined') {
    return enhancedTradeOverlay(hooks);
  }
  return new NativeTradeWindow(hooks);
}

function enhancedTradeOverlay(hooks) {
  let fired = false;
  let view = null;

  const host = document.createElement('div');
  host.id = 'enhanced-trade';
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
  hooks.covered = () => windowCovered(overlay);

  mountEnhancedChunk({
    load: () => import('./enhancedTrade.js'),
    mount: ({ mountEnhancedTrade }) => {
      view = mountEnhancedTrade(host, hooks);
    },
    alive: () => !fired, host, onDismiss: () => { host.remove(); fired = true; }, label: 'trade',
  });

  return overlay;
}
