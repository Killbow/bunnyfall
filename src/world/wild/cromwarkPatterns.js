// @ts-check
import { cromwarkProfile } from './cromwarkRoster.js';
import { patternShots, shotPosition, shotHits } from '../../bestiary/patterns.js';

export { shotPosition, shotHits };
const TAU = Math.PI * 2;
const ATTACK_TIME = .8;
const HIT_AREA = 1.25;
export const CROMWARK_ORB_RADIUS = .22 * HIT_AREA;
export function cromwarkPattern(id, origin, yaw, serial = 0, elite = false, aimDistance = 6) {
  const p = cromwarkProfile(id), marks = [], shots = [];
  const point = (r, a) => [origin[0] + Math.sin(a) * r, origin[1], origin[2] + Math.cos(a) * r];
  // `lead`: how long before it lands the disc is drawn, in pattern time (1.2 = 0.96 s after ATTACK_TIME).
  const disc = (o, r, land, damage = .12, /** @type {Record<string, any>} */ { lead = 1.2, ...extra } = {}) => marks.push({ kind: 'slam', origin: [...o], yaw: 0,
    dim: { r, ahead: 0 }, start: Math.max(0, land - lead), land, damage, ...extra });
  const lane = (o, a, len, halfW, land, damage, extra = {}) => marks.push({ kind: 'lunge', origin: [...o], yaw: a,
    dim: { len, halfW }, start: Math.max(0, land - 1), land, damage, ...extra });
  const ring = (rIn, rOut, land, damage = .12) => marks.push({ kind: 'ring', origin: [...origin], yaw: 0,
    dim: { rIn, rOut }, start: land - 1.3, land, damage });
  switch (p?.key) {
    case 'judge': {
      disc(origin, 1.6, 1.25, .06);
      // Three waves of a ring from the bestiary's pattern library (bestiary/patterns.js).
      shots.push(...patternShots('ring', { origin, yaw, count: elite ? 18 : 14, waves: 3, twist: 0.5, from: 1.8, start: 1.25,
        waveGap: .75, speed: 3.2, life: 4.5, r: CROMWARK_ORB_RADIUS, damage: .045 }));
      break;
    }
    case 'horror-mite':
      if (serial % 3 === 0) { ring(0, 3.3, 1.15, .15); ring(3.8, 5.6, 2.5, .12); }
      else for (let i = 0; i < 3; i++) lane(point(i * 4, yaw), yaw, 4, .65, 1 + i * .95, .13, { dash: true });
      break;
    case 'gazadar':
      lane(origin, yaw, 25, .6, 1.25, .17);
      if (elite) { lane(origin, yaw - .32, 25, .5, 2.7, .13); lane(origin, yaw + .32, 25, .5, 2.7, .13); }
      break;
    case 'crystal-hulk':
      // The disc is 4 m across its radius after HIT_AREA; a 1.6 s warning (lead 2) lets the slowest walker leave it.
      disc(point(2.5, yaw), 3.2, 2.2, .2, { push: 10, lead: 2 });
      if (elite || serial % 2 === 0) ring(3.8, 6.8, 3.7, .14);
      break;
    case 'bishop':
      { const center = point(aimDistance, yaw);
        disc(center, 2.5, 1.25);
        for (let i = 0; i < (elite ? 7 : 5); i++) {
          const a = yaw + i * TAU / (elite ? 7 : 5);
          disc([center[0] + Math.sin(a) * 5, center[1], center[2] + Math.cos(a) * 5], 2.1, 2.7 + (i % 2) * .65);
        }
      }
      break;
    case 'pain':
      ring(3, 5.5, 1.5);
      for (let i = 0; i < 4; i++) lane(origin, yaw + serial * .31 + i * TAU / 4, 10, .65, 3, .13);
      ring(6, 9, 4.5);
      disc(origin, 2.4, 4.5);
      if (elite) for (let i = 0; i < 4; i++) disc(point(7, yaw + Math.PI / 4 + i * TAU / 4), 1.8, 5.9);
      break;
    case 'frozen':
      disc(point(aimDistance, yaw), 3.2, 1.5, .09, { slow: true });
      if (elite || serial % 2 === 0) disc(point(Math.max(2, aimDistance - 4), yaw), 2.8, 3, .09, { slow: true });
      break;
  }
  for (const m of marks) {
    m.color = p.color;
    m.start = Math.max(0, m.start * ATTACK_TIME);
    m.land *= ATTACK_TIME;
    m.duration = m.dash ? .3 : .24;
    if (m.kind === 'ring') m.dim.rOut *= HIT_AREA;
    else if (m.kind === 'slam') m.dim.r *= HIT_AREA;
    else m.dim.halfW *= HIT_AREA;
  }
  for (const s of shots) {
    s.start *= ATTACK_TIME;
    s.speed *= 1.4;
    s.life *= ATTACK_TIME;
  }
  return { marks, shots, duration: Math.max(0, ...marks.map((m) => m.land + m.duration), ...shots.map((s) => s.start + s.life)) + .8 };
}

export function inCromwarkMark(m, feet, radius = .22) {
  if (Math.abs(feet[1] - m.origin[1]) > 2.5) return false;
  const x = feet[0] - m.origin[0], z = feet[2] - m.origin[2], d = Math.hypot(x, z);
  if (m.kind === 'ring') return d + radius >= m.dim.rIn && d - radius <= m.dim.rOut;
  if (m.kind === 'slam') return d <= m.dim.r + radius;
  const along = x * Math.sin(m.yaw) + z * Math.cos(m.yaw), across = -x * Math.cos(m.yaw) + z * Math.sin(m.yaw);
  return along >= -.3 - radius && along <= m.dim.len + radius && Math.abs(across) <= m.dim.halfW + radius;
}
