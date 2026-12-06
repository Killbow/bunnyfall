// @ts-check
// WILD LANDS: wading and swimming in rivers and lakes. The water is world/waterTop.js's answer at the player's feet; how
// deep it is there is the lesser of the channel's depth and the surface over the ground under the feet (a river's
// edge is waded even where its middle is swum). Deeper than WADE_DEPTH with the body's swim check under the surface
// (world/deepWaterSwim.js swimCheckY, the sea's own test) is swimming: the swimmer floats with the feet RIVER_FLOAT
// under the surface, the head just out, and the current carries them at 0.6 of its speed. Shallower, with the feet in
// it, is wading: 0.7 of the walking pace and 0.2 of the current. A lake has no current. The sea stays the Deep Waters
// swim's (underwater/). Run once a frame after the motor moves (scenes/frame/motorFrame.js); the motor's walking speed
// takes riverSpeedScale (player/motor.js). More: tools/codex/cards/wild-lands-river-water.md.

import { swimCheckY } from './deepWaterSwim.js';

/** Water deeper than this (m) under the feet is swum. */
export const WADE_DEPTH = 1.1;
/** A swimmer's feet float this far (m) under the surface. */
export const RIVER_FLOAT = 1.3;
/** A wader's share of the walking pace. */
export const WADE_SPEED = 0.7;
const SWIM_PUSH = 0.6, WADE_PUSH = 0.2;

/**
 * @param {{ feetY: number, height: number, top: { y: number, depth: number, flowX: number, flowZ: number, kind: string } | null, groundY?: number }} a
 * @returns {{ swimming: boolean, wading: boolean, push: [number, number] }}
 */
export function riverSwimState({ feetY, height, top, groundY = -Infinity }) {
  if (!top || top.kind === 'sea' || !(feetY < top.y)) return { swimming: false, wading: false, push: [0, 0] };
  const depth = Math.min(top.depth > 0 ? top.depth : Infinity, top.y - groundY);
  const swimming = depth > WADE_DEPTH && swimCheckY(feetY + height / 2) < top.y;
  const k = top.kind === 'lake' ? 0 : swimming ? SWIM_PUSH : WADE_PUSH;
  return { swimming, wading: !swimming, push: [top.flowX * k, top.flowZ * k] };
}

/**
 * @param {{ waterAt: (pos: number[]) => ({ y: number, depth: number, flowX: number, flowZ: number, kind: string } | null), groundAt: (x: number, z: number) => number }} deps
 *   waterAt answers in the scene's frame (y with the floating origin's lift); groundAt is the walked ground
 */
export function createRiverSwim({ waterAt, groundAt }) {
  const out = { swimming: false, wading: false, push: /** @type {[number, number]} */ ([0, 0]) };
  return {
    get swimming() { return out.swimming; },
    /** @param {any} player  the motor (pos at the feet) @param {number} dt */
    frame(player, dt) {
      const p = player.pos, top = waterAt(p), ground = groundAt(p[0], p[2]);
      const s = riverSwimState({ feetY: p[1], height: player.height, top, groundY: ground });
      out.swimming = s.swimming; out.wading = s.wading; out.push = s.push;
      player.riverSpeedScale = s.wading ? WADE_SPEED : 1;
      if (s.swimming && top) {
        const floor = top.y - RIVER_FLOAT;
        if (p[1] < floor && ground < floor) {
          p[1] = floor;
          player.velY = 0; player.falling = false; player.fallStart = floor; player.grounded = true;
        }
      }
      if ((s.push[0] || s.push[1]) && dt > 0) player.collider.move(p, s.push[0] * dt, 0, s.push[1] * dt, player.height, false);
      return out;
    },
  };
}
