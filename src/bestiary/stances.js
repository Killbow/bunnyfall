// @ts-check
// Stances: where a kit enemy stands between its attacks, while it waits for an attack token (ai/tactics.js holdRing
// is the `presses` stance, today's ring about the target). Steering only sets the brain's walk (`_tacDir`), so the
// motor, tokens and foe spacing still apply. Card: tools/codex/cards/bestiary-moves-and-combos.md.
import { registerBlowTakenMod } from '../combat/blowTaken.js';
import { kitFileOf } from './registry.js';
import { tacticsNow } from '../ai/tacticsClock.js';

export const STANCE = Object.freeze({
  CORNER_RANGE: 8,
  CORNER_RADII: Object.freeze([2, 5, 8]),
  CORNER_DIRS: 8,
  CORNER_WALL: 1.5,
  CORNER_KEEP_S: 2,
  KEEP_IN: 9,
  KEEP_OUT: 12,
  ORBIT_STEP: 0.45,   // circles: radians ahead round the target it walks toward
  ORBIT_FLIP_S: 1.2,  // circles: a wall ahead turns it about, no sooner than this again
  FLANK_R: 3.5,
  STALK_R: 2.6,      // stalks: the ring behind the target it works round to
  STALK_STEP: 0.7,   // stalks: radians round the target it walks toward at a time
  ARRIVED: 0.6,
  STEP_SPEED: 0.7,
  BRACED_FRONT: 0.6,
  FRONT_DEG: 60,
  BRACED_FRESH: 0.5,
  TURN: 0.35,
  WALK_FACE_DEG: 45,
});

const TAU = Math.PI * 2;
const dirOf = (a) => [Math.sin(a), 0, Math.cos(a)];
const wallAt = (collider, from, dir, len) => {
  const d = collider?.raycast?.(from, dir, len);
  return Number.isFinite(d) && d <= len ? d : Infinity;
};

/** Whether a point has walls close on two sides at a right angle (a corner to back into): two perpendicular rays hit
 *  and the one between them does not hit nearer, which a flat wall seen at a slant would. */
export function cornerAt(collider, x, y, z) {
  const from = [x, y + 0.9, z], n = STANCE.CORNER_DIRS, q = n / 4, d = [];
  for (let i = 0; i < n; i++) d.push(wallAt(collider, from, dirOf((i * TAU) / n), STANCE.CORNER_WALL));
  for (let i = 0; i < n; i++) {
    const a = d[i], b = d[(i + q) % n], mid = d[(i + q / 2) % n];
    if (Number.isFinite(a) && Number.isFinite(b) && !(mid < Math.max(a, b))) return true;
  }
  return false;
}

/** The nearest reachable corner within CORNER_RANGE of `feet`, or null. */
export function cornerPoint(collider, feet) {
  if (!collider?.raycast) return null;
  const n = STANCE.CORNER_DIRS;
  let best = null, bestD = Infinity;
  for (const r of STANCE.CORNER_RADII) {
    for (let i = 0; i < n; i++) {
      const a = (i * TAU) / n, d = dirOf(a);
      const from = [feet[0], feet[1] + 0.9, feet[2]];
      const free = collider.raycast(from, d, r);
      const reach = Number.isFinite(free) && free <= r ? Math.max(0, free - 0.6) : r;
      if (reach < 0.5 || reach >= bestD) continue;
      const x = feet[0] + d[0] * reach, z = feet[2] + d[2] * reach;
      if (cornerAt(collider, x, feet[1], z)) { best = [x, feet[1], z]; bestD = reach; }
    }
    if (best) break;
  }
  return best;
}

/**
 * The point the enemy moves to between attacks, or null to hold today's ring (`presses`).
 * @param {any} file
 * @param {any} ai
 * @param {{ target: number[], targetFwd?: number[]|null, now: number }} ctx
 * @returns {number[]|null}
 */
export function stanceTarget(file, ai, ctx) {
  const stance = file?.fight?.stance;
  const t = ctx.target;
  if (!t || !ai?.feet) return null;
  if (stance === 'corners') {
    const c = ai._kitCorner;
    if (c && ctx.now < c.until) return c.at;
    const at = cornerPoint(ai.collider, ai.feet);
    ai._kitCorner = { at, until: ctx.now + STANCE.CORNER_KEEP_S };
    return at;
  }
  if (stance === 'circles') {
    // Round the target at the keep-distance ring, one way until a wall turns it about.
    const vx = ai.feet[0] - t[0], vz = ai.feet[2] - t[2];
    const want = (STANCE.KEEP_IN + STANCE.KEEP_OUT) / 2;
    ai._kitOrbit ??= { dir: Math.random() < 0.5 ? 1 : -1, flipAt: -Infinity };
    const o = ai._kitOrbit, at = (dir) => { const a = Math.atan2(vx, vz) + dir * STANCE.ORBIT_STEP; return [t[0] + Math.sin(a) * want, ai.feet[1], t[2] + Math.cos(a) * want]; };
    let p = at(o.dir);
    const dx = p[0] - ai.feet[0], dz = p[2] - ai.feet[2], d = Math.hypot(dx, dz) || 1;
    if (ctx.now >= o.flipAt && Number.isFinite(wallAt(ai.collider, [ai.feet[0], ai.feet[1] + 0.9, ai.feet[2]], [dx / d, 0, dz / d], Math.min(d, 2)))) {
      o.dir = -o.dir; o.flipAt = ctx.now + STANCE.ORBIT_FLIP_S; p = at(o.dir);
    }
    return p;
  }
  if (stance === 'keeps-distance') {
    const vx = ai.feet[0] - t[0], vz = ai.feet[2] - t[2], d = Math.hypot(vx, vz);
    if (d >= STANCE.KEEP_IN && d <= STANCE.KEEP_OUT) return [ai.feet[0], ai.feet[1], ai.feet[2]];
    const want = (STANCE.KEEP_IN + STANCE.KEEP_OUT) / 2, ux = d > 1e-6 ? vx / d : 0, uz = d > 1e-6 ? vz / d : 1;
    return [t[0] + ux * want, ai.feet[1], t[2] + uz * want];
  }
  if (stance === 'stalks') {
    // Round the target toward its back, at a short ring, the short way round.
    const f = ctx.targetFwd, l = f ? Math.hypot(f[0], f[2]) : 0;
    if (!(l > 1e-6)) return null;
    const here = Math.atan2(ai.feet[0] - t[0], ai.feet[2] - t[2]), back = Math.atan2(-f[0] / l, -f[2] / l);
    let d = back - here;
    d = Math.atan2(Math.sin(d), Math.cos(d));
    const a = here + Math.sign(d) * Math.min(Math.abs(d), STANCE.STALK_STEP);
    return [t[0] + Math.sin(a) * STANCE.STALK_R, ai.feet[1], t[2] + Math.cos(a) * STANCE.STALK_R];
  }
  if (stance === 'flanks') {
    const f = ctx.targetFwd;
    const l = f ? Math.hypot(f[0], f[2]) : 0;
    if (!(l > 1e-6)) return null;
    const fx = f[0] / l, fz = f[2] / l;
    // Off the target's shoulder, on whichever side the enemy already stands.
    const side = (ai.feet[0] - t[0]) * fz - (ai.feet[2] - t[2]) * fx >= 0 ? 1 : -1;
    return [t[0] + side * fz * STANCE.FLANK_R, ai.feet[1], t[2] - side * fx * STANCE.FLANK_R];
  }
  return null;
}

/** The share of a blow a braced enemy takes from its front. @param {any} file @param {any} ai @param {number} attackerYaw
 *  the yaw from the enemy toward its attacker */
export function bracedFront(file, ai, attackerYaw) {
  if (file?.fight?.stance !== 'corners' || !ai?._kitBraced) return 1;
  let d = attackerYaw - ai.yaw;
  d = Math.atan2(Math.sin(d), Math.cos(d));
  return Math.abs(d) <= (STANCE.FRONT_DEG * Math.PI) / 180 ? STANCE.BRACED_FRONT : 1;
}

const turnToward = (yaw, dx, dz) => {
  let d = Math.atan2(dx, dz) - yaw;
  d = Math.atan2(Math.sin(d), Math.cos(d));
  return yaw + Math.max(-STANCE.TURN, Math.min(STANCE.TURN, d));
};

/**
 * Walks a waiting kit enemy to its stance point, then holds it facing the target (braced, in a corner). False when the
 * file has no stance point now, so the caller holds today's ring.
 * @param {any} file @param {any} ai @param {{ target: number[], targetFwd?: number[]|null, now: number }} ctx
 */
export function stanceStep(file, ai, ctx) {
  const p = stanceTarget(file, ai, ctx);
  ai._kitBraced = false;
  if (!p) return false;
  const dx = p[0] - ai.feet[0], dz = p[2] - ai.feet[2], d = Math.hypot(dx, dz);
  if (d <= STANCE.ARRIVED) {
    ai.yaw = turnToward(ai.yaw, ctx.target[0] - ai.feet[0], ctx.target[2] - ai.feet[2]);
    ai.moving = false;
    if (file.fight.stance === 'corners') {
      ai._kitBraced = true;
      const ent = ai.vitals?.();
      if (ent) ent.kitBraced = { yaw: ai.yaw, x: ai.feet[0], z: ai.feet[2], at: ctx.now, tx: ctx.target[0], tz: ctx.target[2] };
    }
    return true;
  }
  ai.yaw = turnToward(ai.yaw, dx, dz);
  let off = Math.atan2(dx, dz) - ai.yaw;
  off = Math.atan2(Math.sin(off), Math.cos(off));
  if (Math.abs(off) > (STANCE.WALK_FACE_DEG * Math.PI) / 180) { ai.moving = false; return true; }
  ai._tacDir = [dx / d, dz / d]; ai._tacSpeed = STANCE.STEP_SPEED; ai.moving = true;
  return true;
}

// A braced enemy in its corner takes a share of a blow from its front: the side its target stood on while it braced.
registerBlowTakenMod('kit-braced', (attacker, target) => {
  const b = target?.kitBraced, file = b ? kitFileOf(target) : null;
  if (!file || !(tacticsNow() - b.at <= STANCE.BRACED_FRESH)) return 1;
  return bracedFront(file, { _kitBraced: true, yaw: b.yaw }, Math.atan2(b.tx - b.x, b.tz - b.z));
});
