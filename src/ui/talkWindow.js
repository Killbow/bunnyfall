import { drawText, measureText } from './text.js';
import { graphemesOf } from './graphemes.js';
import { nativeMetrics } from './nativePanel.js';
import { layoutMessageBox, drawMessageBox, messageBoxArtLoaded } from './messageBox.js';
import { noticeDraw, noticeRelease } from './enhancedNotice.js';
import { isEnhancedPlus } from './uiSkin.js';
import { t } from './textManager.js';
import { drawEnhancedChoice, closeEnhancedChoice } from './enhancedDialog.js';

const PANEL = [0.05, 0.05, 0.09, 0.92];
const ROW_LEAD = 2;
const TEXT = [0.86, 0.82, 0.68, 1];
const DIM = [0.55, 0.52, 0.45, 1];

const CJK = /[\u2E80-\u2FDF\u3000-\u303F\u3040-\u30FF\u3100-\u312F\u3190-\u31FF\u3400-\u4DBF\u4E00-\u9FFF\uF900-\uFAFF\uFF00-\uFFEF]|[\u{20000}-\u{3134F}]/u;
const NO_LINE_START = new Set([...'、。，．・：；？！ー」』）］｝〕〉》】〙〗〟’”ぁぃぅぇぉっゃゅょゎゕゖァィゥェォッャュョヮヵヶ々〻゠–〜～!),.:;?]}']);
const NO_LINE_END = new Set([...'「『（［｛〔〈《【〘〖〝‘“([{']);

export function breakPieces(run) {
  if (!CJK.test(run)) return [run];
  const out = [];
  let cur = '';
  let prev = null;
  for (const g of graphemesOf(run)) {
    const breaks = prev !== null && (CJK.test(g) || CJK.test(prev)) && !NO_LINE_START.has(g) && !NO_LINE_END.has(prev);
    if (breaks) { out.push(cur); cur = g; } else cur += g;
    prev = g;
  }
  out.push(cur);
  return out;
}

export function wrapText(fnt, text, maxWidth, measure = measureText) {
  const lines = [];
  let line = '';
  for (const word of text.split(' ')) {
    breakPieces(word).forEach((piece, i) => {
      const probe = line.length ? `${line}${i === 0 ? ' ' : ''}${piece}` : piece;
      if (line.length && measure(fnt, probe) > maxWidth) { lines.push(line); line = piece; }
      else line = probe;
    });
  }
  if (line.length) lines.push(line);
  return lines;
}

export class ChoiceWindow {
  constructor({ lines, options = [] }) {
    this.lines = lines;
    this.options = options;
    this.done = false;
    this.isChoiceWindow = true;
    this._hitRows = null;
    this._hitBox = null;
    this._m = null;
  }

  input(code) {
    if (this.done) return;
    if (!this.options.length && (code === 'back' || code === 'confirm' || code === 'Escape' || code === 'Enter' || code === 'KeyE')) {
      this.done = true;
      noticeRelease(this);
      return;
    }
    const opt = this.options.find((o) => o.code === code);
    if (opt) { this.done = true; closeEnhancedChoice(this); opt.action?.(); }
  }

  click(vx, vy) {
    if (!this.options.length) { this.input('confirm'); return true; }
    if (this._m && this._hitBox) {
      const px = vx * this._m.s + this._m.ox;
      const py = vy * this._m.s + this._m.oy;
      if (px >= this._hitBox.x && px < this._hitBox.x + this._hitBox.w) {
        const row = this._hitRows.find((r) => py >= r.y0 && py < r.y1);
        if (row) { this.input(row.code ?? 'confirm'); return true; }
      }
    }
    return true;
  }

  draw(renderer, canvas, font, s) {
    if (!this.options.length && noticeDraw(this, this.lines)) return;
    if (!this.options.length && messageBoxArtLoaded() && font) {
      const m = nativeMetrics(canvas);
      const box = layoutMessageBox(font, this.lines);
      if (drawMessageBox(renderer, m, font, box)) return;
    }

    if (this.options.length && isEnhancedPlus() && drawEnhancedChoice(this, this.lines, this.options)) return;
    const wrapped = this.lines.flatMap((l) => (l === '' ? [''] : wrapText(font.fnt, l, 280)));
    const optLines = this.options.filter((o) => o.label);
    const bodyCount = wrapped.length + 1;
    const lines = [...wrapped, '', ...optLines.map((o) => o.label)];
    if (!this.options.length) lines.push('(continue)');
    const w = Math.max(...lines.map((l) => measureText(font.fnt, l))) * s + 24 * s;
    const lineH = 12 * s;
    const h = lines.length * lineH + 20 * s;
    const x = (canvas.width - w) / 2, y = (canvas.height - h) / 2;
    renderer.drawScreenQuad(null, { x, y, w, h }, undefined, PANEL);
    this._m = nativeMetrics(canvas);
    this._hitBox = { x, y, w, h };
    this._hitRows = [];
    let ty = y + 12 * s;
    lines.forEach((l, i) => {
      drawText(renderer, font, l, x + 12 * s, ty, s, this.options.some((o) => o.label === l) || l === '(continue)' ? DIM : TEXT);
      if (i >= bodyCount) this._hitRows.push({ code: optLines[i - bodyCount]?.code ?? null, y0: ty - ROW_LEAD * s, y1: ty - ROW_LEAD * s + lineH });
      ty += lineH;
    });
  }
}

export class TalkWindow {
  /** @param opts { text, refused } */
  constructor({ text, refused = false }) {
    this.text = text;
    this.refused = refused;
    this.done = false;
    this.isTalkWindow = true;
  }

  input(action) {
    if (action === 'back' || action === 'confirm') this.done = true;
  }

  click() { this.input('confirm'); return true; }

  draw(renderer, canvas, font, s) {
    const wrapped = wrapText(font.fnt, this.text, 280);
    const lines = [...wrapped, '', t('talk.escGoodbye', 'Esc: goodbye')];
    const w = Math.max(...lines.map((l) => measureText(font.fnt, l))) * s + 24 * s;
    const lineH = 12 * s;
    const h = lines.length * lineH + 20 * s;
    const x = (canvas.width - w) / 2, y = (canvas.height - h) / 2;
    renderer.drawScreenQuad(null, { x, y, w, h }, undefined, PANEL);
    let ty = y + 12 * s;
    for (const l of lines) {
      drawText(renderer, font, l, x + 12 * s, ty, s, l.startsWith('Esc') ? DIM : TEXT);
      ty += lineH;
    }
  }
}