// @ts-check
import { SD_BLOW_BY_ID, SD_BLOWS, SD_RESET_PCT, SD_END_PCT, SD_ARENA_SLACK, pulsePctOf, blowShape, stompFrontAt, ringPassed, handSwept, behindPillar, inArena } from './sdRemnant.js';
import { STRIKE_LATE_MS } from './gateStrike.js';

export const SD_STRIKE_LATE_MS = STRIKE_LATE_MS;
const dist = (ax, az, bx, bz) => Math.hypot(ax - bx, az - bz);

/**
 * @param {any} atk
 * @param {number} px
 * @param {number} pz
 * @param {number} t0
 * @param {number} t1
 * @param {boolean} grounded
 * @param {Record<string, boolean>} [seen]
 * @param {boolean} [over]
 * @returns {{ hits: Array<{part: string, pct: number, base: number, el?: string}>, seen: Record<string, boolean>, done: boolean }}
 */
export function sdBlowVerdict(atk, px, pz, t0, t1, grounded, seen = {}, over = false) {
  const A = atk ? SD_BLOW_BY_ID[atk.a] : null;
  const hits = [], out = { ...seen };
  if (!A) return { hits, seen: out, done: true };
  const S = blowShape(atk), el = S.el ? { el: S.el } : null;
  if (t1 < atk.at) return { hits, seen: out, done: false };
  // A late landing is not judged: the relay never learns who was struck, so a stale verdict is a blow nobody saw.
  const late = t1 - atk.at > SD_STRIKE_LATE_MS;
  const landing = (part) => {
    if (out[part]) return false;
    out[part] = true;
    return !late;
  };
  const end = atk.at + Math.max(S.active, 0);
  const stale = t1 > end + SD_STRIKE_LATE_MS;
  switch (A.shape) {
    case 'stomp': {
      const d = dist(px, pz, atk.x, atk.z);
      if (landing('disc') && d <= S.r) hits.push({ part: 'disc', pct: A.pct, base: A.base, ...el });
      if (!out.ring && !stale && t0 <= end) {
        const was = out.ro ?? d > stompFrontAt(atk, t0);
        out.ro = d > stompFrontAt(atk, t1);
        if (ringPassed(atk, d, t0, t1, was)) {
          out.ring = true;
          if (grounded) hits.push({ part: 'ring', pct: A.ringPct, base: A.ringBase, ...el });
        }
      }
      return { hits, seen: out, done: t1 > end };
    }
    case 'sweep': {
      if (!out.beam && !stale && t0 <= end && handSwept(atk, px, pz, Math.max(t0, atk.at), t1) && (over || !behindPillar(atk.x, atk.z, px, pz))) {
        out.beam = true;
        hits.push({ part: 'beam', pct: A.pct, base: A.base, ...el });
      }
      return { hits, seen: out, done: !!out.beam || t1 > end };
    }
    case 'disc': {
      if (landing('discs') && (atk.tg ?? []).some((q) => dist(px, pz, q[0], q[1]) <= S.r)) hits.push({ part: 'discs', pct: A.pct, base: A.base, ...el });
      return { hits, seen: out, done: true };
    }
    case 'all': {
      const pct = A === SD_BLOWS.pulse ? pulsePctOf(atk) : A === SD_BLOWS.reset ? SD_RESET_PCT : SD_END_PCT;
      if (!out.all) {
        out.all = true;
        if (inArena(px, pz, SD_ARENA_SLACK)) hits.push({ part: 'all', pct, base: A.base });
      }
      return { hits, seen: out, done: true };
    }
    default: return { hits, seen: out, done: true };
  }
}

export function sdVolleyPools(atk) {
  const A = SD_BLOWS.volley;
  if (!atk || atk.a !== A.id) return [];
  const S = blowShape(atk), P = S.pool;
  return (atk.tg ?? []).map((q) => ({ x: q[0], z: q[1], r: P.r, from: atk.at, until: atk.at + P.ms, pct: P.pct, base: P.base, ...(S.el ? { el: S.el } : {}) }));
}
export function sdPoolUnder(pools, px, pz, now) {
  for (const p of pools) if (now >= p.from && now < p.until && dist(px, pz, p.x, p.z) <= p.r) return p;
  return null;
}
