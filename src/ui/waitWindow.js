import { nativeMetrics } from './nativePanel.js';
import { t } from './textManager.js';
import { layoutMessageBox, drawMessageBox } from './messageBox.js';
import { noticeFrame, noticeRelease } from './enhancedNotice.js';

export const BUSY_DOTS = 12;

export class WaitWindow {
  constructor({ busy = t('wait.timePasses', 'Time passes...'), seconds = 4, onClosed = null, interruptWhen = null } = {}) {
    this.done = false;
    this.seconds = Math.max(0.01, seconds);
    this.busy = busy;
    this._elapsed = 0;
    this._interruptWhen = interruptWhen;
    this._onClosed = onClosed;
  }

  get progress() { return Math.min(1, this._elapsed / this.seconds); }
  get remaining() { return Math.max(0, this.seconds - this._elapsed); }
  extend(seconds) { if (!this.done && seconds > 0) this.seconds += seconds; }
  get dots() { return '.'.repeat(Math.min(BUSY_DOTS, Math.floor(this.progress * BUSY_DOTS) + 1)); }
  dispose() { this._end(false); }

  _end(finished) {
    if (this.done) return;
    this.done = true;
    // Release the panel before the close hook, which may raise the next box.
    noticeRelease(this);
    this._onClosed?.(finished);
  }

  tick(dt) {
    if (this.done) return;
    if (this._interruptWhen?.()) { this._end(false); return; }
    this._elapsed += Math.max(0, dt || 0);
    if (this._elapsed >= this.seconds) this._end(true);
  }

  input() {}
  click() { return true; }
  // Move and release are taken and ignored, or townTalk answers not mine and a locked look turns the camera later.
  hover() {}
  release() {}

  draw(renderer, canvas, font) {
    const m = nativeMetrics(canvas);
    const rows = [{ text: this.busy, center: true }, { text: this.dots, center: true }];
    const sizing = [{ text: this.busy, center: true }, { text: '.'.repeat(BUSY_DOTS), center: true }];
    // No hold flag: the page draws every frame, so the watchdog frees a panel whose host dropped the window.
    if (noticeFrame(this, rows, { hint: false })) { this._box = null; return; }
    this._box = layoutMessageBox(font, rows, [], { sizingRows: sizing });
    drawMessageBox(renderer, m, font, this._box);
  }
}
