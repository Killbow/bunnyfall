// @ts-check
// Relay law: pure. The client proposes a site from its own map scan; the relay only tallies pixel ids.
import { gateHash, PIXEL_M, GATE_SPOT_SPREAD_M } from '../gateLaw.js';
import { PIXEL_UNITS } from '../wire.js';

const W = 1000;
export const EF_CALL_PX = 4;
export const EF_CALL_MS = 60_000;
export const EF_APART_PX = 5;
export const EF_SITE_SALT = 0x4546;

const cheb = (ax, ay, bx, by) => Math.max(Math.abs(ax - bx), Math.abs(ay - by));

/**
 * @param {import('../../worldEvents/gateSite.js').GateScan} scan
 * @param {number} px
 * @param {number} py
 * @param {number} n
 * @param {Array<{px: number, py: number}>} avoid
 * @returns {{ px: number, py: number } | null}
 */
export function engineCandidateNear(scan, px, py, n, avoid) {
  /** @type {{ px: number, py: number, d: number, h: number } | null} */ let best = null;
  const seen = new Set();
  // `byRegion` already leaves out every town pixel and its neighbours (worldEvents/gateSite.js); `townAt` is each
  // pixel's nearest town, not a town flag, so it is not read.
  for (const ids of scan?.byRegion?.values() ?? []) {
    for (const id of ids) {
      if (seen.has(id)) continue;
      seen.add(id);
      const cx = id % W, cy = Math.floor(id / W);
      const d = cheb(cx, cy, px, py);
      if (d > EF_CALL_PX) continue;
      if (avoid.some((a) => cheb(cx, cy, a.px, a.py) < EF_APART_PX)) continue;
      const h = gateHash(n, id);
      if (!best || d < best.d || (d === best.d && (h < best.h || (h === best.h && id < best.py * W + best.px)))) best = { px: cx, py: cy, d, h };
    }
  }
  return best && { px: best.px, py: best.py };
}

/**
 * The site most callers can reach: each proposed pixel scores the calls whose own proposal lies within EF_CALL_PX
 * (Chebyshev) of it, so a group spread over a few pixels is not split. A tie goes to the pixel called earliest, then
 * to the lower pixel id. Deterministic and independent of the calls' order.
 * @param {Array<{ px: number, py: number, at: number }>} calls
 * @returns {{ px: number, py: number } | null}
 */
export function engineTally(calls) {
  /** @type {Map<number, { px: number, py: number, at: number }>} */ const by = new Map();
  for (const c of calls) {
    const id = c.py * W + c.px, e = by.get(id);
    if (!e) by.set(id, { px: c.px, py: c.py, at: c.at });
    else if (c.at < e.at) e.at = c.at;
  }
  let bestId = -1, best = null, bestScore = -1;
  for (const [id, e] of by) {
    let score = 0;
    for (const c of calls) if (cheb(c.px, c.py, e.px, e.py) <= EF_CALL_PX) score++;
    if (!best || score > bestScore || (score === bestScore && (e.at < best.at || (e.at === best.at && id < bestId)))) { best = e; bestId = id; bestScore = score; }
  }
  return best ? { px: best.px, py: best.py } : null;
}

const unit = (n, px, py, j) => gateHash(EF_SITE_SALT, n, px, py, j) / 4294967296;

/**
 * Metres inside the pixel, like starSpotLocal.
 * @param {number} n
 * @param {number} px
 * @param {number} py
 */
export function engineSpot(n, px, py) {
  const a = unit(n, px, py, 1) * 2 * Math.PI, r = Math.sqrt(unit(n, px, py, 2)) * GATE_SPOT_SPREAD_M;
  return { x: PIXEL_M / 2 + Math.cos(a) * r, z: PIXEL_M / 2 + Math.sin(a) * r };
}

const UNITS_PER_M = PIXEL_UNITS / PIXEL_M;
/** Native world units, like starNativeOf (note 499 - py for z). */
export function engineNativeOf(n, px, py) {
  const s = engineSpot(n, px, py);
  return [px * PIXEL_UNITS + s.x * UNITS_PER_M, (499 - py) * PIXEL_UNITS + s.z * UNITS_PER_M];
}
export function engineNear(n, px, py, x, z, radiusM) {
  const [cx, cz] = engineNativeOf(n, px, py);
  return Math.hypot(x - cx, z - cz) <= radiusM * UNITS_PER_M;
}

/** @param {any} m */
export function validEngineCall(m) {
  if (!m || !Number.isInteger(m.n) || m.n < 0) return null;
  if (!Number.isInteger(m.px) || m.px < 0 || m.px > 999 || !Number.isInteger(m.py) || m.py < 0 || m.py > 499) return null;
  return { n: m.n, px: m.px, py: m.py };
}
