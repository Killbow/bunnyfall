// @ts-check
import { getPref } from '../uiPrefs.js';
import { EG_DANGER_PALETTES, EG_DANGER_PALETTE_KEYS, egPaletteOf } from '../../world/eliteGates/egDangerPalettes.js';

export { EG_DANGER_PALETTES, EG_DANGER_PALETTE_KEYS, egPaletteOf };

export const EG_FILL_MIN = 0.5;
export const EG_FILL_MAX = 1;
export const EG_ACCESS_PREFS = Object.freeze({ palette: 'dangerPalette', fill: 'telegraphFill', motion: 'reducedMotion' });
export const egFillOf = (v) => { const n = Number(v); return Number.isFinite(n) ? Math.min(EG_FILL_MAX, Math.max(EG_FILL_MIN, n)) : EG_FILL_MAX; };
const motionQuery = new WeakMap();
export function egReducedMotion(win = globalThis.window, pref = getPref(EG_ACCESS_PREFS.motion)) {
  if (pref === true) return true;
  if (!win || typeof win !== 'object') return false;
  try {
    if (!motionQuery.has(win)) motionQuery.set(win, win.matchMedia?.('(prefers-reduced-motion: reduce)') ?? null);
    return !!motionQuery.get(win)?.matches;
  } catch { return false; }
}
export function egAccessNow(win = globalThis.window) {
  return { palette: egPaletteOf(getPref(EG_ACCESS_PREFS.palette)), fill: egFillOf(getPref(EG_ACCESS_PREFS.fill)), still: egReducedMotion(win) };
}

let allyLookFn = null;
export function egAllyLookSet(fn) { allyLookFn = typeof fn === 'function' ? fn : null; }
export function egAllyLook() {
  let q = null;
  try { q = allyLookFn?.() ?? null; } catch { q = null; }
  return q && (q.alpha < 1 || q.glow < 1) ? q : null;
}

export const EG_CVD = Object.freeze({
  protan: Object.freeze([0.152286, 1.052583, -0.204868, 0.114503, 0.786281, 0.099216, -0.003882, -0.048116, 1.051998]),
  deutan: Object.freeze([0.367322, 0.860646, -0.227968, 0.280085, 0.672501, 0.047413, -0.01182, 0.04294, 0.968881]),
  tritan: Object.freeze([1.255528, -0.076749, -0.178779, -0.078411, 0.930809, 0.147602, 0.004733, 0.691367, 0.3039]),
});
const toLinear = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
export function egCvd(rgb, kind = null) {
  let l = rgb.map(toLinear);
  const m = kind ? EG_CVD[kind] : null;
  if (m) l = [0, 1, 2].map((i) => Math.min(1, Math.max(0, m[i * 3] * l[0] + m[i * 3 + 1] * l[1] + m[i * 3 + 2] * l[2])));
  const X = 0.4124 * l[0] + 0.3576 * l[1] + 0.1805 * l[2], Y = 0.2126 * l[0] + 0.7152 * l[1] + 0.0722 * l[2], Z = 0.0193 * l[0] + 0.1192 * l[1] + 0.9505 * l[2];
  const f = (t) => (t > 216 / 24389 ? Math.cbrt(t) : ((24389 / 27) * t + 16) / 116);
  const fx = f(X / 0.95047), fy = f(Y), fz = f(Z / 1.08883);
  return [116 * fy - 16, 500 * (fx - fy), 200 * (fy - fz)];
}
export const egCvdDistance = (a, b, kind = null) => { const A = egCvd(a, kind), B = egCvd(b, kind); return Math.hypot(A[0] - B[0], A[1] - B[1], A[2] - B[2]); };
