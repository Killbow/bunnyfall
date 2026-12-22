// @ts-check
// BUNNYFALL (2026-12-22, Embertales Chapter III): THE LAST WATCH, THE RULES. Where the opening's pieces stand around
// Sentinel's envoy (net/sentinelLaw.js SENTINEL_NOBLE), the strike volley the road bell sets off, and how a strike lane
// is judged. Pure, so tools/lastWatch.test.mjs reads it without the game. The host is lastWatchHost.js; the quest file
// is src/quests/files/ET01.js.

export const LAST_WATCH_SLUG = 'ET01';
/** The acts the quest file's objectives wait for (systems/questlines/qlActs.js ACT_KINDS). */
export const WATCH_ACTS = Object.freeze({ courier: 'watch-courier', bell: 'watch-bell', cover: 'watch-cover', brace: 'watch-brace', back: 'watch-back' });
/** The three ways through the road: the survivor pulled to cover, the cart braced, or the Judge felled. */
export const WATCH_WAYS = Object.freeze(['cover', 'brace', 'judge']);

/** Where each piece stands, east and north of the envoy, in metres (his own frame, sentinelNobleSite). `r` is how near
 *  the player must be to press it. */
export const WATCH_SPOTS = Object.freeze({
  courier: Object.freeze({ x: 3.5, z: -2.5, r: 3 }),
  camp: Object.freeze({ x: -5, z: -3, r: 4 }),
  bell: Object.freeze({ x: 26, z: 14, r: 3 }),
  cart: Object.freeze({ x: 34, z: 20, r: 4 }),
  crate: Object.freeze({ x: 22, z: 22, r: 3 }),
  survivor: Object.freeze({ x: 40, z: 28, r: 3 }),
});
/** How near the bell the player must stay for the volley to run (m): walking off ends it, to start again at the bell. */
export const VOLLEY_LEASH_M = 45;

/** One strike: a lane `len` long and `halfW` either side, from `from` (east, north of the envoy) along `yaw` (0 north,
 *  turning east), warned `warn` seconds before it lands. `aim`: 'cart' lands through the cart and hurts no one (the
 *  first, the lesson); 'player' is laid through where the player stands when its warning starts. */
export const VOLLEY = Object.freeze([
  Object.freeze({ at: 2.5, warn: 2.5, aim: 'cart', len: 26, halfW: 2.2, harmless: true }),
  Object.freeze({ at: 7, warn: 2, aim: 'player', len: 26, halfW: 2.2, harmless: false }),
  Object.freeze({ at: 10.5, warn: 2, aim: 'player', len: 26, halfW: 2.2, harmless: false }),
]);
/** When the volley is over, in seconds after the bell. */
export const VOLLEY_END_S = 13;
/** A strike's harm, as a share of the player's most health; never the last point of it (a lesson, not a death). */
export const STRIKE_SHARE = 0.18;

/** A lane laid through a point: it starts `len / 2` behind the point along `yaw`, so the point is its middle. */
export function laneThrough(/** @type {number} */ px, /** @type {number} */ pz, /** @type {number} */ yaw, /** @type {number} */ len) {
  return { x: px - Math.sin(yaw) * len / 2, z: pz - Math.cos(yaw) * len / 2, yaw };
}

/** Whether (x, z) is inside a lane `{ x, z, yaw }` of `len` and `halfW` (the same frame for both). */
export function inLane(/** @type {{ x: number, z: number, yaw: number }} */ lane, /** @type {number} */ len, /** @type {number} */ halfW, /** @type {number} */ x, /** @type {number} */ z) {
  const dx = x - lane.x, dz = z - lane.z, fx = Math.sin(lane.yaw), fz = Math.cos(lane.yaw);
  const along = dx * fx + dz * fz, across = -dx * fz + dz * fx;
  return along >= 0 && along <= len && Math.abs(across) <= halfW;
}

/** The harm a landed strike does: STRIKE_SHARE of the most health, at least 1, and never the last point. */
export function strikeHarm(/** @type {number} */ health, /** @type {number} */ maxHealth) {
  const want = Math.max(1, Math.round((Number(maxHealth) || 50) * STRIKE_SHARE));
  return Math.max(0, Math.min(want, Math.floor(Number(health) || 0) - 1));
}

/** The shadow's heading for strike `i`: it swings across the road from the north-west, a different angle each time. */
export const strikeYaw = (/** @type {number} */ i) => -0.9 + i * 0.75;

/** What the host keeps of a character's run (store key per character): the way they chose, once the road is safe. */
export const watchWayOf = (/** @type {any} */ v) => (WATCH_WAYS.includes(v) ? v : null);
