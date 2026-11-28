// @ts-check
export const NODE_MARK_CSS = Object.freeze({
  herbalism: '#e586ec',
  mining: '#d9894a',
  logging: '#d4e157',
  hunting: '#ff6f91',
  fishing: '#5ec8ff',
});
const FALLBACK = 'mining';
export const FIRE_MARK_CSS = '#ffd000';
export const MOTHERLODE_MARK_CSS = '#00e5c8';
export const FIRE_MARK_REACH = 120;

export const nodeMarkCss = (profession) => (profession === 'fire' ? FIRE_MARK_CSS : profession === 'motherlode' ? MOTHERLODE_MARK_CSS : NODE_MARK_CSS[profession] ?? NODE_MARK_CSS[FALLBACK]);
const RGB = Object.freeze(Object.fromEntries(Object.entries(NODE_MARK_CSS).map(([k, hex]) => {
  const n = parseInt(hex.slice(1), 16);
  return [k, Object.freeze([((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255])];
})));
const FIRE_RGB = Object.freeze([0xff / 255, 0xd0 / 255, 0]);
const LODE_RGB = Object.freeze([0, 0xe5 / 255, 0xc8 / 255]);
export const nodeMarkRgb = (profession) => (profession === 'fire' ? FIRE_RGB : profession === 'motherlode' ? LODE_RGB : RGB[profession] ?? RGB[FALLBACK]);

export const NODE_MARK_FAR_DIM = 0.45;
export const nodeMarkAlpha = (d, reach) => 1 - NODE_MARK_FAR_DIM * Math.min(1, Math.max(0, reach > 0 ? d / reach : 0));

/** @typedef {{ xz: number[], mark: string, a: number }} NodeCompassPoint */
const _points = /** @type {NodeCompassPoint[]} */ ([]);
const _pool = /** @type {NodeCompassPoint[]} */ ([]);
/**
 * @param {ReadonlyArray<{ profession: string, at: number[], d: number, reach: number }>|null|undefined} marks
 * @param {ReadonlyArray<number[]>|null|undefined} [animals]
 * @returns {NodeCompassPoint[]|null}
 */
export function nodeCompassPoints(marks, animals = null) {
  _points.length = 0;
  let used = 0;
  const put = (x, z, mark, a) => {
    const p = _pool[used] ??= { xz: [0, 0], mark: '', a: 1 };
    used++;
    p.xz[0] = x; p.xz[1] = z; p.mark = mark; p.a = a;
    _points.push(p);
  };
  for (const v of animals ?? []) put(v[0], v[1], 'hunting', 1);
  if (marks) for (let i = marks.length - 1; i >= 0; i--) { const m = marks[i]; put(m.at[0], m.at[2], m.profession, nodeMarkAlpha(m.d, m.reach)); }
  return _points.length ? _points : null;
}

const _fires = /** @type {NodeCompassPoint[]} */ ([]);
const _firePool = /** @type {NodeCompassPoint[]} */ ([]);
/**
 * @param {NodeCompassPoint[]|null} points
 * @param {ReadonlyArray<number[]>|null|undefined} fires
 * @param {number[]|null|undefined} feet
 * @returns {NodeCompassPoint[]|null}
 */
export function withFireMarks(points, fires, feet, reach = FIRE_MARK_REACH) {
  if (!fires?.length || !feet) return points;
  _fires.length = 0;
  let used = 0;
  for (const f of fires) {
    const d = Math.hypot(f[0] - feet[0], f[2] - feet[2]);
    if (!(d <= reach)) continue;
    const p = _firePool[used] ??= { xz: [0, 0], mark: 'fire', a: 1 };
    used++;
    p.xz[0] = f[0]; p.xz[1] = f[2]; p.mark = 'fire'; p.a = nodeMarkAlpha(d, reach);
    _fires.push(p);
  }
  if (!_fires.length) return points;
  if (points) for (const p of points) _fires.push(p);
  return _fires;
}
