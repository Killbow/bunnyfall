// @ts-check
import { egRouteAlong, egRouteLen } from './egRoute.js';
import { egRouted, egRouteLegs, egRouteRoads, egLegSeconds, egLegRefusal, egLegGripOwed, egMantleS, EG_CLIMB_MPS, EG_CLIMB_HANG_M, EG_CLIMB_START_S, EG_FAST_CLIMB_X,
  EG_STAIR_DOWN_X, EG_ROUTE_COURSE_SIDE_M, EG_ROUTE_PROOF_LAW } from './egRouteProof.js';

// Motor numbers are restated, not imported, since this module is in the relay bundle; match player/motor.js.
// The classic run speed at Speed 10, Running 0: runSpeed(10, 0) in src/player/motor.js.
export const EG_SPAN_RUN_MPS = ((10 + 150) / 39.5) * 1.35;
// Equal to runSpeed(100, 100) in src/player/motor.js, times 1.1 for Fleetfoot III.
export const EG_FAST_RUN_MPS = ((100 + 150) / 39.5) * (1.35 + 100 / 200) * 1.1;
// Equal to jumpSpeedMultiplier in src/characters/skills.js at Jumping 100 with the Jump spell and improved
// athleticism.
export const EG_FAST_JUMP_X = 1 + (100 * 0.5) / 100 + 0.6 + 0.1 + 0.1;
export const EG_CROSS_SLACK = 0.15;
export const EG_JUMP_MPS = 4.5;
export const EG_JUMP_G = 20;
export const EG_JUMP_FWD = 0.05;
export const EG_BODY_R = 0.35;
export const EG_DROP_GAIN = 0.45;
export const EG_BEAT_CYCLE_S = 3.6;
export const EG_BEAT_SOLID_S = 2.4;
export const EG_BEAT_BLINK_S = 0.4;
export const EG_CRUMBLE_DELAY_S = 0.7;
export const EG_WINDOW_MIN = 0.5;
export const EG_WAIT_MAX = 4;
export const EG_SOLVE_HORIZON_S = 36;
export const EG_SOLVE_STEP_S = 0.05;
export const EG_CRUMBLE_SLACK_S = 0.15;
export const EG_PEND_REACH = 2.6;
export const EG_PEND_HALF = 0.5;
export const EG_PEND_CLEAR_MIN = 0.8;
export const EG_VENT_R = 1.5;
export const EG_VENT_MIN_W = 4;
export const EG_VENT_FIRE_S = 0.5;
export const EG_VENT_TELL_S = 1.0;
export const EG_RAIL_CLEAR = 0.3;
export const EG_DROP_LAND_MIN = 6;
export const EG_DROP_WALL_H = 7.5;
export const EG_MOON_MPS = 2.5;
export const EG_MOON_HALF = 3.5;
export const EG_MOON_EVERY_S = 4;
export const EG_DRUM_MPS = 2.0;
export const EG_SINK_MPS = 0.5;
export const EG_SINK_GONE_M = 3;
export const EG_SINK_WAIT_MAX = 2;
export const EG_SINK_ON_S = 1;
export const EG_CRUMBLE_KINDS = Object.freeze(['crumble', 'bone']);
export const EG_SLAG_TELL_S = 1.2;
export const EG_SLAG_MOLTEN_S = 6;
export const EG_SLAG_CRUST_S = 10;
export const EG_SLAG_CYCLE_S = 20;
export const EG_SLAG_SPOUTS = 2;
export const EG_SLAG_WARN_S = 1;
export const EG_SLAG_AFTER = Object.freeze(['still', 'ledge', 'drop']);
export const EG_SHAFT_MAX_S = 15;
export const EG_SET_MARGIN = 1.25;
export const EG_SET_KITS = Object.freeze(['sinking', 'moonpath', 'forgeline']);
export const EG_HAMMER_LINE = Object.freeze({ period: 5000, tell: 1400, live: 300, r: 3 });

const TAU = 2 * Math.PI;
const wrapT = (t, p) => ((t % p) + p) % p;

export const egDriftDx = (s, t) => s.amp * Math.sin((TAU * t) / s.period + s.phase);
export const egBeatAt = (s, t) => wrapT(t - s.beat, EG_BEAT_CYCLE_S);
export function stepAt(s, t, out = [0, 0, 0]) {
  if (s.kind === 'drift') out[0] = s.x + egDriftDx(s, t);
  else out[0] = s.x;
  out[1] = s.y;
  out[2] = s.z;
  return out;
}
export function beatStands(s, t) {
  if (s.kind !== 'beat') return true;
  return egBeatAt(s, t) < EG_BEAT_SOLID_S;
}
export function beatBlinks(s, t) {
  if (s.kind !== 'beat') return false;
  const u = egBeatAt(s, t);
  return u >= EG_BEAT_SOLID_S - EG_BEAT_BLINK_S && u < EG_BEAT_SOLID_S;
}
export function beatWarned(s, t) {
  return egBeatAt(s, t) - (EG_BEAT_SOLID_S - EG_BEAT_BLINK_S);
}

// Equal to EG_WAYS_LAW in src/net/eliteGates/egLaw.js.
export const EG_SOLVE_LAW = 8;
export const EG_SIN_DEG = Object.freeze([0, 17452, 34899, 52336, 69756, 87156, 104528, 121869, 139173, 156434, 173648, 190809, 207912, 224951, 241922, 258819, 275637, 292372, 309017, 325568,
  342020, 358368, 374607, 390731, 406737, 422618, 438371, 453990, 469472, 484810, 500000, 515038, 529919, 544639, 559193, 573576, 587785, 601815, 615661, 629320,
  642788, 656059, 669131, 681998, 694658, 707107, 719340, 731354, 743145, 754710, 766044, 777146, 788011, 798636, 809017, 819152, 829038, 838671, 848048, 857167,
  866025, 874620, 882948, 891007, 898794, 906308, 913545, 920505, 927184, 933580, 939693, 945519, 951057, 956305, 961262, 965926, 970296, 974370, 978148, 981627,
  984808, 987688, 990268, 992546, 994522, 996195, 997564, 998630, 999391, 999848, 1000000]);
const DEG_PER_RAD = 180 / Math.PI;
const sinWhole = (k) => (k <= 90 ? EG_SIN_DEG[k] : k <= 180 ? EG_SIN_DEG[180 - k] : k <= 270 ? -EG_SIN_DEG[k - 180] : -EG_SIN_DEG[360 - k]);
export function egLawSin(rad) {
  const deg = rad * DEG_PER_RAD, d = deg - 360 * Math.floor(deg / 360), k = Math.min(359, Math.floor(d)), f = d - k;
  const a = sinWhole(k), b = sinWhole(k + 1);
  return (a + (b - a) * f) / 1e6;
}
function pieceAt(s, t, out, sin) {
  out.dx = 0; out.dz = 0; out.solid = true;
  if (s.kind === 'drift' && s.period > 0) out.dx = s.amp * sin((TAU * t) / s.period + s.phase);
  else if (s.kind === 'rail' && s.period > 0) out.dz = s.amp * sin((TAU * t) / s.period + s.phase);
  else if (s.kind === 'beat') out.solid = egBeatAt(s, t) < EG_BEAT_SOLID_S;
  else if (s.kind === 'drum') out.dz = egTriAt(s.amp, s.period, s.phase, t);
  else if (s.kind === 'moon') out.solid = Math.abs(s.z - egMoonBeamZ(s, t)) <= EG_MOON_HALF;
  else if (s.kind === 'slag') { const k = egSlagLane(s, t); out.solid = k >= 0; out.dx = k >= 0 ? egSlagX(s, k) - s.x : 0; }
  return out;
}
// The law clock uses a sine table so every engine agrees; egPieceAt uses Math.sin and differs slightly.
export const egPieceAtLaw = (s, t, out = { dx: 0, dz: 0, solid: true }) => pieceAt(s, t, out, egLawSin);
function pendAt(s, t, sin) {
  const swing = s.period > 0 ? sin((TAU * t) / s.period + s.phase) : 0;
  return { x: s.x + EG_PEND_REACH * swing, z: s.z - s.d / 2 - (s.gap ?? 0) / 2 };
}
function pendHits(s, t, x, y, z, sin) {
  const w = pendAt(s, t, sin);
  return Math.abs(x - w.x) < EG_PEND_HALF + EG_BODY_R && Math.abs(z - w.z) < EG_PEND_HALF + EG_BODY_R && y > s.y - 0.6 && y < s.y + 2.2;
}
export const egPendAtLaw = (s, t) => pendAt(s, t, egLawSin);

/** @param {{ start: { x: number, y?: number, z: number, r: number }, x?: number, checkR: number, toEnd: number, road?: number, sections: ReadonlyArray<{ pieces: ReadonlyArray<{ kind?: string, gap?: number, size?: { w: number, d: number }, rise?: number, amp?: number, period?: number, phase?: number, beat?: number, x?: number, i?: number, kit?: string, ground?: number }>, check?: number | null, descend?: boolean, span?: number }> }} spec */
export function courseOf(spec) {
  const steps = [], checkpoints = [{ x: spec.start.x, y: spec.start.y ?? 0, z: spec.start.z, r: spec.start.r }];
  const x0 = spec.x ?? 0, spire = spec.road != null;
  let edge = spec.start.z + spec.start.r, y = spec.start.y ?? 0;
  const put = (kind, span, size, gap, { amp = 0, period = 0, phase = 0, beat = 0, x = null, i = null, kit = '' } = {}) => {
    const z = edge + gap + size.d / 2;
    const s = { i: i ?? steps.length, kind, span, x: x == null ? x0 : x0 + x, y, z, w: size.w, d: size.d, amp, period, phase, beat };
    steps.push(spire ? Object.assign(s, { gap, road: spec.road, kit, after: 0 }) : s);
    edge = z + size.d / 2;
  };
  spec.sections.forEach((sec, k) => {
    const span = sec.span ?? k;
    const drop = sec.descend ? y / sec.pieces.length : 0;
    for (const p of sec.pieces) {
      if (p.rise) y += p.rise;
      if (p.ground != null) { edge += p.ground; continue; }
      if (sec.descend) y = Math.max(0, y - drop);
      put(p.kind, span, p.size, p.gap, p);
    }
    if (sec.check != null) { const z = edge + sec.check + spec.checkR; checkpoints.push({ x: x0, y, z, r: spec.checkR }); edge = z + spec.checkR; }
  });
  return { steps, checkpoints, end: edge + spec.toEnd };
}

export const EG_GAP_MIN_CM = 240;
export const EG_GAP_MAX_CM = 320;
export const EG_RISER_CM = 230;
export const EG_BEAT_HALF_MS = 1800;
export const EG_STEP_DOWN_CM = 95;
export const EG_DROP_CM = 450;
export const EG_DROP_LAW10_CM = 300;
export const egDieBetween = (r, lo, hi) => lo + Math.floor(r() * (hi - lo + 1));

/**
 * @param {number} seed
 * @param {number} hall
 * @param {number} band
 * @param {{ r: () => number, sizes: Readonly<Record<string, { w: number, d: number }>>, start: { x: number, y: number, z: number, r: number }, checkR: number, floors?: boolean, broken?: boolean }} o
 */
export function egSpanOf(seed, hall, band, { r, sizes, start, checkR, floors = false, broken = false }) {
  const roads = new Map();
  const free = [];
  let L = /** @type {any} */ (null), span = 0, risen = false, n = 0;
  const road = (k, from = start) => {
    if (!roads.has(k)) roads.set(k, { spec: { road: k, start: { ...from }, checkR, toEnd: 0, sections: [{ span, pieces: [] }] }, edge: from.z + from.r, y: from.y, said: from.y, base: floors ? from.y : 0 });
    L = roads.get(k);
  };
  road(0);
  const sec = () => L.spec.sections[L.spec.sections.length - 1];
  const said = (e) => { e.rise = L.y - L.said; L.said = L.y; sec().pieces.push(e); };
  const gap = () => egDieBetween(r, EG_GAP_MIN_CM, EG_GAP_MAX_CM);
  const step = (kind, g, o = {}) => {
    const S = o.size ?? sizes[kind], z = L.edge + g + S.d / 2;
    said({ kind, gap: g, size: S, x: o.x ?? 0, amp: o.amp ?? 0, period: o.period ?? 0, phase: o.phase ?? 0, beat: o.beat ?? 0, i: n++, kit: o.kit ?? '' });
    L.edge = z + S.d / 2;
    return { x: o.x ?? 0, y: L.y, z };
  };
  return {
    seed, hall, band,
    get edge() { return L.edge; },
    get y() { return L.y; },
    road,
    at(edge, y) {
      if (edge !== L.edge) { L.y = y; said({ ground: edge - L.edge }); L.edge = edge; }
      L.y = y;
    },
    gap,
    step,
    check(g) {
      if (L.y !== L.said) said({ ground: 0 });
      const z = L.edge + g + checkR;
      sec().check = g;
      L.edge = z + checkR;
      span++;
      L.spec.sections.push({ span, pieces: [] });
      return z;
    },
    run(kind, count, x = 0, kit = '') {
      if (kind === 'drift') for (let q = 0; q < count; q++) step('drift', gap(), { x, kit, amp: egDieBetween(r, 100, 200), period: egDieBetween(r, 40, 70) * 100, phase: q * 900 });
      else if (kind === 'beat' || kind === 'riser') {
        const riserAt = count >= 5 && !risen ? egDieBetween(r, 2, count - 2) : -1;
        let b = 0;
        for (let q = 0; q < count; q++) {
          if (q === riserAt) { L.y += EG_RISER_CM; risen = true; step('riser', 0, { x, kit }); continue; }
          step('beat', gap(), { x, kit, beat: (b++ % 2) * EG_BEAT_HALF_MS });
        }
      } else if (kind === 'crumble') {
        const drop = L.y > L.base ? Math.ceil((L.y - L.base) / Math.max(1, count)) : 0;
        for (let q = 0; q < count; q++) { if (L.y > L.base) L.y = Math.max(L.base, L.y - drop); step('crumble', gap(), { x, kit }); }
      } else if (kind === 'gust') for (let q = 0; q < count; q++) step('gust', gap(), { x, kit, period: 6000, phase: q * 0 });
      else if (kind === 'rail' && broken) {
        const g = gap(), P = egDieBetween(r, 60, 90) * 100, top = Math.floor((g - EG_RAIL_CLEAR * 100) / 2);
        for (let q = 0; q < count; q++) step('rail', g, { x, kit, amp: Math.min(top, egDieBetween(r, 150, 200)), period: P, phase: (q % 2) * Math.round(Math.PI * 1000) });
      } else if (kind === 'rail') for (let q = 0; q < count; q++) step('rail', gap(), { x, kit, amp: egDieBetween(r, 150, 200), period: egDieBetween(r, 60, 90) * 100, phase: q * 1500 });
      else if (kind === 'pend') for (let q = 0; q < count; q++) step('pend', gap(), { x, kit, amp: 0, period: egDieBetween(r, 30, 50) * 100, phase: q * 700 });
      else if (kind === 'vent') for (let q = 0; q < count; q++) step('vent', gap(), { x, kit, period: egDieBetween(r, 40, 60) * 100, phase: egDieBetween(r, 0, 39) * 100 });
      else if (kind === 'drop' && L.y - L.base < 200 && !broken) for (let q = 0; q < count; q++) step('still', gap(), { x, kit });
      else if (kind === 'drop' && L.y - L.base < 200) { L.y -= egDieBetween(r, EG_DROP_LAW10_CM, EG_DROP_CM); step('drop', gap(), { x, kit }); }
      else if (kind === 'drop') { const fall = Math.min(EG_DROP_CM, Math.max(200, L.y - L.base)); L.y = Math.max(L.base, L.y - fall); step('drop', gap(), { x, kit }); }
      else for (let q = 0; q < count; q++) step('still', gap(), { x, kit });
    },
    floor(y) { L.base = y; },
    put(kind, o) {
      const S = sizes[kind], s = { i: n++, kind, span, x: o.x, y: o.y, z: o.z, w: S.w, d: S.d, amp: 0, period: o.period ?? 0, phase: o.phase ?? 0, beat: o.beat ?? 0, gap: o.gap, road: 0, kit: '', after: o.after ?? 0, ya: o.y, hd: o.hd };
      free.push(s);
      return s;
    },
    save: () => ({ roads: JSON.stringify([...roads.entries()]), cur: [...roads.entries()].find(([, q]) => q === L)?.[0] ?? 0, span, risen, n, free: free.length }),
    load(o) { roads.clear(); for (const [k, q] of JSON.parse(o.roads)) roads.set(k, q); L = roads.get(o.cur); span = o.span; risen = o.risen; n = o.n; free.length = o.free ?? 0; },
    specs: () => [...roads.values()].map((q) => q.spec),
    courses: () => [...roads.values()].map((q) => ({ road: q.spec.road, ...courseOf(q.spec) })),
    lay() { return [...this.courses().flatMap((c) => c.steps), ...free.map((q) => ({ ...q }))].sort((a, b) => a.i - b.i); },
  };
}
/**
 * @param {any} spec
 * @param {number} [road]
 */
export function egCourseOf(spec, road = 0) {
  const steps = (spec?.steps ?? []).filter((s) => (s.road ?? 0) === road), isles = (spec?.islands ?? []).filter((q) => (q.road ?? 0) === road);
  const start = road === 0 ? spec?.arrive : isles.shift();
  if (!start || (road !== 0 && !steps.length)) return null;
  const at = (q) => ({ x: q.x, y: q.y ?? 0, z: q.z, r: q.r }), last = steps[steps.length - 1];
  const end = egRouted(spec) ? (spec.end ? egRouteAlong(spec, spec.end, road) - spec.end.r : egRouteLen(spec, road))
    : road !== 0 ? last.z + last.d / 2 : spec.end ? spec.end.z - spec.end.r : spec.len;
  return { road, steps, checkpoints: [at(start), ...isles.map(at)], end };
}
export function egTriAt(amp, period, phase, t) {
  if (!(period > 0)) return 0;
  const u = wrapT(t + phase, period) / period;
  return u < 0.5 ? -amp + 4 * amp * u : 3 * amp - 4 * amp * u;
}
/**
 * @param {any} s
 * @param {number} k
 * @param {number} t
 * @returns {{ st: 'tell'|'molten'|'crust'|'gone', k: number }}
 */
export function egSlagState(s, k, t) {
  const P = s.period > 0 ? s.period : EG_SLAG_CYCLE_S, u = wrapT(t + (s.phase ?? 0) + (k * P) / EG_SLAG_SPOUTS, P);
  if (u < EG_SLAG_TELL_S) return { st: 'tell', k: u / EG_SLAG_TELL_S };
  if (u < EG_SLAG_TELL_S + EG_SLAG_MOLTEN_S) return { st: 'molten', k: (u - EG_SLAG_TELL_S) / EG_SLAG_MOLTEN_S };
  if (u < EG_SLAG_TELL_S + EG_SLAG_MOLTEN_S + EG_SLAG_CRUST_S) return { st: 'crust', k: (u - EG_SLAG_TELL_S - EG_SLAG_MOLTEN_S) / EG_SLAG_CRUST_S };
  return { st: 'gone', k: (u - EG_SLAG_TELL_S - EG_SLAG_MOLTEN_S - EG_SLAG_CRUST_S) / Math.max(1e-9, P - EG_SLAG_TELL_S - EG_SLAG_MOLTEN_S - EG_SLAG_CRUST_S) };
}
export function egSlagLane(s, t) {
  for (let k = 0; k < EG_SLAG_SPOUTS; k++) if (egSlagState(s, k, t).st === 'crust') return k;
  return -1;
}
export const egSlagX = (s, k) => s.x + (k === 0 ? -s.amp : s.amp);

export function egMoonBeamZ(s, t) {
  const every = EG_MOON_MPS * (s.period > 0 ? s.period : EG_MOON_EVERY_S), c0 = s.beat + EG_MOON_MPS * (t + s.phase);
  return c0 + Math.round((s.z - c0) / every) * every;
}

export const egPieceAt = (s, t, out = { dx: 0, dz: 0, solid: true }) => pieceAt(s, t, out, Math.sin);
export const egPendAt = (s, t) => pendAt(s, t, Math.sin);
// Equal to CAPSULE_HEIGHT in src/player/motor.js; the relay bundle does not carry the motor.
export const EG_PEND_BODY_H = 1.8;
/**
 * @param {any} s
 * @param {number} t
 * @param {number} x
 * @param {number} y
 * @param {number} z
 * @param {number} [h]
 */
export const egPendHits = (s, t, x, y, z, h = EG_PEND_BODY_H) => y < s.y + 2 * EG_PEND_HALF && y + h > s.y && pendHits(s, t, x, s.y, z, Math.sin);
export function egVentState(s, t) {
  if (!(s.period > 0)) return { tell: 0, fire: false };
  const u = wrapT(t + s.phase, s.period), fireAt = s.period - EG_VENT_FIRE_S;
  if (u >= fireAt) return { tell: 1, fire: true };
  if (u >= fireAt - EG_VENT_TELL_S) return { tell: (u - (fireAt - EG_VENT_TELL_S)) / EG_VENT_TELL_S, fire: false };
  return { tell: 0, fire: false };
}
export const egInVentDisc = (s, x, z) => Math.hypot(x - s.x, z - s.z) <= EG_VENT_R;

export function egJumpReach(h) {
  const disc = EG_JUMP_MPS * EG_JUMP_MPS - 2 * EG_JUMP_G * h;
  if (disc < 0) return { reach: 0, air: 0 };
  const run = EG_SPAN_RUN_MPS + EG_JUMP_MPS * EG_JUMP_FWD, air = (EG_JUMP_MPS + Math.sqrt(disc)) / EG_JUMP_G;
  const flat = run * ((2 * EG_JUMP_MPS) / EG_JUMP_G) + 2 * EG_BODY_R, reach = run * air + 2 * EG_BODY_R;
  return { reach: h < 0 ? Math.min(reach, flat - EG_DROP_GAIN * h) : reach, air };
}

export function egFastReach(h) {
  const v = EG_JUMP_MPS * EG_FAST_JUMP_X, disc = v * v - 2 * EG_JUMP_G * h;
  if (disc < 0) return { reach: 0, air: 0 };
  const air = (v + Math.sqrt(disc)) / EG_JUMP_G;
  return { reach: (EG_FAST_RUN_MPS + EG_JUMP_MPS * EG_JUMP_FWD) * air + 2 * EG_BODY_R, air };
}
/** @typedef {{ run: number, reach: (h: number) => { reach: number, air: number }, at: Function, hits: Function, pend: Function, flight?: boolean }} SpanBuild */
/** @type {SpanBuild} */
const SPAN_BUILD = Object.freeze({ run: EG_SPAN_RUN_MPS, reach: egJumpReach, at: egPieceAt, hits: egPendHits, pend: egPendAt });
const FAST_BUILD = Object.freeze({ run: EG_FAST_RUN_MPS, reach: egFastReach, at: egPieceAt, hits: egPendHits, pend: egPendAt });
const LAW_SPAN_BUILD = Object.freeze({ run: EG_SPAN_RUN_MPS, reach: egJumpReach, at: egPieceAtLaw, hits: (s, t, x, y, z) => pendHits(s, t, x, y, z, egLawSin), pend: egPendAtLaw });
const LAW_FAST_BUILD = Object.freeze({ run: EG_FAST_RUN_MPS, reach: egFastReach, at: egPieceAtLaw, hits: LAW_SPAN_BUILD.hits, pend: egPendAtLaw });
export const EG_SOLVE_FLIGHT_LAW = 10;
export const EG_SOLVE_FLIGHT_N = 24;
const LAW10_SPAN_BUILD = Object.freeze({ ...LAW_SPAN_BUILD, flight: true }), LAW10_FAST_BUILD = Object.freeze({ ...LAW_FAST_BUILD, flight: true });
const buildsOf = (v) => ((v ?? 0) >= EG_SOLVE_FLIGHT_LAW ? [LAW10_SPAN_BUILD, LAW10_FAST_BUILD] : (v ?? 0) >= EG_SOLVE_LAW ? [LAW_SPAN_BUILD, LAW_FAST_BUILD] : [SPAN_BUILD, FAST_BUILD]);
export const egSpanBuildOf = (v) => buildsOf(v)[0];

export function egSpanPairs(spec) {
  const steps = (spec.steps ?? []).map(egStepLocal), out = [];
  const one = (spec.law ?? spec.v ?? 0) >= EG_ROUTE_PROOF_LAW;
  const meets = (a, b) => !!a && !!b && (a.road ?? 0) === (b.road ?? 0) && (a.hd ?? 0) === (b.hd ?? 0) && Math.abs(a.z + a.d / 2 - (b.z - b.d / 2 - (b.gap ?? 0))) < 1e-6 && (!one || Math.abs(a.x - b.x) <= EG_ROUTE_COURSE_SIDE_M);
  for (let k = 0; k < steps.length; k++) {
    const s = steps[k], prev = steps[k - 1], next = steps[k + 1];
    if (s.road === 2) continue;
    if (s.kind !== 'riser') out.push({ a: meets(prev, s) ? prev : null, b: s, edge: s.z - s.d / 2 - (s.gap ?? 0) });
    if (!meets(s, next)) out.push({ a: s, b: null, edge: s.z + s.d / 2 + (s.after ?? 0), ...(s.ya != null ? { by: s.ya } : {}) });
  }
  return out;
}

const HS = Object.freeze([0, 1, 0, -1]), HC = Object.freeze([1, 0, -1, 0]);
export const egAlongOf = (hd, x, z) => [x * HS[(hd + 1) % 4] + z * HC[(hd + 1) % 4], x * HS[hd] + z * HC[hd]];
export function egStepLocal(s) {
  if (!s?.hd) return s;
  const [x, z] = egAlongOf(s.hd, s.x, s.z), odd = s.hd % 2 === 1;
  return { ...s, x, z, w: odd ? s.d : s.w, d: odd ? s.w : s.d };
}
const PA = { dx: 0, dz: 0, solid: true }, PB = { dx: 0, dz: 0, solid: true };
function jumpLands(pair, t, B = SPAN_BUILD) {
  const { a, b } = pair;
  if (a) { B.at(a, t, PA); if (!PA.solid) return false; }
  const ay = (pair.ay ?? (a ? a.y : (b ? b.y : 0))) - (a?.kind === 'sink' ? EG_SINK_MPS * EG_SINK_ON_S : 0), by = pair.by ?? (b ? b.y : (a ? a.y : 0));
  const { reach, air } = B.reach(by - ay);
  if (!(reach > 0)) return false;
  if (b) { B.at(b, t + air, PB); if (!PB.solid) return false; }
  if (b?.kind === 'slag' && egSlagState(b, egSlagLane(b, t + air), t + air + b.d / B.run + EG_CRUMBLE_SLACK_S).st !== 'crust') return false;
  const lz = a ? a.z + PA.dz + a.d / 2 : pair.edge;
  const lx0 = a ? a.x + PA.dx - a.w / 2 : -Infinity, lx1 = a ? a.x + PA.dx + a.w / 2 : Infinity;
  const nz0 = b ? b.z + PB.dz - b.d / 2 : pair.to ?? pair.edge, nz1 = b ? b.z + PB.dz + b.d / 2 : Infinity;
  const nx0 = b ? b.x + PB.dx - b.w / 2 : -Infinity, nx1 = b ? b.x + PB.dx + b.w / 2 : Infinity;
  if (nz1 < lz + 0.5) return false;
  const dz = Math.max(0, nz0 - lz);
  const dx = Math.max(0, Math.max(nx0, lx0) - Math.min(nx1, lx1));
  if (dx * dx + dz * dz > reach * reach) return false;
  if (b?.kind === 'pend') {
    const xs = Math.max(nx0, Math.min(lx1, b.x)), mid = t + air / 2;
    if (B.flight) { const v = B.run + EG_JUMP_MPS * EG_JUMP_FWD; for (const d0 of [0, EG_BODY_R]) for (let k = 0; k <= EG_SOLVE_FLIGHT_N; k++) { const u = (air * k) / EG_SOLVE_FLIGHT_N; if (B.hits(b, t + u, xs, ay + EG_JUMP_MPS * u - 0.5 * EG_JUMP_G * u * u, lz + d0 + v * u)) return false; } }
    else if (B.hits(b, mid, xs, b.y, B.pend(b, mid).z)) return false;
  }
  return true;
}

export const egJumpLands = (pair, t, B = SPAN_BUILD) => jumpLands(pair, t, B);

export function egPairWindows(pair, B = SPAN_BUILD) {
  const n = Math.round(EG_SOLVE_HORIZON_S / EG_SOLVE_STEP_S), ok = new Uint8Array(n);
  let open = 0;
  for (let k = 0; k < n; k++) if (jumpLands(pair, k * EG_SOLVE_STEP_S, B)) { ok[k] = 1; open++; }
  const w12 = Math.round(12 / EG_SOLVE_STEP_S);
  let sum = 0, worst = Infinity;
  for (let k = 0; k < n; k++) { sum += ok[k]; if (k >= w12) sum -= ok[k - w12]; if (k >= w12 - 1) worst = Math.min(worst, sum); }
  let wait = 0, clear = 0, run0 = 0, run1 = 0;
  for (let k = 0; k < 2 * n; k++) { if (ok[k % n]) { run1++; run0 = 0; clear = Math.max(clear, Math.min(run1, n)); } else { run0++; run1 = 0; wait = Math.max(wait, Math.min(run0, n)); } }
  return { open: open * EG_SOLVE_STEP_S, worst12: worst * EG_SOLVE_STEP_S, wait: wait * EG_SOLVE_STEP_S, clearRun: clear * EG_SOLVE_STEP_S };
}

export const EG_MEDIAN_X = 1.6;
const CROSS_SAMPLES = 72;
/**
 * @param {any} spec
 * @param {number} [road]
 * @param {number} [from]
 */
export function egRoadCross(spec, road = 0, from = -Infinity) {
  const launch = (p) => (p.a ? p.a.z + p.a.d / 2 : p.edge), [B] = buildsOf(spec?.v);
  const pairs = egSpanPairs(spec).filter((p) => ((p.b ?? p.a)?.road ?? 0) === road && launch(p) >= from);
  if (!pairs.length) return { fast: 0, median: 0, n: 0 };
  const z0 = launch(pairs[0]), times = [];
  for (let k = 0; k < CROSS_SAMPLES; k++) {
    const t0 = (k * EG_SOLVE_HORIZON_S) / CROSS_SAMPLES;
    let waited = 0;
    for (const p of pairs) {
      const at = t0 + (launch(p) - z0) / EG_SPAN_RUN_MPS + waited;
      let w = 0;
      while (w < EG_SOLVE_HORIZON_S && !jumpLands(p, at + w, B)) w += EG_SOLVE_STEP_S;
      waited += w;
    }
    const last = pairs[pairs.length - 1];
    times.push((launch(last) - z0) / EG_SPAN_RUN_MPS + waited);
  }
  times.sort((a, b) => a - b);
  return { fast: times[0], median: times[CROSS_SAMPLES >> 1], n: pairs.length };
}

export const EG_FAST_LEAP_M = 30;
const _fastCross = new WeakMap();
function fastPath(spec, road) {
  const launch = (p) => (p.a ? p.a.z + p.a.d / 2 : p.edge), roadOf = (p) => (p.b ?? p.a)?.road ?? 0;
  const fork = road === 1 && !!spec.fork;
  const path = egSpanPairs(spec).filter((p) => (fork ? roadOf(p) === 1 || (roadOf(p) === 0 && launch(p) < spec.fork.z - 0.01) : roadOf(p) === road));
  const last = path[path.length - 1], zn = [...path.map(launch), last ? (last.b ? last.b.z + last.b.d / 2 : last.edge) : 0];
  const len = Math.max(0, (spec.end?.z ?? spec.len ?? 0) - (spec.arrive?.z ?? 0));
  return { path, zn, roadOf, len, across: fork ? (2 * Math.abs(spec.fork.lowX - spec.fork.x)) / FAST_BUILD.run : 0, B: buildsOf(spec?.v)[1] };
}
function fastChain(path, zn, roadOf, B, t0) {
  const m = path.length, run = FAST_BUILD.run;
  const yOf = (p) => (p.a ? p.a.y : (p.b ? p.b.y : 0)), yTo = (p) => (p.b ? p.b.y : p.by ?? (p.a ? p.a.y : 0));
  const E = new Float64Array(m + 1).fill(Infinity);
  E[0] = t0;
  for (let k = 0; k < m; k++) {
    if (E[k] === Infinity) continue;
    for (let j = k; j < m; j++) {
      const pk = path[k], pj = path[j];
      if (j > k && (roadOf(pj) !== roadOf(pk) || (pj.b ? pj.b.z - pj.b.d / 2 : pj.edge) - zn[k] > EG_FAST_LEAP_M)) break;
      const leap = j === k ? pk : { a: pk.a, b: pj.b, edge: pk.edge, to: pj.edge, ay: yOf(pk), by: yTo(pj) };
      let w = 0;
      while (w < EG_SOLVE_HORIZON_S && !jumpLands(leap, E[k] + w, B)) w += EG_SOLVE_STEP_S;
      if (w >= EG_SOLVE_HORIZON_S) continue;
      const at = E[k] + w + (zn[j + 1] - zn[k]) / run;
      if (at < E[j + 1]) E[j + 1] = at;
    }
  }
  return E[m];
}
/**
 * @param {any} spec
 * @param {number} [road]
 * @param {number} [t0]
 * @param {any} [P]
 */
export function egFastCrossAt(spec, road = 0, t0 = 0, P = null) {
  if (egRouted(spec)) return routeFastAt(solvedLegs(spec, road), t0, buildsOf(spec.v ?? spec.law)[1]);
  const { path, zn, roadOf, len, across, B } = P ?? fastPath(spec, road), m = path.length, run = FAST_BUILD.run;
  if (!m) return len / run + across;
  const Em = fastChain(path, zn, roadOf, B, t0);
  return Em === Infinity ? Infinity : Em - t0 + Math.max(0, len - (zn[m] - zn[0])) / run + across;
}
/**
 * @param {any} spec
 * @param {number} [road]
 */
export function egFastCross(spec, road = 0) {
  let kept = _fastCross.get(spec);
  if (!kept) { kept = new Map(); _fastCross.set(spec, kept); }
  if (kept.has(road)) return kept.get(road);
  if (egRouted(spec)) {
    const legs = solvedLegs(spec, road), B = buildsOf(spec.v ?? spec.law)[1];
    let floor = 0, best = Infinity;
    for (const L of legs) floor += L.fast;
    for (let q = 0; q < CROSS_SAMPLES && best > floor + 1e-9; q++) best = Math.min(best, routeFastAt(legs, (q * EG_SOLVE_HORIZON_S) / CROSS_SAMPLES, B));
    if (best === Infinity) best = floor;
    kept.set(road, best);
    return best;
  }
  const P = fastPath(spec, road), floor = P.len / FAST_BUILD.run + P.across;
  let best = Infinity;
  for (let q = 0; q < CROSS_SAMPLES && best > floor + 1e-9; q++) best = Math.min(best, egFastCrossAt(spec, road, (q * EG_SOLVE_HORIZON_S) / CROSS_SAMPLES, P));
  if (best === Infinity) best = floor;
  kept.set(road, best);
  return best;
}
export const egCrossMin = (spec, road = 0) => Math.round(egFastCross(spec, road) * (1 - EG_CROSS_SLACK) * 1000);

const ROUTE_SPAN = Object.freeze({ run: EG_SPAN_RUN_MPS, climb: EG_CLIMB_MPS, start: EG_CLIMB_START_S, rest: true, down: 1, g: EG_JUMP_G, mantle: (H) => egMantleS(Math.min(H, EG_CLIMB_HANG_M), 0) });
const ROUTE_FAST = Object.freeze({ run: EG_FAST_RUN_MPS, climb: EG_FAST_RUN_MPS * EG_FAST_CLIMB_X, start: 0, rest: false, down: EG_STAIR_DOWN_X, g: EG_JUMP_G, mantle: () => egMantleS(0, 100) });
const launchZ = (p) => (p.a ? p.a.z + p.a.d / 2 : p.edge);
const roadOfPair = (p) => (p.b ?? p.a)?.road ?? 0;
/** @type {WeakMap<object, any[]>} */
const _solved = new WeakMap();
function solvedLegs(spec, road) {
  let kept = _solved.get(spec);
  if (!kept) { kept = [null, null]; _solved.set(spec, kept); }
  const r = road === 1 ? 1 : 0;
  kept[r] ??= egRouteLegs(spec, r).map((g) => {
    const pairs = g.kind === 'span' && g.steps.length ? egSpanPairs({ steps: g.steps }) : [], last = pairs[pairs.length - 1];
    const zn = last ? [...pairs.map(launchZ), last.b ? last.b.z + last.b.d / 2 : last.edge] : [];
    const hd = g.steps[0]?.hd ?? 0, z0 = hd ? egAlongOf(hd, g.from[0], g.from[2])[1] : g.z0;
    return { g, pairs, zn, z0, span: egLegSeconds(g, ROUTE_SPAN), fast: egLegSeconds(g, ROUTE_FAST), owed: egLegGripOwed(g) };
  });
  return kept[r];
}
function spanLegAt(L, t, B) {
  let waited = 0;
  for (const p of L.pairs) {
    const at = t + (launchZ(p) - L.z0) / EG_SPAN_RUN_MPS + waited;
    let w = 0;
    while (w < EG_SOLVE_HORIZON_S && !jumpLands(p, at + w, B)) w += EG_SOLVE_STEP_S;
    waited += w;
  }
  return L.span + waited;
}
function routeCrossAt(legs, t0, B) {
  let t = t0, owed = 0, since = t0;
  for (const L of legs) {
    if (L.g.kind === 'climb' && owed - (t - since) > 0) t += owed - (t - since);
    t += L.pairs.length ? spanLegAt(L, t, B) : L.span;
    if (L.g.kind === 'climb') { owed = L.owed; since = t; }
  }
  return t - t0;
}
function fastLegAt(L, t, B) {
  if (!L.pairs.length) return L.fast;
  const run = EG_FAST_RUN_MPS, m = L.pairs.length, E = fastChain(L.pairs, L.zn, roadOfPair, B, t + Math.max(0, L.zn[0] - L.z0) / run);
  return E === Infinity ? Infinity : E - t + Math.max(0, L.g.len - (L.zn[m] - L.z0)) / run;
}
function routeFastAt(legs, t0, B) {
  let t = t0;
  for (const L of legs) {
    const s = fastLegAt(L, t, B);
    if (s === Infinity) return Infinity;
    t += s;
  }
  return t - t0;
}
/**
 * @param {any} spec
 * @param {number} [road]
 */
export function egRouteCross(spec, road = 0) {
  if (!egRouted(spec)) return egRoadCross(spec, road);
  const legs = solvedLegs(spec, road), [B] = buildsOf(spec.v ?? spec.law), times = [];
  let n = 0;
  for (const L of legs) n += L.pairs.length;
  for (let k = 0; k < CROSS_SAMPLES; k++) times.push(routeCrossAt(legs, (k * EG_SOLVE_HORIZON_S) / CROSS_SAMPLES, B));
  times.sort((a, b) => a - b);
  return { fast: times[0], median: times[CROSS_SAMPLES >> 1], n };
}
export const egRouteCrossAt = (/** @type {any} */ spec, road = 0, t0 = 0) => routeCrossAt(solvedLegs(spec, road), t0, buildsOf(spec.v ?? spec.law)[0]);
export const egRouteSolved = (/** @type {any} */ spec, road = 0) => solvedLegs(spec, road);

/**
 * @param {any} spec
 * @param {boolean} [median]
 */
export function egSpanProof(spec, median = true) {
  const why = [], [B] = buildsOf(spec.v), law8 = (spec.v ?? 0) >= EG_SOLVE_LAW, law10 = (spec.v ?? 0) >= EG_SOLVE_FLIGHT_LAW;
  for (const s of spec.steps ?? []) {
    if (s.kind === 'vent' && Math.min(s.w, s.d) < EG_VENT_MIN_W) why.push(`${s.i}: a Vent's platform under ${EG_VENT_MIN_W} m`);
    if (s.kind === 'drop' && s.d < EG_DROP_LAND_MIN) why.push(`${s.i}: a Drop's landing under ${EG_DROP_LAND_MIN} m`);
    if (EG_CRUMBLE_KINDS.includes(s.kind) && s.d / EG_SPAN_RUN_MPS + EG_CRUMBLE_SLACK_S > EG_CRUMBLE_DELAY_S) why.push(`${s.i}: a Crumble too deep to cross before it falls`);
    if (s.kind === 'rail' || s.kind === 'drum') {
      const next = (spec.steps ?? [])[s.i + 1];
      const meets = next && (next.road ?? 0) === (s.road ?? 0) && Math.abs(next.z - next.d / 2 - (next.gap ?? 0) - (s.z + s.d / 2)) < 1e-6;
      const after = meets ? next.gap ?? 0 : Infinity;
      const moving = law10 && meets && (next.kind === 'rail' || next.kind === 'drum');
      const closes = `${s.i}: a Rail's travel closes on what stands beside it`;
      if (s.amp > Math.min(s.gap ?? 0, moving ? Infinity : after) - EG_RAIL_CLEAR) why.push(closes);
      if (moving && railsMeet(s, next, B)) why.push(`${closes} - travelling`);
    }
    if (s.kind === 'slag') {
      const next = (spec.steps ?? [])[s.i + 1];
      const meets = !!next && (next.road ?? 0) === (s.road ?? 0) && Math.abs(next.z - next.d / 2 - (next.gap ?? 0) - (s.z + s.d / 2)) < 1e-6;
      if (meets && !EG_SLAG_AFTER.includes(next.kind)) why.push(`${s.i}: a slag crust left onto a ${next.kind}`);
    }
  }
  for (const pair of egSpanPairs(spec)) {
    const w = egPairWindows(pair, B), at = pair.b ? pair.b.i : `${pair.a?.i}>ground`;
    const k = law8 && (EG_SET_KITS.includes(pair.a?.kit) || EG_SET_KITS.includes(pair.b?.kit)) ? EG_SET_MARGIN : 1;
    if (w.worst12 < EG_WINDOW_MIN * k) why.push(`${at}: a window of ${w.worst12.toFixed(2)} s in some 12 s${k > 1 ? ', under a set piece\'s margin' : ''}`);
    else if (w.wait > EG_WAIT_MAX / k) why.push(`${at}: a wait of ${w.wait.toFixed(2)} s${k > 1 ? ', past a set piece\'s margin' : ''}`);
    if (pair.b?.kind === 'pend' && w.clearRun < EG_PEND_CLEAR_MIN) why.push(`${at}: a Pendulum's gap clear only ${w.clearRun.toFixed(2)} s`);
    if (EG_CRUMBLE_KINDS.includes(pair.a?.kind) && w.wait > EG_CRUMBLE_DELAY_S - EG_CRUMBLE_SLACK_S) why.push(`${at}: a wait on a Crumble`);
    if (pair.a?.kind === 'sink' && w.wait > EG_SINK_WAIT_MAX / k) why.push(`${at}: a wait of ${w.wait.toFixed(2)} s on a sinking flight`);
  }
  if (law8) {
    if (spec.tube && EG_SPAN_RUN_MPS < EG_SET_MARGIN * spec.tube.mps) why.push(`the Collapsing Tube falls at ${spec.tube.mps} m/s, past the span build's run over its margin`);
    for (const f of spec.frags ?? []) if (f.play === 'forgeline' && !egForgeLineClear(spec, f, B)) why.push(`the Forge Line at ${f.z0} m: no crossing clear of its hammers from some start`);
  }
  const routed = egRouted(spec), roads = routed ? egRouteRoads(spec) : [0, 1];
  if (routed) for (const road of roads) for (const g of egRouteLegs(spec, road)) { const w = egLegRefusal(g); if (w) why.push(`road ${road}, link ${g.i}: ${w}`); }
  if (!why.length && median) for (const road of roads) {
    const c = routed ? egRouteCross(spec, road) : egRoadCross(spec, road);
    if (c.n && c.fast > 0 && c.median > EG_MEDIAN_X * c.fast) why.push(`road ${road}: a median crossing of ${c.median.toFixed(1)} s past ${EG_MEDIAN_X} x its fastest ${c.fast.toFixed(1)} s`);
  }
  if (!why.length) for (const f of spec.frags ?? []) {
    if (f.cls !== 'shaft') continue;
    const c = egRoadCross({ v: spec.v, steps: (spec.steps ?? []).filter((s) => (s.road ?? 0) === (f.road ?? 0) && s.z > f.z0 && s.z < f.z1 && (!routed || Math.abs(s.x - f.x) <= EG_ROUTE_COURSE_SIDE_M)) }, f.road ?? 0);
    if (c.n && c.median > EG_SHAFT_MAX_S) why.push(`a shaft crossed in ${c.median.toFixed(1)} s, past ${EG_SHAFT_MAX_S} s`);
  }
  return { ok: why.length === 0, why };
}
function railsMeet(a, b, B) {
  const n = Math.round(EG_SOLVE_HORIZON_S / EG_SOLVE_STEP_S), pa = { dx: 0, dz: 0, solid: true }, pb = { dx: 0, dz: 0, solid: true };
  for (let k = 0; k < n; k++) {
    const t = k * EG_SOLVE_STEP_S;
    B.at(a, t, pa); B.at(b, t, pb);
    if (b.z + pb.dz - b.d / 2 - (a.z + pa.dz + a.d / 2) < EG_RAIL_CLEAR - 1e-9) return true;
  }
  return false;
}
const hammerLive = (hz, ms) => { const u = (((ms + Math.round((hz.phase ?? 0) * 1000)) % EG_HAMMER_LINE.period) + EG_HAMMER_LINE.period) % EG_HAMMER_LINE.period; return u >= EG_HAMMER_LINE.period - EG_HAMMER_LINE.live; };
/**
 * @param {any} spec
 * @param {any} f
 * @param {any} [B]
 */
export function egForgeLineClear(spec, f, B = LAW_SPAN_BUILD) {
  const rails = (spec.steps ?? []).filter((s) => s.kit === 'forgeline' && s.z >= f.z0 && s.z <= f.z1 && (s.road ?? 0) === (f.road ?? 0));
  if (!rails.length) return true;
  const ham = rails.map((s) => (spec.hazards ?? []).find((h) => h.kind === 'hammerline' && Math.abs(h.z - s.z) < 0.01) ?? null);
  const pairs = egSpanPairs(spec).filter((p) => rails.includes(p.b) || rails.includes(p.a));
  if (pairs.length !== rails.length + 1) return false;
  const dtMs = Math.round(EG_SOLVE_STEP_S * 1000), N = 2 * Math.round(EG_SOLVE_HORIZON_S / EG_SOLVE_STEP_S);
  const launch = pairs.map((p) => { const ok = new Uint8Array(N); for (let i = 0; i < N; i++) ok[i] = jumpLands(p, (i * dtMs) / 1000, B) ? 1 : 0; return ok; });
  const flight = pairs.map((p) => { const ay = (p.a ? p.a.y : p.b ? p.b.y : 0), by = (p.b ? p.b.y : p.by ?? (p.a ? p.a.y : 0)); return Math.ceil((B.reach(by - ay).air * 1000) / dtMs); });
  const clear = (k, i) => !ham[k - 1] || !hammerLive(ham[k - 1], i * dtMs);
  for (let q = 0; q < CROSS_SAMPLES; q++) {
    const s0 = Math.round((q * EG_SOLVE_HORIZON_S) / CROSS_SAMPLES / EG_SOLVE_STEP_S);
    const on = Array.from({ length: rails.length + 1 }, () => new Uint8Array(N));
    on[0][s0] = 1;
    let across = false;
    for (let i = s0; i < N && !across; i++) for (let k = 0; k <= rails.length && !across; k++) {
      if (!on[k][i] || !clear(k, i)) continue;
      if (i + 1 < N) on[k][i + 1] = 1;
      if (!launch[k][i]) continue;
      const j = i + flight[k];
      if (k === rails.length) across = true;
      else if (j < N) on[k + 1][j] = 1;
    }
    if (!across) return false;
  }
  return true;
}

export const EG_SB_MS = 6000;
export const EG_SB_AHEAD_M = 6;
export const EG_SB_BEHIND_M = 1.5;
export const EG_SB_SIDE_M = 4;
export const EG_SB_LAP_M = 0.3;
export const EG_SB_W_MIN = 1.6;
export const EG_SB_W_MAX = 3;
export const EG_SB_RISE_CM = EG_STEP_DOWN_CM;
function floorAt(spec, x, z) {
  let y = null;
  const take = (v) => { if (y == null || v > y) y = v; };
  for (const d of spec?.discs ?? []) { const dx = x - d.x, dz = z - d.z; if (dx * dx + dz * dz <= d.r * d.r) take(d.y ?? 0); }
  for (const b of spec?.bands ?? []) if (z >= b.z0 && z <= b.z1 && Math.abs(x - b.x) <= b.halfW) take(b.y ?? 0);
  for (const l of spec?.lanes ?? []) {
    const dx = l.bx - l.ax, dz = l.bz - l.az, L2 = dx * dx + dz * dz, u = L2 > 0 ? Math.max(0, Math.min(1, ((x - l.ax) * dx + (z - l.az) * dz) / L2)) : 0;
    const ex = x - (l.ax + dx * u), ez = z - (l.az + dz * u);
    if (ex * ex + ez * ez <= l.hw * l.hw) take(l.y ?? 0);
  }
  return y;
}
/**
 * @param {any} spec
 * @param {number} g
 * @param {any[]|null} [P]
 */
export function egBridgeOf(spec, g, P = null) {
  if (!Number.isInteger(g) || g < 0) return null;
  const p = (P ?? egSpanPairs(spec ?? {}))[g];
  if (!p) return null;
  const a = p.a, b = p.b, on = b ?? a;
  if ((on.road ?? 0) === 2 || on.hd) return null;
  const za = a ? a.z + a.d / 2 : p.edge, zb = b ? b.z - b.d / 2 : p.edge;
  if (!(zb - za > 0.05)) return null;
  const y0 = a ? a.y : floorAt(spec, b.x, za - EG_SB_LAP_M) ?? b.y, y1 = b ? b.y : floorAt(spec, a.x, zb + EG_SB_LAP_M) ?? a.y;
  if (Math.abs(y1 - y0) * 100 > EG_SB_RISE_CM + 1e-6) return null;
  return { g, road: on.road ?? 0, x: on.x, w: Math.max(EG_SB_W_MIN, Math.min(EG_SB_W_MAX, on.w)), z0: za - EG_SB_LAP_M, z1: zb + EG_SB_LAP_M, y0, y1 };
}
export function egBridgeY(br, z) {
  const L = br.z1 - br.z0, u = L > 0 ? Math.max(0, Math.min(1, (z - br.z0) / L)) : 0;
  return br.y0 + (br.y1 - br.y0) * u;
}
/**
 * @param {any} spec
 * @param {number} x
 * @param {number} z
 */
export function egBridgeAhead(spec, x, z) {
  const P = egSpanPairs(spec ?? {});
  let best = -1, bz = Infinity;
  for (let g = 0; g < P.length; g++) {
    const br = egBridgeOf(spec, g, P);
    if (!br || Math.abs(x - br.x) > EG_SB_SIDE_M) continue;
    const near = br.z0 + EG_SB_LAP_M, far = br.z1 - EG_SB_LAP_M;
    if (far <= z + EG_BODY_R || near < z - EG_SB_BEHIND_M || near > z + EG_SB_AHEAD_M) continue;
    if (near < bz) { bz = near; best = g; }
  }
  return best;
}
export function egOnBridge(br, x, y, z, up, down, pad = EG_BODY_R) {
  if (!br || Math.abs(x - br.x) > br.w / 2 + pad || z < br.z0 - pad || z > br.z1 + pad) return false;
  const top = egBridgeY(br, z);
  return y <= top + up && y >= top - down;
}
