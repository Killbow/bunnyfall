// @ts-check
// GRAND CITIES, Part 6, "Crowding" (docs/superpowers/specs/2026-12-06-grand-cities-design.md): the people who stand in a
// busy town by day, as Calpheon's and Hernand's markets are full: a customer or two before each market stall, and knots
// of two to four in the squares, talking. They are the classic standing townsfolk (TEXTURE.182), drawn as flats, out
// of the walkers' way and nobody's to talk to; the walkers (LivingTown) are left as they are, so the town's people and
// their days are unchanged. Each one keeps hours: out from the morning, home by the evening, so the market fills by
// midday and empties toward dusk, and nobody stands there at night. Pure: from the town's placed pieces and squares,
// the same crowd on every client. In the town's frame.
import { NAV_CELL } from '../cityNavigation.js';
import { PROP_FOOT } from './propPlan.js';
import { mulberry32 } from '../../combat/bloodArt.js';

/** The standing townsfolk's archive, and the records of it that stand up in everyday clothes (no jesters, sitters,
 *  sleepers, wizards or the unclothed): shopkeepers, a barmaid, a water carrier, merchants, travellers. */
export const CROWD_ARCHIVE = 182;
export const CROWD_RECORDS = Object.freeze([0, 1, 4, 7, 8, 9, 10, 11, 12, 15, 17, 19, 20, 22, 23, 25, 26, 27, 28, 35, 37, 39, 42, 45, 47, 51, 52, 53]);

/** Every number the crowd uses, by rank (hamlet, village, town, city, capital) where it is an array. */
export const CROWD_LAW = Object.freeze({
  /** Customers before a stall, at most; knots in the squares, in all; a knot's size, least and most. */
  perStall: Object.freeze([0, 0, 1, 2, 3]), knots: Object.freeze([0, 0, 2, 6, 10]), knot: Object.freeze([2, 4]),
  /** A customer stands this far out from the stall's middle (its counter is 1.4 m out), and within `spread` along it. */
  out: Object.freeze([2.2, 2.8]), spread: 1.3,
  /** A knot stands round a point this far across; knots keep this far apart, and this far in from the square's edge. */
  ring: 0.8, apart: 6, edge: 0.65,
  /** Two people keep this far apart, and this far off any piece's footprint. */
  body: 0.7, clear: 0.35,
  /** The hours, minutes of the day: out between these (each person their own, seeded), at the latest and earliest. */
  from: Object.freeze([7 * 60, 10 * 60]), until: Object.freeze([16 * 60, 20 * 60]),
});

/**
 * @typedef {{ x: number, y: number, z: number, record: number, from: number, until: number }} CrowdPerson
 *   in the town's frame on the ground (y the ground), `record` in CROWD_ARCHIVE, out from `from` until `until`
 *   (minutes of the day)
 */

/**
 * @param {{ props: { name: string, x: number, z: number, yaw: number }[], squares: { x: number, z: number, r: number }[],
 *   nav: { grid: Uint8Array, width: number, height: number }, groundAt?: (x: number, z: number) => number, town: number,
 *   rank: number }} o
 * @returns {CrowdPerson[]}
 */
export function planCrowd({ props, squares, nav, groundAt = () => 0, town, rank }) {
  const L = CROWD_LAW, out = /** @type {CrowdPerson[]} */ ([]);
  if (!(L.perStall[rank] > 0 || L.knots[rank] > 0)) return out;
  const rand = mulberry32((town ^ 0xc40d5) >>> 0);
  const walkable = (x, z) => {
    const gx = Math.floor(x / NAV_CELL), gz = Math.floor(z / NAV_CELL);
    return gx >= 0 && gz >= 0 && gx < nav.width && gz < nav.height && nav.grid[gz * nav.width + gx] >> 4 > 0;
  };
  /** Off every ground piece's footprint, by `clear`. */
  const offProps = (x, z) => props.every((p) => {
    const f = PROP_FOOT[p.name.startsWith('stall') ? 'stall' : p.name];   // a stall's look (stall0..3) shares one foot
    if (!f) return true;
    const c = Math.cos(p.yaw), s = Math.sin(p.yaw), dx = x - p.x, dz = z - p.z;
    const lx = dx * c - dz * s - f.c[0], lz = dx * s + dz * c - f.c[1];
    return Math.abs(lx) > f.h[0] + L.clear || Math.abs(lz) > f.h[1] + L.clear;
  });
  const free = (x, z) => walkable(x, z) && offProps(x, z) && out.every((q) => Math.hypot(q.x - x, q.z - z) >= L.body);
  const add = (x, z) => {
    const from = L.from[0] + rand() * (L.from[1] - L.from[0]), until = L.until[0] + rand() * (L.until[1] - L.until[0]);
    out.push({ x, y: groundAt(x, z), z, record: CROWD_RECORDS[Math.floor(rand() * CROWD_RECORDS.length)], from: Math.round(from), until: Math.round(until) });
  };
  // Customers before each stall: its front faces its local -z, (-sin yaw, -cos yaw).
  const stalls = props.filter((p) => p.name.startsWith('stall')).sort((a, b) => a.x - b.x || a.z - b.z);
  for (const st of stalls) {
    const n = Math.floor(rand() * (L.perStall[rank] + 1)), f = [-Math.sin(st.yaw), -Math.cos(st.yaw)], r = [Math.cos(st.yaw), -Math.sin(st.yaw)];
    for (let k = 0, tries = 0; k < n && tries < 8; tries++) {
      const along = (rand() * 2 - 1) * L.spread, away = L.out[0] + rand() * (L.out[1] - L.out[0]);
      const x = st.x + f[0] * away + r[0] * along, z = st.z + f[1] * away + r[1] * along;
      if (free(x, z)) { add(x, z); k++; }
    }
  }
  // Knots in the squares, largest square first, round in turn: a point well in from the edge, its people round it.
  const knots = [];
  for (let k = 0, tries = 0; k < L.knots[rank] && squares.length && tries < L.knots[rank] * 12; tries++) {
    const sq = squares[tries % squares.length], a = rand() * Math.PI * 2, d = Math.sqrt(rand()) * sq.r * L.edge;
    const cx = sq.x + Math.cos(a) * d, cz = sq.z + Math.sin(a) * d;
    if (knots.some(([x, z]) => Math.hypot(x - cx, z - cz) < L.apart) || !walkable(cx, cz) || !offProps(cx, cz)) continue;
    const size = L.knot[0] + Math.floor(rand() * (L.knot[1] - L.knot[0] + 1)), a0 = rand() * Math.PI * 2;
    let stood = 0;
    for (let i = 0; i < size; i++) {
      const b = a0 + (i / size) * Math.PI * 2 + (rand() - 0.5) * 0.5, x = cx + Math.cos(b) * L.ring, z = cz + Math.sin(b) * L.ring;
      if (free(x, z)) { add(x, z); stood++; }
    }
    if (stood) { knots.push([cx, cz]); k++; }
  }
  return out;
}

/** Whether a person is out at `minute` of the day. @param {CrowdPerson} p @param {number} minute */
export const crowdOut = (p, minute) => {
  const m = ((minute % 1440) + 1440) % 1440;
  return m >= p.from && m < p.until;
};

/**
 * Shows each built pixel's crowd by the hour (sceneFrame.js, each frame): a person out of hours is neither drawn nor
 * casts a shadow.
 * @param {Iterable<{ crowdBatches?: { crowd: { from: number, until: number }, castOnly?: boolean, noShadow?: boolean }[] }>} pixels
 * @param {number} minute the world's minute (of the day, or since any midnight)
 */
export function crowdFrame(pixels, minute) {
  for (const p of pixels) {
    if (!p.crowdBatches) continue;
    for (const b of p.crowdBatches) {
      const away = !crowdOut(/** @type {any} */ (b.crowd), minute);
      if (b.castOnly !== away) { b.castOnly = away; b.noShadow = away; }
    }
  }
}
