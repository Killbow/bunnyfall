// @ts-check
// This module imports nothing: net/wire.js imports it, and that keeps the worker graph flat.
// The classic run speed at Speed 40, Running 20: equal to runSpeed(40, 20) in src/player/motor.js.
export const EG_ESCAPE_MPS = ((40 + 150) / 39.5) * (1.35 + 20 / 200);
export const EG_REACT_S = 0.5;
export const EG_WIDTH_MIN = 4;
export const EG_SHAPES_DRAWN_MAX = 24;
export const EG_STAMPS_MAX = 10;
export const EG_BLOWS_MAX = 32;
export const EG_SHAPE = Object.freeze({ disc: 'd', lane: 'l', cone: 'c', ring: 'r', all: 'a', out: 'h' });

const DEG = Math.PI / 180;
const wrap = (a) => { let x = (a + Math.PI) % (2 * Math.PI); if (x < 0) x += 2 * Math.PI; return x - Math.PI; };
const r2 = (v) => Math.round(v * 100) / 100;
export function segDist(px, pz, ax, az, bx, bz) {
  const dx = bx - ax, dz = bz - az, L = dx * dx + dz * dz;
  const t = L > 0 ? Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / L)) : 0;
  return Math.hypot(px - (ax + dx * t), pz - (az + dz * t));
}

export function egPolyIn(poly, x, z, pad = 0) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const ax = poly[j][0], az = poly[j][1], bx = poly[i][0], bz = poly[i][1];
    if ((az > z) !== (bz > z) && x < ax + ((bx - ax) * (z - az)) / (bz - az)) inside = !inside;
  }
  return inside || egPolyEdgeDist(poly, x, z) <= Math.max(0, pad) + 1e-9;
}
export function egPolyEdgeDist(poly, x, z) {
  let d = Infinity;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) d = Math.min(d, segDist(x, z, poly[j][0], poly[j][1], poly[i][0], poly[i][1]));
  return d;
}
export const egPolyDist = (poly, x, z) => (egPolyIn(poly, x, z) ? -egPolyEdgeDist(poly, x, z) : egPolyEdgeDist(poly, x, z));
export function egPolyKeep(poly, x, z, inset = 0) {
  if (egPolyIn(poly, x, z) && egPolyEdgeDist(poly, x, z) >= inset) return [x, z];
  let best = null, bd = Infinity;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const ax = poly[j][0], az = poly[j][1], ex = poly[i][0] - ax, ez = poly[i][1] - az, L2 = ex * ex + ez * ez;
    const t = L2 > 0 ? Math.max(0, Math.min(1, ((x - ax) * ex + (z - az) * ez) / L2)) : 0, px = ax + ex * t, pz = az + ez * t, d = Math.hypot(x - px, z - pz);
    if (d < bd) { bd = d; const L = Math.sqrt(L2) || 1; best = [px, pz, -ez / L, ex / L]; }
  }
  if (!best) return [x, z];
  const q = [best[0] + best[2] * inset, best[1] + best[3] * inset];
  return egPolyIn(poly, q[0], q[1]) ? q : [best[0], best[1]];
}
export const egPieceIn = (f, x, z, pad = 0) => (f.t === 'p' ? egPolyIn(f.poly, x, z, Math.max(0, pad)) && (pad >= 0 || egPolyEdgeDist(f.poly, x, z) >= -pad) : f.t === 'd' ? Math.hypot(x - f.x, z - f.z) <= f.r + pad : segDist(x, z, f.ax, f.az, f.bx, f.bz) <= f.hw + pad);

export const shDisc = (x, z, r) => ['d', r2(x), r2(z), r2(r)];
export const shLane = (ax, az, bx, bz, w) => ['l', r2(ax), r2(az), r2(bx), r2(bz), r2(w)];
export const shLaneAt = (x, z, yaw, len, w) => shLane(x, z, x + Math.sin(yaw) * len, z + Math.cos(yaw) * len, w);
export const shCone = (x, z, yaw, r, arc) => ['c', r2(x), r2(z), Math.round(wrap(yaw) * 1000) / 1000, r2(r), Math.round(arc)];
export const shRing = (x, z, r0, r1) => ['r', r2(x), r2(z), r2(r0), r2(r1)];
export const shAll = () => ['a'];
export const shOut = (havens) => ['h', ...havens.flatMap(([x, z, r]) => [r2(x), r2(z), r2(r)])];

export function egStampOk(s, B = 400) {
  if (!Array.isArray(s) || typeof s[0] !== 'string') return false;
  const n = (i, lo = -B, hi = B) => typeof s[i] === 'number' && Number.isFinite(s[i]) && s[i] >= lo && s[i] <= hi;
  switch (s[0]) {
    case 'd': return s.length === 4 && n(1) && n(2) && n(3, 0.1, 80);
    case 'l': return s.length === 6 && n(1) && n(2) && n(3) && n(4) && n(5, 0.1, 80);
    case 'c': return s.length === 6 && n(1) && n(2) && n(3, -4, 4) && n(4, 0.1, 80) && n(5, 1, 360);
    case 'r': return s.length === 5 && n(1) && n(2) && n(3, 0, 80) && n(4, 0.1, 120) && s[3] < s[4];
    case 'a': return s.length === 1;
    case 'h': if (s.length < 4 || (s.length - 1) % 3 !== 0 || s.length > 1 + 3 * 8) return false; for (let i = 1; i < s.length; i++) if (!n(i, (i - 1) % 3 === 2 ? 0.1 : -B, (i - 1) % 3 === 2 ? 40 : B)) return false; return true;
    default: return false;
  }
}

export function egInShape(s, px, pz) {
  if (!s || !Number.isFinite(px) || !Number.isFinite(pz)) return false;
  switch (s[0]) {
    case 'd': return Math.hypot(px - s[1], pz - s[2]) <= s[3];
    case 'l': return segDist(px, pz, s[1], s[2], s[3], s[4]) <= s[5] / 2;
    case 'c': { const dx = px - s[1], dz = pz - s[2], d = Math.hypot(dx, dz); return d <= s[4] && (d < 0.5 || Math.abs(wrap(Math.atan2(dx, dz) - s[3])) <= (s[5] / 2) * DEG); }
    case 'r': { const d = Math.hypot(px - s[1], pz - s[2]); return d >= s[3] && d <= s[4]; }
    case 'a': return true;
    case 'h': { for (let i = 1; i + 2 < s.length; i += 3) if (Math.hypot(px - s[i], pz - s[i + 1]) <= s[i + 2]) return false; return true; }
    default: return false;
  }
}
export const egInBlow = (blow, px, pz) => !!blow?.s?.some((s) => egInShape(s, px, pz));
export const egBlowOn = (blow, sub, px, pz) => (blow?.on ? sub != null && blow.on.includes(sub) : egInBlow(blow, px, pz));

export function coneInscribed(r, arcDeg) {
  if (arcDeg >= 180) return r / 2;
  const s = Math.sin((arcDeg / 2) * DEG);
  return (r * s) / (1 + s);
}
export function egEscapeM(s) {
  switch (s?.[0]) {
    case 'd': return s[3];
    case 'l': return s[5] / 2;
    case 'c': return coneInscribed(s[4], s[5]);
    case 'r': return (s[4] - s[3]) / 2;
    default: return Infinity;
  }
}
export const egWidthOf = (s) => 2 * egEscapeM(s);
export const egWidthOk = (s) => egWidthOf(s) >= EG_WIDTH_MIN - 1e-9;
export function egWindupFloorMs(s) {
  const e = egEscapeM(s);
  if (!Number.isFinite(e)) return 0;
  return Math.ceil(((e / EG_ESCAPE_MPS + EG_REACT_S) * 1000) / 10) * 10;
}
export function egFloorWindup(wu, stamps, check = false) {
  if (check) return wu;
  let f = 0;
  for (const s of stamps) f = Math.max(f, egWindupFloorMs(s));
  return Math.max(wu, f);
}
export const EG_CHAIN_PAD_MS = 300;
export const EG_CHAIN_MIN_MS = 1000;
/**
 * @param {number} wu
 * @param {any[]} stamps
 */
export function egChainGapMs(wu, stamps) {
  let f = 0;
  for (const s of stamps ?? []) f = Math.max(f, egWindupFloorMs(s));
  return Math.max(wu, f + EG_CHAIN_PAD_MS, EG_CHAIN_MIN_MS);
}
export const egErrandMs = (routeM) => Math.ceil(((routeM / EG_ESCAPE_MPS + 1.5) * 1000) / 10) * 10;

export const EG_OUTLINE_MAX_MS = 30_000;
/** @param {{ i: number, o?: number, s: any[], at: number, wu: number, p: number, b?: number, el?: string|null, nm?: string, ch?: number|boolean, pu?: number, sp?: number, ft?: number, on?: string[]|null, ol?: number }} blow */
export function egBlowOf({ i, o = 0, s, at, wu, p, b = 0, el = null, nm = '', ch = 0, pu = 0, sp = 0, on = null, ol = 0 }) {
  const blow = { i, o, s, at, wu: egFloorWindup(wu, s, !!ch), p, b, el, nm, ch: ch ? 1 : 0, pu, sp };
  if (on?.length) blow.on = [...on];
  if (ol > 0) blow.ol = Math.min(EG_OUTLINE_MAX_MS, Math.round(ol));
  return blow;
}
export const egBlowOutlineFrom = (blow) => blow.at - blow.wu - (blow.ol ?? 0);
export const egBlowFrom = (blow) => blow.at - blow.wu;

export function egBlowVerdict(blow, px, pz, now, late = 400, sub = null) {
  if (!blow || !Number.isFinite(blow.at)) return 'miss';
  if (now < blow.at) return 'wait';
  const span = Math.max(1, blow.sp ?? 0);
  if (now > blow.at + span + late) return 'miss';
  if (egBlowOn(blow, sub, px, pz)) return 'hit';
  return now >= blow.at + span ? 'miss' : 'wait';
}

/**
 * @param {any[]} blows
 * @param {number[]|null} me
 * @param {number} now
 * @param {{ lords?: Set<any>, max?: number, aimedAt?: (b: any) => boolean }} [o]
 */
export function egShapeOrder(blows, me, now, { lords = new Set(), max = EG_SHAPES_DRAWN_MAX, aimedAt = () => false } = {}) {
  const near = (b) => {
    let d = Infinity;
    for (const s of b.s) {
      if (s[0] === 'd' || s[0] === 'c' || s[0] === 'r') d = Math.min(d, Math.hypot(me[0] - s[1], me[1] - s[2]));
      else if (s[0] === 'l') d = Math.min(d, segDist(me[0], me[1], s[1], s[2], s[3], s[4]));
      else d = 0;
    }
    return d;
  };
  const key = (b) => [me && (egInBlow(b, me[0], me[1]) || aimedAt(b)) ? 0 : 1, b.ch || lords.has(b.o) ? 0 : 1, Math.max(0, b.at - now), me ? near(b) : 0, b.i];
  return [...blows].map((b) => ({ b, k: key(b) })).sort((x, y) => { for (let i = 0; i < 5; i++) if (x.k[i] !== y.k[i]) return x.k[i] - y.k[i]; return 0; }).slice(0, max).map((e) => e.b);
}
