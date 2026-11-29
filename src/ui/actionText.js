import { drawText, measureText } from './text.js';
import { nativeMetrics } from './nativePanel.js';
import { layoutMessageBox, drawMessageBox, messageBoxArtLoaded } from './messageBox.js';
import { InputMessageBoxWindow } from './inputMessageBox.js';
import { noticeDraw, noticeRelease } from './enhancedNotice.js';
import { catchBoxClicks, releaseBoxClicks } from './boxClickCatcher.js';

export const MAX_INPUT = 20;

const PANEL = [0.05, 0.05, 0.09, 0.92];
const TEXT = [0.86, 0.82, 0.68, 1];

const flatten = (l) => {
  if (typeof l === 'string') return l;
  if (Array.isArray(l?.cells)) return l.cells.map((c) => c.text ?? '').join('  ');
  return l?.text ?? '';
};

function drawPanel(renderer, canvas, font, s, lines, extra = null) {
  const w = Math.max(...lines.map((l) => measureText(font.fnt, l)), extra ? measureText(font.fnt, extra) : 0) * s + 24 * s;
  const lineH = 12 * s;
  const h = (lines.length + (extra ? 2 : 0)) * lineH + 20 * s;
  const x = (canvas.width - w) / 2, y = (canvas.height - h) / 2;
  renderer.drawScreenQuad(null, { x, y, w, h }, undefined, PANEL);
  let ty = y + 12 * s;
  for (const l of lines) {
    drawText(renderer, font, l, x + 12 * s, ty, s, TEXT);
    ty += lineH;
  }
  return { x, y: ty + lineH, s };
}

export class ActionTextBox {
  constructor(lines, { highlightColor = undefined, previousWindow = true, pauseWhileOpen = true, noticeHint = undefined, onClose = null } = {}) {
    this.onClose = typeof onClose === 'function' ? onClose : null;
    this.lines = lines;
    this.highlightColor = highlightColor;
    this.done = false;
    this._next = [];
    this.previousWindow = previousWindow;
    this.pauseWhileOpen = pauseWhileOpen;
    this.noticeHint = noticeHint;
  }

  dispose() { this.onClose = null; noticeRelease(this); releaseBoxClicks(this); }

  addNext(lines) { this._next.push(lines); return this; }

  input() {
    if (this._next.length) { this.lines = this._next.shift(); return; }
    this.done = true;
    noticeRelease(this);
    releaseBoxClicks(this);
    const cb = this.onClose;
    this.onClose = null;
    if (cb) Promise.resolve().then(() => { try { cb(); } catch (e) { console.warn('[actionText] onClose threw', e); } });
  }

  click() { this.input(); return true; }

  draw(renderer, canvas, font, s) {
    catchBoxClicks(this);
    if (noticeDraw(this, this.lines)) return;
    if (messageBoxArtLoaded() && font) {
      const m = nativeMetrics(canvas);
      const box = layoutMessageBox(font, this.lines);
      const opts = this.highlightColor ? { highlightColor: this.highlightColor } : {};
      if (drawMessageBox(renderer, m, font, box, opts)) return;
    }
    drawPanel(renderer, canvas, font, s, this.lines.map(flatten));
  }
}

export class ActionInputBox extends InputMessageBoxWindow {
  constructor(lines, onInput) {
    super({ lines, label: ' > ', maxCharacters: MAX_INPUT, parchment: false, atTop: true, onSubmit: onInput });
    this.onInput = onInput;
    this.previousWindow = null;
  }
}
