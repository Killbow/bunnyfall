// @ts-check
import { egInBlow, egInShape, segDist, EG_ESCAPE_MPS, EG_REACT_S } from './egShape.js';
import { egVentAt, EG_VENT_FIRE_MS } from './egLaw.js';
import { egHazardParts, EG_HAZARDS } from './egFragLaw.js';
import { egByHeight, egBears } from './egWalkGraph.js';

export const EG_UNION_HOLD_TICKS = 4;
export const EG_UNION_CELL = 1;
export const EG_UNION_R = 30;
export const EG_PLACE_STEP_MS = 100;

/**
 * @param {any[]} pending
 * @param {any} next
 * @param {number} px
 * @param {number} pz
 * @param {number} now
 * @param {(x: number, z: number) => boolean} onFloor
 * @param {any[]} [burns]
 */
export function egUnionHolds(pending, next, px, pz, now, onFloor, burns = [], nextBurns = []) {
  if (!next || next.ch || !emptied([...pending, next], px, pz, now, onFloor, nextBurns.length ? [...burns, ...nextBurns] : burns)) return false;
  return !emptied(burns.length ? [...pending, { s: [], at: next.at }] : pending, px, pz, now, onFloor, burns);
}
export const egHavenCheck = (b) => !!b?.ch && !b.on && Array.isArray(b.s) && b.s.length > 0 && b.s.every((s) => s?.[0] === 'h');
function emptied(list, px, pz, now, onFloor, burns = []) {
  const blows = list.filter((b) => b && (!b.ch || egHavenCheck(b)) && b.at > now).sort((a, b) => a.at - b.at);
  if (!blows.length) return false;
  const C = EG_UNION_CELL, R = Math.ceil(EG_UNION_R / C), side = 2 * R + 1;
  const ix = (i, j) => (i + R) * side + (j + R);
  const floor = new Uint8Array(side * side);
  for (let i = -R; i <= R; i++) for (let j = -R; j <= R; j++) if (i * i + j * j <= R * R && onFloor(px + i * C, pz + j * C)) floor[ix(i, j)] = 1;
  let set = new Uint8Array(side * side);
  set[ix(0, 0)] = 1;
  let t = now;
  const grow = (m) => {
    const steps = Math.max(0, Math.floor(m / C));
    for (let k = 0; k < steps; k++) {
      const nx = set.slice();
      for (let i = -R; i <= R; i++) for (let j = -R; j <= R; j++) {
        if (!set[ix(i, j)]) continue;
        for (let di = -1; di <= 1; di++) for (let dj = -1; dj <= 1; dj++) {
          const a = i + di, b = j + dj;
          if (a < -R || a > R || b < -R || b > R) continue;
          const q = ix(a, b);
          if (floor[q] && (di === 0 || dj === 0 || k % 3 !== 2)) nx[q] = 1;
        }
      }
      set = nx;
    }
  };
  for (const b of blows) {
    grow(EG_ESCAPE_MPS * Math.max(0, (b.at - t) / 1000 - EG_REACT_S));
    t = b.at;
    let any = false;
    const lit = burns.filter((z) => z.from <= b.at && z.until > b.at);
    for (let i = -R; i <= R; i++) for (let j = -R; j <= R; j++) {
      const q = ix(i, j);
      if (!set[q]) continue;
      if (egInBlow(b, px + i * C, pz + j * C) || lit.some((z) => egInShape(z.s, px + i * C, pz + j * C))) set[q] = 0; else any = true;
    }
    if (!any) return true;
  }
  return false;
}

const onZoneFloor = (z, y) => !Number.isFinite(z.y) || egBears(z.y, y);
/**
 * @param {any[]|undefined} zones
 * @param {number} now
 * @param {number} until
 */
export const egZoneLandings = (zones, now, until) => (zones ?? []).filter((z) => (z.kind === 'burn' || z.kind === 'void') && z.from > now && z.from <= until && z.until > z.from)
  .map((z) => ({ s: [z.s], at: z.from, sp: z.until - z.from, ch: 0, o: 0, i: 0, ...(Number.isFinite(z.y) ? { y: z.y } : {}) }));
/**
 * @param {(x: number, z: number) => boolean} onFloor
 * @param {any[]|undefined} zones
 * @param {number} now
 * @param {number} until
 * @param {number} [y]
 */
export function egFloorLess(onFloor, zones, now, until, y = NaN) {
  const gone = (zones ?? []).filter((z) => z.kind === 'void' && z.from <= until && z.until > now && onZoneFloor(z, y));
  return gone.length ? (x, z) => onFloor(x, z) && !gone.some((q) => egInShape(q.s, x, z)) : onFloor;
}

/**
 * @param {any[]|undefined} zones
 * @param {number} now
 * @param {number} until
 * @param {number} [y]
 */
export const egBurnsIn = (zones, now, until, y = NaN) => (zones ?? []).filter((z) => z.kind === 'burn' && z.from <= until && z.until > now && onZoneFloor(z, y));

const ventStamp = (v) => ['l', v.x - v.halfW, v.z, v.x + v.halfW, v.z, v.d];
/**
 * @param {any} spec
 * @param {number} wokeAt
 * @param {number} now
 * @param {number} until
 */
export function egPlaceLandings(spec, wokeAt, now, until) {
  const out = [];
  if (!spec || !(until > now)) return out;
  if (wokeAt > 0) {
    for (const v of spec.vents ?? []) {
      if (!(v.cycle > 0)) continue;
      const first = wokeAt - v.phase + v.cycle - EG_VENT_FIRE_MS;
      for (let n = Math.max(0, Math.ceil((now - first) / v.cycle)); ; n++) {
        const at = first + n * v.cycle;
        if (at > until) break;
        if (at > now && at >= wokeAt && egVentAt(v, wokeAt, at).st === 'fire') out.push({ s: [ventStamp(v)], at, sp: EG_VENT_FIRE_MS, ch: 0, o: 0, i: 0 });
      }
    }
  }
  for (const hz of spec.hazards ?? []) {
    const L = EG_HAZARDS[hz.kind];
    if (!L || L.aim !== 'fight' || hz.kind === 'wisp') continue;
    const seen = new Set();
    for (let t = now + EG_PLACE_STEP_MS; t <= until; t += EG_PLACE_STEP_MS) {
      for (const p of egHazardParts(hz, t / 1000)) {
        if (p.st !== 'live' || seen.has(p.key) || p.sh[0] === 'a') continue;
        seen.add(p.key);
        out.push({ s: [p.sh], at: t, sp: L.live, ch: p.sh[0] === 'h' ? 1 : 0, o: 0, i: 0, ...(egByHeight(spec) ? { y: hz.y ?? 0 } : {}) });
      }
    }
  }
  return out;
}

export function egStampDist(s, x, z) {
  switch (s?.[0]) {
    case 'd': return Math.max(0, Math.hypot(x - s[1], z - s[2]) - s[3]);
    case 'l': return Math.max(0, segDist(x, z, s[1], s[2], s[3], s[4]) - s[5] / 2);
    case 'c': return Math.max(0, Math.hypot(x - s[1], z - s[2]) - s[4]);
    case 'r': { const d = Math.hypot(x - s[1], z - s[2]); return d < s[3] ? s[3] - d : Math.max(0, d - s[4]); }
    case 'a': case 'h': return 0;
    default: return Infinity;
  }
}
export const egBlowNear = (blow, x, z) => Math.min(Infinity, ...(blow?.s ?? []).map((s) => egStampDist(s, x, z)));
