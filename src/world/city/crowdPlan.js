// @ts-check
// GRAND CITIES, Part 6, "Crowding" (docs/superpowers/specs/2026-12-06-grand-cities-design.md): the people who stand in a
// busy town by day, as Calpheon's and Hernand's markets are full: a customer or two before each market stall, and knots
// of two to four in the squares, talking. They are the classic standing townsfolk (TEXTURE.182), drawn as flats, out
// of the walkers' way and nobody's to talk to; the walkers (LivingTown) are left as they are, so the town's people and
// their days are unchanged. Each one keeps hours: out from the morning, home by the evening, so the market fills by
// midday and empties toward dusk. Every town, hamlets too, has neighbours talking on doorsteps by day, and its taverns
// a knot outside in the evening, out till past midnight. Pure: from the town's placed pieces, squares and doors, the
// same crowd on every client. In the town's frame.
import { NAV_CELL } from '../cityNavigation.js';
import { PROP_FOOT } from './propPlan.js';
import { mulberry32 } from '../../combat/bloodArt.js';
import { PERSON_TEXTURES, PERSON_IDLE_RECORD } from '../../characters/mobilePerson.js';
import { BUILDING_TYPES } from '../buildingNames.js';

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
  perStall: Object.freeze([0, 0, 1, 2, 3]), knots: Object.freeze([0, 2, 3, 6, 10]), knot: Object.freeze([2, 4]),
  /** Knots on doorsteps by day, and knots outside the taverns in the evening (one a tavern, up to this many); a knot
   *  stands round a point this far out from the door's middle, and within `doorSide` along the wall. */
  doorKnots: Object.freeze([2, 3, 5, 8, 12]), taverns: Object.freeze([1, 1, 2, 3, 4]), doorOut: Object.freeze([2.6, 4.2]), doorSide: 1.5,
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
  from: Object.freeze([7 * 60, 10 * 60]), until: Object.freeze([17 * 60, 21 * 60]),
  /** A tavern's knot keeps evening hours: out between these, home between these (past midnight: more than a day). */
  eveFrom: Object.freeze([17 * 60, 20 * 60]), eveUntil: Object.freeze([23 * 60, 25.5 * 60]),
});

/**
 * @typedef {{ x: number, z: number, a: number[], b: number[], r: number[] }} CrowdBlock  something on the ground a
 *   person keeps off: a rect r = [a0, b0, a1, b1] along its axes a and b (unit [x, z]) from (x, z), the town's frame
 * @typedef {{ x: number, y: number, z: number, archive: number, record: number, from: number, until: number }} CrowdPerson
 *   in the town's frame on the ground (y the ground), `record` in `archive` (CROWD_ARCHIVE or a walker's, at
 *   PERSON_IDLE_RECORD), out from `from` until `until` (minutes of the day)
 */

/** A building's door for the doorstep and tavern knots: its middle on the ground, the wall's normal (either way: the
 *  planner takes the side that is open street), and the building's type.
 * @typedef {{ x: number, z: number, nx: number, nz: number, type: number|null }} CrowdDoor */

/** A tavern's door keeps the evening knot; a home's comes after the shops', temples' and guilds' for the doorsteps. */
const isTavern = (type) => type === BUILDING_TYPES.Tavern;
const isHouse = (type) => type >= BUILDING_TYPES.House1 && type <= BUILDING_TYPES.House6;

/**
 * @param {{ props: { name: string, x: number, z: number, yaw: number }[], squares: { x: number, z: number, r: number }[],
 *   nav: { grid: Uint8Array, width: number, height: number }, groundAt?: (x: number, z: number) => number, town: number,
 *   rank: number, race?: string, blocks?: CrowdBlock[], spots?: number[][], doors?: CrowdDoor[] }} o
 *   `race` the region's walkers' (mobilePerson.js walkerRace), whose people the crowd is; `blocks` everything on the
 *   ground to keep off (cityStreetBuild.js gives each piece's body, the yards' pieces and the stairs; by default the
 *   props' PROP_FOOT); `spots` [x, z, r] the classic flats; `doors` the buildings' doors, for the doorstep and tavern knots
 * @returns {CrowdPerson[]}
 */
export function planCrowd({ props, squares, nav, groundAt = () => 0, town, rank, race = 'Breton', blocks = null, spots = [], doors = [] }) {
  const L = CROWD_LAW, out = /** @type {CrowdPerson[]} */ ([]);
  if (!(L.perStall[rank] > 0 || L.knots[rank] > 0 || L.doorKnots[rank] > 0 || L.taverns[rank] > 0)) return out;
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
  const add = (x, z, eve = false) => {
    const [f0, f1] = eve ? L.eveFrom : L.from, [u0, u1] = eve ? L.eveUntil : L.until;
    const from = f0 + rand() * (f1 - f0), until = u0 + rand() * (u1 - u0);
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
  // A knot round (cx, cz), two to four people, unless another knot stands within `apart`: whether anyone stood.
  const knots = [];
  const knotAt = (cx, cz, eve = false) => {
    if (knots.some(([x, z]) => Math.hypot(x - cx, z - cz) < L.apart) || !walkable(cx, cz) || !offProps(cx, cz)) return false;
    const size = L.knot[0] + Math.floor(rand() * (L.knot[1] - L.knot[0] + 1)), a0 = rand() * Math.PI * 2;
    let stood = 0;
    for (let i = 0; i < size; i++) {
      const b = a0 + (i / size) * Math.PI * 2 + (rand() - 0.5) * 0.5, x = cx + Math.cos(b) * L.ring, z = cz + Math.sin(b) * L.ring;
      if (free(x, z)) { add(x, z, eve); stood++; }
    }
    if (stood) knots.push([cx, cz]);
    return stood > 0;
  };
  // Knots in the squares, largest square first, round in turn: a point well in from the edge, its people round it.
  for (let k = 0, tries = 0; k < L.knots[rank] && squares.length && tries < L.knots[rank] * 12; tries++) {
    const sq = squares[tries % squares.length], a = rand() * Math.PI * 2, d = Math.sqrt(rand()) * sq.r * L.edge;
    if (knotAt(sq.x + Math.cos(a) * d, sq.z + Math.sin(a) * d)) k++;
  }
  // A point before a door on the street side, a few tries along and out (null when the door opens on no street).
  const stepOf = (d) => {
    for (let t = 0; t < 6; t++) {
      const sign = t % 2 ? -1 : 1, out1 = L.doorOut[0] + rand() * (L.doorOut[1] - L.doorOut[0]), side = (rand() * 2 - 1) * L.doorSide;
      const x = d.x + sign * d.nx * out1 - d.nz * side, z = d.z + sign * d.nz * out1 + d.nx * side;
      if (walkable(x, z) && offProps(x, z)) return [x, z];
    }
    return null;
  };
  const order = (list) => { const d = [...list].sort((a, b) => a.x - b.x || a.z - b.z); for (let i = d.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [d[i], d[j]] = [d[j], d[i]]; } return d; };
  // The taverns' evening knots, then neighbours on the doorsteps by day: shops, temples and guilds first, then homes.
  const pubs = order(doors.filter((d) => isTavern(d.type)));
  for (let k = 0, i = 0; k < L.taverns[rank] && i < pubs.length; i++) { const at = stepOf(pubs[i]); if (at && knotAt(at[0], at[1], true)) k++; }
  const steps = [...order(doors.filter((d) => !isTavern(d.type) && !isHouse(d.type))), ...order(doors.filter((d) => isHouse(d.type)))];
  for (let k = 0, i = 0; k < L.doorKnots[rank] && i < steps.length; i++) { const at = stepOf(steps[i]); if (at && knotAt(at[0], at[1])) k++; }
  return out;
}

/** Whether a person is out at `minute` of the day. @param {CrowdPerson} p @param {number} minute */
export const crowdOut = (p, minute) => {
  const m = ((minute % 1440) + 1440) % 1440;
  return (m >= p.from && m < p.until) || m + 1440 < p.until;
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
