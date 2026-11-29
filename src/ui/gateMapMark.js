// @ts-check
import { readTip, tipKey } from './eventMapMarks.js';

export const GATE_RING_CSS = '#ff5a2a';
export const GATE_FILL_CSS = 'rgba(255, 70, 30, 0.13)';
export const GATE_DOT_RGB = Object.freeze([255, 82, 36]);
export const GATE_LEGEND_TEXT = 'Dagon\'s Breach';

/**
 * @param {(() => any) | undefined} fn
 * @param {{width:number, height:number}} size
 */
export function readGateMark(fn, size) {
  let m = null;
  try { m = typeof fn === 'function' ? fn() : null; } catch { return null; }
  if (!m || typeof m !== 'object') return null;
  const { cx, cy, r } = m;
  if (![cx, cy, r].every(Number.isFinite) || !(r > 0)) return null;
  if (cx + r < 0 || cy + r < 0 || cx - r > size.width || cy - r > size.height) return null;
  return { day: Number.isFinite(m.day) ? m.day : 0, cx, cy, r, label: String(m.label ?? GATE_LEGEND_TEXT).slice(0, 80), phase: String(m.phase ?? ''), tip: readTip(m.tip) };
}

export const gateMarkKey = (m) => (m ? `${m.day}|${m.cx.toFixed(3)}|${m.cy.toFixed(3)}|${m.r}|${m.phase}|${m.label}|${tipKey(m.tip)}` : '');
export const gateRingKey = (m) => (m ? `${m.day}|${m.cx.toFixed(3)}|${m.cy.toFixed(3)}|${m.r}` : '');

export const GATE_RING_BAND = 1;

/**
 * @param {{cx:number, cy:number, r:number}} m
 * @param {number} originX
 * @param {number} originY
 * @param {number} width
 * @param {number} height
 */
export function gateRingTexels(m, originX, originY, width, height) {
  const out = [];
  if (!m) return out;
  const x0 = Math.max(originX, Math.floor(m.cx - m.r - 1)), x1 = Math.min(originX + width - 1, Math.ceil(m.cx + m.r + 1));
  const y0 = Math.max(originY, Math.floor(m.cy - m.r - 1)), y1 = Math.min(originY + height - 1, Math.ceil(m.cy + m.r + 1));
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const d = Math.hypot(x + 0.5 - m.cx, y + 0.5 - m.cy);
      if (d <= m.r && d >= m.r - GATE_RING_BAND) out.push([x - originX, y - originY]);
    }
  }
  return out;
}
