// @ts-check
import { BOUNTY_RING_R } from '../bountyMapMark.js';
import { t } from '../textManager.js';

export const POI_RING_CSS = '#5a2d8c';
export const POI_FILL_CSS = 'rgba(90, 45, 140, 0.16)';
export const POI_DOT_RGB = Object.freeze([186, 120, 255]);
export const POI_MARKS_MAX = 256;
export const poiLegendText = () => t('poi.map.legend', 'Point of interest');

/**
 * @param {ReadonlyArray<{ px: number, py: number, label?: string }>} marks
 * @returns {Array<{ cx: number, cy: number, r: number, label: string }>}
 */
export const poiMapMarks = (marks) => (marks ?? []).map((m) => ({ cx: m.px + 0.5, cy: m.py + 0.5, r: BOUNTY_RING_R, label: m.label || poiLegendText() }));
