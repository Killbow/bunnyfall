// @ts-check
import { isEnhanced } from './uiSkin.js';
import { registerOverlay } from './enhancedOverlays.js';
import { RestWindow, preloadRestArt } from './restWindow.js';
import { openEnhancedRest } from './enhancedRest.js';
import { noteFirstUse } from './tutorials.js';

export { preloadRestArt };

export function createRestWindow(deps, ignoreAllocatedBed = false) {
  noteFirstUse('rest');
  const mark = !!deps && Object.isExtensible(deps);
  const held = mark ? deps.bedPressed : undefined;
  // The window's open reads the flag, so it is set for the open alone and restored after.
  if (mark) deps.bedPressed = !!ignoreAllocatedBed;
  try {
    if (typeof document !== 'undefined' && (isEnhanced() || deps?.partyRest?.() === true)) return enhancedRestOverlay(deps, ignoreAllocatedBed);
    return new RestWindow(deps, ignoreAllocatedBed);
  } finally { if (mark) deps.bedPressed = held; }
}

function enhancedRestOverlay(deps, ignoreAllocatedBed = false) {
  const overlay = openEnhancedRest(deps, ignoreAllocatedBed);
  const bare = overlay.dispose;
  let unregister = () => {};
  let closedOnce = false;
  overlay.dispose = () => {
    // A close with no rest chosen tells its host once.
    const unrested = !overlay.session;
    unregister(); unregister = () => {}; bare?.();
    if (unrested && !closedOnce) { closedOnce = true; try { deps.onClosedUnrested?.(); } catch (err) { console.warn(`[rest] onClosedUnrested threw: ${err?.message ?? err}`); } }
  };
  // The stack's close tries stopOrClose first and disposes when the window has none or it returns false.
  unregister = registerOverlay(() => { if (!overlay.stopOrClose?.()) overlay.dispose(); });
  return overlay;
}
