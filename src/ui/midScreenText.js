import { drawText, measureText } from './text.js';
import { nativeMetrics, NATIVE_W, DEFAULT_TEXT_COLOR } from './nativePanel.js';
import { isEnhanced } from './uiSkin.js';
import { drawEnhancedMidText, midTextTopPx } from './enhancedHudText.js';
import { timeScale } from '../world/timeScale.js';

export const MID_SCREEN_TEXT_DEFAULT_Y = 146;
export const MID_SCREEN_TEXT_DEFAULT_DELAY = 1.5;
export const MID_SCREEN_TEXT_LARGE_HUD_MARGIN = 7;

export class MidScreenText {
  constructor() {
    this.text = '';
    this.timer = -1;
    this.delay = MID_SCREEN_TEXT_DEFAULT_DELAY;
    this.realTime = false;
    this.y = MID_SCREEN_TEXT_DEFAULT_Y;
    this.onMessage = null;
    this._screenHeight = 0;
    this._scale = 1;
    this._largeHudHeight = null;
  }

  observe(screenHeight, scale, largeHudHeight = null) {
    this._screenHeight = screenHeight;
    this._scale = scale || 1;
    this._largeHudHeight = largeHudHeight;
  }

  set(message, delayInSeconds = MID_SCREEN_TEXT_DEFAULT_DELAY, { realTime = false } = {}) {
    if (this._largeHudHeight !== null) {
      const offset = this._screenHeight - this._largeHudHeight;
      const localY = (offset / this._scale) - MID_SCREEN_TEXT_LARGE_HUD_MARGIN;
      this.y = localY < MID_SCREEN_TEXT_DEFAULT_Y ? Math.trunc(localY) : MID_SCREEN_TEXT_DEFAULT_Y;
    }
    this.text = message;
    this.timer = 0;
    this.delay = delayInSeconds;
    this.realTime = realTime;
    this.onMessage?.(message);
  }

  tick(dt) {
    if (this.timer === -1) return;
    this.timer += this.realTime ? dt : dt * timeScale();
    if (this.timer > this.delay) {
      this.timer = -1;
      this.text = '';
    }
  }

  draw(renderer, canvas, font) {
    if (isEnhanced() && typeof document !== 'undefined') {
      drawEnhancedMidText({ text: this.text, visible: true, top: midTextTopPx(canvas, this.y) });
      return;
    }
    if (!font || !this.text) return;
    const m = nativeMetrics(canvas);
    const x = (NATIVE_W - measureText(font.fnt, this.text)) / 2;
    drawText(renderer, font, this.text, m.ox + x * m.s, m.oy + this.y * m.s, m.s, DEFAULT_TEXT_COLOR);
  }

  hide() {
    if (isEnhanced() && typeof document !== 'undefined') drawEnhancedMidText({ text: '', visible: false });
  }

  _reset() {
    this.text = '';
    this.timer = -1;
    this.delay = MID_SCREEN_TEXT_DEFAULT_DELAY;
    this.realTime = false;
    this.y = MID_SCREEN_TEXT_DEFAULT_Y;
    this._screenHeight = 0;
    this._scale = 1;
    this._largeHudHeight = null;
  }
}

export const midScreenText = new MidScreenText();

export function setMidScreenText(message, delayInSeconds = MID_SCREEN_TEXT_DEFAULT_DELAY, opts = undefined) {
  midScreenText.set(message, delayInSeconds, opts);
}
