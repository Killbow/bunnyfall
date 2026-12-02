// @ts-check
// BUNNYFALL (2026-12-02, the owner: the fall needs a marker): Engine Fall's mark on the parchment map, a red cog
// in a pulsing red ring, apart from Starfall's violet star. Its marks come from systems/engineFall/engineFallClient.js
// engineMapMarks; the World Map draws the same marks as its Engine Falls layer (ui/worldMap3d/worldMapMarks.js).
import { t } from '../textManager.js';

/** The Engine Fall red: the tracker's, the omen's streak, the marks on both maps. */
export const ENGINE_RED_CSS = '#ff5a3c';
export const ENGINE_LEGEND_TEXT = () => t('engineFall.map.legend', 'Engine Fall');
export const ENGINE_COG_TEETH = 8;

/**
 * Paints one mark (eventMapMarks' shape, with x and y in map pixels) on the parchment map.
 * @param {CanvasRenderingContext2D} ctx
 * @param {any} view
 * @param {{ x: number, y: number }} m
 * @param {(view: any, x: number, y: number) => number[]} toPaper inkMap's
 * @param {{ line: string, pulse?: number }} o `line` is the map's pen (inkMap PEN.line)
 */
export function paintEngineMark(ctx, view, m, toPaper, { line, pulse = 0 }) {
  const [x, y] = toPaper(view, m.x, m.y);
  ctx.save();
  ctx.setLineDash([]);
  ctx.strokeStyle = ENGINE_RED_CSS;
  ctx.lineWidth = 1.8;
  ctx.beginPath(); ctx.arc(x, y, 11 + pulse * 2.5, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath();
  for (let k = 0; k < ENGINE_COG_TEETH * 2; k++) {
    const a = (k / (ENGINE_COG_TEETH * 2)) * Math.PI * 2, r = k % 2 ? 5 : 7.5;
    if (k) ctx.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); else ctx.moveTo(x + r, y);
  }
  ctx.closePath();
  ctx.fillStyle = ENGINE_RED_CSS;
  ctx.fill();
  ctx.strokeStyle = line;
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.beginPath(); ctx.arc(x, y, 2, 0, Math.PI * 2); ctx.fillStyle = line; ctx.fill();
  ctx.restore();
}
