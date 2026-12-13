// @ts-check
// SIFRIT'S ARENA: where the hall's rift may open. A fixed spot a few strides ahead lands in rock or behind a wall in a
// small dungeon's corridors, where nobody can walk into it. This asks the hall's collider for a spot in the open: a
// clear line from the player at chest height, floor under it near the player's own, and a crack sized to the room.
import { PORTAL_AHEAD_M, PORTAL_REACH_M } from './sifritArenaLaw.js';

// The distances tried, furthest first; the nearest stays outside the reach so the rift never takes whoever opened it.
export const RIFT_STEPS_M = Object.freeze([PORTAL_AHEAD_M, 4, 3, PORTAL_REACH_M + 0.7]);
export const RIFT_TURNS = 16;
export const RIFT_CHEST_M = 1;
export const RIFT_WALL_GAP_M = 0.6;   // the clear line runs this far past the rift, so it never stands flush in a wall
export const RIFT_FLOOR_STEP_M = 0.7;   // its floor may sit this far above or below the player's
export const RIFT_W = Object.freeze([2, 4]);
export const RIFT_H = Object.freeze([2.4, 5]);

/** @typedef {{ raycast?: (origin: number[], dir: number[], maxDist: number) => (number | null | undefined) } | null | undefined} RayCollider */

const hitAt = (/** @type {RayCollider} */ c, /** @type {number[]} */ o, /** @type {number[]} */ d, /** @type {number} */ m) => {
  const h = c?.raycast?.(o, d, m);
  return typeof h === 'number' && Number.isFinite(h) ? h : null;
};

/**
 * The rift's spot and size: the facing first, then turning out a step either side, nearer each round. In a room too
 * small for any of those, the most open way, as far as it goes; failing even that, where the player stands. Without a
 * collider (the open world) the old spot ahead.
 * @param {RayCollider} collider
 * @param {readonly number[]} feet
 * @param {number} yaw
 * @returns {{ at: number[], yaw: number, w: number, h: number }}
 */
export function sifritRiftSpot(collider, feet, yaw) {
  const ahead = (/** @type {number} */ a, /** @type {number} */ d) => [feet[0] + Math.sin(a) * d, feet[1], feet[2] + Math.cos(a) * d];
  if (!collider?.raycast) return { at: ahead(yaw, PORTAL_AHEAD_M), yaw, w: RIFT_W[1], h: RIFT_H[1] };
  const chest = [feet[0], feet[1] + RIFT_CHEST_M, feet[2]];
  const turnOf = (/** @type {number} */ k) => yaw + ((k === 0 ? 0 : Math.ceil(k / 2) * (k % 2 ? 1 : -1)) * 2 * Math.PI) / RIFT_TURNS;
  const reach = PORTAL_AHEAD_M + RIFT_WALL_GAP_M;
  /** @type {number[]} */
  const clear = [];
  for (let k = 0; k < RIFT_TURNS; k++) {
    const a = turnOf(k);
    clear.push(hitAt(collider, chest, [Math.sin(a), 0, Math.cos(a)], reach) ?? reach);
  }
  for (const d of RIFT_STEPS_M) {
    for (let k = 0; k < RIFT_TURNS; k++) {
      if (clear[k] < d + RIFT_WALL_GAP_M) continue;
      const s = standAt(collider, feet, turnOf(k), d);
      if (s) return s;
    }
  }
  let best = 0;
  for (let k = 1; k < RIFT_TURNS; k++) if (clear[k] > clear[best]) best = k;
  const d = Math.max(0, clear[best] - RIFT_WALL_GAP_M);
  return standAt(collider, feet, turnOf(best), d) ?? standAt(collider, feet, turnOf(best), 0) ?? { at: [...feet], yaw, w: RIFT_W[0], h: RIFT_H[0] };
}

/** The rift `d` along `a` from `feet`, on the floor there and sized to the room, or null with no floor near the player's. */
function standAt(/** @type {RayCollider} */ collider, /** @type {readonly number[]} */ feet, /** @type {number} */ a, /** @type {number} */ d) {
  const p = [feet[0] + Math.sin(a) * d, feet[1], feet[2] + Math.cos(a) * d];
  const top = feet[1] + RIFT_CHEST_M + RIFT_FLOOR_STEP_M;
  const down = hitAt(collider, [p[0], top, p[2]], [0, -1, 0], RIFT_CHEST_M + 2 * RIFT_FLOOR_STEP_M);
  if (down == null) return null;
  const floor = top - down;
  // It faces the player, so its width runs across the line to them.
  const side = [Math.cos(a), 0, -Math.sin(a)];
  const o = [p[0], floor + RIFT_CHEST_M, p[2]];
  const half = Math.min(
    hitAt(collider, o, side, RIFT_W[1] / 2) ?? RIFT_W[1] / 2,
    hitAt(collider, o, [-side[0], 0, -side[2]], RIFT_W[1] / 2) ?? RIFT_W[1] / 2,
  );
  const up = hitAt(collider, [p[0], floor + 0.2, p[2]], [0, 1, 0], RIFT_H[1]);
  const w = Math.max(RIFT_W[0], Math.min(RIFT_W[1], 2 * half - 0.2));
  const h = Math.max(RIFT_H[0], Math.min(RIFT_H[1], up == null ? RIFT_H[1] : 0.2 + up - 0.15));   // just under the ceiling
  return { at: [p[0], floor, p[2]], yaw: a, w, h };
}
