// @ts-check
// JAMES'S NIGHT CHASE (Legend chapter 1, src/quests/files/LG01.js): the numbers of the town he is chased through and the
// rules of the chase. A leaf with one import, so the level, the host and the tests read the same figures.
//
// The town is a real block (TVRNAL01.RMB, a tavern quarter) stood as a made level, at night. The chase has three legs,
// one per quest stage: the market, the rooftop gallery, the inn's stable. On each leg James waits at its start until a
// chaser comes near, then runs his route; a chaser who closes on him makes him slip ahead along it, until he reaches the
// leg's end, where he is cornered for a while and can be caught. Caught, he gives up a letter (the stage's act); not
// caught in time, he slips away and waits at the start again. Every client runs the same rules from the same positions,
// so a party sees him in nearly the same place.
import { spawnedMapId } from '../../world/spawnedDungeons.js';

// Past every salt a made level uses (the mine's 7, Sifrit's 11).
export const JAMES_CHASE_SALT = 12;
export const jamesChaseMapId = (/** @type {number} */ px, /** @type {number} */ py) => spawnedMapId(JAMES_CHASE_SALT, px, py);

/** The pixel a party's chase is keyed by: one room for everyone who follows the same leader. */
export function jamesChasePixel(/** @type {string|null|undefined} */ key) {
  let h = 2166136261 >>> 0;
  for (const ch of String(key || 'solo')) h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0;
  return { px: h % 1000, py: (h >>> 10) % 500 };
}

export const JAMES_TOWN_BLOCK = 'TVRNAL01.RMB';
export const JAMES_TOWN_SIDE = 102.4;

// Where players arrive (facing the market to the south) and the gate home in the south palisade.
export const JAMES_ARRIVE = Object.freeze([40, 0, 37]);
export const JAMES_ARRIVE_YAW = Math.PI;
export const JAMES_EXIT_AT = Object.freeze([41, 0, 1.2]);
export const JAMES_EXIT = Object.freeze({ w: 3.2, h: 3.6 });

// The rooftop gallery: a timber walk over the low roofs, with a ramp up at each end.
export const GALLERY_Y = 6.4;
export const GALLERY = Object.freeze({ x0: 48.8, x1: 100, z0: 57.8, z1: 60.2 });
export const GALLERY_END = Object.freeze({ x0: 90, x1: 100, z0: 55, z1: 62 });
export const RAMP_WEST = Object.freeze({ x0: 48.8, x1: 51.2, zFoot: 47, zTop: 57.8 });
export const RAMP_EAST = Object.freeze({ x0: 97.6, x1: 100, zFoot: 43, zTop: 55 });
// The inn's stable: a lean-to between the inn's west wall and the house beside it.
export const STABLE = Object.freeze({ x0: 64.6, x1: 75.6, z0: 2.6, z1: 15, hBack: 3.6, hFront: 2.8 });
// The market's middle, where its stalls stand.
export const MARKET_CENTRE = Object.freeze([41, 0, 13]);

/**
 * One leg: `route` is a polyline of feet positions, its last point the corner he is caught in.
 * @typedef {{ id: 'market'|'roofs'|'stable', act: string, route: ReadonlyArray<ReadonlyArray<number>>, letters: ReadonlyArray<{ a: ReadonlyArray<number>, b: ReadonlyArray<number>, s: number, phase: number }>|null, orbit: { c: ReadonlyArray<number>, r: number, y: number, s: number }|null }} JamesLeg
 */

/** @type {Readonly<Record<string, JamesLeg>>} */
export const JAMES_LEGS = Object.freeze({
  market: Object.freeze({
    id: 'market', act: 'james-market',
    route: Object.freeze([[44, 0, 26], [48, 0, 22], [48, 0, 4.5], [34.5, 0, 4.5], [34.5, 0, 24.5]].map((p) => Object.freeze(p))),
    letters: null,
    orbit: Object.freeze({ c: MARKET_CENTRE, r: 8.6, y: 1.2, s: 9 }),
  }),
  roofs: Object.freeze({
    id: 'roofs', act: 'james-roofs',
    route: Object.freeze([[50, 0, 46], [50, 0, 47], [50, GALLERY_Y, 57.8], [50, GALLERY_Y, 59], [93.5, GALLERY_Y, 59]].map((p) => Object.freeze(p))),
    letters: Object.freeze([
      Object.freeze({ a: [55, GALLERY_Y + 1.1, 59], b: [88, GALLERY_Y + 1.1, 59], s: 7, phase: 0 }),
      Object.freeze({ a: [55, GALLERY_Y + 1.1, 59], b: [88, GALLERY_Y + 1.1, 59], s: 7, phase: 0.5 }),
    ]),
    orbit: null,
  }),
  stable: Object.freeze({
    id: 'stable', act: 'james-stable',
    route: Object.freeze([[98.8, 0, 41], [98.8, 0, 30], [71, 0, 30], [70.5, 0, 17], [70.5, 0, 8]].map((p) => Object.freeze(p))),
    letters: Object.freeze([
      Object.freeze({ a: [74, 1.2, 30], b: [97, 1.2, 30], s: 6, phase: 0 }),
      Object.freeze({ a: [70.5, 1.2, 16], b: [70.5, 1.2, 28], s: 5, phase: 0.3 }),
    ]),
    orbit: null,
  }),
});
export const JAMES_LEG_ORDER = Object.freeze(['market', 'roofs', 'stable']);
export const jamesLegOf = (/** @type {unknown} */ id) => (typeof id === 'string' && Object.hasOwn(JAMES_LEGS, id) ? JAMES_LEGS[id] : null);

// Balance (unplaytested): his pace, how near a chaser wakes him, how far a slip carries him, how long he stays cornered.
export const JAMES_RUN_MS = 6.5;
export const JAMES_WAKE_M = 10;
export const JAMES_SLIP_NEAR_M = 3.5;
export const JAMES_SLIP_M = 9;
export const JAMES_SLIP_COOL_S = 1.5;
export const JAMES_CORNER_S = 9;
export const JAMES_CATCH_M = 2.5;
export const JAMES_CATCH_DY = 2;
// After a peer takes the letter, how long to wait for the next leg before he runs the same one again.
export const JAMES_TAKEN_WAIT_S = 15;
// The Dead Letters: touched, they drag at the legs.
export const LETTER_TOUCH_M = 1.4;
export const LETTER_SLOW = 0.55;
export const LETTER_SLOW_S = 2.5;
// After the last letter, the gate home carries everyone out.
export const JAMES_DONE_HOLD_S = 10;

/** The route's length and each point's distance along it. */
export function routeMeasure(/** @type {ReadonlyArray<ReadonlyArray<number>>} */ route) {
  const at = [0];
  for (let i = 1; i < route.length; i++) at.push(at[i - 1] + Math.hypot(route[i][0] - route[i - 1][0], route[i][1] - route[i - 1][1], route[i][2] - route[i - 1][2]));
  return { at, length: at[at.length - 1] };
}

/** The point `d` metres along the route, and the way it faces there. */
export function routePoint(/** @type {ReadonlyArray<ReadonlyArray<number>>} */ route, /** @type {number} */ d) {
  const { at, length } = routeMeasure(route);
  const s = Math.max(0, Math.min(length, d));
  let i = 1;
  while (i < route.length - 1 && at[i] < s) i++;
  const a = route[i - 1], b = route[i], seg = at[i] - at[i - 1], k = seg > 0 ? (s - at[i - 1]) / seg : 1;
  return { at: [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k], yaw: Math.atan2(b[0] - a[0], b[2] - a[2]) };
}

// The last stand (unplaytested): cornered in the stable at last, James turns, and the Dead Letters storm round him in
// waves drawn on the ground before they land; when the storm is spent he kneels, and only then can he be caught.
export const JAMES_STAND_S = 12;
// While he runs he flings letters back down his road at whoever is closest (unplaytested): a lane on the ground first.
export const JAMES_FLING_EVERY_S = 4.5;
export const JAMES_FLING_REACH_M = 14;
export const JAMES_FLING_LEN_M = 11;
export const JAMES_FLING_SHOW_S = 1.1;
// A storm or a fling that lands on a body (unplaytested): a share of health, a shove away from him, and the Dead
// Letters' own drag (LETTER_SLOW for LETTER_SLOW_S).
export const LETTER_HURT = 0.04;
export const LETTER_KNOCK = 3;

/**
 * The storm's waves, in seconds from the stand's start, round James's feet `at` (x, z) facing `yaw`: a ring (run in to
 * him), a cross of lanes (stand between them), a ring with its middle burning (keep to the band), and the cross again,
 * turned, with his feet burning.
 * @returns {Array<{ shape: 'circle'|'donut'|'line', at: number[], yaw?: number, r?: number, rIn?: number, rOut?: number, len?: number, halfW?: number, show: number, land: number }>}
 */
export function jamesStandWaves(/** @type {readonly number[]} */ at, yaw = 0) {
  const c = [at[0], at[1]];
  const cross = (/** @type {number} */ turn, /** @type {number} */ show) => [0, 1, 2, 3].map((k) => ({ shape: /** @type {const} */ ('line'), at: c, yaw: yaw + turn + (k * Math.PI) / 2, len: 12, halfW: 1.3, show, land: show + 1.6 }));
  return [
    { shape: 'donut', at: c, rIn: 2.6, rOut: 11, show: 0.8, land: 2.4 },
    ...cross(0, 4),
    { shape: 'circle', at: c, r: 3.2, show: 7.2, land: 8.8 },
    { shape: 'donut', at: c, rIn: 6.5, rOut: 12, show: 7.2, land: 8.8 },
    ...cross(Math.PI / 4, 9.6),
    { shape: 'circle', at: c, r: 2, show: 9.6, land: 11.2 },
  ];
}

/** A flung letter's lane: from James's feet `from` toward the chaser's feet `to` (both x, y, z). */
export function jamesFling(/** @type {readonly number[]} */ from, /** @type {readonly number[]} */ to) {
  return { shape: /** @type {const} */ ('line'), at: [from[0], from[2]], yaw: Math.atan2(to[0] - from[0], to[2] - from[2]), len: JAMES_FLING_LEN_M, halfW: 1.1, show: 0, land: JAMES_FLING_SHOW_S };
}

/** @typedef {{ leg: string, phase: 'wait'|'run'|'stand'|'corner'|'taken'|'gone', d: number, t: number, cool: number }} JamesState */

/** A fresh leg: James waiting at its start. @returns {JamesState} */
export const jamesStart = (/** @type {string} */ leg) => ({ leg, phase: 'wait', d: 0, t: 0, cool: 0 });

/**
 * One step of the chase. `chasers` are feet positions (mine first); `mine` says whether the first is the local player.
 * Answers the new state and what happened: `caught` when the local player took the letter, `taken` when someone else
 * did, `slipped` when he slipped ahead, `escaped` when his corner time ran out, `stand` when he turns in the stable
 * (the last leg's end), `kneels` when his storm is spent and he can be caught.
 * @param {JamesState} st @param {number} dt @param {ReadonlyArray<ReadonlyArray<number>>} chasers
 * @returns {{ st: JamesState, event: 'caught'|'taken'|'slipped'|'escaped'|'stand'|'kneels'|null }}
 */
export function jamesStep(st, dt, chasers, { mine = true } = {}) {
  const leg = jamesLegOf(st.leg);
  if (!leg) return { st, event: null };
  const { length } = routeMeasure(leg.route);
  const me = routePoint(leg.route, st.d).at;
  const flat = (/** @type {ReadonlyArray<number>} */ p) => Math.hypot(p[0] - me[0], p[2] - me[2]);
  const nearest = chasers.reduce((m, p) => Math.min(m, flat(p)), Infinity);
  /** @type {JamesState} */
  const next = { ...st, t: st.t + dt, cool: Math.max(0, st.cool - dt) };
  if (st.phase === 'wait') {
    if (nearest <= JAMES_WAKE_M) { next.phase = 'run'; next.t = 0; }
    return { st: next, event: null };
  }
  if (st.phase === 'run') {
    /** @type {'slipped'|'stand'|null} */
    let event = null;
    next.d = Math.min(length, st.d + JAMES_RUN_MS * dt);
    if (nearest <= JAMES_SLIP_NEAR_M && st.cool <= 0 && next.d < length) {
      next.d = Math.min(length, next.d + JAMES_SLIP_M);
      next.cool = JAMES_SLIP_COOL_S;
      event = 'slipped';
    }
    if (next.d >= length) {
      next.t = 0;
      if (leg.id === 'stable') { next.phase = 'stand'; event = 'stand'; } else next.phase = 'corner';
    }
    return { st: next, event };
  }
  if (st.phase === 'stand') {
    if (next.t >= JAMES_STAND_S) return { st: { ...next, phase: 'corner', t: 0 }, event: 'kneels' };
    return { st: next, event: null };
  }
  if (st.phase === 'corner') {
    const close = (/** @type {ReadonlyArray<number>} */ p) => flat(p) <= JAMES_CATCH_M && Math.abs(p[1] - me[1]) <= JAMES_CATCH_DY;
    if (chasers.length && mine && close(chasers[0])) return { st: { ...next, phase: 'taken', t: 0 }, event: 'caught' };
    if (chasers.some((p, i) => (i > 0 || !mine) && close(p))) return { st: { ...next, phase: 'taken', t: 0 }, event: 'taken' };
    if (next.t >= JAMES_CORNER_S) return { st: jamesStart(st.leg), event: 'escaped' };
    return { st: next, event: null };
  }
  if (st.phase === 'taken' && next.t >= JAMES_TAKEN_WAIT_S) return { st: jamesStart(st.leg), event: null };
  return { st: next, event: null };
}

/** Where James stands now, or null while he is not to be seen. */
export function jamesFeet(/** @type {JamesState} */ st) {
  const leg = jamesLegOf(st.leg);
  if (!leg || st.phase === 'taken' || st.phase === 'gone') return null;
  return routePoint(leg.route, st.d);
}

/** The Dead Letters of a leg at shared-clock time `s` (seconds): each drifts on its line, or round the market. */
export function lettersAt(/** @type {string} */ legId, /** @type {number} */ s) {
  const leg = jamesLegOf(legId);
  if (!leg) return [];
  /** @type {number[][]} */
  const out = [];
  if (leg.orbit) {
    const o = leg.orbit;
    for (const [k, dir] of [[0, 1], [0.5, -1]]) {
      const a = dir * ((s / o.s) + k) * Math.PI * 2;
      out.push([o.c[0] + Math.cos(a) * o.r, o.y + Math.sin(s * 1.7 + k * 3) * 0.25, o.c[2] + Math.sin(a) * o.r]);
    }
  }
  for (const l of leg.letters ?? []) {
    const u = ((s / l.s) + l.phase) % 1, k = u < 0.5 ? u * 2 : 2 - u * 2;
    out.push([l.a[0] + (l.b[0] - l.a[0]) * k, l.a[1] + (l.b[1] - l.a[1]) * k + Math.sin(s * 2.1 + l.phase * 5) * 0.2, l.a[2] + (l.b[2] - l.a[2]) * k]);
  }
  return out;
}

/** Whether a body (feet) touches a Dead Letter: within reach of its middle. */
export function letterTouches(/** @type {ReadonlyArray<ReadonlyArray<number>>} */ letters, /** @type {ReadonlyArray<number>} */ feet) {
  return letters.some((l) => Math.hypot(l[0] - feet[0], l[2] - feet[2]) <= LETTER_TOUCH_M && l[1] >= feet[1] - 0.5 && l[1] <= feet[1] + 2.2);
}

export const JAMES_TEXT = Object.freeze({
  enter: ['The town is dark and empty. Somewhere ahead, a man is running with a satchel of letters.', 'legend.james.enter'],
  market: ['James waits by the market stalls, a letter in his hand.', 'legend.james.market'],
  roofs: ['James is at the foot of the rooftop walk, looking up.', 'legend.james.roofs'],
  stable: ['James stands below the rooftop walk, by the inn.', 'legend.james.stable'],
  caught: ['You catch James by the sleeve. He gives up a letter without a word.', 'legend.james.caught'],
  taken: ['Someone has James cornered. He gives up a letter.', 'legend.james.taken'],
  escaped: ['James slips past you and is gone. He\'s back where he started.', 'legend.james.escaped'],
  stand: ['James turns in the stable door. The satchel tears open and the Dead Letters rise round him.', 'legend.james.stand'],
  kneels: ['The letters drop out of the air. James sinks to his knees among them. Take the last one.', 'legend.james.kneels'],
  wakes: ['James sees you and runs.', 'legend.james.wakes'],
  fling: ['James flings a handful of letters back at you.', 'legend.james.fling'],
  slowed: ['A Dead Letter wraps around your legs.', 'legend.james.slowed'],
  done: ['The last letter is yours. The town fades back into the night road.', 'legend.james.done'],
  wayOut: ['The road out of town', 'legend.james.wayOut'],
});

// The town's night: a cold moonlit ambient and a thin blue haze that hides the block's edge.
export const JAMES_NIGHT_AMBIENT = Object.freeze([0.2, 0.22, 0.32]);
export const JAMES_NIGHT_FOG = Object.freeze({ mode: 'exp', density: 0.016, color: Object.freeze([0.05, 0.06, 0.1]) });
