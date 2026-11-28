// @ts-check
// Boss blows judged on the relay against the poses it holds. A body is struck only when it is BODY_MARGIN deep in
// the shape at both its last pose before the landing and its first pose after. Doubt favors the struck player.
// The marks on each blow are stored with the fight, so a fight that is checkpointed and woken judges nothing
// twice.
import { ATTACK_BY_ID, ATTACKS, profileOf, flameProfileOf, hostBlowUnder, screenJudged, wardTakes } from './gateBrain.js';
import { inAttack, chargeStrikes, wheelStrikes, blowOf } from './gateStrike.js';
import { SD_BLOW_BY_ID, SD_BLOWS, SD_RESET_PCT, SD_END_PCT, SD_ARENA_SLACK, blowShape, pulsePctOf, handSwept, behindPillar, inArena } from './sdRemnant.js';
import { SERPENT_ATTACK_BY_ID, SERPENT_ATTACK_TABLE, GRIP, CRUSH, MAEL_GRIND, MAEL_EYE_R, coilHolds, serpentShipsFighting, serpentOnShip } from './serpentBrain.js';
import { shapeMeets, fleetShare } from '../worldEvents/serpentStrike.js';
import { deepIn, BODY_AFTER_MS } from './bossBody.js';
import { egInBlow, egInShape } from './eliteGates/egShape.js';
import { egTrailAt, egTrailAfter, egTrailNear, egTrailReady, egFightFloorAt, EG_POSE_WAIT_MS, EG_POSE_NEAR_MS, EG_TS_LAG_MAX_MS } from './eliteGates/egFair.js';
import { egVentAt, EG_VENT_PCT } from './eliteGates/egLaw.js';
import { egStampFloors } from './eliteGates/egLaw.js';
import { egFeetY, egOneStorey } from './eliteGates/egWalkGraph.js';
import { egHazardParts, EG_HAZARDS } from './eliteGates/egFragLaw.js';

const dist = (ax, az, bx, bz) => Math.hypot(ax - bx, az - bz);
const living = (f, bodies) => bodies.filter((b) => !b.dead && f.players?.[b.sub]);
// No pose at or before t means the position is unknown (null), not where the body is now.
/**
 * @param {{x: number, z: number, tr?: number[][]}} b
 * @param {number} t
 * @returns {number[] | null}
 */
export function posAt(b, t) {
  if (!b.tr) return [b.x, b.z];
  let q = null;
  for (const p of b.tr) { if (p[0] <= t) q = p; else break; }
  return q ? [q[1], q[2]] : null;
}
/**
 * @param {{x: number, z: number, tr?: number[][]}} b
 * @param {number} t
 */
export function posAfter(b, t) {
  for (const p of b.tr ?? []) if (p[0] > t) return [p[1], p[2]];
  return [b.x, b.z];
}
/**
 * @param {{y?: number, tr?: number[][]}} b
 * @param {number} t
 * @returns {number | null}
 */
export function posYAt(b, t) {
  if (!b.tr) return Number.isFinite(b.y) ? b.y : null;
  let q = null;
  for (const p of b.tr) { if (p[0] <= t) q = p; else break; }
  return q && Number.isFinite(q[3]) ? q[3] : null;
}
const deepAt = (test, b, t) => { const p0 = posAt(b, t), [x1, z1] = posAfter(b, t); return !!p0 && deepIn(test, p0[0], p0[1]) && deepIn(test, x1, z1); };

function sweep(a, bodies, t0, t1, end, share, hits, out) {
  a.bh ??= [];
  const test = (x, z) => hits(x, z, t0, t1);
  for (const b of bodies) {
    if (a.bh.includes(b.sub)) continue;
    const p0 = posAt(b, t0), p1 = posAt(b, t1);
    if (!p0 || !p1 || !deepIn(test, p0[0], p0[1]) || !deepIn(test, p1[0], p1[1])) continue;
    a.bh.push(b.sub);
    out.push({ sub: b.sub, share });
  }
  if (t1 >= end) a.bj = true;
}
function landing(a, bodies, share, inside, out, t = a.at) {
  a.bj = true;
  if (!(share > 0)) return;
  for (const b of bodies) if (deepAt(inside, b, t)) out.push({ sub: b.sub, share });
}

function bodyBlow(a, live, P, prev, now, out) {
  if (!a || a.bj || now < a.at) return;
  const A = ATTACK_BY_ID[a.a], B = blowOf(a, P), share = B && !B.saved ? Math.min(1, B.pct) : 0;
  if (!A || !(share > 0) || screenJudged(A)) a.bj = true;
  else if (A === ATTACKS.charge) sweep(a, live, Math.max(prev, a.at), now, a.at + A.active, share, (x, z, t0, t1) => chargeStrikes(a, x, z, t1, t0, P), out);
  else if (A === ATTACKS.wheel) sweep(a, live, Math.max(prev, a.at), now, a.at + A.active, share, (x, z, t0, t1) => wheelStrikes(a, x, z, t1, t0, P), out);
  else if (A.shape === 'all' || now >= a.at + BODY_AFTER_MS) landing(a, live, share, (x, z) => inAttack(a, x, z, P), out);
}

/**
 * @param {any} f
 * @param {Array<{sub: string, x: number, z: number, dead: boolean}>} bodies
 * @param {number} now
 * @returns {Array<{sub: string, share: number}>}
 */
export function judgeGate(f, bodies, now) {
  if (f.fell || f.wrath) return [];
  const out = [], live = living(f, bodies), prev = Math.max(f.bjAt ?? -Infinity, now - 1000);
  f.bjAt = now;
  if (wardTakes(f.cp, f.atk)) f.atk.bj = true;
  bodyBlow(f.atk, live, profileOf(f), prev, now, out);
  if (f.sd) bodyBlow(f.sd.fl.atk, live, flameProfileOf(f), prev, now, out);
  const P = profileOf(f);
  for (const ad of f.lg?.ads ?? []) {
    const h = ad.atk;
    if (!h || h.bj || now < h.at + BODY_AFTER_MS) continue;
    const B = hostBlowUnder(ad.k, P);
    if (!B || B.el != null) { h.bj = true; continue; }
    landing(h, live, Math.min(1, B.pct), (x, z) => dist(x, z, h.x, h.z) <= B.r, out);
  }
  return out;
}

/**
 * @param {any} f
 * @param {Array<{sub: string, x: number, z: number, dead: boolean}>} bodies
 * @param {number} now
 * @returns {Array<{sub: string, share: number}>}
 */
export function judgeRemnant(f, bodies, now) {
  if (f.fell || f.lost) return [];
  const out = [], live = living(f, bodies), prev = Math.max(f.bjAt ?? -Infinity, now - 1000);
  f.bjAt = now;
  const blows = [f.rem?.atk, ...(f.ec ?? []).map((X) => X.body?.atk), f.clock];
  for (const a of blows) {
    if (!a || a.bj || now < a.at) continue;
    const A = SD_BLOW_BY_ID[a.a], S = A ? blowShape(a) : null;
    if (!A || !S || (S.el && A.shape !== 'all')) { if (a) a.bj = true; continue; }
    const end = a.at + Math.max(S.active, 0);
    if (A.shape === 'sweep') { sweep(a, live, Math.max(prev, a.at), now, end, A.pct, (x, z, t0, t1) => handSwept(a, x, z, t0, t1) && !behindPillar(a.x, a.z, x, z), out); continue; }
    if (A.shape === 'stomp' || A.shape === 'disc') {
      if (now < a.at + BODY_AFTER_MS) continue;
      if (A.shape === 'stomp') landing(a, live, A.pct, (x, z) => dist(x, z, a.x, a.z) <= S.r, out);
      else landing(a, live, A.pct, (x, z) => (a.tg ?? []).some((q) => dist(x, z, q[0], q[1]) <= S.r), out);
      continue;
    }
    a.bj = true;
    const share = A === SD_BLOWS.pulse ? pulsePctOf(a) : A === SD_BLOWS.reset ? (f.cx ? SD_RESET_PCT : 0) : SD_END_PCT;
    if (share > 0) for (const b of live) if (deepAt((x, z) => inArena(x, z, SD_ARENA_SLACK), b, a.at)) out.push({ sub: b.sub, share });
  }
  return out;
}

/**
 * @param {any} f
 * @param {Array<{sub: string, x: number, z: number, dead: boolean}>} bodies
 * @param {number} now
 * @returns {Array<{sub: string, share: number}>}
 */
export function judgeSerpent(f, bodies, now) {
  if (f.fell || f.gone) return [];
  const out = [], prev = Math.max(f.bjAt ?? -Infinity, now - 1000), dtS = Math.max(0, now - prev) / 1000;
  f.bjAt = now;
  const ships = bodies.filter((b) => { const p = f.players?.[b.sub]; return p && !b.dead && !p.wreck && serpentOnShip(p); });
  const k = fleetShare(f.ships ?? serpentShipsFighting(f));
  const pt = (x, z) => ({ x, z, yw: 0, hl: 0, hw: 0 });
  const a = f.atk;
  if (a && !a.bj && now >= a.at) {
    const A = SERPENT_ATTACK_BY_ID[a.a], share = A ? A.hull * k : 0;
    if (!A || !(share > 0)) a.bj = true;
    else if (A === SERPENT_ATTACK_TABLE.ram) sweep(a, ships, Math.max(prev, a.at), now, a.at + A.active, share, (x, z, t0, t1) => shapeMeets(a, pt(x, z), t1), out);
    else if (now >= a.at + BODY_AFTER_MS) landing(a, ships, share, (x, z) => shapeMeets(a, pt(x, z), a.at), out);
  }
  const c = f.coil;
  if (c && c.s && now >= c.at) {
    const ship = ships.find((b) => b.sub === c.s);
    if (c.bg == null && now >= c.at + BODY_AFTER_MS) c.bg = !!ship && deepAt((x, z) => dist(x, z, c.x, c.z) <= SERPENT_ATTACK_TABLE.coil.r, ship, c.at);
    if (c.bg && ship && coilHolds(f, now) && dtS > 0) out.push({ sub: c.s, share: GRIP.hull * dtS * k });
    if (c.bg && c.why === 'crushed' && !c.bcr) { c.bcr = true; if (ship) out.push({ sub: c.s, share: CRUSH.hull * k }); }
  }
  const m = f.mael;
  if (m && now >= m.at && dtS > 0) for (const b of ships) if (deepAt((x, z) => dist(x, z, m.x, m.z) <= MAEL_EYE_R, b, prev)) out.push({ sub: b.sub, share: MAEL_GRIND.hull * dtS * k });
  return out;
}

const inStorey = (spec, e, by) => !Number.isFinite(by) || egOneStorey(egFightFloorAt(spec, e[1], e[2], e[3])?.y ?? e[2], by);
function deepShared(test, tr, at, h, spec, ys, free = false, by = NaN) {
  if (!egTrailNear(tr, at)) return false;
  const p0 = egTrailAt(tr, at), p1 = egTrailAfter(tr, at) ?? p0;
  if (!p0 || p0[4] !== h || p1[4] !== h) return false;
  if (!free) for (const p of [p0, p1]) { const f = egFightFloorAt(spec, p[1], p[2], p[3]); if (!f || (ys && !ys.includes(f.y ?? 0))) return false; }
  if (!inStorey(spec, p0, by) || !inStorey(spec, p1, by)) return false;
  return deepIn(test, p0[1], p0[3]) && deepIn(test, p1[1], p1[3]);
}
function caughtWhile(test, tr, from, until, h, spec, ys, { free = false, point = false, y = null, band = 1.5, by = NaN } = {}) {
  for (const e of tr ?? []) {
    if (e[0] <= from || e[0] > until || e[4] !== h) continue;
    if (point) { if ((y == null || Math.abs(e[2] - y) <= band) && test(e[1], e[3])) return true; continue; }
    if (!free) { const f = egFightFloorAt(spec, e[1], e[2], e[3]); if (!f || (ys && !ys.includes(f.y ?? 0))) continue; }
    if (!inStorey(spec, e, by)) continue;
    if (deepIn(test, e[1], e[3])) return true;
  }
  return false;
}
const floorsUnder = (spec, s, y = NaN) => egStampFloors(spec, s, y, 1);
/**
 * @param {any} F
 * @param {Array<{sub: string, tr?: number[][]}>} bodies
 * @param {number} now
 * @param {any} spec
 * @returns {Array<{sub: string, share: number, i: number, k: number, at: number, o: number, nm: string}>}
 */
export function judgeShapes(F, bodies, now, spec) {
  const out = [];
  if (!F) return out;
  for (const a of F.blows ?? []) {
    if (a.bj || now < a.at) continue;
    a.bh ??= [];
    const by = egFeetY(spec, a.y), share = a.el == null ? Math.min(1, Math.max(0, a.p)) : 0, ys = floorsUnder(spec, a.s?.[0], by), sp = Math.max(0, a.sp ?? 0), test = (x, z) => egInBlow(a, x, z);
    for (const b of bodies) {
      if (a.bh.includes(b.sub)) continue;
      const free = a.hn === b.sub, hit = { sub: b.sub, share, i: a.i, k: 0, at: a.at, o: a.o ?? 0, nm: a.nm ?? '' };
      if (a.on) {
        if (!a.on.includes(b.sub)) { a.bh.push(b.sub); continue; }
        if (!egTrailReady(b.tr, a.at, now)) continue;
        a.bh.push(b.sub);
        if (egTrailNear(b.tr, a.at) && egTrailAt(b.tr, a.at)?.[4] === F.h) out.push(hit);
        continue;
      }
      if (sp > 0) {
        a.bl ??= {}; a.bt ??= {};
        if (!a.bl[b.sub]) { if (!egTrailReady(b.tr, a.at, now)) continue; a.bl[b.sub] = 1; if (deepShared(test, b.tr, a.at, F.h, spec, ys, free, by)) { a.bh.push(b.sub); out.push(hit); continue; } }
        // A pose is placed up to EG_TS_LAG_MAX_MS before it arrives, so the read stops that far behind now.
        const from = a.bt[b.sub] ?? a.at, upto = Math.max(from, Math.min(now - EG_TS_LAG_MAX_MS, a.at + sp));
        if (caughtWhile(test, b.tr, from, upto, F.h, spec, ys, { free, by })) { a.bh.push(b.sub); out.push(hit); }
        a.bt[b.sub] = upto;
        continue;
      }
      if (!egTrailReady(b.tr, a.at, now)) continue;
      a.bh.push(b.sub);
      if (deepShared(test, b.tr, a.at, F.h, spec, ys, free, by)) out.push(hit);
    }
    if (now >= a.at + sp + EG_POSE_WAIT_MS) a.bj = 1;
  }
  return out;
}
/**
 * @param {any} F
 * @param {any} spec
 * @param {number} hw
 * @param {Array<{sub: string, tr?: number[][]}>} bodies
 * @param {number} now
 */
export function judgePlace(F, spec, hw, bodies, now) {
  const out = [];
  if (!F || !spec) return out;
  F.hzq ??= []; F.hzk ??= [];
  const seen = (key) => { if (F.hzk.includes(key)) return true; F.hzk.push(key); if (F.hzk.length > 256) F.hzk.shift(); return false; };
  if (hw > 0) for (const [j, v] of (spec.vents ?? []).entries()) {
    const st = egVentAt(v, hw, now);
    if (st.st === 'fire' && !seen(`v${j}:${st.at}`)) F.hzq.push({ s: ['l', v.x - v.halfW, v.z, v.x + v.halfW, v.z, v.d], at: st.at, p: EG_VENT_PCT, el: 'fire', y: null, band: 1.5 });
  }
  for (const hz of spec.hazards ?? []) {
    const L = EG_HAZARDS[hz.kind];
    if (!L || (L.aim !== 'fight' && L.aim !== 'check' && L.aim !== 'trav') || hz.kind === 'wisp' || !(L.pct > 0)) continue;
    for (const p of egHazardParts(hz, now / 1000)) if (p.st === 'live' && !seen(`h${p.key}`)) F.hzq.push({ s: p.sh, at: now, p: p.pct, el: p.el, y: hz.kind === 'eclipse' ? null : hz.y ?? 0, band: hz.kind === 'fall' ? 2.5 : 1.5, nm: L.name, ...(L.aim === 'trav' ? { tv: L.live } : {}) });
  }
  const keep = [];
  for (const q of F.hzq) {
    q.bh ??= [];
    const share = q.el == null ? Math.min(1, q.p) : 0, test = (x, z) => egInShape(q.s, x, z);
    for (const b of bodies) {
      if (q.bh.includes(b.sub)) continue;
      if (q.tv) {
        if (caughtWhile(test, b.tr, q.at - EG_POSE_NEAR_MS, Math.min(now, q.at + q.tv), F.h, spec, null, { point: true, y: q.y, band: q.band })) { q.bh.push(b.sub); out.push({ sub: b.sub, share, i: 0, k: 1, at: q.at, nm: q.nm ?? '' }); }
        continue;
      }
      if (!egTrailReady(b.tr, q.at, now)) continue;
      q.bh.push(b.sub);
      const p0 = egTrailAt(b.tr, q.at);
      if (q.y != null && (!p0 || Math.abs(p0[2] - q.y) > q.band)) continue;
      if (deepShared(test, b.tr, q.at, F.h, spec, null)) out.push({ sub: b.sub, share, i: 0, k: 1, at: q.at, nm: q.nm ?? '' });
    }
    if (now < q.at + (q.tv ?? 0) + EG_POSE_WAIT_MS) keep.push(q);
  }
  F.hzq = keep.slice(-64);
  return out;
}
