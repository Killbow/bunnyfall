// @ts-check
import { drawText, measureText } from './text.js';
import { nativeMetrics, NATIVE_W, DEFAULT_TEXT_COLOR } from './nativePanel.js';
import { isEnhanced } from './uiSkin.js';
import { drawEnhancedHudLabel, midTextTopPx } from './enhancedHudText.js';

export const HORSE_TOOLTIP_Y = 112;
export const ENHANCED_HORSE_TOOLTIP_ID = 'enhanced-horse-tooltip';

export class HorseNameTooltip {
  constructor() { this.text = ''; }
  set(text) { this.text = typeof text === 'string' ? text : ''; }
  draw(renderer, canvas, font) {
    if (isEnhanced() && typeof document !== 'undefined') {
      drawEnhancedHudLabel(ENHANCED_HORSE_TOOLTIP_ID, { text: this.text, visible: true, top: midTextTopPx(canvas, HORSE_TOOLTIP_Y) });
      return;
    }
    if (!font || !this.text) return;
    const m = nativeMetrics(canvas);
    const x = (NATIVE_W - measureText(font.fnt, this.text)) / 2;
    drawText(renderer, font, this.text, m.ox + x * m.s, m.oy + HORSE_TOOLTIP_Y * m.s, m.s, DEFAULT_TEXT_COLOR);
  }
  hide() {
    if (isEnhanced() && typeof document !== 'undefined') drawEnhancedHudLabel(ENHANCED_HORSE_TOOLTIP_ID, { text: '', visible: false });
  }
}

export const horseNameTooltip = new HorseNameTooltip();
