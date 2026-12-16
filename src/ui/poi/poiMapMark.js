// @ts-check
import { BOUNTY_RING_R } from '../bountyMapMark.js';
import { t } from '../textManager.js';

// A green dot like the mines' orange one, with the name beside it.
export const POI_RING_CSS = '#2f9e44';
export const POI_EDGE_CSS = '#173d1f';
export const POI_DOT_RGB = Object.freeze([47, 158, 68]);
export const POI_MARKS_MAX = 256;
export const poiLegendText = () => t('poi.map.legend', 'Point of interest');
/** W5: what the player is told on finding a place whose marker waits to be found. @param {string} name */
export const poiFoundText = (name) => t('poi.map.found', 'Found: {name}. It is on your map now.', { name });
/** Metres across one map pixel, as poiLaw's POI_PIXEL_M. */
const PIXEL_M = 819.2;

/**
 * Where a POI stands on the map, in map pixels: its cell plus the metres it sits inside it (x east, z north; a row's top is its north edge).
 * @param {{ px: number, py: number, x?: number, z?: number }} m
 */
export const poiMapPoint = (m) => {
  // A first model can stand beyond its origin's square, so the offset is not clamped to it.
  const x = Number.isFinite(m.x) ? /** @type {number} */ (m.x) / PIXEL_M : 0.5;
  const z = Number.isFinite(m.z) ? /** @type {number} */ (m.z) / PIXEL_M : 0.5;
  return [m.px + x, m.py + 1 - z];
};

/**
 * @param {ReadonlyArray<{ px: number, py: number, x?: number, z?: number, label?: string }>} marks
 * @returns {Array<{ cx: number, cy: number, r: number, label: string }>}
 */
export const poiMapMarks = (marks) => (marks ?? []).map((m) => { const [cx, cy] = poiMapPoint(m); return { cx, cy, r: BOUNTY_RING_R, label: m.label || poiLegendText() }; });
