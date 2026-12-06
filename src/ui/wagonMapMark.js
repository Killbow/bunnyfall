// @ts-check
// BUNNYFALL: where the player's wagon stands, on the Held Map and the 3D World Map. A wagon left in the world (the
// cargo lock parks it on every journey, and it cannot be summoned while it carries trade goods) has to be walked back
// to, so both maps pin it. The host hands `wagon: () => parkedWagonMark(...)` in the maps' deps.
import { t } from './textManager.js';
import { WAGON_MODE } from '../travel/horseCartLaw.js';

export const WAGON_MARK_CSS = '#c98a4b';
export const WAGON_RIM_CSS = '#3a2410';
export const WAGON_MARK_LIFT = 22;
const LABEL_MAX = 48;

export const wagonLegendText = () => t('map.wagon.legend', 'Your wagon');

/**
 * The parked wagon's map pixel, or null while it is with the player (or there is none).
 * @param {any} state the horse-and-cart runtime's saved state (`view().state`)
 * @param {(wx: number, wz: number) => { x: number, y: number }} toPixel world coordinates to a map pixel
 * @param {(px: number, py: number) => (string|null|undefined)} [placeAt] the name of the place on that pixel
 * @returns {{ px: number, py: number, label: string, town: string }|null}
 */
export function parkedWagonMark(state, toPixel, placeAt = () => null) {
  if (!state || state.Mode !== WAGON_MODE.Deployed) return null;
  const wx = Number(state.WorldX), wz = Number(state.WorldZ);
  if (!Number.isFinite(wx) || !Number.isFinite(wz) || (wx === 0 && wz === 0)) return null;
  const p = toPixel(wx, wz);
  if (!p || !Number.isInteger(p.x) || !Number.isInteger(p.y)) return null;
  return { px: p.x, py: p.y, label: wagonLegendText(), town: String(placeAt(p.x, p.y) ?? '') };
}

/**
 * @param {(() => any) | undefined} fn the deps' `wagon`
 * @param {{ width: number, height: number }} size
 * @returns {{ key: string, px: number, py: number, x: number, y: number, label: string, town: string }|null}
 */
export function readWagonMark(fn, size) {
  let m = null;
  try { m = typeof fn === 'function' ? fn() : null; } catch { return null; }
  if (!m || typeof m !== 'object') return null;
  const { px, py } = m;
  if (!Number.isInteger(px) || !Number.isInteger(py) || px < 0 || py < 0 || px >= size.width || py >= size.height) return null;
  const label = String(m.label || wagonLegendText()).slice(0, LABEL_MAX), town = String(m.town ?? '').slice(0, LABEL_MAX);
  return { key: `${px},${py}|${town}`, px, py, x: px + 0.5, y: py + 0.5, label, town };
}

export const wagonMarkKey = (/** @type {any} */ m) => m?.key ?? '';

/**
 * A wagon on a post over its pixel, in the Held Map's ink.
 * @param {CanvasRenderingContext2D} ctx
 * @param {any} view
 * @param {{ x: number, y: number, label: string, town: string }} m
 * @param {(view: any, x: number, y: number) => number[]} toPaper
 * @param {{ halo?: string, name?: string }} [pen]
 */
export function paintWagonMark(ctx, view, m, toPaper, pen = {}) {
  const [x, y] = toPaper(view, m.x, m.y);
  const cy = y - WAGON_MARK_LIFT;
  ctx.save();
  ctx.setLineDash([]);
  ctx.strokeStyle = WAGON_RIM_CSS; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(x, y, 3, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x, y - 3); ctx.lineTo(x, cy + 6); ctx.stroke();
  // the bed and its canvas hood
  ctx.fillStyle = 'rgba(201, 138, 75, 0.30)';
  ctx.beginPath(); ctx.arc(x, cy, 14, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#f1e2c0'; ctx.strokeStyle = WAGON_RIM_CSS; ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.moveTo(x - 8, cy); ctx.quadraticCurveTo(x - 8, cy - 9, x, cy - 9); ctx.quadraticCurveTo(x + 8, cy - 9, x + 8, cy); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = WAGON_MARK_CSS;
  ctx.fillRect(x - 10, cy, 20, 4); ctx.strokeRect(x - 10, cy, 20, 4);
  // two wheels
  for (const wx of [x - 6, x + 6]) { ctx.fillStyle = '#5a3a1c'; ctx.beginPath(); ctx.arc(wx, cy + 6, 3, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); }
  const lines = [m.label, m.town].filter(Boolean);
  ctx.font = 'bold 11px Georgia, "Times New Roman", serif';
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  let ty = cy - 2;
  for (const [i, text] of lines.entries()) {
    if (i === 1) ctx.font = 'italic 10px Georgia, "Times New Roman", serif';
    ctx.lineWidth = 3.5; ctx.strokeStyle = pen.halo ?? 'rgba(236, 222, 190, 0.85)';
    ctx.strokeText(text, x + 14, ty);
    ctx.fillStyle = i === 0 ? '#5a3a1c' : (pen.name ?? 'rgba(46, 32, 18, 0.95)');
    ctx.fillText(text, x + 14, ty);
    ty += 13;
  }
  ctx.restore();
}
