// @ts-check
// WILD LANDS: boats on rivers and lakes (Come Sail Away's hulls on world/riverField.js's water). A hull floats where
// the channel (or the lake) is at least 0.3 m deeper than her draft (comeSailAwayHulls.js HULL_DRAFTS), and never
// within 12 m upstream of a fall's lip or over its drop: a boat rowed up a river stops at the pool below a fall, and one
// coming down stops short of the lip. Past it, she is packed, carried round on foot and placed again (the mod's own
// pack rule says which hulls can be carried). The river's current is the boat's drift, downstream, capped at
// CURRENT_MAX so a rowboat rowing upstream keeps 40% of her way, and still near a fall and on a lake. The boat rides at
// the river's surface. comeSailAway.js asks through its deps (riverNode, riverTop) and csaRuntimeWorld.js adds the
// drift. More: tools/codex/cards/wild-lands-river-water.md.

import { riverAt, fallsAt } from '../../world/riverField.js';
import { groundOfWorld } from '../../world/waterTop.js';
import { HULL_DRAFTS } from './comeSailAwayHulls.js';

/** The strongest current (m/s) a boat feels: 0.6 of a rowboat's 2 m/s at the oars. */
export const CURRENT_MAX = 1.2;
const SAMPLE = 6.4, UNIT = 1.25, FALL_STOP_M = 12, KEEL_ROOM = 0.3;

/** True within FALL_STOP_M upstream of a fall's lip or over its drop (the curtain and its bow). */
function atFall(gx, gy) {
  for (const f of fallsAt(gx, gy)) {
    const L = Math.hypot(f.dirX, f.dirY) || 1, dx = f.dirX / L, dy = f.dirY / L, vx = gx - f.gx, vy = gy - f.gy;
    const along = vx * dx + vy * dy, side = Math.abs(vx * -dy + vy * dx);
    const drop = (0.1 * (f.top - f.foot) * UNIT) / SAMPLE + 1.5;
    if (side <= f.width / 2 + 1 && along >= -FALL_STOP_M / SAMPLE && along <= drop) return true;
  }
  return false;
}

/**
 * The water under a hull at a ground point.
 * @param {number} gx @param {number} gy @param {number} draft  m
 * @returns {{ top: number, flow: [number, number], ok: boolean, why: null | 'shallow' | 'fall' | 'land' }}  top in world units
 */
export function hullWaterAtGround(gx, gy, draft) {
  const w = riverAt(gx, gy);
  if (!w) return { top: NaN, flow: [0, 0], ok: false, why: 'land' };
  const top = w.surf * UNIT, flow = /** @type {[number, number]} */ ([w.flowX, w.flowY]);
  if (atFall(gx, gy)) return { top, flow, ok: false, why: 'fall' };
  if (w.depth * UNIT < draft + KEEL_ROOM) return { top, flow, ok: false, why: 'shallow' };
  return { top, flow, ok: true, why: null };
}

/** The current a boat drifts on at a ground point (m/s along gx, gy). @returns {[number, number]} */
export function riverCurrentAtGround(gx, gy) {
  const w = riverAt(gx, gy);
  if (!w || w.kind === 'lake' || atFall(gx, gy)) return [0, 0];
  const m = Math.hypot(w.flowX, w.flowY), k = m > CURRENT_MAX ? CURRENT_MAX / m : 1;
  return [w.flowX * k, w.flowY * k];
}

/**
 * The scene's side: points in the scene's frame (the floating origin), as Come Sail Away holds them.
 * @param {{ state: any }} deps  the streaming world (worldCoords, compensation)
 */
export function createRiverBoats({ state }) {
  const ground = (p) => { const w = state.worldCoords(p); return groundOfWorld(w.x, w.z); };
  return {
    /** A node's reading for the mod (0: water she floats on, 1: not), or null off river and lake water. */
    node(p, hull = 0) {
      const g = ground(p), h = hullWaterAtGround(g.gx, g.gy, HULL_DRAFTS[hull] ?? HULL_DRAFTS[0]);
      return h.why === 'land' ? null : h.ok ? 0 : 1;
    },
    /** The river's or lake's top in the scene's frame, or null. */
    top(p) {
      const g = ground(p), w = riverAt(g.gx, g.gy);
      return w ? w.surf * UNIT + state.compensation[1] : null;
    },
    /** The current under a boat, as a drift vector. */
    drift(boat) {
      const g = ground(boat.GameObject.position), c = riverCurrentAtGround(g.gx, g.gy);
      return c[0] || c[1] ? [c[0], 0, c[1]] : null;
    },
  };
}
