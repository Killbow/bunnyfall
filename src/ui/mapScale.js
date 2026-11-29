// @ts-check
export const MAP_SCALE_BASE_H = 1080;
export const MAP_SCALE_MIN = 0.75;
export const MAP_SCALE_MAX = 2;
export const MAP_SCALE_CHOICES = Object.freeze(['auto', 0.75, 1, 1.25, 1.5, 1.75, 2]);

export function mapUiScale(height, pref = 'auto') {
  const n = typeof pref === 'number' ? pref : pref === 'auto' || pref == null ? NaN : Number(pref);
  if (Number.isFinite(n) && n > 0) return Math.max(MAP_SCALE_MIN, Math.min(MAP_SCALE_MAX, n));
  const h = Number(height);
  if (!Number.isFinite(h) || h <= MAP_SCALE_BASE_H) return 1;
  return Math.min(MAP_SCALE_MAX, Math.round((h / MAP_SCALE_BASE_H) * 20) / 20);
}

export const mapScaleLabel = (pref, height) => (pref === 'auto' || pref == null
  ? `Auto (${mapUiScale(height).toFixed(2)}×)`
  : `${mapUiScale(height, pref).toFixed(2)}×`);

export function nextMapScale(pref, dir) {
  const i = Math.max(0, MAP_SCALE_CHOICES.indexOf(MAP_SCALE_CHOICES.includes(pref) ? pref : 'auto'));
  return MAP_SCALE_CHOICES[Math.max(0, Math.min(MAP_SCALE_CHOICES.length - 1, i + Math.sign(dir)))];
}
