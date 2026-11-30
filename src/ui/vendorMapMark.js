// @ts-check
import { gateRingTexels } from './gateMapMark.js';

export const VENDOR_MARK_CSS = '#f0c75a';
export const VENDOR_RIM_CSS = '#5a3a0e';
export const VENDOR_DOT_RGB = Object.freeze([240, 199, 90]);
export const VENDOR_LEGEND_TEXT = 'Trader waypoint';
export const VENDOR_RING_R = 2.5;
// Twice QUEST_MARK_LIFT, so the coin clears a quest's diamond over the same town.
export const VENDOR_MARK_LIFT = 34;
export const VENDOR_COIN_R = 10;
const LABEL_MAX = 48;

/**
 * @param {(() => any) | undefined} fn
 * @param {{width:number, height:number}} size
 * @returns {{ key: string, px: number, py: number, x: number, y: number, cx: number, cy: number, r: number, label: string, town: string }|null}
 */
export function readVendorMark(fn, size) {
  let m = null;
  try { m = typeof fn === 'function' ? fn() : null; } catch { return null; }
  if (!m || typeof m !== 'object') return null;
  const { px, py } = m;
  if (!Number.isInteger(px) || !Number.isInteger(py) || px < 0 || py < 0 || px >= size.width || py >= size.height) return null;
  const label = String(m.label ?? VENDOR_LEGEND_TEXT).slice(0, LABEL_MAX);
  const town = String(m.town ?? '').slice(0, LABEL_MAX);
  return { key: `${px},${py}|${label}|${town}`, px, py, x: px + 0.5, y: py + 0.5, cx: px + 0.5, cy: py + 0.5, r: VENDOR_RING_R, label, town };
}

export const vendorMarkKey = (m) => m?.key ?? '';

export function vendorRingTexels(m, originX, originY, width, height) {
  return m ? gateRingTexels(m, originX, originY, width, height) : [];
}

/**
 * @param {CanvasRenderingContext2D} ctx
 * @param {any} view
 * @param {any} m
 * @param {(view: any, x: number, y: number) => number[]} toPaper
 * @param {{ halo?: string, name?: string, lantern?: boolean }} [pen]
 */
export function paintVendorMark(ctx, view, m, toPaper, pen = {}) {
  const [x, y] = toPaper(view, m.x, m.y);
  const r = VENDOR_COIN_R;
  const cy = y - VENDOR_MARK_LIFT;
  ctx.save();
  ctx.setLineDash([]);
  ctx.strokeStyle = VENDOR_RIM_CSS; ctx.lineWidth = 3.2;
  ctx.beginPath(); ctx.arc(x, y, 8, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = VENDOR_MARK_CSS; ctx.lineWidth = 1.8;
  ctx.beginPath(); ctx.arc(x, y, 8, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = VENDOR_RIM_CSS; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(x, y - 8); ctx.lineTo(x, cy + r); ctx.stroke();
  ctx.fillStyle = 'rgba(240, 199, 90, 0.30)';
  ctx.beginPath(); ctx.arc(x, cy, r + 5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = VENDOR_MARK_CSS;
  ctx.beginPath(); ctx.arc(x, cy, r, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = VENDOR_RIM_CSS; ctx.lineWidth = 2;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(90, 58, 14, 0.75)'; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.arc(x, cy, r - 3, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = 'rgba(255, 246, 214, 0.85)';
  ctx.beginPath(); ctx.arc(x - 3.4, cy - 3.4, 1.8, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = VENDOR_RIM_CSS; ctx.lineWidth = 1.3;
  if (pen.lantern) {
    ctx.strokeRect(x - 3, cy - 2, 6, 7);
    ctx.beginPath(); ctx.arc(x, cy - 2, 2, Math.PI, 2 * Math.PI); ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.moveTo(x, cy - 4); ctx.lineTo(x, cy + 4);
    ctx.moveTo(x - 4.5, cy - 2.5); ctx.lineTo(x + 4.5, cy - 2.5);
    ctx.moveTo(x - 4.5, cy - 2.5); ctx.lineTo(x - 5.5, cy + 1); ctx.lineTo(x - 3.5, cy + 1); ctx.closePath();
    ctx.moveTo(x + 4.5, cy - 2.5); ctx.lineTo(x + 3.5, cy + 1); ctx.lineTo(x + 5.5, cy + 1); ctx.closePath();
    ctx.moveTo(x - 2.5, cy + 4); ctx.lineTo(x + 2.5, cy + 4);
    ctx.stroke();
  }
  const lines = [m.label].filter(Boolean);
  if (lines.length) {
    ctx.font = 'bold 11px Georgia, "Times New Roman", serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    let ty = cy;
    for (const [i, t] of lines.entries()) {
      if (i === 1) ctx.font = 'italic 10px Georgia, "Times New Roman", serif';
      ctx.lineWidth = 3.5; ctx.strokeStyle = pen.halo ?? 'rgba(236, 222, 190, 0.85)';
      ctx.strokeText(t, x + r + 6, ty);
      ctx.fillStyle = i === 0 ? '#6b4310' : (pen.name ?? 'rgba(46, 32, 18, 0.95)');
      ctx.fillText(t, x + r + 6, ty);
      ty += 13;
    }
  }
  ctx.restore();
}
