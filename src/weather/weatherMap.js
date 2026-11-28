// @ts-check
// World weather map: weather is systems on the land (storm, rain band, snow squall, sandstorm, fog bank, deck).
// weatherAt(x, z, minutes) is a pure function of place and minute, so every client sees the same sky.
// Births are a Poisson process per type, thinned by climate and season weights fitted to the classic table.
// Positions are field meters; time is absolute classic minutes.

import { CLIMATES, MAX_MAP_PIXEL_X, MAX_MAP_PIXEL_Y } from '../formats/mapsFile.js';
import { SEASONS, seasonValue, dateFromClassicMinutes } from '../world/gameDate.js';
import { skyMinuteOfEvent, skyCalendarOn } from './skyCalendar.js';
import { WEATHER_TABLE, weatherTableFor } from './weatherTable.js';
import { pixelOfField } from './weatherField.js';
import { seededRng, seededFirst, VIOLENCE } from './wind.js';

const WORLD_SEED = 0x57584D50;

export const PRIORITY = Object.freeze(['thunder', 'rain', 'snow', 'sandstorm', 'fog', 'overcast', 'cloudy']);
const RANK = Object.freeze(Object.fromEntries(PRIORITY.map((w, i) => [w, i])));

export const SYSTEM_TYPES = Object.freeze({
  thunder: Object.freeze({
    parent: 'rain', core: [8000, 16000], rings: [], life: [150, 420], grow: 0.25, decay: 0.35,
    diurnal: { [SEASONS.Summer]: [0.7, 16], other: [0.3, 16] },
  }),
  rain: Object.freeze({
    core: [40000, 75000], rings: [['overcast', 1], ['cloudy', 1]], life: [720, 1800], speed: 30, grow: 0.2, decay: 0.3,
    node: [160000, 1440], diurnal: { other: [0, 0] },
  }),
  snow: Object.freeze({
    core: [40000, 75000], rings: [['overcast', 1.2]], life: [720, 1800], speed: 25, grow: 0.2, decay: 0.3,
    node: [160000, 1440], diurnal: { other: [0, 0] },
  }),
  sandstorm: Object.freeze({
    core: [15000, 30000], rings: [['cloudy', 1]], life: [240, 600], speed: 40, grow: 0.2, decay: 0.3,
    node: [80000, 720], diurnal: { other: [0.4, 15] },
  }),
  fog: Object.freeze({
    core: [15000, 35000], rings: [], life: [240, 600], speed: 5, grow: 0.25, decay: 0.3,
    node: [80000, 720], diurnal: { other: [0.8, 4] },
  }),
  overcast: Object.freeze({
    core: [45000, 85000], rings: [['cloudy', 1]], life: [720, 1800], speed: 25, grow: 0.2, decay: 0.25,
    node: [160000, 1440], diurnal: { other: [0, 0] },
  }),
  cloudy: Object.freeze({
    core: [40000, 80000], rings: [], life: [480, 1440], speed: 28, grow: 0.2, decay: 0.25,
    node: [160000, 1440], diurnal: { other: [0.25, 14] },
  }),
});
export const CELL_OF = Object.freeze(Object.fromEntries(PRIORITY.filter((t) => SYSTEM_TYPES[t].parent).map((t) => [SYSTEM_TYPES[t].parent, t])));
// The Cox law below holds only while a front word and its cell word are painted by nothing but the front cores
// and the cells: no ring may carry either.
for (const [front, cell] of Object.entries(CELL_OF)) {
  for (const t of PRIORITY) for (const [word] of SYSTEM_TYPES[t].rings) if (word === front || word === cell) throw new Error(`weatherMap: ${t}'s ring paints ${word}, a front's or a cell's word`);
}
const TYPE_SALT = Object.freeze({ thunder: 1, rain: 2, snow: 3, sandstorm: 4, fog: 5, overcast: 6, cloudy: 7 });

export const SHAPE_AMPS = Object.freeze({
  thunder: [0.25, 0.15, 0.1], rain: [0.45, 0.2, 0.12], snow: [0.45, 0.2, 0.12], sandstorm: [0.35, 0.15, 0.1],
  fog: [0.3, 0.2, 0.15], overcast: [0.4, 0.2, 0.12], cloudy: [0.35, 0.2, 0.15],
});
export const shapeMax = (type) => 1 + SHAPE_AMPS[type].reduce((a, b) => a + b, 0);
function shapeOf(type, u1, u2, u3, u4, u5, u6) {
  const [A2, A3, A4] = SHAPE_AMPS[type];
  const a2 = A2 * u1, p2 = u2 * Math.PI * 2, a3 = A3 * u3, p3 = u4 * Math.PI * 2, a4 = A4 * u5, p4 = u6 * Math.PI * 2;
  const n = 1 / Math.sqrt(1 + (a2 * a2 + a3 * a3 + a4 * a4) / 2);
  return Object.freeze([n, a2 * Math.cos(2 * p2), a2 * Math.sin(2 * p2), a3 * Math.cos(3 * p3), a3 * Math.sin(3 * p3), a4 * Math.cos(4 * p4), a4 * Math.sin(4 * p4)]);
}
export function shapeFactor(shape, dx, dz) {
  const d = Math.hypot(dx, dz);
  if (!shape) return 1;
  if (!(d > 0)) return shape[0];
  const c = dx / d, s = dz / d;
  const c2 = c * c - s * s, s2 = 2 * c * s, c3 = c * (4 * c * c - 3), s3 = s * (3 - 4 * s * s), c4 = 2 * c2 * c2 - 1, s4 = 2 * s2 * c2;
  return shape[0] * (1 + shape[1] * c2 + shape[2] * s2 + shape[3] * c3 + shape[4] * s3 + shape[5] * c4 + shape[6] * s4);
}
export const shapeBound = (shape) => (shape ? shape[0] * (1 + Math.hypot(shape[1], shape[2]) + Math.hypot(shape[3], shape[4]) + Math.hypot(shape[5], shape[6])) : 1);
export const radialOf = (s, x, z) => Math.hypot(x - s.x, z - s.z) / shapeFactor(s.shape, x - s.x, z - s.z);

export const BIRTH_RADIUS = 0.35;

export const SAND_SHARE_OF_CLOUDY = 0.25;

export function envelope(spec, u) {
  if (u <= 0 || u >= 1) return 0;
  if (u < spec.grow) return u / spec.grow;
  if (u > 1 - spec.decay) return (1 - u) / spec.decay;
  return 1;
}
const radiusShare = (e) => BIRTH_RADIUS + (1 - BIRTH_RADIUS) * e;
export function meanAreaShare(spec) {
  const a = BIRTH_RADIUS, b = 1 - BIRTH_RADIUS;
  const ramp = a * a + a * b + (b * b) / 3;
  return (spec.grow + spec.decay) * ramp + (1 - spec.grow - spec.decay);
}
const meanSq = ([lo, hi]) => (lo * lo + lo * hi + hi * hi) / 3;
const mean = ([lo, hi]) => (lo + hi) / 2;
export function coreVolume(type) {
  const spec = SYSTEM_TYPES[type];
  return Math.PI * meanSq(spec.core) * mean(spec.life) * meanAreaShare(spec);
}

export const WET_HOURS = Object.freeze({ rain: 0.5, thunder: 0.5 });
const DRY_WORDS = Object.freeze(['cloudy', 'overcast', 'fog', 'sandstorm']);

export function targetShares(table, season) {
  const row = table?.[season];
  if (!row) return null;
  const t = { thunder: row[6] / 100, rain: row[4] / 100, snow: row[5] / 100, sandstorm: 0, fog: row[3] / 100, overcast: row[2] / 100, cloudy: row[1] / 100 };
  if (table === WEATHER_TABLE.desert) { t.sandstorm = t.cloudy * SAND_SHARE_OF_CLOUDY; t.cloudy -= t.sandstorm; }
  // The falling words give up the hours they no longer fall; the dry words share those hours by their odds.
  let freed = 0;
  for (const [w, k] of Object.entries(WET_HOURS)) { freed += t[w] * (1 - k); t[w] *= k; }
  const dry = row[0] / 100 + DRY_WORDS.reduce((sum, w) => sum + t[w], 0);
  if (dry > 0) for (const w of DRY_WORDS) t[w] *= 1 + freed / dry;
  return t;
}

export function coverMeans(targets) {
  const mu = {};
  let free = 1;
  for (const w of PRIORITY) {
    const ratio = Math.min((targets[w] ?? 0) / free, 0.999);
    mu[w] = ratio > 0 ? -Math.log(1 - ratio) : 0;
    free *= 1 - ratio;
  }
  return mu;
}

const nodeVolume = (type) => SYSTEM_TYPES[type].node[0] * SYSTEM_TYPES[type].node[0] * SYSTEM_TYPES[type].node[1];

const cellMean = (nu, c) => nu * (1 - Math.exp(-c));

function solveFlat(targets) {
  const mu = coverMeans(targets);
  const painters = Object.fromEntries(PRIORITY.map((word) => [word, []]));
  const core = {}, rings = {};
  for (const type of PRIORITY) {
    if (SYSTEM_TYPES[type].parent) continue;
    const painted = painters[type].reduce((sum, p) => sum + p.mu * p.ring[1], 0);
    if (painted > mu[type]) for (const p of painters[type]) p.ring[1] *= mu[type] / painted;
    core[type] = Math.max(0, mu[type] - painted);
    const cell = CELL_OF[type];
    if (cell) {
      // The fronts cover their own word and their cells: nu is the pair covering mean, and c inverts cellMean.
      const nu = core[type] + mu[cell];
      core[type] = nu;
      core[cell] = nu > 0 ? -Math.log(1 - Math.min(mu[cell] / nu, 0.999)) : 0;
      rings[cell] = [];
    }
    rings[type] = SYSTEM_TYPES[type].rings.map(([word, share]) => [word, share]);
    if (core[type] > 0) for (const ring of rings[type]) painters[ring[0]].push({ ring, mu: core[type] });
  }
  return { core, rings };
}

const DAY_BINS = 48;
const _exposure = new Map();
export function exposure(type, season) {
  const key = `${type}:${season}`;
  let m = _exposure.get(key);
  if (m) return m;
  const spec = SYSTEM_TYPES[type];
  const ages = [];
  for (let a = 5; a < spec.life[1]; a += 10) {
    let w = 0;
    for (let k = 0; k < 32; k++) {
      const L = spec.life[0] + ((k + 0.5) / 32) * (spec.life[1] - spec.life[0]);
      if (a < L) w += radiusShare(envelope(spec, a / L)) ** 2;
    }
    ages.push([a, w]);
  }
  const total = ages.reduce((sum, [, w]) => sum + w, 0);
  m = Array.from({ length: DAY_BINS }, (_, i) => {
    const hour = ((i + 0.5) * 24) / DAY_BINS;
    return ages.reduce((sum, [a, w]) => sum + w * diurnal(type, hour - a / 60, season), 0) / total;
  });
  _exposure.set(key, m);
  return m;
}

export function dayShares({ core, rings }, season) {
  const shares = Object.fromEntries(PRIORITY.map((w) => [w, 0]));
  for (let i = 0; i < DAY_BINS; i++) {
    const mu = Object.fromEntries(PRIORITY.map((w) => [w, 0]));
    for (const type of PRIORITY) {
      if (SYSTEM_TYPES[type].parent) continue;
      const m = core[type] * exposure(type, season)[i];
      const cell = CELL_OF[type];
      if (cell) {
        const cells = cellMean(m, core[cell] * exposure(cell, season)[i]);
        mu[cell] += cells; mu[type] += m - cells;
      } else mu[type] += m;
      for (const [word, share] of rings[type]) mu[word] += m * share;
    }
    let free = 1;
    for (const w of PRIORITY) { shares[w] += (free * (1 - Math.exp(-mu[w]))) / DAY_BINS; free *= Math.exp(-mu[w]); }
  }
  return shares;
}

const _laws = new Map();
export function birthLaw(climateIndex, season) {
  const table = tableOf(climateIndex);
  if (!table) return null;
  let bySeason = _laws.get(table);
  if (!bySeason) _laws.set(table, bySeason = new Map());
  let law = bySeason.get(season);
  if (law) return law;
  const targets = targetShares(table, season);
  if (!targets) return null;
  const aim = { ...targets };
  let flat = solveFlat(aim);
  for (let k = 0; k < 40; k++) {
    const got = dayShares(flat, season);
    let worst = 0;
    for (const w of PRIORITY) { const err = targets[w] - got[w]; worst = Math.max(worst, Math.abs(err)); aim[w] = Math.max(0, aim[w] + err); }
    if (worst < 1e-6) break;
    flat = solveFlat(aim);
  }
  const weight = Object.fromEntries(PRIORITY.map((t) => [t, flat.core[t] * (SYSTEM_TYPES[t].parent ? 1 : nodeVolume(t)) / coreVolume(t)]));
  const rings = Object.fromEntries(PRIORITY.map((t) => [t, Object.freeze(flat.rings[t].map((r) => Object.freeze(r)))]));
  law = Object.freeze({ weight: Object.freeze(weight), rings: Object.freeze(rings) });
  bySeason.set(season, law);
  return law;
}

const KNOWN = new Set(Object.values(CLIMATES));
function tableOf(climateIndex) {
  return KNOWN.has(climateIndex) ? weatherTableFor(climateIndex) : null;
}

export function diurnal(type, hour, season) {
  const d = SYSTEM_TYPES[type].diurnal;
  const [amp, peak] = d[season] ?? d.other;
  return 1 + amp * Math.cos(((hour - peak) / 24) * 2 * Math.PI);
}
const maxDiurnal = (type) => Math.max(...Object.values(SYSTEM_TYPES[type].diurnal).map(([amp]) => 1 + amp));

let _ceilings = null;
function ceilings() {
  if (_ceilings) return _ceilings;
  const c = Object.fromEntries(PRIORITY.map((t) => [t, 0]));
  for (const climate of KNOWN) {
    for (const season of Object.values(SEASONS)) {
      const law = birthLaw(climate, season);
      if (law) for (const t of PRIORITY) c[t] = Math.max(c[t], law.weight[t]);
    }
  }
  for (const t of PRIORITY) c[t] *= maxDiurnal(t);
  return (_ceilings = Object.freeze(c));
}
let _seasonCeilings = null;
export function seasonCeilings() {
  if (_seasonCeilings) return _seasonCeilings;
  const c = Object.fromEntries(PRIORITY.map((t) => [t, {}]));
  for (const season of Object.values(SEASONS)) {
    for (const t of PRIORITY) c[t][season] = 0;
    for (const climate of KNOWN) {
      const law = birthLaw(climate, season);
      if (law) for (const t of PRIORITY) c[t][season] = Math.max(c[t][season], law.weight[t]);
    }
    for (const t of PRIORITY) { const d = SYSTEM_TYPES[t].diurnal; c[t][season] *= 1 + Math.abs((d[season] ?? d.other)[0]); }
  }
  return (_seasonCeilings = c);
}
export const maxRadius = (type) => SYSTEM_TYPES[type].core[1] * Math.sqrt(1 + SYSTEM_TYPES[type].rings.reduce((s, [, share]) => s + share, 0)) * shapeMax(type);

export const WIND_SCALE_M = 240000;
const WIND_TERMS = Object.freeze([
  // [share of the speed, the heading's base (radians), its swing over the land, its turn (radians per game minute)]
  [0.5, 0, 1.2, 0],
  [0.3, 0, Math.PI * 2, (Math.PI * 2) / 7200],
  [0.2, 0, Math.PI * 2, -(Math.PI * 2) / 3312],
]);

function valueNoise(x, z, salt) {
  const gx = Math.floor(x), gz = Math.floor(z);
  const fx = x - gx, fz = z - gz;
  const sx = fx * fx * (3 - 2 * fx), sz = fz * fz * (3 - 2 * fz);
  const a = noiseAt(gx, gz, salt), b = noiseAt(gx + 1, gz, salt), c = noiseAt(gx, gz + 1, salt), d = noiseAt(gx + 1, gz + 1, salt);
  return (a + (b - a) * sx) + ((c + (d - c) * sx) - (a + (b - a) * sx)) * sz;
}
const noiseAt = (i, j, salt) => seededFirst((Math.imul(i, 0x27d4eb2d) ^ Math.imul(j, 0x165667b1) ^ Math.imul(salt, 0x9e3779b1) ^ WORLD_SEED) >>> 0);
const _headings = new Float64Array(WIND_TERMS.length);
function headings(x, z) {
  const nx = x / WIND_SCALE_M, nz = z / WIND_SCALE_M;
  for (let i = 0; i < WIND_TERMS.length; i++) _headings[i] = WIND_TERMS[i][1] + WIND_TERMS[i][2] * (valueNoise(nx, nz, 11 + i) - 0.5);
  return _headings;
}
export function windAt(x, z, minutes) {
  const h = headings(x, z);
  let vx = 0, vz = 0;
  for (let i = 0; i < WIND_TERMS.length; i++) { const share = WIND_TERMS[i][0], a = h[i] + WIND_TERMS[i][3] * minutes; vx += share * Math.cos(a); vz += share * Math.sin(a); }
  return [vx, vz];
}
export function windPath(x, z, t0, t) {
  return pathWith(headings(x, z), t0, t);
}
function pathWith(h, t0, t) {
  let dx = 0, dz = 0;
  for (let i = 0; i < WIND_TERMS.length; i++) {
    const share = WIND_TERMS[i][0], turn = WIND_TERMS[i][3];
    if (turn === 0) { dx += share * Math.cos(h[i]) * (t - t0); dz += share * Math.sin(h[i]) * (t - t0); continue; }
    const a0 = h[i] + turn * t0, a1 = h[i] + turn * t;
    dx += (share * (Math.sin(a1) - Math.sin(a0))) / turn;
    dz += (share * (Math.cos(a0) - Math.cos(a1))) / turn;
  }
  return [dx, dz];
}

function climateOfField(climateAt, x, z) {
  const p = pixelOfField(x, z);
  return climateAt(Math.min(MAX_MAP_PIXEL_X - 1, Math.max(0, p.x)), Math.min(MAX_MAP_PIXEL_Y - 1, Math.max(0, p.y)));
}

const POISSON_CHUNK = 30;
function poisson(lambda, r) {
  let k = 0;
  for (; lambda > POISSON_CHUNK; lambda -= POISSON_CHUNK) k += poisson(POISSON_CHUNK, r);
  const limit = Math.exp(-lambda);
  let p = r();
  while (p > limit) { k++; p *= r(); }
  return k;
}

export function birthsIn(type, gx, gz, gt, climateAt) {
  return memoised(`${type}:${gx}:${gz}:${gt}`, climateAt, () => drawBirths(type, gx, gz, gt, climateAt));
}
export function cellsOf(front, climateAt) {
  if (!CELL_OF[front.type]) return [];
  return memoised(`cells:${front.id}`, climateAt, () => drawCells(front, climateAt));
}
function memoised(key, climateAt, draw) {
  // Births are drawn for the season and hour of the calendar in force, so the key carries which calendar.
  // Births drawn on the sky calendar are never served under the event clock, or the reverse.
  key = `${skyCalendarOn() ? 'sky' : 'one'}|${key}`;
  let memo = _births.get(climateAt);
  if (!memo) _births.set(climateAt, memo = new Map());
  let out = memo.get(key);
  if (out) return out;
  // Dropping births costs only the redraw. Only the oldest quarter goes (insertion order), never the whole
  // cache at once: a whole-bay read is about 12,500 keys.
  if (memo.size >= BIRTHS_MEMO) { let drop = BIRTHS_MEMO >> 2; for (const k of memo.keys()) { memo.delete(k); if (--drop <= 0) break; } }
  memo.set(key, out = Object.freeze(draw()));
  return out;
}
let _births = new WeakMap();
export const BIRTHS_MEMO = 40000;

function idHash(id) {
  let h = 0x811c9dc5;
  for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 0x01000193);
  return h;
}

function drawBirths(type, gx, gz, gt, climateAt) {
  const ceiling = ceilings()[type];
  if (!(ceiling > 0) || SYSTEM_TYPES[type].parent) return [];
  const r = seededRng((Math.imul(gx, 73856093) ^ Math.imul(gz, 19349663) ^ Math.imul(gt, 83492791) ^ Math.imul(TYPE_SALT[type], 2971215073) ^ WORLD_SEED) >>> 0);
  const n = poisson(ceiling, r);
  const spec = SYSTEM_TYPES[type];
  const [nodeM, nodeMinutes] = spec.node;
  const out = [];
  for (let i = 0; i < n; i++) {
    // Every draw is taken whether or not the candidate is kept, so one candidate's fate never moves another's.
    const bornX = (gx + r()) * nodeM, bornZ = (gz + r()) * nodeM, bornAt = (gt + r()) * nodeMinutes;
    const keep = r(), rc = r(), rl = r(), u1 = r(), u2 = r(), u3 = r(), u4 = r(), u5 = r(), u6 = r();
    const skyBorn = skyMinuteOfEvent(bornAt);
    const season = seasonValue(dateFromClassicMinutes(skyBorn));
    const law = birthLaw(climateOfField(climateAt, bornX, bornZ), season);
    const hour = (((skyBorn % 1440) + 1440) % 1440) / 60;
    if (!law || keep * ceiling >= law.weight[type] * diurnal(type, hour, season)) continue;
    const shape = shapeOf(type, u1, u2, u3, u4, u5, u6);
    const id = `${type}:${gx}:${gz}:${gt}:${i}`;
    out.push(Object.freeze({
      type, id, bornX, bornZ, bornAt, shape,
      core: spec.core[0] + rc * (spec.core[1] - spec.core[0]),
      life: spec.life[0] + rl * (spec.life[1] - spec.life[0]),
      rings: law.rings[type],
      strength: systemStrength(type, id),
    }));
  }
  return out;
}

function drawCells(front, climateAt) {
  const type = CELL_OF[front.type];
  const ceiling = ceilings()[type];
  if (!(ceiling > 0)) return [];
  const fspec = SYSTEM_TYPES[front.type], spec = SYSTEM_TYPES[type];
  const r = seededRng((idHash(front.id) ^ Math.imul(TYPE_SALT[type], 2971215073) ^ WORLD_SEED) >>> 0);
  const reach = front.core * shapeBound(front.shape) + spec.core[1] * shapeMax(type), lead = spec.life[1];
  const n = poisson(ceiling * Math.PI * reach * reach * (lead + front.life), r);
  const out = [];
  const fh = hostHeadings(front), seasonCeil = seasonCeilings()[type];
  for (let i = 0; i < n; i++) {
    const bornAt = front.bornAt - lead + r() * (lead + front.life), rad = reach * Math.sqrt(r()), ang = r() * Math.PI * 2;
    const keep = r(), rc = r(), rl = r(), u1 = r(), u2 = r(), u3 = r(), u4 = r(), u5 = r(), u6 = r();
    const skyBorn = skyMinuteOfEvent(bornAt);
    const season = seasonValue(dateFromClassicMinutes(skyBorn));
    if (keep * ceiling >= seasonCeil[season]) continue;
    const ox = rad * Math.cos(ang), oz = rad * Math.sin(ang);
    const [px, pz] = pathWith(fh, front.bornAt, bornAt);
    const bornX = front.bornX + px * fspec.speed + ox, bornZ = front.bornZ + pz * fspec.speed + oz;
    const law = birthLaw(climateOfField(climateAt, bornX, bornZ), season);
    const hour = (((skyBorn % 1440) + 1440) % 1440) / 60;
    if (!law || keep * ceiling >= law.weight[type] * diurnal(type, hour, season)) continue;
    const shape = shapeOf(type, u1, u2, u3, u4, u5, u6);
    out.push(Object.freeze({
      type, id: `${front.id}/${i}`, front, ox, oz, bornX, bornZ, bornAt, shape,
      core: spec.core[0] + rc * (spec.core[1] - spec.core[0]),
      life: spec.life[0] + rl * (spec.life[1] - spec.life[0]),
      rings: law.rings[type],
    }));
  }
  return out;
}

const _hostHeadings = new WeakMap();
function hostHeadings(host) {
  let h = _hostHeadings.get(host);
  if (!h) _hostHeadings.set(host, h = Float64Array.from(headings(host.bornX, host.bornZ)));
  return h;
}
function placeAt(b, minutes) {
  const host = b.front ?? b, speed = SYSTEM_TYPES[host.type].speed;
  const [px, pz] = pathWith(hostHeadings(host), host.bornAt, minutes);
  return [host.bornX + px * speed + (b.ox ?? 0), host.bornZ + pz * speed + (b.oz ?? 0)];
}

export function systemAt(b, minutes) {
  const age = minutes - b.bornAt;
  if (age < 0 || age >= b.life) return null;
  const spec = SYSTEM_TYPES[b.type];
  const env = envelope(spec, age / b.life);
  const [x, z] = placeAt(b, minutes);
  const core = b.core * radiusShare(env);
  let clip = null;
  if (b.front) {
    // A cell paints only inside the current core of its front, and dies with that front.
    const fAge = minutes - b.front.bornAt;
    if (fAge < 0 || fAge >= b.front.life) return null;
    const [fx, fz] = placeAt(b.front, minutes);
    clip = [fx, fz, b.front.core * radiusShare(envelope(SYSTEM_TYPES[b.front.type], fAge / b.front.life)), b.front.shape];
    if (Math.hypot(x - fx, z - fz) >= clip[2] * shapeBound(clip[3]) + core * shapeBound(b.shape)) return null;
  }
  const bands = [[core, b.type]];
  let area = 1;
  for (const [word, share] of b.rings) {
    if (!(share > 0)) continue;
    area += share;
    bands.push([core * Math.sqrt(area), word]);
  }
  const r = bands[bands.length - 1][0];
  return { ...b, age, env, bands, x, z, r, reach: r * shapeBound(b.shape), clip };
}

export function searchReach(type, range = 0) {
  const spec = SYSTEM_TYPES[type], cell = CELL_OF[type];
  const cells = cell ? spec.core[1] * shapeMax(type) + 2 * SYSTEM_TYPES[cell].core[1] * shapeMax(cell) : 0;
  return Math.max(maxRadius(type), cells) + spec.speed * spec.life[1] + range;
}

export function systemsNear(x, z, minutes, climateAt, range = 0, types = PRIORITY) {
  const walk = systemsNearWalk(x, z, minutes, climateAt, range, types);
  let r = walk.next();
  while (!r.done) r = walk.next();
  return r.value;
}
function takeNear(out, b, x, z, range, minutes) {
  const s = systemAt(b, minutes);
  if (!s) return;
  const d = Math.hypot(s.x - x, s.z - z);
  // The system systemAt just made belongs to this call, so d is written onto it instead of copying it.
  if (d - s.reach <= range) { s.d = d; out.push(s); }
}
export function* systemsNearWalk(x, z, minutes, climateAt, range = 0, types = PRIORITY) {
  const out = [];
  const take = (b) => takeNear(out, b, x, z, range, minutes);
  for (const type of types) {
    const spec = SYSTEM_TYPES[type];
    if (spec.parent) continue;
    const cell = CELL_OF[type] && SYSTEM_TYPES[CELL_OF[type]];
    const lives = spec.life[1];
    const reach = searchReach(type, range);
    const [nodeM, nodeMinutes] = spec.node;
    const gx0 = Math.floor((x - reach) / nodeM), gx1 = Math.floor((x + reach) / nodeM);
    const gz0 = Math.floor((z - reach) / nodeM), gz1 = Math.floor((z + reach) / nodeM);
    const gt0 = Math.floor((minutes - lives) / nodeMinutes), gt1 = Math.floor(minutes / nodeMinutes);
    for (let gt = gt0; gt <= gt1; gt++) {
      for (let gx = gx0; gx <= gx1; gx++) {
        for (let gz = gz0; gz <= gz1; gz++) {
          for (const b of birthsIn(type, gx, gz, gt, climateAt)) {
            take(b);
            if (!cell || minutes < b.bornAt || minutes >= b.bornAt + b.life) continue;
            const [fx, fz] = placeAt(b, minutes);
            if (Math.hypot(fx - x, fz - z) - (b.core * shapeBound(b.shape) + 2 * cell.core[1] * shapeMax(CELL_OF[type])) > range) continue;
            for (const c of cellsOf(b, climateAt)) take(c);
          }
          yield;
        }
      }
    }
  }
  return out.sort((a, b) => a.d - b.d);
}

export function* systemsSpanWalk(x, z, t0, t1, climateAt, range = 0, types = PRIORITY) {
  const list = [];
  for (const type of types) {
    const spec = SYSTEM_TYPES[type];
    if (spec.parent) continue;
    const cell = CELL_OF[type] && SYSTEM_TYPES[CELL_OF[type]];
    const lives = spec.life[1];
    const reach = searchReach(type, range);
    const [nodeM, nodeMinutes] = spec.node;
    const gx0 = Math.floor((x - reach) / nodeM), gx1 = Math.floor((x + reach) / nodeM);
    const gz0 = Math.floor((z - reach) / nodeM), gz1 = Math.floor((z + reach) / nodeM);
    const gt0 = Math.floor((t0 - lives) / nodeMinutes), gt1 = Math.floor(t1 / nodeMinutes);
    const cellReach = cell ? 2 * cell.core[1] * shapeMax(CELL_OF[type]) : 0;
    for (let gt = gt0; gt <= gt1; gt++) {
      for (let gx = gx0; gx <= gx1; gx++) {
        for (let gz = gz0; gz <= gz1; gz++) {
          for (const b of birthsIn(type, gx, gz, gt, climateAt)) {
            if (b.bornAt > t1 || b.bornAt + b.life <= t0) continue;
            list.push({ b, cellReach, cells: cell ? undefined : null });
          }
          yield;
        }
      }
    }
  }
  return { x, z, t0, t1, range, list, climateAt };
}
export function systemsAmong(span, minutes) {
  const { x, z, range } = span, out = [];
  const take = (b) => takeNear(out, b, x, z, range, minutes);
  for (const e of span.list) {
    const b = e.b;
    take(b);
    if (e.cells === null || minutes < b.bornAt || minutes >= b.bornAt + b.life) continue;
    const [fx, fz] = placeAt(b, minutes);
    if (Math.hypot(fx - x, fz - z) - (b.core * shapeBound(b.shape) + e.cellReach) > range) continue;
    e.cells ??= cellsOf(b, span.climateAt).filter((c) => c.bornAt <= span.t1 && c.bornAt + c.life > span.t0);
    for (const c of e.cells) take(c);
  }
  return out.sort((a, b) => a.d - b.d);
}

export const EDGE_INTENSITY = 0.2;
export const STRENGTH = Object.freeze({ rain: Object.freeze([EDGE_INTENSITY, 1]) });
for (const t of Object.keys(STRENGTH)) if (!SYSTEM_TYPES[t] || SYSTEM_TYPES[t].parent) throw new Error(`weatherMap: a strength for ${t}, which is not born on the lattice`);
const STRENGTH_SEED = 0x53545247;
export function systemStrength(type, id) {
  const range = STRENGTH[type];
  return range ? range[0] + (range[1] - range[0]) * seededFirst((idHash(id) ^ STRENGTH_SEED) >>> 0) : 1;
}
export function bandAt(s, d) {
  const k = bandIndexAt(s, d);
  return k < 0 ? null : { word: s.bands[k][1], intensity: bandIntensityAt(s, d) };
}
export function bandIndexAt(s, d) {
  if (!(d < s.r)) return -1;
  const bands = s.bands;
  for (let k = 0; k < bands.length; k++) if (d < bands[k][0]) return k;
  return -1;
}
export function bandIntensityAt(s, d) {
  const core = s.bands[0][0];
  const f = core > 0 ? Math.min(1, d / core) : 1;
  return (s.strength ?? 1) * s.env * (1 - (1 - EDGE_INTENSITY) * f * f);
}

export const insideClip = (s, x, z) => !s.clip || Math.hypot(s.clip[0] - x, s.clip[1] - z) / shapeFactor(s.clip[3], x - s.clip[0], z - s.clip[1]) < s.clip[2];

export const CLOUD_COVER = Object.freeze({ thunder: 1, rain: 1, snow: 1, overcast: 1, sandstorm: 0.6, fog: 0.5, cloudy: 0.4 });
export const COVER_EDGE = 0.25;
const WET = new Set(['rain', 'thunder', 'snow']);
export const isWet = (word) => WET.has(word);
export function coverAtRadial(s, rad) {
  if (!(rad < s.r)) return 0;
  const t = Math.min(1, Math.max(0, (rad / s.r - (1 - COVER_EDGE)) / COVER_EDGE));
  return (CLOUD_COVER[s.type] ?? CLOUD_COVER.cloudy) * (s.env ?? 1) * (1 - t * t * (3 - 2 * t));
}

export function fallAmong(systems, x, z, out = { intensity: 0, rain: 0, thunder: 0, snow: 0, cover: 0 }) {
  let wet = 0, rain = 0, thunder = 0, snow = 0, cover = 0;
  for (const s of systems) {
    const dx = x - s.x, dz = z - s.z, reach = s.reach ?? s.r;
    if (dx * dx + dz * dz >= reach * reach || !insideClip(s, x, z)) continue;
    const rad = radialOf(s, x, z), k = bandIndexAt(s, rad);
    if (k < 0) continue;
    const c = coverAtRadial(s, rad);
    if (c > cover) cover = c;
    const word = s.bands[k][1];
    if (WET.has(word)) {
      const intensity = bandIntensityAt(s, rad);
      if (intensity > wet) wet = intensity;
      if (word === 'snow') { if (intensity > snow) snow = intensity; }
      else if (word === 'rain') { if (intensity > rain) rain = intensity; }
      else if (intensity > thunder) thunder = intensity;
    }
  }
  out.intensity = wet; out.rain = rain; out.thunder = thunder; out.snow = snow; out.cover = cover;
  return out;
}
export function wornAmong(systems, x, z, ground = null, air = null) {
  let best = null, wet = 0, rain = 0, thunder = 0, snow = 0, cover = 0;
  for (const s of systems) {
    const dx = x - s.x, dz = z - s.z, reach = s.reach ?? s.r;
    if (dx * dx + dz * dz >= reach * reach || !insideClip(s, x, z)) continue;
    const rad = radialOf(s, x, z), band = bandAt(s, rad);
    if (!band) continue;
    const c = coverAtRadial(s, rad);
    if (c > cover) cover = c;
    if (WET.has(band.word)) {
      if (band.intensity > wet) wet = band.intensity;
      if (band.word === 'snow') { if (band.intensity > snow) snow = band.intensity; }
      else if (band.word === 'rain') { if (band.intensity > rain) rain = band.intensity; }
      else if (band.intensity > thunder) thunder = band.intensity;
    }
    const word = !air && ground ? ground(band.word, x, z, band.intensity) : band.word;
    if (!best || RANK[word] < RANK[best.word] || (word === best.word && band.intensity > best.intensity)) best = { word, intensity: band.intensity, system: s, raw: band.word };
  }
  const fall = { intensity: wet, rain, thunder, snow, cover };
  if (!best) return { word: 'sunny', intensity: 0, system: null, raw: 'sunny', fall };
  best.fall = fall;
  if (air && WET.has(best.raw)) {
    best.share = air(x, z, fall);
    best.word = best.share >= 0.5 ? 'snow' : best.raw === 'snow' ? 'rain' : best.raw;
  }
  return best;
}

export function weatherAt(x, z, minutes, climateAt, { ground = null, alt = null } = {}) {
  const air = ground?.lawAir?.(minutes, alt) ?? null;
  return wornAmong(systemsNear(x, z, minutes, climateAt, 0), x, z, ground && ((w, gx, gz) => ground(w, gx, gz, minutes)), air);
}

export const SKY_WEIGHT = Object.freeze({ thunder: 1, sandstorm: 0.95, rain: 0.9, snow: 0.85, overcast: 0.7, fog: 0.6, cloudy: 0.5 });

export function skyCells(systems, x, z, ground = null) {
  const out = [];
  for (const s of systems) {
    const d = radialOf(s, x, z);
    for (const [r, raw] of s.bands) {
      const word = ground ? ground(raw, s.x, s.z) : raw;
      const imp = (SKY_WEIGHT[word] ?? 0.5) * (d <= r ? 2 : r / d);
      const cell = { x: s.x, z: s.z, r, word, raw, imp, rank: RANK[word] ?? PRIORITY.length, id: `${s.id}:${raw}`, d, shape: s.shape ?? null, clip: s.clip ?? null, env: s.env ?? 1 };
      if (WET.has(raw)) {
        const k = d > 0 ? Math.min(1, (r * 0.999) / d) : 0;
        cell.near = [s.x + (x - s.x) * k, s.z + (z - s.z) * k];
        cell.fall = bandAt(s, Math.min(d, r * 0.999))?.intensity ?? 0;
      }
      out.push(cell);
    }
  }
  return out;
}

export const APPROACH_M = 15000;
export function approachAt(systems, x, z) {
  let best = 0;
  for (const s of systems) {
    const gap = Math.max(0, Math.hypot(s.x - x, s.z - z) - s.r * shapeFactor(s.shape, x - s.x, z - s.z));
    if (gap >= APPROACH_M) continue;
    const v = (VIOLENCE[s.type] ?? 0) * s.env * (1 - gap / APPROACH_M);
    if (v > best) best = v;
  }
  return best;
}

export function forecastAt(x, z, minutes, climateAt, { hours = 12, step = 15, ground = null, alt = null } = {}) {
  const now = weatherAt(x, z, minutes, climateAt, { ground, alt });
  const steps = [];
  let next = null;
  for (let at = minutes + step; at <= minutes + hours * 60; at += step) {
    const w = weatherAt(x, z, at, climateAt, { ground, alt });
    steps.push({ at, word: w.word, intensity: w.intensity });
    if (!next && w.word !== now.word) next = { at, word: w.word };
  }
  return { at: minutes, now, steps, next };
}

export function resetWeatherMap() { _laws.clear(); _exposure.clear(); _ceilings = null; _births = new WeakMap(); }
