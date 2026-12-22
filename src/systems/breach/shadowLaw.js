// @ts-check
// BUNNYFALL: the Long Shadow's rules (bestiary/enemies/breach-long-shadow.js), pure: no DOM, network or clock, and no
// imports, so ai/blowShapes.js may read it. One cold light stands where the boss stood; each player's shadow points from
// it through their feet and grows with their distance from it. A strike lays a lane down a marked player's shadow, from
// its far end back to just past their feet. The director (longShadow.js) on the client that runs the boss decides the
// marks; peers see the strike as the boss's own lunge on the wire. Numbers: docs/notes/duty-finder.md.

export const SHADOW_BOSS_SLUG = 'breach-long-shadow';
export const SHADOW_BOSS_ID = 3252;
export const SHADOW_SHADE_ID = 3243;          // bestiary/enemies/lightless-shade.js
/** The boss file's phases (tools/breach.test.mjs checks they agree): two marks below the first, the light dims below the second. */
export const SHADOW_PHASE_BELOW = Object.freeze([0.6, 0.25]);
/** A shadow's length by phase: `min` at the light's foot, `k` metres per metre away, never past `max`. */
export const SHADOW_LEN = Object.freeze([
  Object.freeze({ min: 4, k: 0.75, max: 14 }),
  Object.freeze({ min: 4, k: 0.75, max: 14 }),
  Object.freeze({ min: 6, k: 1, max: 18 }),
]);
export const SHADOW_GAP_S = Object.freeze([12, 10, 7]);        // from one strike (or pair) to the next
export const SHADOW_WINDUP_S = Object.freeze([1.9, 1.8, 1.6]); // the ground tell before the boss runs the lane
export const SHADOW_FIRST_S = 5;              // after the pull, or after another client hands the boss over
export const SHADOW_SECOND_S = 0.6;           // from the first strike's landing to the second mark's tell
export const SHADOW_DASH_S = 0.2;             // the run down the lane after it lands
export const SHADOW_RECOVER_S = 0.8;          // a strike that lands on its target is followed by a short recovery, never a chained blow
export const SHADOW_OVERSHOOT_M = 1.5;        // the lane runs this far past the marked feet
export const SHADOW_LANE_HALF_W = 1.1;
export const SHADOW_LANE_MULT = 2.5;          // the target's blow weight; a bystander in the lane takes 0.06 x this of their health
export const SHADOW_SHADES_MAX = 3;           // lightless shades standing at once (one rises per strike from phase one)
export const SHADOW_ROOM_M = 30;              // players this near the light can be marked
export const SHADOW_COLOR = Object.freeze([0.45, 0.3, 0.85]);

/** @param {number} share the boss's health share */
export const shadowPhase = (share) => SHADOW_PHASE_BELOW.reduce((n, b) => (share < b ? n + 1 : n), 0);
const at = (/** @type {readonly any[]} */ list, /** @type {number} */ p) => list[Math.max(0, Math.min(list.length - 1, p | 0))];
export const shadowGap = (/** @type {number} */ phase) => at(SHADOW_GAP_S, phase);
export const shadowWindup = (/** @type {number} */ phase) => at(SHADOW_WINDUP_S, phase);
/** How many players a strike marks: two from phase one when two or more can be marked. @param {number} phase @param {number} players */
export const shadowMarks = (phase, players) => (phase >= 1 && players >= 2 ? 2 : players > 0 ? 1 : 0);

/**
 * A player's shadow: the way it points (away from the light, on the ground), its length and its far end. A player
 * standing on the light's foot casts it along `fallbackYaw`.
 * @param {readonly number[]} light @param {readonly number[]} feet @param {number} phase @param {number} [fallbackYaw]
 */
export function shadowOf(light, feet, phase, fallbackYaw = 0) {
  const dx = feet[0] - light[0], dz = feet[2] - light[2], dist = Math.hypot(dx, dz);
  const dir = dist > 0.25 ? [dx / dist, dz / dist] : [Math.sin(fallbackYaw), Math.cos(fallbackYaw)];
  const L = at(SHADOW_LEN, phase), len = Math.max(L.min, Math.min(L.max, L.min + L.k * dist));
  return { dir, len, dist, end: [feet[0] + dir[0] * len, feet[1], feet[2] + dir[1] * len] };
}

/**
 * The lane a strike lays down a shadow of length `len` (a wall may have cut it short): it starts at the shadow's far
 * end and runs back toward the light, through the feet and SHADOW_OVERSHOOT_M past them.
 * @param {readonly number[]} feet @param {readonly number[]} dir @param {number} len
 */
export function shadowLane(feet, dir, len) {
  const origin = [feet[0] + dir[0] * len, feet[1], feet[2] + dir[1] * len];
  return { origin, yaw: Math.atan2(-dir[0], -dir[1]), len: len + SHADOW_OVERSHOOT_M, halfW: SHADOW_LANE_HALF_W, feet: [feet[0], feet[1], feet[2]] };
}

/** Whether a point is inside a lane (ai/blowShapes.js inBlow reads a lunge with these dims the same way).
 *  @param {{ origin: number[], yaw: number, len: number, halfW: number }} lane @param {number} x @param {number} z */
export function shadowInLane(lane, x, z) {
  const fx = Math.sin(lane.yaw), fz = Math.cos(lane.yaw), rx = x - lane.origin[0], rz = z - lane.origin[2];
  const along = rx * fx + rz * fz, across = -rx * fz + rz * fx;
  return along >= -0.3 && along <= lane.len && Math.abs(across) <= lane.halfW;
}

/** The Long Shadow's lunge as a lane: as long as its `ahead`, which the wire carries as `wp`, so a peer builds the
 *  same lane (called by ai/blowShapes.js bossifyBlow on both ends). Any other blow passes untouched. @param {any} b */
export function shadowLaneBlow(b) {
  if (!b || b.kind !== 'lunge' || !Number.isFinite(b.ahead)) return b;
  b.dim = { len: b.ahead, halfW: SHADOW_LANE_HALF_W, fixed: true, every: true, recovery: SHADOW_RECOVER_S };
  b.mult = SHADOW_LANE_MULT;
  b.color = SHADOW_COLOR;
  return b;
}

/**
 * The players a strike marks, by id: those not marked last time first, then the rest, picked by `rng`.
 * @param {Array<{ id: string, feet: number[] }>} players @param {number} n @param {readonly string[]} last @param {() => number} rng
 */
export function shadowPick(players, n, last, rng) {
  const fresh = players.filter((p) => !last.includes(p.id)), stale = players.filter((p) => last.includes(p.id));
  const out = [];
  for (const pool of [fresh, stale]) {
    const left = [...pool];
    while (left.length && out.length < n) out.push(left.splice(Math.floor(rng() * left.length) % left.length, 1)[0].id);
  }
  return out;
}

/** A fight as a client starts running it: after a pull, or picked up from another client mid-fight. Nothing about the
 *  fight is kept anywhere else: the phase comes from the boss's health. @param {number} now */
export const shadowFightStart = (now) => ({ nextAt: now + SHADOW_FIRST_S, last: /** @type {string[]} */ ([]) });

/**
 * When a strike is due (and the boss is free to throw it): the players to mark, first now and the rest after, and
 * the next strike's time. Null when none is due or nobody can be marked.
 * @param {{ nextAt: number, last: string[] }} st @param {{ now: number, phase: number, players: Array<{ id: string, feet: number[] }>, rng: () => number }} o
 */
export function shadowPlan(st, { now, phase, players, rng }) {
  if (now < st.nextAt || !players.length) return null;
  const marks = shadowPick(players, shadowMarks(phase, players.length), st.last, rng);
  st.last = marks;
  st.nextAt = now + shadowGap(phase);
  return marks;
}
