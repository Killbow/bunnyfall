import { nativeMetrics, drawImg, drawRect, shadowText, pointToNative, DEFAULT_TEXT_COLOR } from './nativePanel.js';
import { audio } from '../audio/audio.js';
import { SOUND } from '../audio/soundClips.js';

export const LOAD_CLASSIC_IMG = 'LOAD00I0.IMG';

export const SAVE_IMAGE_RECTS = Object.freeze([
  Object.freeze([40, 4, 80, 50]),
  Object.freeze([40, 69, 80, 50]),
  Object.freeze([40, 134, 80, 50]),
  Object.freeze([200, 4, 80, 50]),
  Object.freeze([200, 69, 80, 50]),
  Object.freeze([200, 134, 80, 50]),
]);

export const SAVE_TEXT_RECTS = Object.freeze([
  Object.freeze([1, 56, 158, 9]),
  Object.freeze([1, 121, 158, 9]),
  Object.freeze([1, 186, 158, 9]),
  Object.freeze([162, 56, 158, 9]),
  Object.freeze([162, 121, 158, 9]),
  Object.freeze([162, 186, 158, 9]),
]);

export const OUTLINE_RECTS = Object.freeze([
  Object.freeze([39, 3, 81, 51]),
  Object.freeze([39, 68, 81, 51]),
  Object.freeze([39, 133, 81, 51]),
  Object.freeze([199, 3, 81, 51]),
  Object.freeze([199, 68, 81, 51]),
  Object.freeze([199, 133, 81, 51]),
]);

export const LOAD_BUTTON_RECT = Object.freeze([126, 5, 68, 11]);
export const EXIT_BUTTON_RECT = Object.freeze([133, 150, 56, 19]);

const inRect = ([x, y, w, h], vx, vy) => vx >= x && vy >= y && vx < x + w && vy < y + h;

export class LoadClassicWindow {
  /**
   * @param {object|null} art
   * @param {Array} slots
   */
  constructor(art, slots) {
    this.art = art;
    this.slots = slots;
    this.selectedSaveGame = slots.findIndex((s) => !!s);
    this.done = false;
  }

  click(canvas, px, py, isDouble = false) {
    const m = nativeMetrics(canvas);
    const pt = pointToNative(m, px, py);
    if (!pt) return null;
    const [vx, vy] = pt;
    for (let i = 0; i < this.slots.length; i++) {
      if (!this.slots[i]) continue;
      if (inRect(SAVE_IMAGE_RECTS[i], vx, vy) || inRect(SAVE_TEXT_RECTS[i], vx, vy)) {
        audio.playOneShot(SOUND.ButtonClick, 1);
        this.selectedSaveGame = i;
        if (!isDouble) return { action: 'select', index: i };
        audio.playOneShot(SOUND.ButtonClick, 1);
        return { action: 'load', index: i };
      }
    }
    if (this.selectedSaveGame >= 0 && inRect(LOAD_BUTTON_RECT, vx, vy)) {
      audio.playOneShot(SOUND.ButtonClick, 1);
      return { action: 'load', index: this.selectedSaveGame };
    }
    if (inRect(EXIT_BUTTON_RECT, vx, vy)) return { action: 'exit' };
    return null;
  }

  draw(renderer, canvas) {
    const m = nativeMetrics(canvas);
    if (this.art?.bg) drawImg(renderer, this.art.bg, m, 0, 0);
    for (let i = 0; i < this.slots.length; i++) {
      const slot = this.slots[i];
      if (!slot) continue;
      if (slot.tex) {
        const [x, y, w, h] = SAVE_IMAGE_RECTS[i];
        renderer.drawScreenQuad(slot.tex, { x: m.ox + x * m.s, y: m.oy + y * m.s, w: w * m.s, h: h * m.s });
      }
      if (this.art?.font && slot.name) {
        const [tx, ty, tw] = SAVE_TEXT_RECTS[i];
        shadowText(renderer, this.art.font, slot.name, m, tx, ty + 1, { align: 'center', w: tw });
      }
    }
    if (this.selectedSaveGame >= 0) {
      const [x, y, w, h] = OUTLINE_RECTS[this.selectedSaveGame];
      drawRect(renderer, m, x, y, w, 1, DEFAULT_TEXT_COLOR);
      drawRect(renderer, m, x, y + h - 1, w, 1, DEFAULT_TEXT_COLOR);
      drawRect(renderer, m, x, y, 1, h, DEFAULT_TEXT_COLOR);
      drawRect(renderer, m, x + w - 1, y, 1, h, DEFAULT_TEXT_COLOR);
    }
  }
}
