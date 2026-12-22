// @ts-check
// The pose field `gz` (net/wire.js validPose): what peers need to see of a player's toys. Pure, so the relay can read it.
//   s: mode code (1 glide, 2 board, 3 barrel, 4 zipline) plus 8 while shrunk
//   e: [count, kind, x, y, z, colour], the last event (gadgetWorld.js EVENT); a count first seen plays nothing
//   z: [ax, ay, az, bx, by, bz], the player's zipline while it stands
//   d: [x, y, z], the player's dancing decoy
// Positions are wire units, bounded like the pose's own.

export const GZ_MODES = Object.freeze({ glide: 1, board: 2, barrel: 3, zip: 4 });
export const GZ_SHRUNK = 8;
export const GZ_EVENT_KINDS = 4;

const finite = (/** @type {any} */ v) => typeof v === 'number' && Number.isFinite(v);
/** @param {any} p @param {number} bound @param {number} yBound */
const point = (p, i, bound, yBound) => finite(p[i]) && finite(p[i + 1]) && finite(p[i + 2]) && Math.abs(p[i]) <= bound && Math.abs(p[i + 2]) <= bound && Math.abs(p[i + 1]) <= yBound;
const cm = (/** @type {number} */ v) => Math.round(v * 100) / 100;

/** The validated `gz`, or null to leave it off. @param {any} gz @param {number} bound @param {number} yBound */
export function validGadgetPose(gz, bound, yBound) {
  if (!gz || typeof gz !== 'object' || Array.isArray(gz)) return null;
  const out = {};
  const s = gz.s;
  if (Number.isInteger(s) && s > 0 && s <= 15 && (s & 7) <= 4) out.s = s;
  const e = gz.e;
  if (Array.isArray(e) && e.length === 6 && Number.isInteger(e[0]) && e[0] > 0 && e[0] <= 65535 && Number.isInteger(e[1]) && e[1] >= 1 && e[1] <= GZ_EVENT_KINDS
    && point(e, 2, bound, yBound) && Number.isInteger(e[5]) && e[5] >= 0 && e[5] <= 15) out.e = [e[0], e[1], cm(e[2]), cm(e[3]), cm(e[4]), e[5]];
  const z = gz.z;
  if (Array.isArray(z) && z.length === 6 && point(z, 0, bound, yBound) && point(z, 3, bound, yBound)) out.z = z.map(cm);
  const d = gz.d;
  if (Array.isArray(d) && d.length === 3 && point(d, 0, bound, yBound)) out.d = d.map(cm);
  return Object.keys(out).length ? out : null;
}
