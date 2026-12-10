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
import { PERSON_TEXTURES, PERSON_IDLE_RECORD } from '../../characters/mobilePerson.js';

/** The standing townsfolk's archive, and the records of it that stand up in everyday clothes (no jesters, sitters,
 *  sleepers, wizards or the unclothed): shopkeepers, a barmaid, a water carrier, merchants, travellers. */
export const CROWD_ARCHIVE = 182;
export const CROWD_RECORDS = Object.freeze([0, 1, 4, 7, 8, 9, 10, 11, 12, 15, 17, 19, 20, 22, 23, 25, 26, 27, 28, 35, 37, 39, 42, 45, 47, 51, 52, 53]);
/** Of those, the ones a region's people would be (CROWD_ARCHIVE's folk are mostly Breton): the Redguards' three. A race
 *  not listed draws on all of CROWD_RECORDS. */
export const CROWD_RACE_RECORDS = Object.freeze({ Redguard: Object.freeze([1, 20, 51]) });
/** The share of a crowd that is the region's own walkers standing idle (mobilePerson.js PERSON_TEXTURES, their idle
 *  record), by race: the rest are CROWD_ARCHIVE's folk. The Redguards' crowd is mostly their own, three of the classic
 *  folk being too few to fill a square. */
export const CROWD_OWN = Object.freeze({ Redguard: 0.75, Nord: 0.4, Breton: 0.4 });

/** Every number the crowd uses, by rank (hamlet, village, town, city, capital) where it is an array. */
export const CROWD_LAW = Object.freeze({
  /** Customers before a stall, at most; knots in the squares, in all; a knot's size, least and most. */
  perStall: Object.freeze([0, 0, 1, 2, 3]), knots: Object.freeze([0, 0, 2, 6, 10]), knot: Object.freeze([2, 4]),
  /** A customer stands this far out from the stall's middle (its counter is 1.4 m out), and within `spread` along it. */
  out: Object.freeze([2.2, 2.8]), spread: 1.3,
  /** A knot stands round a point this far across; knots keep this far apart, and this far in from the square's edge. */
  ring: 0.8, apart: 6, edge: 0.65,
  /** Two people keep this far apart; a person is this wide either side of where they stand (the widest standing
   *  flats), and keeps this much more off anything on the ground. */
  body: 0.7, half: 0.4, clear: 0.15,
  /** Nobody within this of another wears the same look, where the looks allow. */
  near: 3,
  /** The hours, minutes of the day: out between these (each person their own, seeded), at the latest and earliest. */
  from: Object.freeze([7 * 60, 10 * 60]), until: Object.freeze([16 * 60, 20 * 60]),
});

/**
 * @typedef {{ x: number, z: number, a: number[], b: number[], r: number[] }} CrowdBlock  something on the ground a
 *   person keeps off: a rect r = [a0, b0, a1, b1] along its axes a and b (unit [x, z]) from (x, z), the town's frame
 * @typedef {{ x: number, y: number, z: number, archive: number, record: number, from: number, until: number }} CrowdPerson
 *   in the town's frame on the ground (y the ground), `record` in `archive` (CROWD_ARCHIVE or a walker's, at
 *   PERSON_IDLE_RECORD), out from `from` until `until` (minutes of the day)
 */

/**
 * @param {{ props: { name: string, x: number, z: number, yaw: number }[], squares: { x: number, z: number, r: number }[],
 *   nav: { grid: Uint8Array, width: number, height: number }, groundAt?: (x: number, z: number) => number, town: number,
 *   rank: number, race?: string, blocks?: CrowdBlock[], spots?: number[][] }} o
 *   `race` the region's walkers' (mobilePerson.js walkerRace), whose people the crowd is; `blocks` everything on the
 *   ground to keep off (cityStreetBuild.js gives each piece's body, the yards' pieces and the stairs; by default the
 *   props' PROP_FOOT); `spots` [x, z, r] the classic flats
 * @returns {CrowdPerson[]}
 */
export function planCrowd({ props, squares, nav, groundAt = () => 0, town, rank, race = 'Breton', blocks = null, spots = [] }) {
  const L = CROWD_LAW, out = /** @type {CrowdPerson[]} */ ([]);
  if (!(L.perStall[rank] > 0 || L.knots[rank] > 0)) return out;
  const rand = mulberry32((town ^ 0xc40d5) >>> 0);
  const cellOpen = (x, z) => {
    const gx = Math.floor(x / NAV_CELL), gz = Math.floor(z / NAV_CELL);
    return gx >= 0 && gz >= 0 && gx < nav.width && gz < nav.height && nav.grid[gz * nav.width + gx] >> 4 > 0;
  };
  /** The walkers' grid open under the whole of a person: where they stand and at their four sides. */
  const walkable = (x, z) => cellOpen(x, z) && [[1, 0], [-1, 0], [0, 1], [0, -1]].every(([u, v]) => cellOpen(x + u * L.half, z + v * L.half));
  // What stands on the ground: the given bodies, else each prop's planned foot (a stall's looks share 'stall').
  const keep = blocks ?? props.flatMap((p) => {
    const f = PROP_FOOT[p.name.startsWith('stall') ? 'stall' : p.name];
    if (!f) return [];
    const c = Math.cos(p.yaw), s = Math.sin(p.yaw);
    return [{ x: p.x, z: p.z, a: [c, -s], b: [s, c], r: [f.c[0] - f.h[0], f.c[1] - f.h[1], f.c[0] + f.h[0], f.c[1] + f.h[1]] }];
  });
  /** Clear of everything on the ground: a person's half width and `clear` more from each body's rect, and each flat. */
  const offProps = (x, z) => keep.every((k) => {
    const dx = x - k.x, dz = z - k.z, u = dx * k.a[0] + dz * k.a[1], v = dx * k.b[0] + dz * k.b[1];
    return Math.hypot(Math.max(k.r[0] - u, 0, u - k.r[2]), Math.max(k.r[1] - v, 0, v - k.r[3])) >= L.half + L.clear;
  }) && spots.every(([sx, sz, r]) => Math.hypot(x - sx, z - sz) >= r + L.half);
  const free = (x, z) => walkable(x, z) && offProps(x, z) && out.every((q) => Math.hypot(q.x - x, q.z - z) >= L.body);
  const folk = CROWD_RACE_RECORDS[race] ?? CROWD_RECORDS, walkers = PERSON_TEXTURES[race] ?? PERSON_TEXTURES.Breton;
  const own = CROWD_OWN[race] ?? CROWD_OWN.Breton;
  // Each look dealt from a shuffled deck in turn, so the people of a knot and those standing next to each other are
  // never the same figure twice over (a roll each left three of one walker side by side).
  const deck = (list) => { const d = [...list]; for (let i = d.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [d[i], d[j]] = [d[j], d[i]]; } let k = 0; return () => d[k++ % d.length]; };
  const nextWalker = deck([...walkers.male, ...walkers.female]), nextFolk = deck(folk);
  /** The next look from a deck not already worn within `near` metres (a deck of n tries each once, then gives in). */
  const fresh = (next, n, x, z, look) => {
    let a = next();
    for (let t = 1; t < n && out.some((q) => Math.hypot(q.x - x, q.z - z) < L.near && look(a)(q)); t++) a = next();
    return a;
  };
  const add = (x, z) => {
    const from = L.from[0] + rand() * (L.from[1] - L.from[0]), until = L.until[0] + rand() * (L.until[1] - L.until[0]);
    const [archive, record] = rand() < own
      ? [fresh(nextWalker, walkers.male.length + walkers.female.length, x, z, (a) => (q) => q.archive === a), PERSON_IDLE_RECORD]
      : [CROWD_ARCHIVE, fresh(nextFolk, folk.length, x, z, (r) => (q) => q.archive === CROWD_ARCHIVE && q.record === r)];
    out.push({ x, y: groundAt(x, z), z, archive, record, from: Math.round(from), until: Math.round(until) });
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
