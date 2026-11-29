// @ts-check
import { waypointCss } from '../maps/mapWaypoints.js';

export const FLAG_POLE_PX = 19;
export const FLAG_CLOTH_PX = 13;
export const FLAG_HIT_PX = 12;

/**
 * @param {CanvasRenderingContext2D} g
 * @param {number} x
 * @param {number} y
 * @param {{ color: string, kind?: string, followed?: boolean, hover?: boolean, scale?: number }} w
 */
export function paintWaypointFlag(g, x, y, { color, kind = 'personal', followed = false, hover = false, scale = 1 }) {
  const css = color?.startsWith?.('#') ? color : waypointCss(color);
  const P = FLAG_POLE_PX * scale, C = FLAG_CLOTH_PX * scale;
  g.save();
  g.setLineDash?.([]);
  g.lineCap = 'round';
  g.lineJoin = 'round';
  if (followed) {
    g.beginPath(); g.ellipse?.(x, y, 7 * scale, 3.5 * scale, 0, 0, Math.PI * 2);
    g.lineWidth = 3; g.strokeStyle = 'rgba(0,0,0,0.7)'; g.stroke();
    g.lineWidth = 1.5; g.strokeStyle = css; g.stroke();
  }
  g.beginPath(); g.moveTo(x, y); g.lineTo(x, y - P);
  g.lineWidth = 3.2; g.strokeStyle = 'rgba(0,0,0,0.8)'; g.stroke();
  g.lineWidth = 1.6; g.strokeStyle = '#e9e4d9'; g.stroke();
  const top = y - P, h = 9 * scale;
  g.beginPath();
  g.moveTo(x + 0.5, top);
  g.lineTo(x + C, top);
  g.lineTo(x + C * 0.68, top + h / 2);
  g.lineTo(x + C, top + h);
  g.lineTo(x + 0.5, top + h);
  g.closePath();
  g.fillStyle = css; g.fill();
  g.lineWidth = hover ? 2 : 1.2; g.strokeStyle = hover ? '#f3ef2c' : 'rgba(0,0,0,0.85)'; g.stroke();
  if (kind === 'party') {
    g.beginPath(); g.arc(x + C * 0.38, top + h / 2, 1.6 * scale, 0, Math.PI * 2); g.fillStyle = 'rgba(0,0,0,0.75)'; g.fill();
  } else if (kind === 'guild') {
    g.fillStyle = 'rgba(0,0,0,0.75)'; g.fillRect(x + C * 0.18, top + h / 2 - 1 * scale, C * 0.42, 2 * scale);
  }
  g.beginPath(); g.arc(x, y, 1.8 * scale, 0, Math.PI * 2); g.fillStyle = '#000'; g.fill();
  g.restore();
}

export function flagBox(x, y, scale = 1) {
  return { x0: x - FLAG_HIT_PX * 0.6, x1: x + FLAG_CLOTH_PX * scale + 4, y0: y - FLAG_POLE_PX * scale - 4, y1: y + 6 };
}

/**
 * @param {CanvasRenderingContext2D} g
 * @param {number} x
 * @param {number} y
 * @param {{ color: string, kind?: string, followed?: boolean, hover?: boolean, scale?: number }} w
 */
export function paintEventStar(g, x, y, { color, kind = 'personal', followed = false, hover = false, scale = 1 }) {
  const css = color?.startsWith?.('#') ? color : waypointCss(color);
  const radius = 9 * scale;
  g.save();
  g.setLineDash?.([]);
  g.lineCap = 'round';
  g.lineJoin = 'round';
  if (followed) {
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
export function starBox(x, y, scale = 1) {
  const r = FLAG_HIT_PX * scale;
  return { x0: x - r, x1: x + r, y0: y - r, y1: y + r };
}
