// @ts-check
// Relay law: pure. The client proposes a site from its own map scan; the relay only tallies pixel ids.
import { gateHash, PIXEL_M, GATE_SPOT_SPREAD_M } from '../gateLaw.js';
import { PIXEL_UNITS } from '../wire.js';
import { EF_CIRCLE_R } from './engineFallLaw.js';

const W = 1000;
export const EF_CALL_PX = 4;
export const EF_CALL_MS = 60_000;
export const EF_APART_PX = 5;
export const EF_SITE_SALT = 0x4546;

const cheb = (ax, ay, bx, by) => Math.max(Math.abs(ax - bx), Math.abs(ay - by));

/**
 * BUNNYFALL (2026-12-06, flat engine sites): the most the ground may rise across the fight's circle (EF_CIRCLE_R) at a
 * candidate's spot, highest less lowest, in metres. A fall on a mountainside laid its crater into the slope and ran
 * its circle up the hill. The relay only tallies pixels, so this is the proposing client's choice alone.
 */
export const EF_FLAT_RISE_M = 5;
/** Points round each of the two rings (the rim and half way in) the rise is read at, besides the spot itself. */
export const EF_FLAT_RING = 12;

/**
 * How much the ground rises across the circle at a pixel's spot: the highest less the lowest of the spot, a ring half
 * way out and the rim. NaN when the ground is not known there.
 * @param {number} n @param {number} px @param {number} py
 * @param {(x: number, z: number) => number} groundAt the ground's height at metres inside the pixel (engineSpot's frame)
 */
export function engineSpotRise(n, px, py, groundAt) {
  const s = engineSpot(n, px, py);
  let lo = groundAt(s.x, s.z), hi = lo;
  for (const r of [EF_CIRCLE_R / 2, EF_CIRCLE_R]) {
    for (let k = 0; k < EF_FLAT_RING; k++) {
      const a = (k / EF_FLAT_RING) * 2 * Math.PI, g = groundAt(s.x + Math.cos(a) * r, s.z + Math.sin(a) * r);
      if (g < lo) lo = g;
      if (g > hi) hi = g;
    }
  }
  return Number.isFinite(lo) && Number.isFinite(hi) ? hi - lo : NaN;
}

/**
 * The pixel this client proposes: the nearest wild pixel within EF_CALL_PX, off the live star and serpent sites, ties
 * by hash then id. Given `rise` (engineSpotRise for this fall), the nearest whose spot is flat enough (EF_FLAT_RISE_M)
 * wins, else the flattest; a pixel whose ground is unknown (NaN) is taken as it would be with no `rise`.
 * @param {import('../../worldEvents/gateSite.js').GateScan} scan
 * @param {number} px
 * @param {number} py
 * @param {number} n
 * @param {Array<{px: number, py: number}>} avoid
 * @param {((px: number, py: number) => number) | null} [rise]
 * @returns {{ px: number, py: number } | null}
 */
export function engineCandidateNear(scan, px, py, n, avoid, rise = null) {
  /** @type {Array<{ px: number, py: number, d: number, h: number, id: number }>} */ const list = [];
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
      list.push({ px: cx, py: cy, d, h: gateHash(n, id), id });
    }
  }
  if (!list.length) return null;
  list.sort((a, b) => a.d - b.d || a.h - b.h || a.id - b.id);
  if (!rise) return { px: list[0].px, py: list[0].py };
  let flattest = null, least = Infinity;
  for (const c of list) {
    const r = rise(c.px, c.py);
    if (!Number.isFinite(r) || r <= EF_FLAT_RISE_M) return { px: c.px, py: c.py };
    if (r < least) { least = r; flattest = c; }
  }
  return flattest && { px: flattest.px, py: flattest.py };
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
