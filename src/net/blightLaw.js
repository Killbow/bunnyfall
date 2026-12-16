// @ts-check
// Rodney's blight. Both ends read it; the account service keeps the daily extras (server-account/src/blight.js).
import { territoryFill } from './territoryLaw.js';

export const BLIGHT_SECTORS = 32;
export const BLIGHT_GROW_PX_DAY = 1.5;
// Battlemages on patrol slow a sector's growth (garrisonLaw TROOP_ROLES), never below this.
export const BLIGHT_GROW_MIN_PX_DAY = 0.5;
export const BLIGHT_EXTRA_START = 4;
export const BLIGHT_EXTRA_MAX = 90;
export const BLIGHT_PUSH_PX = 4;
export const BLIGHT_PUSH_REACH = 10;
export const BLIGHT_FOE_MULT = 1.25;
export const BLIGHT_HOLD_MIN = 0.1;
export const BLIGHT_PUSH_DAYS = 3;

const TAU = Math.PI * 2;
export const sectorAngle = (i) => ((i + 0.5) / BLIGHT_SECTORS) * TAU;
export const sectorOf = (dx, dy) => {
  const a = (Math.atan2(dy, dx) + TAU) % TAU;
  return Math.min(BLIGHT_SECTORS - 1, Math.floor((a / TAU) * BLIGHT_SECTORS));
};

export const blightStart = () => Array.from({ length: BLIGHT_SECTORS }, () => BLIGHT_EXTRA_START);
export function blightExtrasOf(raw) {
  const a = Array.isArray(raw) ? raw : [];
  return Array.from({ length: BLIGHT_SECTORS }, (_, i) => { const n = Number(a[i]); return Number.isFinite(n) ? Math.max(0, Math.min(BLIGHT_EXTRA_MAX, n)) : BLIGHT_EXTRA_START; });
}
export const blightGrowthAt = (slow, i) => Math.max(BLIGHT_GROW_MIN_PX_DAY, BLIGHT_GROW_PX_DAY - Math.max(0, Number(slow?.[i]) || 0));
export const blightGrown = (extras, days, slow = null) => extras.map((e, i) => Math.min(BLIGHT_EXTRA_MAX, e + blightGrowthAt(slow, i) * Math.max(0, days)));
export function blightPushed(extras, s, px = BLIGHT_PUSH_PX) {
  const out = extras.slice();
  const at = (k) => ((k % BLIGHT_SECTORS) + BLIGHT_SECTORS) % BLIGHT_SECTORS;
  out[at(s)] = Math.max(0, out[at(s)] - px);
  out[at(s - 1)] = Math.max(0, out[at(s - 1)] - px / 2);
  out[at(s + 1)] = Math.max(0, out[at(s + 1)] - px / 2);
  return out;
}

/**
 * @param {{ x: number, y: number }} centre
 * @param {number[]} zone
 * @param {number[]} extras
 * @param {{ x: number, y: number, r: number, strength: number }[]} patches
 */
export function blightEdge(centre, zone, extras, patches = []) {
  const out = [];
  for (let i = 0; i < BLIGHT_SECTORS; i++) {
    const a = sectorAngle(i), ux = Math.cos(a), uy = Math.sin(a);
    const z = Math.max(0, Number(zone[i]) || 0);
    const raw = z + (Number(extras[i]) || 0);
    let r = raw;
    for (const p of patches) {
      const cx = p.x - centre.x, cy = p.y - centre.y;
      const t = cx * ux + cy * uy;
      if (t <= 0) continue;
      const perp2 = cx * cx + cy * cy - t * t;
      if (perp2 >= p.r * p.r) continue;
      const half = Math.sqrt(p.r * p.r - perp2);
      const enter = t - half;
      if (enter >= raw) continue;
      const fill = territoryFill(p.strength);
      if (fill < BLIGHT_HOLD_MIN) continue;
      const stop = Math.max(z, enter + (1 - fill) * 2 * half);
      if (stop < r) r = stop;
    }
    out.push({ raw, r, held: r < raw - 0.01 });
  }
  return out;
}

export function blightRadiusAt(edge, a) {
  const f = (((a % TAU) + TAU) % TAU) / TAU * BLIGHT_SECTORS - 0.5;
  const i0 = Math.floor(f), w = f - i0;
  const at = (k) => edge[((k % BLIGHT_SECTORS) + BLIGHT_SECTORS) % BLIGHT_SECTORS]?.r ?? 0;
  return at(i0) * (1 - w) + at(i0 + 1) * w;
}
export const blightDepth = (centre, edge, px, py) => {
  const dx = px - centre.x, dy = py - centre.y;
  return blightRadiusAt(edge, Math.atan2(dy, dx)) - Math.hypot(dx, dy);
};
