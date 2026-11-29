// @ts-check
import { MOTHERLODE_MARK_CSS } from './nodeMarks.js';
import { BOUNTY_RING_R } from './bountyMapMark.js';
import { t } from './textManager.js';

export const LODE_RING_CSS = '#0e6b5e';
export const LODE_FILL_CSS = 'rgba(14, 107, 94, 0.16)';
export const LODE_DOT_RGB = Object.freeze([0, 229, 200]);
export const LODE_COMPASS_CSS = MOTHERLODE_MARK_CSS;
export const LODE_LEGEND_TEXT = 'Motherlode';
export const lodeLegendText = () => t('prof.lode.legend', LODE_LEGEND_TEXT);
export const lodeNameText = (ore) => t('prof.lode.name', '{ore} Motherlode', { ore });
export const lodeRisesText = (ore, when) => t('prof.lode.rises', '{ore} Motherlode, {when}', { ore, when });

/**
 * @param {ReadonlyArray<any>} lodes
 * @param {number} nowS
 * @param {{ oreName: (material: string) => string, clock?: ((epochS: number) => (string|null))|null }} words
 * @returns {Array<{cx:number, cy:number, r:number, label:string}>}
 */
export function lodeMapMarks(lodes, nowS, { oreName, clock = null }) {
  const out = [];
  for (const l of lodes ?? []) {
    if (!l || !Number.isSafeInteger(l.x) || !Number.isSafeInteger(l.y)) continue;
    out.push({ cx: l.x + 0.5, cy: l.y + 0.5, r: BOUNTY_RING_R, label: lodeLabel(l, nowS, { oreName, clock }) });
  }
  return out;
}
export function lodeLabel(l, nowS, { oreName, clock = null }) {
  const ore = oreName(l.material);
  const at = clock && Number.isFinite(l.opensAt) && nowS < l.opensAt ? clock(l.opensAt) : null;
  return at ? lodeRisesText(ore, at) : lodeNameText(ore);
}
