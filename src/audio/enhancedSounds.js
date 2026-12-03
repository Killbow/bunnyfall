import { getPref } from '../ui/uiPrefs.js';

export const ENHANCED_SOUNDS_KEY = 'soundEnhancements';

export function enhancedSoundsOn() {
  return !!getPref(ENHANCED_SOUNDS_KEY);
}
