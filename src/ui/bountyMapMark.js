// @ts-check
import { gateRingTexels } from './gateMapMark.js';

export const BOUNTY_RING_CSS = '#0b0b0b';
export const BOUNTY_FILL_CSS = 'rgba(0, 0, 0, 0.16)';
export const BOUNTY_DOT_RGB = Object.freeze([12, 12, 12]);
export const BOUNTY_LEGEND_RIM_CSS = '#e6dccb';
export const BOUNTY_LEGEND_TEXT = 'Bounty';
export const BOUNTY_RING_R = 1.5;
export const REVENANT_RING_CSS = '#7a0a0a';
export const REVENANT_FILL_CSS = 'rgba(122, 10, 10, 0.16)';
export const REVENANT_DOT_RGB = Object.freeze([122, 10, 10]);
export const REVENANT_LEGEND_TEXT = 'Revenant lair';
export const BOUNTY_MARKS_MAX = 8;

/**
 * @param {(() => any) | undefined} fn
 * @param {{width:number, height:number}} size
 * @returns {Array<{cx:number, cy:number, r:number, label:string}>}
 */
export function readBountyMarks(fn, size, fallbackLabel = BOUNTY_LEGEND_TEXT, max = BOUNTY_MARKS_MAX) {
  let list = null;
  try { list = typeof fn === 'function' ? fn() : null; } catch { return []; }
  if (!Array.isArray(list)) return [];
  const out = [];
  for (const m of list) {
    if (!m || typeof m !== 'object') continue;
    const { cx, cy, r } = m;
    if (![cx, cy, r].every(Number.isFinite) || !(r > 0)) continue;
    if (cx + r < 0 || cy + r < 0 || cx - r > size.width || cy - r > size.height) continue;
    out.push({ cx, cy, r, label: String(m.label ?? fallbackLabel).slice(0, 40) });
    if (out.length >= max) break;
  }
  return out;
}

export const bountyMarksKey = (marks) => (marks ?? []).map((m) => `${m.cx.toFixed(2)}|${m.cy.toFixed(2)}|${m.r}|${m.label}`).join(';');

export function bountyRingTexels(marks, originX, originY, width, height) {
  const out = [];
  for (const m of marks ?? []) {
    out.push(...gateRingTexels(m, originX, originY, width, height));
    const x = Math.floor(m.cx) - originX, y = Math.floor(m.cy) - originY;
    if (x >= 0 && y >= 0 && x < width && y < height) out.push([x, y]);
  }
  return out;
}
