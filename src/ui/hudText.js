import { drawText, measureText } from './text.js';
import { nativeMetrics, NATIVE_W, DEFAULT_TEXT_COLOR } from './nativePanel.js';
import { isEnhanced } from './uiSkin.js';
import { drawEnhancedToasts, releaseEnhancedToasts } from './enhancedNotice.js';
import { processGrammar } from './textManager.js';
import { timeScale } from '../world/timeScale.js';

let _hudTextSeq = 0;

export const HUD_TEXT_POP_DELAY = 1.0;
export const HUD_TEXT_MAX_ROWS = 7;
export const HUD_TEXT_SPACING = 1;
export const HUD_TEXT_RUBBERBAND = 0.8;
export const HUD_TEXT_TOP = 4;

export class HudText {
  constructor(key = null) {
    this.key = `${key ?? 'hud'}${++_hudTextSeq}`;
    this.covered = false;
    this.lines = [];
    this._nextId = 0;
    this.timer = 0;
    this.nextPopDelay = HUD_TEXT_POP_DELAY;
    this.onMessage = null;
  }

  add(text, delayInSeconds = HUD_TEXT_POP_DELAY) {
    const pgText = processGrammar(text);
    if (String(pgText ?? '').trim() === '') return;
    const back = this.lines[this.lines.length - 1];
    if (back && back.text === pgText) {
      if (this.lines.length > 1) return;
      if (this.timer >= 0) this.timer = Math.max(this.timer, delayInSeconds);
      else this.nextPopDelay = Math.max(this.nextPopDelay, delayInSeconds);
      return;
    }
    if (this.lines.length === 0) this.timer = delayInSeconds;
    else if (this.timer >= 0) this.timer = Math.max(this.timer, delayInSeconds);
    else this.nextPopDelay = Math.max(this.nextPopDelay, delayInSeconds);
    this.lines.push({ id: ++this._nextId, text: pgText });
    this.onMessage?.(pgText);
  }

  tick(frameDt) {
    if (!this.lines.length) return;
    const dt = frameDt * timeScale();
    const rowsLate = this.lines.length - HUD_TEXT_MAX_ROWS;
    this.timer -= rowsLate > 0 ? dt * (1 + HUD_TEXT_RUBBERBAND * rowsLate) : dt;
    while (this.lines.length && this.timer < -HUD_TEXT_POP_DELAY) {
      this.timer += this.nextPopDelay;
      this.lines.shift();
      this.nextPopDelay = HUD_TEXT_POP_DELAY;
    }
  }

  frame() {
    const maxCount = Math.min(this.lines.length, HUD_TEXT_MAX_ROWS);
    // DFU paints maxRows + 1 rows (its loop breaks after the count passes); frame() and draw() must agree.
    const drawn = this.lines.slice(0, maxCount + 1);
    return {
      rows: drawn.map((l) => l.text),
      ids: drawn.map((l) => l.id),
      slide: this.timer < 0 ? this.timer / HUD_TEXT_POP_DELAY : 0,
    };
  }

  hide() {
    if (isEnhanced() && typeof document !== 'undefined') drawEnhancedToasts({ rows: [], ids: [], slide: 0, visible: false }, undefined, this.key);
  }

  dispose() {
    if (typeof document !== 'undefined') releaseEnhancedToasts(this.key);
  }

  observe(covered) { this.covered = !!covered; }

  draw(renderer, canvas, font) {
    if (isEnhanced() && typeof document !== 'undefined') {
      drawEnhancedToasts({ ...this.frame(), visible: !this.covered }, undefined, this.key);
      return;
    }
    if (!font || !this.lines.length) return;
    const m = nativeMetrics(canvas);
    const rowH = font.fnt.fixedHeight;
    let y = HUD_TEXT_TOP;
    if (this.timer < 0) y += (rowH + HUD_TEXT_SPACING) * this.timer / HUD_TEXT_POP_DELAY;
    const maxCount = Math.min(this.lines.length, HUD_TEXT_MAX_ROWS);
    let count = 0;
    for (const l of this.lines) {
      const x = (NATIVE_W - measureText(font.fnt, l.text)) / 2;
      drawText(renderer, font, l.text, m.ox + x * m.s, m.oy + y * m.s, m.s, DEFAULT_TEXT_COLOR);
      y += rowH + HUD_TEXT_SPACING;
      if (++count > maxCount) break;
    }
  }
}
