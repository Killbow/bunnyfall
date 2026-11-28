import { nativeMetrics, shadowText, NATIVE_W } from './nativePanel.js';
import { layoutMessageBox, drawMessageBox, messageBoxArtLoaded } from './messageBox.js';
import { drawText, measureText } from './text.js';
import { typedChar } from './input.js';
import { normalizeCode } from './dialogShortcuts.js';
import { noteInputBoxClosed } from '../player/pointerLock.js';
import { isEnhanced } from './uiSkin.js';
import { drawEnhancedInputBox, releaseEnhancedInputBox } from './enhancedInputBox.js';

export const INPUT_BOX_HINT = 'Enter to accept \u00b7 Escape to cancel';

export const DEFAULT_INPUT_MAX = 31;

const PANEL = [0.05, 0.05, 0.09, 0.92];
const TEXT = [0.86, 0.82, 0.68, 1];
const DIM = [0.55, 0.52, 0.45, 1];

const SUBMIT = new Set(['confirm', 'Enter', 'NumpadEnter']);
const CANCEL = new Set(['back', 'Escape']);
const ERASE = new Set(['backspace', 'Backspace']);

/**
 * @typedef {object} InputMessageBoxOptions
 * @property {Array<string|object>} [lines]
 * @property {string} [label]
 * @property {string} [value]
 * @property {number} [maxCharacters]
 * @property {number} [widthOverride]
 * @property {boolean} [numeric]
 * @property {boolean} [parchment]
 * @property {boolean} [atTop]
 * @property {(value: string) => void} [onSubmit]
 * @property {() => void} [onCancel]
 */
let faceSeq = 0;
export class InputMessageBoxWindow {
  /** @param {InputMessageBoxOptions} [opts] */
  constructor({
    lines = [], label = '', value = '', maxCharacters = DEFAULT_INPUT_MAX, widthOverride = 0,
    numeric = false, parchment = true, atTop = false, onSubmit = null, onCancel = null,
  } = {}) {
    this.lines = lines;
    this.label = String(label ?? '');
    this.maxCharacters = Math.max(0, maxCharacters | 0);
    this.widthOverride = Math.max(0, widthOverride | 0);
    this.value = String(value ?? '');
    this.cursor = this.value.length;
    this.numeric = !!numeric;
    this.parchment = !!parchment;
    this.atTop = !!atTop;
    this.onSubmit = onSubmit;
    this.onCancel = onCancel;
    this.done = false;
    this.isChoiceWindow = true;
    this._faceKey = `inputbox${++faceSeq}`;
  }

  _close(submit) {
    if (this.done) return;
    this.done = true;
    releaseEnhancedInputBox(this._faceKey);
    if (submit) {
      noteInputBoxClosed();
      this.onSubmit?.(this.value);
    } else {
      this.onCancel?.();
    }
  }

  _setCursor(n) { this.cursor = Math.max(0, Math.min(this.value.length, n)); }

  input(code, e = null) {
    const c = typeof code === 'string' && code.startsWith('char:') ? code : normalizeCode(code, e);
    if (SUBMIT.has(c)) { this._close(true); return; }
    if (CANCEL.has(c)) { this._close(false); return; }
    if (c === 'ArrowLeft') { this._setCursor(this.cursor - 1); return; }
    if (c === 'ArrowRight') { this._setCursor(this.cursor + 1); return; }
    if (c === 'Home') { this._setCursor(0); return; }
    if (c === 'End') { this._setCursor(this.value.length); return; }
    if (c === 'Delete') {
      if (this.cursor !== this.value.length) this.value = this.value.slice(0, this.cursor) + this.value.slice(this.cursor + 1);
      return;
    }
    if (ERASE.has(c)) {
      if (this.cursor !== 0) { this.value = this.value.slice(0, this.cursor - 1) + this.value.slice(this.cursor); this._setCursor(this.cursor - 1); }
      return;
    }
    let ch = typedChar(code, e);
    if (!ch || e?.ctrlKey || e?.metaKey || this.value.length >= this.maxCharacters) return;
    if (this.numeric && !/^[0-9]$/.test(ch)) {
      const d = /^(?:Digit|Numpad)([0-9])$/.exec(typeof code === 'string' ? code : '');
      if (!d) return;
      ch = d[1];
    }
    this.value = this.value.slice(0, this.cursor) + ch + this.value.slice(this.cursor);
    this._setCursor(this.cursor + 1);
  }

  click() { return true; }
  clickNative() { return true; }

  entryText() {
    return `${this.label}${this.value.slice(0, this.cursor)}_${this.value.slice(this.cursor)}`;
  }

  draw(renderer, canvas, font, s = null) {
    const entry = this.entryText();
    if (isEnhanced() && typeof document !== 'undefined') {
      if (this.done) return;
      drawEnhancedInputBox({
        key: this._faceKey, rows: this.lines.map((l) => (typeof l === 'string' ? l : (l?.text ?? ''))),
        label: this.label, value: this.value, cursor: this.cursor, atTop: this.atTop, hint: INPUT_BOX_HINT,
      });
      return;
    }
    const sizing = `${this.label}${'M'.repeat(this.maxCharacters)}_`;
    const rows = this.lines.map((l) => (typeof l === 'string' ? l : (l?.text ?? '')));
    if (font && !this.parchment) {
      const m = nativeMetrics(canvas);
      const all = [...rows, entry];
      const y0 = this.atTop ? 4 : Math.max(0, Math.floor((200 - all.length * 10) / 2));
      all.forEach((l, i) => shadowText(renderer, font, l, m, 0, y0 + i * 10, { align: 'center', w: NATIVE_W }));
      return;
    }
    if (messageBoxArtLoaded() && font) {
      const m = nativeMetrics(canvas);
      const box = layoutMessageBox(font, [...this.lines, { text: entry, center: false }], [], {
        sizingRows: [...this.lines, { text: sizing, center: false }],
        widthOverride: this.widthOverride,
      });
      if (drawMessageBox(renderer, m, font, box)) return;
    }
    const scale = s ?? nativeMetrics(canvas).s;
    const w = Math.max(...rows.map((l) => measureText(font.fnt, l)), measureText(font.fnt, sizing)) * scale + 24 * scale;
    const lineH = 12 * scale;
    const h = (rows.length + 2) * lineH + 20 * scale;
    const x = (canvas.width - w) / 2;
    const y = this.atTop ? 8 * scale : (canvas.height - h) / 2;
    renderer.drawScreenQuad(null, { x, y, w, h }, undefined, PANEL);
    let ty = y + 12 * scale;
    for (const l of rows) { drawText(renderer, font, l, x + 12 * scale, ty, scale, TEXT); ty += lineH; }
    drawText(renderer, font, entry, x + 12 * scale, ty + lineH, scale, DIM);
  }
}
