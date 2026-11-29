// @ts-check
export const BOAT_MARK_CSS = '#20e0b0';
export const BOAT_MARK_RGB = Object.freeze([0x20 / 255, 0xe0 / 255, 0xb0 / 255, 1]);

export const BOAT_MARK_NEAR_M = 12;
export const BOAT_PIXEL_SLACK_M = 120;

export const BOAT_GLYPH_W = 7;
export const BOAT_GLYPH_ROWS = Object.freeze([
  Object.freeze([Object.freeze([3, 1])]),
  Object.freeze([Object.freeze([3, 2])]),
  Object.freeze([Object.freeze([3, 3])]),
  Object.freeze([Object.freeze([0, 7])]),
  Object.freeze([Object.freeze([1, 5])]),
]);

export const BOAT_GLYPH_SVG = '<svg xmlns="http://www.w3.org/2000/svg" width="14" height="12" viewBox="0 0 14 12">'
  + `<path d="M7 1 L12 8 H7 Z M1 8.5 H13 L10.5 11.5 H3.5 Z" fill="${BOAT_MARK_CSS}" stroke="#0a0c11" stroke-width="1" `
  + 'stroke-linejoin="round" paint-order="stroke"/></svg>';
export const BOAT_GLYPH_URL = `url("data:image/svg+xml;utf8,${encodeURIComponent(BOAT_GLYPH_SVG)}")`;

/**
 * @typedef {{ GameObject?: { position?: ArrayLike<number>, activeSelf?: boolean } | null, MapPixel?: { X: number, Y: number } | null, inside?: boolean }} MarkedBoat
 * @typedef {{ pixelTranslation: (px: number, py: number, out: number[]) => ArrayLike<number> }} MarkWorld
 */

const _t = [0, 0, 0];
/**
 * @param {MarkedBoat} boat
 * @param {MarkWorld} world
 * @param {number} terrainSize
 * @param {number[]} [out]
 */
export function boatMarkAt(boat, world, terrainSize, out = [0, 0]) {
  const p = boat?.GameObject?.position;
  const live = !!p && Number.isFinite(p[0]) && Number.isFinite(p[2]);
  if (boat?.GameObject?.activeSelf && !boat.inside) {
    if (!live) return null;
    out[0] = p[0]; out[1] = p[2];
    return out;
  }
  const px = boat?.MapPixel;
  if (!px || !Number.isInteger(px.X) || !Number.isInteger(px.Y)) return null;
  const t = world.pixelTranslation(px.X, px.Y, _t);
  const x0 = t[0], z0 = t[2];
  if (live && !boat.inside
    && p[0] >= x0 - BOAT_PIXEL_SLACK_M && p[0] <= x0 + terrainSize + BOAT_PIXEL_SLACK_M
    && p[2] >= z0 - BOAT_PIXEL_SLACK_M && p[2] <= z0 + terrainSize + BOAT_PIXEL_SLACK_M) {
    out[0] = p[0]; out[1] = p[2];
    return out;
  }
  out[0] = x0 + terrainSize / 2; out[1] = z0 + terrainSize / 2;
  return out;
}

const _points = /** @type {number[][]} */ ([]);
const _pool = /** @type {number[][]} */ ([]);
/**
 * @param {ReadonlyArray<MarkedBoat>|null|undefined} boats
 * @param {MarkedBoat|null} current
 * @param {ArrayLike<number>|null} feet
 * @param {MarkWorld} world
 * @param {number} terrainSize
 * @returns {number[][]|null}
 */
export function boatCompassPoints(boats, current, feet, world, terrainSize) {
  _points.length = 0;
  if (!boats || !boats.length || !feet) return null;
  let used = 0;
  for (const boat of boats) {
    if (!boat || boat === current) continue;
    const p = _pool[used] ??= [0, 0];
    if (!boatMarkAt(boat, world, terrainSize, p)) continue;
    if (Math.hypot(p[0] - feet[0], p[1] - feet[2]) < BOAT_MARK_NEAR_M) continue;
    used++;
    _points.push(p);
  }
  return _points.length ? _points : null;
}
