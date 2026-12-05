// @ts-check
// WILD LANDS PART 4: a marked landmark on the held map: a small pale-gold diamond and its name beneath.
import { LANDMARK_MARK_CSS } from '../world/landmarks/landmarkMarks.js';

export const LANDMARK_MARK_RGB = /** @type {const} */ ([216, 198, 144]);

/**
 * @param {CanvasRenderingContext2D} ctx @param {{ ox: number, oy: number, scale: number }} view
 * @param {{ x: number, y: number, name: string }[] | undefined} marks map-pixel positions
 */
export function paintLandmarkMarks(ctx, view, marks) {
  if (!marks?.length || !view) return;
  ctx.save();
  ctx.font = "italic 600 11px 'Cormorant', Georgia, serif";
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  for (const m of marks) {
    const x = (m.x - view.ox) * view.scale, y = (m.y - view.oy) * view.scale;
    ctx.beginPath(); ctx.moveTo(x, y - 5); ctx.lineTo(x + 4, y); ctx.lineTo(x, y + 5); ctx.lineTo(x - 4, y); ctx.closePath();
    ctx.lineWidth = 2.5; ctx.strokeStyle = 'rgba(40,30,18,0.8)'; ctx.stroke();
    ctx.fillStyle = LANDMARK_MARK_CSS; ctx.fill();
    ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(244,234,210,0.85)'; ctx.strokeText(m.name, x, y + 7);
    ctx.fillStyle = '#4a3a1c'; ctx.fillText(m.name, x, y + 7);
  }
  ctx.restore();
}
