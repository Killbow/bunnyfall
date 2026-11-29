export const ICON_CAP = 4;
export const SNAP = 0.75;
const DPR_MIN = 0.5, DPR_MAX = 8;

export const clampDpr = (dpr) => (Number.isFinite(dpr) && dpr > 0 ? Math.min(DPR_MAX, Math.max(DPR_MIN, dpr)) : 1);

/**
 * @param {number} w
 * @param {number} h
 * @param {{ box: number, dpr?: number, cap?: number, snap?: boolean }} opts
 */
export function fitIcon(w, h, { box, dpr = 1, cap = ICON_CAP, snap = true } = /** @type {any} */ ({})) {
  if (!(w > 0) || !(h > 0) || !(box > 0)) return null;
  const r = clampDpr(dpr);
  const boxDev = Math.max(1, Math.floor(box * r));
  const side = Math.max(w, h);
  const s = Math.min(boxDev / side, (cap > 0 ? cap : ICON_CAP) * r);
  const whole = Math.floor(s + 1e-9);
  if (whole >= 1 && (Math.abs(whole - s) < 1e-9 || (snap && whole / s >= SNAP))) {
    return { prescale: whole, outW: w * whole, outH: h * whole, smooth: false, cssW: (w * whole) / r, cssH: (h * whole) / r };
  }
  const outW = Math.max(1, Math.round(w * s)), outH = Math.max(1, Math.round(h * s));
  return { prescale: s > 1 ? Math.ceil(s) : 1, outW, outH, smooth: true, cssW: outW / r, cssH: outH / r };
}

/**
 * @param {number} w
 * @param {number} h
 * @param {(x: number, y: number) => boolean} drawn
 */
export function opaqueBounds(w, h, drawn) {
  let x0 = w, y0 = h, x1 = -1, y1 = -1;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (!drawn(x, y)) continue;
      if (x < x0) x0 = x;
      if (x > x1) x1 = x;
      if (y < y0) y0 = y;
      if (y > y1) y1 = y;
    }
  }
  return x1 < 0 ? null : { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
}

export const SLOT_BOX = Object.freeze({
  grid: 48,
  gridPhone: 40,
  worn: 28,
  wornHalf: 22,
  wornWide: 48,
  wornHalfWide: 38,
  loot: 30,
  row: 26,
  socket: 32,
  card: 96,
  broker: 32,
});
export const PHONE_QUERY = '(max-width: 640px)';
export const screenDpr = () => clampDpr(globalThis.devicePixelRatio);
export const gridBox = () => (globalThis.matchMedia?.(PHONE_QUERY)?.matches ? SLOT_BOX.gridPhone : SLOT_BOX.grid);
export const WIDE_QUERY = '(min-width: 1000px)';
export const wornBox = (half = false) => (globalThis.matchMedia?.(WIDE_QUERY)?.matches
  ? (half ? SLOT_BOX.wornHalfWide : SLOT_BOX.wornWide) : (half ? SLOT_BOX.wornHalf : SLOT_BOX.worn));
