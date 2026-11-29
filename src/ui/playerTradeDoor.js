import { mountEnhancedChunk } from './enhancedChunk.js';
import { registerOverlay } from './enhancedOverlays.js';
import { noteFirstUse } from './tutorials.js';

export const playerTradeReady = () => typeof document !== 'undefined';

export function createPlayerTradeWindow(session, deps) {
  noteFirstUse('player-trade');
  if (!playerTradeReady()) return null;
  let fired = false, view = null;
  const host = document.createElement('div');
  host.id = 'enhanced-player-trade';
  host.style.cssText = 'position:fixed;inset:0;z-index:13;background:transparent;overflow:hidden';
  document.body.append(host);
  let unregister = () => {};
  const close = () => {
    if (fired) return;
    unregister(); view?.unmount(); view = null; host.remove();
    // `done` must not read true while the DOM is still up, so the flag is set last.
    fired = true;
  };
  unregister = registerOverlay(() => { if (session.phase === 'open') session.cancel(); close(); });
  const overlay = {
    isChoiceWindow: true,
    hooks: {},
    get done() { return fired; },
    repaint() { view?.repaint(); },
    input() { },
    click() { },
    wheel() { },
    hover() { },
    tick() { },
    draw() { },
    dispose() { if (session.phase === 'open') session.cancel(); close(); },
  };
  mountEnhancedChunk({
    load: () => import('./enhancedPlayerTrade.js'),
    mount: ({ mountEnhancedPlayerTrade }) => { view = mountEnhancedPlayerTrade(host, { session, deps: { ...deps, onExit: close } }); },
    alive: () => !fired, host, onDismiss: () => { host.remove(); fired = true; }, label: 'player trade',
  });
  return overlay;
}
