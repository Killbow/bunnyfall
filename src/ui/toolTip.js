import { drawRect, NATIVE_W, NATIVE_H } from './nativePanel.js';
import { drawText, measureText } from './text.js';
import { getBool, getFloat, getString } from '../platform/settings.js';
import { processGrammar } from './textManager.js';

export const TOOLTIP_MARGIN = 2;
// DFU recomputes this from the OS cursor height, which a browser page cannot read, so the default is used.
export const TOOLTIP_MOUSE_OFFSET = Object.freeze([0, 4]);
export function parseHexColor(hex, fallback) {
  if (!/^[0-9A-Fa-f]{8}$/.test(String(hex ?? ''))) return fallback;
  const n = (i) => parseInt(hex.slice(i, i + 2), 16) / 255;
  return [n(0), n(2), n(4), n(6)];
}

export const DEFAULT_TOOLTIP_TEXT_BG = Object.freeze([64 / 255, 64 / 255, 64 / 255, 210 / 255]);
export const DEFAULT_TOOLTIP_TEXT_FG = Object.freeze([230 / 255, 230 / 255, 200 / 255, 1]);

export const toolTipRows = (text) => String(text).replace(/\\r/g, '\r').split('\r');

// DFU never wraps a tooltip row; only the port's own rows from wrapFrom on wrap, and DFU's rows stay as drawn.
export const TOOLTIP_WRAP_W = 240;
const WRAP_INDENT = '  ';
export function wrapToolTipRows(rows, measure, maxW = TOOLTIP_WRAP_W, from = 0) {
  const out = [];
  for (let i = 0; i < rows.length; i++) {
    const row = rows[i];
    if (i < from || !(measure(row) > maxW)) { out.push(row); continue; }
    const lead = /^ */.exec(row)[0];
    let line = '';
    for (const word of row.slice(lead.length).split(/ +/)) {
      if (!word) continue;
      const next = line ? `${line} ${word}` : `${lead}${word}`;
      if (!line || measure(next) <= maxW) { line = next; continue; }
      out.push(line);
      line = `${lead}${WRAP_INDENT}${word}`;
    }
    if (line) out.push(line);
  }
  return out;
}

export function toolTipSize(rows, widest, glyphHeight) {
  return [
    widest + TOOLTIP_MARGIN * 2,
    glyphHeight * rows.length + TOOLTIP_MARGIN * 2 - 1,
  ];
}

export function toolTipPosition(mouseX, mouseY, w, h) {
  let x = mouseX + TOOLTIP_MOUSE_OFFSET[0];
  let y = mouseY + TOOLTIP_MOUSE_OFFSET[1];
  if (x + w > NATIVE_W) x -= (x + w) - NATIVE_W;
  if (y + h > NATIVE_H) y -= (y + h) - NATIVE_H;
  return [x, y];
}

export const toolTipsEnabled = () => getBool('GUI', 'EnableToolTips');
export const toolTipDelay = () => getFloat('GUI', 'ToolTipDelayInSeconds', 0, 10);

export class ToolTip {
  constructor(delaySeconds = null, { wrapFrom = null } = {}) {
    this.delaySeconds = delaySeconds;
    this.wrapFrom = wrapFrom;
    this.text = null;
    this._pending = null;
    this._elapsed = 0;
    this.x = 0;
    this.y = 0;
  }

  show(text, vx, vy) {
    if (!text) { this.hide(); return; }
    if (text !== this._pending) { this._pending = text; this._elapsed = 0; }
    this.x = vx;
    this.y = vy;
  }

  hide() { this._pending = null; this._elapsed = 0; this.text = null; }

  update(dt) {
    if (!this._pending) { this.text = null; return; }
    this._elapsed += dt;
    this.text = this._elapsed >= (this.delaySeconds ?? toolTipDelay()) ? this._pending : null;
  }

  draw(renderer, m, font) {
    if (!this.text) return;
    drawToolTipBox(renderer, m, font, this.text, this.x, this.y, { wrapFrom: this.wrapFrom });
  }
}

export function drawToolTipBox(renderer, m, font, text, vx, vy, { ignoreEnableSetting = false, wrapFrom = null } = {}) {
  if (!text || (!ignoreEnableSetting && !toolTipsEnabled())) return;
  const rows = wrapFrom == null ? toolTipRows(text) : wrapToolTipRows(toolTipRows(text), (r) => measureText(font.fnt, r), TOOLTIP_WRAP_W, wrapFrom);
  const glyph = font?.fnt?.fixedHeight ?? 6;
  let widest = 0;
  for (const r of rows) widest = Math.max(widest, measureText(font.fnt, r));
  const [w, h] = toolTipSize(rows, widest, glyph);
  const [x, y] = toolTipPosition(vx, vy, w, h);
  const bg = parseHexColor(getString('GUI', 'ToolTipBackgroundColor'), DEFAULT_TOOLTIP_TEXT_BG);
  const fg = parseHexColor(getString('GUI', 'ToolTipTextColor'), DEFAULT_TOOLTIP_TEXT_FG);
  drawRect(renderer, m, x, y, w, h, bg);
  rows.forEach((r, i) => drawText(renderer, font, processGrammar(r),
    m.ox + (x + TOOLTIP_MARGIN) * m.s,
    m.oy + (y + TOOLTIP_MARGIN + i * glyph) * m.s, m.s, fg));
}
