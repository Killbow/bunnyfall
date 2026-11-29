// @ts-check
import { sdMarksLaw, sdMarksOf } from './sdMarks.js';

export const SD_REALM_ORIGIN = Object.freeze([25.6, 0, 25.6]);
export const SD_THRESHOLD = Object.freeze({ x: 0, z: 0, r: 8 });
export const SD_WALK = Object.freeze({ x: 0, z0: 7, z1: 25, halfW: 2 });
export const SD_ORRERY = Object.freeze({ x: 0, z: 42, r: 18 });
export const SD_STEPS = Object.freeze({ z0: 60, z1: 220 });
export const SD_ARENA = Object.freeze({ x: 0, z: 246, r: 26 });
export const SD_PILLAR_R = 16;
export const SD_PILLAR_W = 1.6;
export const SD_PILLAR_H = 14;

export const realmToDungeon = (x, y, z) => [SD_REALM_ORIGIN[0] + x, SD_REALM_ORIGIN[1] + y, SD_REALM_ORIGIN[2] + z];
export const dungeonToRealm = (x, y, z) => [x - SD_REALM_ORIGIN[0], y - SD_REALM_ORIGIN[1], z - SD_REALM_ORIGIN[2]];

export const SD_STONES = Object.freeze([
  Object.freeze({ key: 'daggerfall', name: 'Daggerfall', sign: 'the lion' }),
  Object.freeze({ key: 'sentinel', name: 'Sentinel', sign: 'the sun' }),
  Object.freeze({ key: 'wayrest', name: 'Wayrest', sign: 'the ship' }),
  Object.freeze({ key: 'orsinium', name: 'Orsinium', sign: 'the tusk' }),
  Object.freeze({ key: 'underking', name: 'the Underking', sign: 'the crown of bone' }),
  Object.freeze({ key: 'blades', name: 'the Blades', sign: 'the dragon' }),
]);
export const SD_HOURS = 12;
export const SD_STONE_RING_R = 11;
export const SD_STONE_BEARINGS = Object.freeze([30, 90, 150, 210, 270, 330].map((d) => (d * Math.PI) / 180));
export const SD_STONE_POS = Object.freeze(SD_STONE_BEARINGS.map((b) => Object.freeze({ x: SD_ORRERY.x + SD_STONE_RING_R * Math.sin(b), z: SD_ORRERY.z + SD_STONE_RING_R * Math.cos(b) })));
export const SD_STONE_REACH = 3;
export const SD_STONE_REACH_SLACK = 1;
export const SD_FRAY_MAX = 48;
export const SD_FRAY_LASH = 0.25;
export const SD_STONE_SETTLE_MS = 700;
export const SD_TURN_HZ = 3;
export const SD_TRUTH_TURNS_MIN = 12;
export const SD_TRUTH_TURNS_MAX = 24;

export const sdHour = (h) => ((h % SD_HOURS) + SD_HOURS) % SD_HOURS;
export const sdHourShown = (h) => sdHour(h) || SD_HOURS;
export const sdTurnsFor = (t) => Math.min(sdHour(t), SD_HOURS - sdHour(t));

export function sdSeed(s, salt) {
  let h = (Math.imul(s >>> 0, 0x9e3779b1) ^ salt) >>> 0;
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return (h ^ (h >>> 16)) >>> 0;
}
export function sdRng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const sdPick = (r, n) => Math.floor(r() * n);
const sdShuffle = (r, xs) => { const a = [...xs]; for (let i = a.length - 1; i > 0; i--) { const j = sdPick(r, i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };

const SD_ORRERY_SALT = 0x0e4ae7;
const SD_HOUR_WORDS = Object.freeze(['twelfth', 'first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth', 'tenth', 'eleventh']);
const SD_COUNT_WORDS = Object.freeze(['', 'one', 'two', 'three', 'four', 'five']);
const sdCap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
export const sdHourWord = (h) => SD_HOUR_WORDS[sdHour(Math.round(h))];

export function sdRiddleText(c) {
  const A = SD_STONES[c.a].name, B = c.b != null ? SD_STONES[c.b].name : '';
  if (c.kind === 'plain') return `${sdCap(A)} keeps the ${sdHourWord(c.h)} hour.`;
  if (c.kind === 'opposite') return `${sdCap(A)} stands opposite ${B}.`;
  if (c.kind === 'mirror') return `${sdCap(A)} stands as far before twelve as ${B} stands past it.`;
  if (c.k === 0) return `${sdCap(A)} keeps the hour ${B} keeps.`;
  return `${sdCap(A)} keeps the hour ${B} keeps, and ${SD_COUNT_WORDS[Math.abs(c.k)]} ${c.k > 0 ? 'more' : 'fewer'}.`;
}
export function sdRiddleHolds(c, hours) {
  const a = sdHour(hours[c.a]), b = c.b != null ? sdHour(hours[c.b]) : 0;
  if (c.kind === 'plain') return a === sdHour(c.h);
  if (c.kind === 'opposite') return a === sdHour(b + 6);
  if (c.kind === 'mirror') return sdHour(a + b) === 0;
  return a === sdHour(b + c.k);
}

const orreryCache = new Map();
function solveGear(order, gear, st, truth) {
  const t = Array(order.length).fill(0);
  for (let p = order.length - 1; p >= 0; p--) {
    const j = order[p];
    let have = st[j];
    for (let q = p + 1; q < order.length; q++) have += t[order[q]] * gear[order[q]][j];
    t[j] = sdHour(truth[j] - have);
  }
  return t;
}
const sdWayTurns = (way) => way.reduce((m, t) => m + sdTurnsFor(t), 0);
// The orrery draws the same on the relay and every client, so any change to the draw changes every hall.
export function orreryOf(s, opts = null) {
  if (!Number.isSafeInteger(s) || s < 1) return null;
  const key = opts ? `${s}:${opts.turnsMin}:${opts.turnsMax}:${opts.fray ?? ''}` : s;
  const had = orreryCache.get(key);
  if (had) return had;
  const tMin = opts?.turnsMin ?? SD_TRUTH_TURNS_MIN, tMax = opts?.turnsMax ?? SD_TRUTH_TURNS_MAX;
  const r = sdRng(sdSeed(s, SD_ORRERY_SALT));
  const n = SD_STONES.length;
  const order = sdShuffle(r, [...Array(n).keys()]);
  /** @type {number[][]} */
  const gear = Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) => (i === j ? 1 : 0)));
  for (let p = 1; p < n; p++) {
    const partners = sdShuffle(r, order.slice(0, p)).slice(0, p === 1 ? 1 : 1 + sdPick(r, 2));
    for (const j of partners) gear[order[p]][j] = [-2, -1, 1, 2][sdPick(r, 4)];
  }
  const chain = sdShuffle(r, [...Array(n).keys()]);
  const truth = Array(n).fill(0);
  const clues = [];
  for (let q = 0; q < n; q++) {
    const a = chain[q];
    if (q < 2) { truth[a] = sdPick(r, SD_HOURS); clues.push({ kind: 'plain', a, h: truth[a] }); continue; }
    const b = chain[sdPick(r, q)], roll = r();
    if (roll < 0.2) { truth[a] = sdHour(truth[b] + 6); clues.push({ kind: 'opposite', a, b }); }
    else if (roll < 0.5) { truth[a] = sdHour(-truth[b]); clues.push(r() < 0.5 ? { kind: 'mirror', a, b } : { kind: 'mirror', a: b, b: a }); }
    else { const k = sdPick(r, 11) - 5; truth[a] = sdHour(truth[b] + k); clues.push({ kind: 'offset', a, b, k }); }
  }
  let start, way;
  do { start = Array.from({ length: n }, () => sdPick(r, SD_HOURS)); way = solveGear(order, gear, start, truth); }
  while (sdWayTurns(way) < tMin || sdWayTurns(way) > tMax);
  const riddles = sdShuffle(r, clues).map((c) => Object.freeze({ ...c, text: sdRiddleText(c) }));
  const o = Object.freeze({ s, order: Object.freeze(order), gear: Object.freeze(gear.map((g) => Object.freeze(g))), start: Object.freeze(start), way: Object.freeze(way), truth: Object.freeze(truth), riddles: Object.freeze(riddles) , fray: opts?.fray ?? (opts ? SD_FRAY_MAX : sdMarksLaw(sdMarksOf(s)).fray ?? SD_FRAY_MAX) });
  if (orreryCache.size >= 64) orreryCache.delete(orreryCache.keys().next().value);
  orreryCache.set(key, o);
  return o;
}

export const orreryTurn = (o, st, i, a) => st.map((h, j) => sdHour(h + a * o.gear[i][j]));
export const orreryLit = (o, st) => st.reduce((m, h, j) => m + (sdHour(h) === o.truth[j] ? 1 : 0), 0);
export const orreryConcord = (o, st) => orreryLit(o, st) === SD_STONES.length;
export const orrerySolve = (o, st) => solveGear(o.order, o.gear, st, o.truth);
export const orreryShortest = (o, st) => sdWayTurns(orrerySolve(o, st));
export const orreryFresh = (o) => ({ st: [...o.start], f: 0, ok: false });
export function orreryStep(o, state, i, a) {
  if (state.ok) return null;
  let st = orreryTurn(o, state.st, i, a), f = state.f + 1, x = false;
  const ok = orreryConcord(o, st);
  if (!ok && f >= (o.fray ?? SD_FRAY_MAX)) { st = [...o.start]; f = 0; x = true; }
  return { st, f, ok, x, lit: orreryLit(o, st) };
}
export const SD_TURN_LONG_MAX = 6;
export const SD_TURN_COMPANY_MS = 60_000;
export const SD_TURN_WAIT_LINE = 'The stones will not answer you while others turn them.';
export const orreryRightsFresh = () => ({ by: /** @type {Record<string, { long: number, at: number }>} */ ({}), ids: /** @type {Record<string, number>} */ ({}), wt: /** @type {Record<string, 1>} */ ({}) });
export const orreryRightsSnapped = (R) => {
  const by = /** @type {Record<string, { long: number, at: number }>} */ ({});
  for (const [k, v] of Object.entries(R.by)) by[k] = R.wt?.[k] ? { long: 0, at: v.at } : v;
  return { by, ids: /** @type {Record<string, number>} */ ({}), wt: /** @type {Record<string, 1>} */ ({}) };
};
export const orreryTurnerOf = (sub, guest) => (guest ? 'guests' : `a:${sub}`);
export function orreryMayTurn(R, who, now) {
  const me = R.by[who];
  if (!me || me.long < SD_TURN_LONG_MAX) return true;
  for (const [k, v] of Object.entries(R.by)) if (k !== who && now - v.at < SD_TURN_COMPANY_MS) return false;
  return true;
}
export function orreryWaited(R, who, now) {
  for (const [k, v] of Object.entries(R.by)) if (k !== who && now - v.at < SD_TURN_COMPANY_MS && v.long < SD_TURN_LONG_MAX) return;
  (R.wt ??= {})[who] = 1;
}
export function orreryTurned(R, who, id, road, after, now) {
  const me = R.by[who] ?? (R.by[who] = { long: 0, at: 0 });
  if (after > road) me.long++;
  me.at = now;
  if (typeof id === 'string' && id) R.ids[id] = (R.ids[id] ?? 0) + Math.sign(after - road);
}
export const orreryLashed = (R, max = 256) => Object.entries(R.ids).filter(([, net]) => net >= 0).map(([id]) => id).slice(0, max);
/**
 * @returns {null | { wait: boolean, st?: number[], f?: number, ok?: boolean, x?: boolean, lit?: number }}
 */
export function orreryJudge(o, lock, last, i, a, now, R = null, who = '', id = '') {
  if (lock.ok || now - (last[i] ?? 0) < SD_STONE_SETTLE_MS) return null;
  if (R && !orreryMayTurn(R, who, now)) { orreryWaited(R, who, now); return { wait: true }; }
  const road = R ? orreryShortest(o, lock.st) : 0;
  const res = orreryStep(o, lock, i, a);
  if (!res) return null;
  if (R) orreryTurned(R, who, id, road, orreryShortest(o, orreryTurn(o, lock.st, i, a)), now);
  return { wait: false, ...res };
}

export const stoneInReach = (i, x, z, slack = 0) => Math.hypot(x - SD_STONE_POS[i].x, z - SD_STONE_POS[i].z) <= SD_STONE_REACH + slack;
export const inOrreryHall = (x, z) => Math.hypot(x - SD_ORRERY.x, z - SD_ORRERY.z) <= SD_ORRERY.r;
