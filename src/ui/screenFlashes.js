// Screen flashes (READ-03): one Accessibility choice for the red damage flash, the near-death flicker and the hurt
// edge's flash. Full is Daggerfall Unity's look; Reduced keeps a dimmer flash and only the slow flicker (well under
// 3 reversals a second); Off draws none of them. Reduced motion, wherever it comes from, also holds the hurt edge's
// low-health heartbeat still.
import { getPref } from './uiPrefs.js';
import { motionReduced } from './kit/motion.js';

export const SCREEN_FLASHES = Object.freeze(['full', 'reduced', 'off']);
export const REDUCED_FLASH_SCALE = 0.4;

export function screenFlashes() {
  const v = getPref('screenFlashes');
  return SCREEN_FLASHES.includes(v) ? v : 'full';
}

/** How much of a full-screen or edge flash to draw: 1, REDUCED_FLASH_SCALE or 0. */
export function flashScale(mode = screenFlashes()) {
  return mode === 'off' ? 0 : mode === 'reduced' ? REDUCED_FLASH_SCALE : 1;
}

export const motionHeld = () => motionReduced();
