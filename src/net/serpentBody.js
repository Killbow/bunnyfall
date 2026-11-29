// @ts-check
// The relay judges blows by this law and the client draws and aims by it, so both ends must agree on every number.
export const SEG_N = 24;
export const SEG_LEN = 7;
export const BODY_LEN = SEG_N * SEG_LEN;
export const HEAD_LEN = 9;
export const SERPENT_GIRTH = 1.6;
export const RADII = Object.freeze([[0, 2.2], [4, 3.4], [9, 3.0], [14, 2.9], [40, 3.9], [90, 3.4], [140, 1.9], [BODY_LEN, 0.7]].map(([s, r]) => Object.freeze([s, Math.round(r * SERPENT_GIRTH * 100) / 100])));
export function radiusAt(s) {
  if (!(s > 0)) return RADII[0][1];
  for (let i = 1; i < RADII.length; i++) {
    const [s1, r1] = RADII[i];
    if (s <= s1) { const [s0, r0] = RADII[i - 1]; return r0 + ((r1 - r0) * (s - s0)) / (s1 - s0); }
  }
  return RADII[RADII.length - 1][1];
}

export const LEG = Object.freeze({ line: 0, arc: 1 });
export const SWIM_MIN_V = 2;
export const LEGS_KEPT = 12;

/**
 * @typedef {{k: number, at: number, x: number, z: number, yw: number, v: number, r?: number, sd?: number, j?: number}} Leg
 */

export function legAt(L, t) {
  const dt = Math.max(0, t - L.at) / 1000, v = Math.max(SWIM_MIN_V, L.v);
  if (L.k === LEG.arc && L.r > 0) {
    const sd = L.sd < 0 ? -1 : 1, yw = L.yw + (sd * v * dt) / L.r;
    const cx = L.x + sd * L.r * Math.cos(L.yw), cz = L.z - sd * L.r * Math.sin(L.yw);
    return { x: cx - sd * L.r * Math.cos(yw), z: cz + sd * L.r * Math.sin(yw), yw };
  }
  return { x: L.x + Math.sin(L.yw) * v * dt, z: L.z + Math.cos(L.yw) * v * dt, yw: L.yw };
}
// The relay and every client apply this on a timeline, so both hold one track in time order and draw one body.
export function supersede(list, at) {
  for (let i = list.length - 1; i >= 0; i--) if (list[i].at > at) list.splice(i, 1);
  return list;
}
export const sameLeg = (a, b) => a.at === b.at && a.k === b.k && a.x === b.x && a.z === b.z && a.yw === b.yw && a.v === b.v && (a.r ?? 0) === (b.r ?? 0) && (a.sd ?? 0) === (b.sd ?? 0) && !!a.j === !!b.j;
export const sameMode = (a, b) => a.m === b.m && a.at <= b.at;
export function onTimeline(list, entry, same) {
  const had = list.length;
  supersede(list, entry.at);
  const last = list[list.length - 1];
  if (last && same(last, entry)) return list.length !== had;
  list.push(entry);
  return true;
}
export function legIndexAt(legs, t) {
  for (let i = legs.length - 1; i >= 0; i--) if (legs[i].at <= t) return i;
  return -1;
}
export function headAt(legs, t) {
  if (!legs?.length) return { x: 0, z: 0, yw: 0 };
  const i = legIndexAt(legs, t);
  return i < 0 ? { x: legs[0].x, z: legs[0].z, yw: legs[0].yw } : legAt(legs[i], t);
}
/**
 * @param {ReadonlyArray<Leg>} legs
 * @param {number} t
 * @param {number} s
 */
export function spinePoint(legs, t, s) {
  if (!legs?.length) return { x: 0, z: -s, yw: 0 };
  let i = legIndexAt(legs, t);
  if (i < 0) { const L = legs[0]; return { x: L.x - Math.sin(L.yw) * s, z: L.z - Math.cos(L.yw) * s, yw: L.yw }; }
  let end = t, left = Math.max(0, s), L0 = legs[0];
  for (; i >= 0; i--) {
    const L = legs[i], v = Math.max(SWIM_MIN_V, L.v);
    const run = (v * Math.max(0, end - L.at)) / 1000;
    if (left <= run) return legAt(L, end - (left / v) * 1000);
    left -= run;
    end = L.at;
    L0 = L;
    if (L.j) break;
  }
  return { x: L0.x - Math.sin(L0.yw) * left, z: L0.z - Math.cos(L0.yw) * left, yw: L0.yw };
}
export function legFrom(legs, t, k, v, r = 0, sd = 1) {
  const h = headAt(legs, t);
  return k === LEG.arc ? { k, at: t, x: h.x, z: h.z, yw: h.yw, v, r, sd: sd < 0 ? -1 : 1 } : { k: LEG.line, at: t, x: h.x, z: h.z, yw: h.yw, v };
}
export const yawAt = (L, t) => legAt(L, t).yw;

export const MODE = Object.freeze({ deep: 0, cruise: 1, breach: 2, rear: 3, coil: 4, dying: 5 });
export const MODE_NAMES = Object.freeze(['deep', 'cruise', 'breach', 'rear', 'coil', 'dying']);
export const MODE_BLEND_MS = 1500;
export const DEEP_Y = -12;
export const HUMP_L = 46;
export const HUMP_W = 1.25;
export const HUMP_TOP = 3.2;
export const HUMP_UNDER = -3.4;
export const BREACH_Y = 12;
export const BREACH_FALL = 26;
export const REAR_Y = 14;
export const REAR_FALL = 30;
export const CRUISE_HEAD_Y = 0.8;

const smooth = (k) => { const x = Math.max(0, Math.min(1, k)); return x * x * (3 - 2 * x); };
const hump = (s, t) => HUMP_UNDER + (HUMP_TOP - HUMP_UNDER) * Math.max(0, Math.sin((2 * Math.PI * s) / HUMP_L - (HUMP_W * t) / 1000));
export function depthOf(m, s, t, since = t) {
  switch (m) {
    case MODE.deep: return DEEP_Y;
    case MODE.coil: return DEEP_Y;
    case MODE.breach: { const w = Math.exp(-s / BREACH_FALL); return w * BREACH_Y + (1 - w) * hump(s, t); }
    case MODE.rear: { const w = Math.exp(-s / REAR_FALL); return w * REAR_Y + (1 - w) * hump(s, t) * 0.6; }
    case MODE.dying: {
      const k = Math.max(0, Math.min(1, (t - since) / 15_000));
      return (1 - k) * (2 + 2.5 * Math.sin((2 * Math.PI * s) / 60 - t / 400)) + k * DEEP_Y;
    }
    default: { const w = Math.exp(-s / 10); return w * CRUISE_HEAD_Y + (1 - w) * hump(s, t); }
  }
}
/**
 * @param {ReadonlyArray<{at: number, m: number}>} modes
 */
export function depthAt(modes, s, t) {
  if (!modes?.length) return depthOf(MODE.cruise, s, t);
  let i = modes.length - 1;
  while (i > 0 && modes[i].at > t) i--;
  const cur = modes[i];
  if (cur.at > t) return depthOf(cur.m, s, t, cur.at);
  const prev = i > 0 ? modes[i - 1] : null;
  const k = prev ? smooth((t - cur.at) / MODE_BLEND_MS) : 1;
  const y = depthOf(cur.m, s, t, cur.at);
  return k >= 1 ? y : depthOf(prev.m, s, t, prev.at) * (1 - k) + y * k;
}
export function modeAt(modes, t) {
  if (!modes?.length) return MODE.cruise;
  for (let i = modes.length - 1; i >= 0; i--) if (modes[i].at <= t) return modes[i].m;
  return modes[0].m;
}
export const MODES_KEPT = 4;

export const COIL_R = 22;
export const COIL_BLEND_MS = 1800;
export const COIL_HEAD_Y = 15;
export const COIL_HEAD_IN = 0.45;
export const COIL_NECK = 22;
export const COIL_TURN = 0.92;
export const DRIFT_V = 3;
export function coilAngleAt(c, t) {
  const end = c.off > 0 ? Math.min(t, c.off) : t;
  return c.th - (DRIFT_V * Math.max(0, end - c.at)) / 1000 / COIL_R;
}
export function coilPoint(c, s, th = c.th) {
  const loopLen = COIL_TURN * 2 * Math.PI * COIL_R;
  if (s <= COIL_NECK) {
    const k = s / COIL_NECK;
    const hx = c.x + Math.sin(th) * COIL_R * COIL_HEAD_IN, hz = c.z + Math.cos(th) * COIL_R * COIL_HEAD_IN;
    const lx = c.x + Math.sin(th) * COIL_R, lz = c.z + Math.cos(th) * COIL_R;
    return { x: hx + (lx - hx) * k, y: COIL_HEAD_Y + (2.2 - COIL_HEAD_Y) * smooth(k), z: hz + (lz - hz) * k };
  }
  if (s <= COIL_NECK + loopLen) {
    const a = th + (s - COIL_NECK) / COIL_R;
    const k = (s - COIL_NECK) / loopLen;
    return { x: c.x + Math.sin(a) * COIL_R, y: 2.2 - 3.2 * k, z: c.z + Math.cos(a) * COIL_R };
  }
  const a = th + loopLen / COIL_R, rest = s - COIL_NECK - loopLen;
  const ex = c.x + Math.sin(a) * COIL_R, ez = c.z + Math.cos(a) * COIL_R;
  return { x: ex + Math.cos(a) * rest, y: -1 - rest * 0.4, z: ez - Math.sin(a) * rest };
}
export function coilWeight(c, t) {
  if (!c) return 0;
  const on = smooth((t - (c.w > c.at ? c.w : c.at)) / COIL_BLEND_MS);
  return c.off > 0 && t >= c.off ? on * (1 - smooth((t - c.off) / COIL_BLEND_MS)) : on;
}

/**
 * @param {{legs: ReadonlyArray<Leg>, modes: ReadonlyArray<{at: number, m: number}>, coil?: any}} b
 * @param {number} t
 * @param {Array<{x: number, y: number, z: number, yw: number, r: number}>} [out]
 */
export function bodyAt(b, t, out = []) {
  const w = coilWeight(b.coil, t);
  const th = w > 0 ? coilAngleAt(b.coil, t) : 0;
  for (let i = 0; i <= SEG_N; i++) {
    const s = i * SEG_LEN;
    const p = spinePoint(b.legs, t, s);
    let x = p.x, z = p.z, y = depthAt(b.modes, s, t);
    if (w > 0) { const c = coilPoint(b.coil, s, th); x += (c.x - x) * w; y += (c.y - y) * w; z += (c.z - z) * w; }
    const o = out[i] ?? (out[i] = { x: 0, y: 0, z: 0, yw: 0, r: 0 });
    o.x = x; o.y = y; o.z = z; o.yw = p.yw; o.r = radiusAt(s);
  }
  out.length = SEG_N + 1;
  for (let i = 0; i <= SEG_N; i++) {
    const a = out[Math.max(0, i - 1)], c = out[Math.min(SEG_N, i + 1)];
    if (i > 0 || w > 0) out[i].yw = Math.atan2(a.x - c.x, a.z - c.z);
  }
  return out;
}

export const EXPOSED_M = 0.4;
export const segExposed = (pts, i) => Math.max(pts[i].y + pts[i].r, pts[i + 1].y + pts[i + 1].r) > EXPOSED_M;
export function anyExposed(pts) {
  for (let i = 0; i < SEG_N; i++) if (segExposed(pts, i)) return true;
  return false;
}
export function headExposed(b, pts, t, stunned = false) {
  if (!segExposed(pts, 0)) return false;
  if (stunned) return true;
  const m = modeAt(b.modes, t);
  return m === MODE.breach || m === MODE.rear || coilWeight(b.coil, t) > 0.5;
}
export function nearestExposed(pts, x, z) {
  let best = null;
  for (let i = 0; i < SEG_N; i++) {
    if (!segExposed(pts, i)) continue;
    const a = pts[i], c = pts[i + 1];
    const dx = c.x - a.x, dz = c.z - a.z, L2 = dx * dx + dz * dz;
    const k = L2 > 0 ? Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / L2)) : 0;
    const d = Math.hypot(x - (a.x + dx * k), z - (a.z + dz * k)) - Math.max(a.r, c.r);
    if (!best || d < best.d) best = { d: Math.max(0, d), i };
  }
  return best;
}
export function segmentBox(pts, i, seaY = 0, toFrame = (x, z) => [x, z]) {
  const a = pts[i], c = pts[i + 1];
  const [ax, az] = toFrame(a.x, a.z), [cx, cz] = toFrame(c.x, c.z);
  const dx = cx - ax, dy = c.y - a.y, dz = cz - az, len = Math.hypot(dx, dy, dz) || 1e-6;
  const zA = [dx / len, dy / len, dz / len];
  let yA = [-zA[0] * zA[1], 1 - zA[1] * zA[1], -zA[2] * zA[1]];
  const yl = Math.hypot(yA[0], yA[1], yA[2]);
  yA = yl > 1e-6 ? [yA[0] / yl, yA[1] / yl, yA[2] / yl] : [1, 0, 0];
  const xA = [yA[1] * zA[2] - yA[2] * zA[1], yA[2] * zA[0] - yA[0] * zA[2], yA[0] * zA[1] - yA[1] * zA[0]];
  const r = Math.max(a.r, c.r);
  return { c: [(ax + cx) / 2, seaY + (a.y + c.y) / 2, (az + cz) / 2], ax: xA, ay: yA, az: zA, h: [r, r, len / 2 + r * 0.25] };
}
