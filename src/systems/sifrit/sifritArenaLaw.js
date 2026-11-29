// @ts-check
// SIFRIT'S ARENA: the numbers of the flat, round level she is fought on and of the portal that leads to it. A leaf with
// one import, so the world host, the fight and the level all read the same figures.
import { spawnedMapId } from '../../world/spawnedDungeons.js';

// Past every salt a made level uses (the mine's is 7).
export const SIFRIT_ARENA_SALT = 11;
export const sifritArenaMapId = (/** @type {number} */ px, /** @type {number} */ py) => spawnedMapId(SIFRIT_ARENA_SALT, px, py);

// The made block is 51.2 m square; the disc fits its middle. Her lunge lanes run 26 m and her ring 8.5 m, so a 25 m
// floor holds every line of hers with room to run round the edge.
export const ARENA_CENTRE = Object.freeze([25.6, 0, 25.6]);
export const ARENA_R = 25;
export const ARENA_WALL_H = 7;
export const ARENA_SIDES = 48;
export const ARENA_TORCHES = 10;
// Where players step out of the portal, and the portal home behind them (the south rim); she stands to the north.
export const ARENA_ARRIVE = Object.freeze([ARENA_CENTRE[0], 0, ARENA_CENTRE[2] + ARENA_R - 4]);
export const ARENA_EXIT_AT = Object.freeze([ARENA_CENTRE[0], 0, ARENA_CENTRE[2] + ARENA_R - 1.4]);
export const ARENA_SIFRIT_AT = Object.freeze([ARENA_CENTRE[0], 0.05, ARENA_CENTRE[2] - 7]);
export const ARENA_EXIT = Object.freeze({ w: 2.6, h: 3.4 });

// The portal that opens in the hall once its defenders have fallen: a few strides ahead of whoever stood there, open
// for a while, armed after a beat so nobody walks into it as it opens.
export const PORTAL_AHEAD_M = 5;
export const PORTAL_REACH_M = 1.5;
export const PORTAL_ARM_MS = 900;
export const PORTAL_OPEN_MS = 180_000;
// The pixel sheet runs 3.85 s; the portal is laid again as it ends so it stays open.
export const PORTAL_LOOP_MS = 3600;
// After her fall, the rift home stays this long before it carries everyone out.
export const ARENA_WIN_HOLD_MS = 12_000;

export const SIFRIT_ARENA_TEXT = Object.freeze({
  opens: ['A rift tears open in the hall. Something old waits beyond it.', 'sifrit.arena.opens'],
  closed: ['The rift has closed.', 'sifrit.arena.closed'],
  wayOut: ['The rift home', 'sifrit.arena.wayOut'],
  won: ['The rift home holds a little longer.', 'sifrit.arena.won'],
});
