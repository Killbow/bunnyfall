// @ts-check
// The aim and flight geometry of the ability rig (src/combat/abilities/rig.js, autoaim.js, capstones.js): where a lane,
// a leap, a dash behind a foe or a rain of arrows lands, how the motor flies there, and when a flight is refused.
// BUNNYFALL R6.2 (fix plan, D14a) retired the loot weapon techniques and R6.2b (M15) the martial paths' signature
// techniques, the last thing the Weapon Technique key ran: the key, its runner (cooldown slots, aim, flights, shots,
// rains, ground marks, HUD chip) and its weaving with the ability rig are gone. An old save's `techniques` cooldown book
// names no book now and is passed over (src/saves/savedCooldowns.js).

import { GRAVITY } from '../player/motor.js';
import { rayHit } from '../player/groundRay.js';
import { TECHNIQUE_MAX_SPEED } from './technique/techniqueRoster.js';
import { playerBody, bodyRadius } from './technique/techniqueBlow.js';
import { friendlyProtected } from './playerWeapon.js';
import { playerDoor } from '../player/playerDoor.js';
import { madeRuleHere, madeSaysHere, madeOnTraverse } from '../characters/madeLevel.js';

export const TECH_DROP_MAX = 4;
export const TECH_RISE_MAX = 2.5;

export const OUT_OF_REACH_TEXT = 'Out of reach.';
export const NO_FOE_TEXT = 'No foe there.';
export const CANNOT_LEAP_TEXT = 'You cannot leap from here.';
export const NOT_HERE_TEXT = 'Not here.';
export const NO_ROOM_TEXT = 'No room to leap.';

const lookOf = (cam) => {
  const y = cam?.yaw ?? 0, p = cam?.pitch ?? 0;
  return [Math.sin(y) * Math.cos(p), Math.sin(p), Math.cos(y) * Math.cos(p)];
};
const flatOf = (yaw) => [Math.sin(yaw), 0, Math.cos(yaw)];
const at = (o, d, s) => [o[0] + d[0] * s, o[1] + d[1] * s, o[2] + d[2] * s];
const flatDist = (a, b) => Math.hypot(b[0] - a[0], b[2] - a[2]);

export function floorUnder(p, collider) {
  const o = [p[0], p[1] + 1, p[2]];
  try {
    const h = collider?.surfaceHit?.(o, [0, -1, 0], 41) ?? null;
    const d = h && Number.isFinite(h.dist) ? h.dist : collider?.raycast?.(o, [0, -1, 0], 41);
    return Number.isFinite(d) ? o[1] - d : null;
  } catch { return null; }
}

export function groundAim(eye, look, feet, collider, range) {
  let d = range + 2;
  const hit = rayHit(eye, look, range + 2, collider);
  if (Number.isFinite(hit)) d = Math.max(0, hit - 0.3);
  let p = at(eye, look, d);
  const h = flatDist(feet, p);
  if (h > range) {
    const k = range / h;
    p = [feet[0] + (p[0] - feet[0]) * k, p[1], feet[2] + (p[2] - feet[2]) * k];
  }
  const y = floorUnder(p, collider);
  if (y == null) return null;
  const point = [p[0], y, p[2]];
  return { point, dist: flatDist(feet, point) };
}

export function foeUnderLook(eye, look, range, collider, foes = playerDoor()?.foes?.() ?? []) {
  let best = null, score = Infinity;
  for (const f of foes) {
    if (!f || f.dead || !f.ai?.feet || playerBody(f) || f.companion != null || friendlyProtected(f)) continue;
    const c = [f.ai.feet[0], f.ai.feet[1] + (f.ai.height ?? 1.8) * 0.5, f.ai.feet[2]];
    const v = [c[0] - eye[0], c[1] - eye[1], c[2] - eye[2]];
    const dist = Math.hypot(v[0], v[1], v[2]);
    if (!(dist > 0.1) || dist > range + 1.5) continue;
    const along = v[0] * look[0] + v[1] * look[1] + v[2] * look[2];
    if (along <= 0) continue;
    const perp = Math.sqrt(Math.max(0, dist * dist - along * along));
    if (perp > 0.6 + 0.06 * along) continue;
    const wall = rayHit(eye, [v[0] / dist, v[1] / dist, v[2] / dist], dist, collider);
    if (Number.isFinite(wall) && wall < dist - 0.4) continue;
    const s = perp + along * 0.05;
    if (s < score) { score = s; best = f; }
  }
  return best;
}

export function launchTo(from, to, apex, maxSpeed = TECHNIQUE_MAX_SPEED, g = GRAVITY) {
  const dx = to[0] - from[0], dz = to[2] - from[2], dy = to[1] - from[1];
  const h = Math.hypot(dx, dz);
  const timeAt = (top) => Math.sqrt((2 * top) / g) + Math.sqrt((2 * Math.max(0, top - dy)) / g);
  let top = Math.max(apex, dy + 0.4, 0.05);
  if (h / timeAt(top) > maxSpeed) {
    let lo = top, hi = top + 40;
    for (let i = 0; i < 40; i++) { const mid = (lo + hi) / 2; if (h / timeAt(mid) > maxSpeed) lo = mid; else hi = mid; }
    top = hi;
  }
  const time = timeAt(top);
  return { dir: h > 1e-6 ? [dx / h, 0, dz / h] : [0, 0, 0], along: h / time, up: Math.sqrt(2 * g * top), time };
}

export function volleyPoints(centre, radius, n, turn = 0) {
  const out = [];
  const golden = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < n; i++) {
    const r = radius * Math.sqrt((i + 0.5) / n), a = i * golden + turn * Math.PI * 2;
    out.push([centre[0] + Math.cos(a) * r, centre[1], centre[2] + Math.sin(a) * r]);
  }
  return out;
}

export const DASH_APEX = 0.25;
function flightFits(from, fl, bodyH, collider) {
  for (let i = 1; i < 8; i++) {
    const t = (fl.time * i) / 8;
    const p = [from[0] + fl.dir[0] * fl.along * t, from[1] + fl.up * t - 0.5 * GRAVITY * t * t, from[2] + fl.dir[2] * fl.along * t];
    if (Number.isFinite(rayHit([p[0], p[1] + 0.3, p[2]], [0, 1, 0], Math.max(0.1, bodyH - 0.2), collider))) return false;
  }
  return true;
}
// The motor reverses a rising body at a ceiling, so an arc that meets one lands short. This tries lower apexes,
// then refuses.
export function flightApex(from, to, apex, bodyH, collider) {
  for (const a of [apex, apex * 0.6, apex * 0.35, DASH_APEX]) {
    if (a > apex + 1e-9) continue;
    if (flightFits(from, launchTo(from, to, a), bodyH, collider)) return a;
  }
  return null;
}

export function aimFor(tech, cam, collider, foes = undefined) {
  const res = aimAt(tech, cam, collider, foes);
  if (!res.ok || !res.point || (tech.mech !== 'leap' && tech.mech !== 'dash') || !cam?.feet || !cam?.pos) return res;
  const apex = flightApex(cam.feet, res.point, tech.mech === 'leap' ? tech.apex : DASH_APEX, Math.max(1, cam.pos[1] - cam.feet[1] + 0.15), collider);
  return apex == null ? { ...res, ok: false, why: NO_ROOM_TEXT } : { ...res, apex };
}
function aimAt(tech, cam, collider, foes) {
  const eye = cam.pos, feet = cam.feet, look = lookOf(cam);
  if (!eye || !feet) return { ok: false, why: NOT_HERE_TEXT };
  const level = (p) => p[1] - feet[1] >= -TECH_DROP_MAX && p[1] - feet[1] <= TECH_RISE_MAX;
  if (tech.aim === 'ground') {
    const g = groundAim(eye, look, feet, collider, tech.range[1]);
    if (!g) return { ok: false, why: OUT_OF_REACH_TEXT };
    return { ok: g.dist >= tech.range[0] - 1e-6, point: g.point, why: OUT_OF_REACH_TEXT };
  }
  if (tech.aim === 'lane') {
    const yaw = cam.yaw ?? 0, way = flatOf(yaw);
    if (tech.mech === 'pierce') {
      let len = tech.length;
      const hit = rayHit(eye, look, tech.length, collider);
      if (Number.isFinite(hit)) len = Math.max(0.5, hit);
      return { ok: true, lane: { from: [feet[0], feet[2]], dir: [way[0], way[2]], len: len * Math.hypot(look[0], look[2]), halfW: 0.3, yaw, y: feet[1] }, point: null };
    }
    const chest = [feet[0], feet[1] + 1, feet[2]];
    let len = tech.length;
    const hit = rayHit(chest, way, tech.length + 0.6, collider);
    if (Number.isFinite(hit)) len = Math.max(0, hit - 0.6);
    const end = at(feet, way, len);
    const y = floorUnder([end[0], feet[1] + 0.6, end[2]], collider);
    const point = [end[0], y ?? feet[1], end[2]];
    return { ok: len >= 1 && y != null && level(point), point, lane: { from: [feet[0], feet[2]], dir: [way[0], way[2]], len, halfW: tech.halfW ?? 0.9, yaw, y: feet[1] }, why: CANNOT_LEAP_TEXT };
  }
  const foe = foeUnderLook(eye, look, tech.range[1], collider, foes);
  if (tech.aim === 'foe' && !foe) return { ok: false, why: NO_FOE_TEXT };
  if (foe) {
    const f = foe.ai.feet, r = bodyRadius(foe) + 0.55;
    const toward = flatDist(feet, f) > 1e-6 ? [(f[0] - feet[0]) / flatDist(feet, f), 0, (f[2] - feet[2]) / flatDist(feet, f)] : flatOf(cam.yaw ?? 0);
    const spots = tech.aim === 'foe'
      ? (() => { const fy = foe.ai.yaw ?? 0, back = flatOf(fy + Math.PI), side = flatOf(fy + Math.PI / 2); return [at(f, back, tech.behind ?? 1), at(f, side, tech.behind ?? 1), at(f, side, -(tech.behind ?? 1)), at(f, toward, -r)]; })()
      : [at(f, toward, -r)];
    for (const s of spots) {
      const chest = [f[0], f[1] + 1, f[2]], dir = [s[0] - f[0], 0, s[2] - f[2]], dl = Math.hypot(dir[0], dir[2]);
      if (dl > 1e-6) { const wall = rayHit(chest, [dir[0] / dl, 0, dir[2] / dl], dl + 0.4, collider); if (Number.isFinite(wall) && wall < dl + 0.35) continue; }
      const y = floorUnder([s[0], f[1] + 0.8, s[2]], collider);
      if (y == null) continue;
      const point = [s[0], y, s[2]];
      const d = flatDist(feet, point);
      return { ok: level(point) && d >= tech.range[0] - 1e-6 && d <= tech.range[1] + 1, point, foe, why: OUT_OF_REACH_TEXT };
    }
    return { ok: false, foe, why: OUT_OF_REACH_TEXT };
  }
  const g = groundAim(eye, look, feet, collider, tech.range[1]);
  if (!g) return { ok: false, why: OUT_OF_REACH_TEXT };
  return { ok: level(g.point) && g.dist >= tech.range[0] - 1e-6, point: g.point, why: OUT_OF_REACH_TEXT };
}

export function techniqueFlightRefusal(m, airborne = false) {
  if (!m) return NOT_HERE_TEXT;
  if (m.climb?.isClimbing || m._wall || m._pkMove || m.swimming || m.onExteriorWater || m.isPlayerSwimming || m.levitating || (m.slowFalling && !m.grounded) || m.riding || m.isDown?.() || (!m.grounded && !airborne)) return CANNOT_LEAP_TEXT;
  if (madeRuleHere('techFlight') === 'refused' && madeOnTraverse()) return madeSaysHere('techFlight');
  return null;
}
