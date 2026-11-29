// @ts-check
import { bindings } from './input.js';
import { getBinding } from './inputActions.js';
import { isEnhancedPlus } from './uiSkin.js';
import { plusDpadMap, DPAD_CODES } from './plusPad.js';
import { hdGlyphName } from './padGlyphsHD.js';

export function glassPadWords(padHand) {
  const code = getBinding(bindings(), 'Spyglass', false);
  if (code && /^Joystick/.test(code)) return hdGlyphName(padHand, code);
  if (!isEnhancedPlus()) return null;
  for (const [dir, m] of Object.entries(plusDpadMap())) {
    if (m.tap === 'Spyglass') return hdGlyphName(padHand, DPAD_CODES[dir]);
    if (m.hold === 'Spyglass') return `Hold ${hdGlyphName(padHand, DPAD_CODES[dir])}`;
  }
  return null;
}
