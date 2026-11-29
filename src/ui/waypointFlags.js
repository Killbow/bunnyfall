import { waypointCss } from '../maps/mapWaypoints.js';

/** The flag's size, px: the pole's height and the pennant's length. */
export const FLAG_POLE_PX = 19;
export const FLAG_CLOTH_PX = 13;
/** How far from the flag's foot a click still takes it, px. */
export const FLAG_HIT_PX = 12;

/**
 * Paint one flag with its foot at (x, y).
 * @param {CanvasRenderingContext2D} g
 * @param {number} x @param {number} y
 * @param {{ color: string, kind?: string, followed?: boolean, hover?: boolean, scale?: number }} w
 */
export function paintWaypointFlag(g, x, y, { color, kind = 'personal', followed = false, hover = false, scale = 1 }) {
  const css = color?.startsWith?.('#') ? color : waypointCss(color);
  const radius = 9 * scale;
  g.save();
  g.setLineDash?.([]);
  g.lineCap = 'round';
  g.lineJoin = 'round';
  if (followed) {   // the followed: a ring at its foot
    g.beginPath(); g.ellipse?.(x, y, 12 * scale, 12 * scale, 0, 0, Math.PI * 2);
    g.lineWidth = 3; g.strokeStyle = 'rgba(0,0,0,0.7)'; g.stroke();
    g.lineWidth = 1.5; g.strokeStyle = css; g.stroke();
  }
  g.beginPath();
  for (let i = 0; i < 10; i++) {
    const angle = i * Math.PI / 5 - Math.PI / 2;
    const r = i % 2 ? radius * 0.45 : radius;
    const sx = x + r * Math.cos(angle), sy = y + r * Math.sin(angle);
    if (i) g.lineTo(sx, sy); else g.moveTo(sx, sy);
  }
  g.closePath();
  g.fillStyle = css; g.fill();
  g.strokeStyle = hover ? '#fff76a' : '#241c14'; g.lineWidth = hover ? 2 : 1.3; g.stroke();
  g.fillStyle = '#251d16';
  if (kind === 'party') { g.beginPath(); g.arc(x, y, 1.8 * scale, 0, Math.PI * 2); g.fill(); }
  if (kind === 'guild') g.fillRect(x - 3 * scale, y - scale, 6 * scale, 2 * scale);
  g.restore();
}
export function flagBox(x, y, scale = 1) {
  const r = FLAG_HIT_PX * scale;
  return { x0: x - r, x1: x + r, y0: y - r, y1: y + r };
}
