// @ts-check
import { t } from '../textManager.js';

export const KT_RING_CSS = '#7cc4ff';
export const KT_FILL_CSS = 'rgba(124, 196, 255, 0.18)';
export const KT_LEGEND_TEXT = 'The Sky-Ketch';
export const ketchLegendText = () => t('ketch.legend', KT_LEGEND_TEXT);
export const KT_RING_R = 1.6;
export const KT_MAP_INK = Object.freeze({ ring: KT_RING_CSS, fill: KT_FILL_CSS });
