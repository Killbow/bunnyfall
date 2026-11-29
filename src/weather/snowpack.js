// @ts-check
// Snowpack: snow water equivalent (mm) at every place and height, integrated over the weather map history in
// the air of airTemperature.js. Pure in (place, height, minute), so every client sees the same snow.
// Each step of SNOWPACK.stepMinutes: SWE = min(capMm, max(0, SWE + snow - melt)). Steps sit on one event-clock
// grid, so a place has the same history for any asker.
import { airParamsAt, airGround, airFallInto, seasonAir, spellAt, snowShareOf, dayOfSky, LAPSE_C_PER_M, FALL, COLDEST_DAY, RAIN_ALL_C, WARMEST_HOUR } from './airTemperature.js';
import { systemsSpanWalk, systemsAmong, fallAmong } from './weatherMap.js';
import { skyMinuteOfEvent, eventMinuteOfSky } from './skyCalendar.js';
import { TERRAIN_SIZE } from '../world/terrainSampler.js';
import { MAX_MAP_PIXEL_Y } from '../formats/mapsFile.js';

// stepMinutes is also the step of the year-before spin, so a year starts from the pack the last one ended with.
export const SNOWPACK = Object.freeze({
  stepMinutes: 180,
  levels: Object.freeze({ from: -600, step: 200, count: 23 }),
  rate: Object.freeze({ rain: 1.3, thunder: 3.3, snow: 0.8 }),
  melt: 4 / 24,
  rainMelt: 4.19 / 334,
  fullMm: 10,
  capMm: 2000,
});
const MINUTES_PER_YEAR = 360 * 1440;
export const MIDSUMMER_MINUTE = ((COLDEST_DAY + 180) % 360) * 1440;
export const levelAltitude = (k) => SNOWPACK.levels.from + k * SNOWPACK.levels.step;
export const levelIndexAbove = (h) => Math.min(SNOWPACK.levels.count - 1, Math.max(0, Math.ceil((h - SNOWPACK.levels.from) / SNOWPACK.levels.step)) + 1);
export const levelAbove = (h) => levelAltitude(levelIndexAbove(h));

export function coverOf(swe) {
  const t = Math.max(0, Math.min(1, swe / SNOWPACK.fullMm));
  return t * t * (3 - 2 * t);
}
export function sweOfCover(c) {
  const t = 0.5 - Math.sin(Math.asin(1 - 2 * c) / 3);
  return t * SNOWPACK.fullMm;
}
const SWE_10 = sweOfCover(0.1), SWE_50 = sweOfCover(0.5), SWE_90 = sweOfCover(0.9);
// SWE never decreases with height, so a pack reduces to snowline heights (10, 50, 90 % cover).
export function snowlineOf(swe, out = [0, 0, 0], n = swe.length) {
  const { from, step, count } = SNOWPACK.levels;
  const m = Math.min(n, count);
  const cross = (target) => {
    if (swe[0] >= target) return from - step;
    for (let k = 1; k < m; k++) {
      if (swe[k] >= target) {
        const a = swe[k - 1], b = swe[k];
        return from + step * (k - 1 + (target - a) / (b - a));
      }
    }
    return from + step * m;
  };
  out[0] = cross(SWE_10); out[1] = cross(SWE_50); out[2] = cross(SWE_90);
  return out;
}
export function coverAtHeight(line, h) {
  const [h10, h50, h90] = line;
  const lo = Math.max(1, h50 - h10), hi = Math.max(1, h90 - h50);
  if (h <= h10) return Math.max(0, 0.1 + 0.1 * (h - h10) / (0.25 * lo));
  if (h <= h50) return 0.1 + 0.4 * (h - h10) / lo;
  if (h <= h90) return 0.5 + 0.4 * (h - h50) / hi;
  return Math.min(1, 0.9 + 0.1 * (h - h90) / (0.25 * hi));
}

export function fallRateOf(fall) {
  if (!fall) return 0;
  const r = SNOWPACK.rate, k = (v) => Math.max(0, Math.min(1, v || 0));
  return Math.max(r.rain * k(fall.rain), r.thunder * k(fall.thunder), r.snow * k(fall.snow));
}

export function positiveCosIntegral(A, D, a, b) {
  if (!(b > a)) return 0;
  if (!(D > 0)) return A > 0 ? A * (b - a) : 0;
  if (A >= D) return A * (b - a) + D * (Math.sin(b) - Math.sin(a));
  if (A <= -D) return 0;
  const al = Math.acos(-A / D), P = 2 * Math.PI;
  let sum = 0;
  for (let k = Math.ceil((a - al) / P); k * P - al < b; k++) {
    const lo = Math.max(a, k * P - al), hi = Math.min(b, k * P + al);
    if (hi > lo) sum += A * (hi - lo) + D * (Math.sin(hi) - Math.sin(lo));
  }
  return sum;
}
export function cosMinOver(a, b) {
  const P = 2 * Math.PI;
  return Math.ceil((a - Math.PI) / P) * P + Math.PI <= b ? -1 : Math.min(Math.cos(a), Math.cos(b));
}

export function stepAir(p, x, z, t0, t1, fall, out = { base: 0, day: 0, th0: 0, th1: 0 }) {
  const tm = (t0 + t1) / 2;
  const day = dayOfSky(skyMinuteOfEvent(tm));
  const f = airFallInto(fall, _fallAir);
  out.base = seasonAir(p, day) + p.spell * spellAt(x, z, tm) - f.chill;
  out.day = p.day * (1 - (1 - FALL.dayUnderCloud) * f.cover);
  const s0 = skyMinuteOfEvent(t0), s1 = skyMinuteOfEvent(t1);
  out.th0 = 2 * Math.PI * (s0 / 1440 - WARMEST_HOUR / 24);
  out.th1 = out.th0 + 2 * Math.PI * Math.max(0, s1 - s0) / 1440;
  return out;
}

const _fallAir = { wet: 0, snow: 0, cover: 0, chill: 0 };
const GL_X = [-0.8611363115940526, -0.3399810435848563, 0.3399810435848563, 0.8611363115940526];
const GL_W = [0.3478548451374538, 0.6521451548625461, 0.6521451548625461, 0.3478548451374538];
const _cos = new Float64Array(256), _w = new Float64Array(256);
export function stepPack(swe, air, rate, hours, n = swe.length) {
  const { from, step } = SNOWPACK.levels, cap = SNOWPACK.capMm;
  const span = air.th1 - air.th0;
  let q = 0;
  if (rate > 0) {
    const m = Math.max(1, Math.min(64, Math.ceil(span / (Math.PI / 2))));
    for (let i = 0; i < m; i++) {
      const a = air.th0 + (span * i) / m, h = span / m / 2;
      for (let g = 0; g < 4; g++) { _cos[q] = air.day * Math.cos(a + h + h * GL_X[g]); _w[q] = GL_W[g] / (2 * m); q++; }
    }
  }
  const fallMm = rate * hours;
  let any = false;
  for (let k = 0; k < n; k++) {
    const A = air.base - LAPSE_C_PER_M * (from + k * step);
    let white = 0, heat = 0;
    for (let i = 0; i < q; i++) {
      const T = A + _cos[i], s = snowShareOf(T);
      white += _w[i] * s;
      if (T > 0) heat += _w[i] * (1 - s) * T;
    }
    const degreeHours = span > 0 ? positiveCosIntegral(A, air.day, air.th0, air.th1) * hours / span : Math.max(0, A + air.day * Math.cos(air.th0)) * hours;
    const next = swe[k] + fallMm * white - (SNOWPACK.melt * degreeHours + SNOWPACK.rainMelt * fallMm * heat);
    swe[k] = next > 0 ? (next < cap ? next : cap) : 0;
    if (swe[k] > 0) any = true;
  }
  return any;
}
export function stepAirFloor(p, x, z, t0, t1) {
  const tm = (t0 + t1) / 2;
  const day = dayOfSky(skyMinuteOfEvent(tm));
  const s0 = skyMinuteOfEvent(t0), s1 = skyMinuteOfEvent(t1);
  const th0 = 2 * Math.PI * (s0 / 1440 - WARMEST_HOUR / 24), th1 = th0 + 2 * Math.PI * Math.max(0, s1 - s0) / 1440;
  const c = cosMinOver(th0, th1);
  return seasonAir(p, day) + p.spell * spellAt(x, z, tm) - (FALL.chill + FALL.snowCold) + p.day * c * (c < 0 ? 1 : FALL.dayUnderCloud);
}

export function yearOriginOf(t) {
  const sky = skyMinuteOfEvent(t);
  const since = (((sky - MIDSUMMER_MINUTE) % MINUTES_PER_YEAR) + MINUTES_PER_YEAR) % MINUTES_PER_YEAR;
  // The sky midsummer is a whole minute, so round away the float error. Otherwise askers a minute apart could
  // get year origins a step apart, reset each other's lattice points, and stall builds that wait on snow.
  const midsummer = eventMinuteOfSky(Math.round(sky - since));
  return Math.floor(midsummer / SNOWPACK.stepMinutes) * SNOWPACK.stepMinutes;
}

export const cornerField = (cx, cy) => [cx * TERRAIN_SIZE, (MAX_MAP_PIXEL_Y - cy) * TERRAIN_SIZE];

export class SnowpackLattice {
  /** @param {{ climateAt: (px: number, py: number) => number, spacing?: number }} o */
  constructor({ climateAt, spacing = 2 }) {
    this.climateAt = climateAt;
    this.spacing = spacing;
    this._births = (px, py) => climateAt(px, py);
    this._caughtUp = 0;
    /** @type {Map<number, any>} */
    this.points = new Map();
    /** @type {Map<number, Array<{ x: number, z: number, range: number, systems: any[] }>>} */
    this._systems = new Map();
    this._job = null;
    this._span = null;
    this.stepsRun = 0;
    this.stepsSkipped = 0;
    this.spinsRun = 0;
    this._partial = null;
    this._due = [];
    /** @type {Map<number, any>} */
    this._seeds = new Map();
  }
  /** @param {Iterable<any>} records */
  seed(records) {
    for (const r of records ?? []) if (r && Number.isFinite(r.key)) this._seeds.set(r.key, r);
  }
  /** @param {Iterable<any>} pts */
  records(pts) {
    const out = [];
    for (const pt of pts) {
      if (pt.spin) continue;
      out.push({ key: latticeKey(pt.i, pt.j), origin: pt.origin, step: pt.step, n: pt.n, ceil: pt.ceil, p: { ...pt.p }, swe: Float32Array.from(pt.swe), prev: Float32Array.from(pt.prev), empty: pt.empty });
    }
    return out;
  }
  indexOf(px, py) { return [Math.round((px + 0.5) / this.spacing), Math.round((py + 0.5) / this.spacing)]; }
  point(i, j, t) {
    const key = latticeKey(i, j), S = SNOWPACK.stepMinutes;
    let pt = this.points.get(key);
    const origin = yearOriginOf(t);
    if (pt && pt.origin === origin && !(t < pt.step - S)) return pt;
    const [x, z] = cornerField(i * this.spacing, j * this.spacing);
    const p = pt?.p ?? Object.freeze({ ...airParamsAt(x, z) });
    const ceil = pt?.ceil ?? this.topOf(i, j);
    const top = levelIndexAbove(ceil), n = top + 1;
    pt = { i, j, x, z, p, ceil, top, n, swe: new Float32Array(n), prev: new Float32Array(n), step: origin, origin, empty: true, spin: null };
    const seed = this._seeds.get(key);
    if (seed && seed.origin === origin && seed.n === n && seed.ceil === ceil && !(t < seed.step - S) && sameAir(seed.p, p) && seed.swe?.length === n && seed.prev?.length === n) {
      pt.swe.set(seed.swe); pt.prev.set(seed.prev); pt.step = seed.step; pt.empty = !!seed.empty;
    } else {
      const before = yearOriginOf(origin - 1);
      if (!this.meltsOut(pt, before, origin)) pt.spin = { step: before, swe: new Float32Array(n), empty: true };
    }
    this.points.set(key, pt);
    return pt;
  }
  meltsOut(pt, before, origin) {
    const steps = this.spinSteps(before, origin), need = SNOWPACK.capMm / SNOWPACK.melt;
    const alt = levelAltitude(pt.n - 1);
    let sum = 0;
    for (let s = steps.length - 1; s > 0; s--) {
      const T = stepAirFloor(pt.p, pt.x, pt.z, steps[s - 1], steps[s]) - LAPSE_C_PER_M * alt;
      if (!(T >= RAIN_ALL_C)) return false;
      sum += T * (steps[s] - steps[s - 1]) / 60;
      if (sum >= need) return true;
    }
    return false;
  }
  spinSteps(before, origin) {
    if (this._spinSteps?.origin === origin) return this._spinSteps.steps;
    const steps = [];
    for (let s = before; s < origin; s += SNOWPACK.stepMinutes) steps.push(s);
    steps.push(origin);
    this._spinSteps = { origin, steps };
    return steps;
  }
  topOf(i, j) {
    const g = airGround(), s = this.spacing, cx = i * s, cy = j * s;
    if (!g?.topAt) return levelAltitude(SNOWPACK.levels.count - 1);
    let top = -Infinity;
    for (let py = cy - s - 1; py <= cy + s; py++) for (let px = cx - s - 1; px <= cx + s; px++) top = Math.max(top, g.topAt(px, py));
    return top;
  }
  systemsFor(t, pts, deadline = Infinity, now = () => performance.now()) {
    let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
    for (const pt of pts) { x0 = Math.min(x0, pt.x); x1 = Math.max(x1, pt.x); z0 = Math.min(z0, pt.z); z1 = Math.max(z1, pt.z); }
    const covers = (d) => pts.every((pt) => Math.hypot(pt.x - d.x, pt.z - d.z) <= d.range);
    const held = this._systems.get(t);
    if (held) for (const d of held) if (covers(d)) return d.systems;
    const span = this._span;
    if (span && span.t0 <= t && t <= span.t1 && covers(span)) return this._hold(t, span, systemsAmong(span.value, t));
    let job = this._job;
    if (!job || !(job.t0 <= t && t <= job.t1) || !covers(job)) {
      const x = (x0 + x1) / 2, z = (z0 + z1) / 2, range = Math.hypot(x1 - x0, z1 - z0) / 2 + REACH_PAD;
      const t1 = t + (SPAN_STEPS - 1) * SNOWPACK.stepMinutes;
      job = this._job = { t0: t, t1, x, z, range, walk: systemsSpanWalk(x, z, t, t1, this._births, range, WET_TYPES) };
    }
    for (;;) {
      const r = job.walk.next();
      if (r.done) {
        this._job = null;
        this._span = { t0: job.t0, t1: job.t1, x: job.x, z: job.z, range: job.range, value: r.value };
        return this._hold(t, this._span, systemsAmong(r.value, t));
      }
      if (now() > deadline) return null;
    }
  }
  _hold(t, disc, systems) {
    const list = this._systems.get(t) ?? [];
    list.push({ x: disc.x, z: disc.z, range: disc.range, systems });
    if (list.length > DISCS_A_STEP) list.shift();
    this._systems.delete(t); this._systems.set(t, list);
    if (this._systems.size > HELD_STEPS) this._systems.delete(this._systems.keys().next().value);
    return systems;
  }
  advance(pts, t, budgetMs = Infinity, now = () => performance.now()) {
    const S = SNOWPACK.stepMinutes, target = Math.ceil(t / S) * S;
    const deadline = now() + budgetMs;
    for (;;) {
      let spin = Infinity;
      for (const pt of pts) if (pt.spin && pt.spin.step < pt.origin && pt.spin.step < spin) spin = pt.spin.step;
      if (spin < Infinity) {
        const due = this._due;
        due.length = 0;
        for (const pt of pts) if (pt.spin && pt.spin.step === spin) due.push(pt);
        if (!this._step(due, spin, Math.min(due[0].origin, spin + S), deadline, now, true)) return false;
        this._caughtUp++;
        if (now() > deadline) return false;
        continue;
      }
      for (const pt of pts) {
        if (!pt.spin) continue;
        pt.swe.set(pt.spin.swe); pt.prev.set(pt.spin.swe); pt.empty = pt.spin.empty; pt.spin = null;
      }
      let lo = Infinity;
      for (const pt of pts) if (pt.step < target && pt.step < lo) lo = pt.step;
      if (lo === Infinity) {
        if (this._caughtUp > DROP_AFTER_STEPS && !this._job) { this._births = (px, py) => this.climateAt(px, py); this._span = null; }
        this._caughtUp = 0;
        return true;
      }
      const due = this._due;
      due.length = 0;
      for (const pt of pts) if (pt.step === lo) due.push(pt);
      if (!this._step(due, lo, lo + S, deadline, now, false)) return false;
      this._caughtUp++;
      if (now() > deadline) return false;
    }
  }
  _step(due, t0, t1, deadline, now, spin) {
    // A step the deadline cut part-way is not judged quiet again: its remaining points are stepped, so the
    // pack is the same on every client whatever its speed.
    let quiet = this._partial === null || this._partial !== `${spin ? 's' : 'm'}${t0}`;
    if (quiet) {
      for (const pt of due) {
        if (!(spin ? pt.spin : pt).empty) { quiet = false; break; }
        if (!(stepAirFloor(pt.p, pt.x, pt.z, t0, t1) - LAPSE_C_PER_M * levelAltitude(pt.top) >= RAIN_ALL_C)) { quiet = false; break; }
      }
    }
    if (quiet) {
      for (const pt of due) (spin ? pt.spin : pt).step = t1;
      this._partial = null;
      this.stepsSkipped++;
      return true;
    }
    const systems = this.systemsFor(t1, due, deadline, now);
    if (systems === null) return false;
    const hours = (t1 - t0) / 60;
    for (let k = 0; k < due.length; k++) {
      if (k > 0 && now() >= deadline) { this._partial = `${spin ? 's' : 'm'}${t0}`; return false; }
      const pt = due[k];
      const fall = systems.length ? fallAmong(systems, pt.x, pt.z, _fall) : NO_FALL;
      const rate = fallRateOf(fall);
      stepAir(pt.p, pt.x, pt.z, t0, t1, fall, _air);
      const st = spin ? pt.spin : pt;
      if (!spin) pt.prev.set(pt.swe);
      st.empty = !stepPack(st.swe, _air, rate, hours, pt.n);
      st.step = t1;
    }
    this._partial = null;
    if (spin) this.spinsRun++; else this.stepsRun++;
    return true;
  }
  packNow(pt, t, out = new Float32Array(SNOWPACK.levels.count)) {
    const u = Math.max(0, Math.min(1, 1 - (pt.step - t) / SNOWPACK.stepMinutes));
    for (let k = 0; k < pt.n; k++) out[k] = pt.prev[k] + (pt.swe[k] - pt.prev[k]) * u;
    return out;
  }
  reset() { this.points.clear(); this._systems.clear(); this._job = null; this._span = null; }
}
const _air = { base: 0, day: 0, th0: 0, th1: 0 };
function sameAir(a, b) {
  if (!a || typeof a !== 'object') return false;
  const ka = Object.keys(a), kb = Object.keys(b);
  return ka.length === kb.length && kb.every((k) => Object.is(a[k], b[k]));
}
const _fall = { intensity: 0, rain: 0, thunder: 0, snow: 0, cover: 0 };
export const latticeKey = (i, j) => (i + 8192) * 16384 + (j + 8192);
export const WET_TYPES = Object.freeze(['rain', 'snow']);
const NO_FALL = Object.freeze({ intensity: 0, rain: 0, thunder: 0, snow: 0, cover: 0 });
const HELD_STEPS = 2 * 2880;
const DROP_AFTER_STEPS = 16;
const DISCS_A_STEP = 2;
const SPAN_STEPS = 8;
const REACH_PAD = 12000;
