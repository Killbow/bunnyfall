// @ts-check
import { CLIMATES, MAX_MAP_PIXEL_Y } from '../formats/mapsFile.js';
import { TERRAIN_SIZE, STREAMING_TERRAIN_SCALE, SCALED_OCEAN_ELEVATION } from '../world/terrainSampler.js';
import { ETHER_BOX, ETHER_MARGIN } from '../world/ethericSea.js';
import { seededFirst } from './wind.js';

export const SEA_LEVEL_M = SCALED_OCEAN_ELEVATION * STREAMING_TERRAIN_SCALE;
export const LAPSE_C_PER_M = 0.0065;
export const COLDEST_DAY = 20;
export const WARMEST_HOUR = 15;

export const CLIMATE_AIR = Object.freeze({
  [CLIMATES.Ocean]: Object.freeze({ mean: 11, amp: 6, day: 2, spell: 3.5, row: 263 }),
  [CLIMATES.Desert]: Object.freeze({ mean: 22, amp: 9, day: 8, spell: 3.5, row: 443 }),
  [CLIMATES.Desert2]: Object.freeze({ mean: 21, amp: 10, day: 9, spell: 3.5, row: 476 }),
  [CLIMATES.Mountain]: Object.freeze({ mean: 13.8, amp: 11, day: 5, spell: 5, row: 194 }),
  [CLIMATES.Rainforest]: Object.freeze({ mean: 26, amp: 2, day: 4, spell: 1.5, row: 328 }),
  [CLIMATES.Swamp]: Object.freeze({ mean: 16, amp: 7, day: 3, spell: 3, row: 325 }),
  [CLIMATES.Subtropical]: Object.freeze({ mean: 20, amp: 6, day: 5, spell: 2.5, row: 387 }),
  [CLIMATES.MountainWoods]: Object.freeze({ mean: 11.2, amp: 11, day: 5, spell: 5, row: 134 }),
  [CLIMATES.Woodlands]: Object.freeze({ mean: 11.4, amp: 11, day: 4.5, spell: 5, row: 111 }),
  [CLIMATES.HauntedWoodlands]: Object.freeze({ mean: 10.4, amp: 11, day: 4.5, spell: 5, row: 18 }),
});
export const LATITUDE_C_PER_ROW = 0.008;
const DEFAULT_AIR = CLIMATE_AIR[CLIMATES.Woodlands];

export const SPELL = Object.freeze({
  octaves: Object.freeze([
    Object.freeze({ cell: 240000, minutes: 5760, weight: 0.7 }),
    Object.freeze({ cell: 60000, minutes: 1440, weight: 0.3 }),
  ]),
  drift: Object.freeze([18, 6]),
  salt: 0x41495254,
});

export const FALL = Object.freeze({ dayUnderCloud: 0.4, chill: 1.5, snowCold: 1.5 });

export const SNOW_ALL_C = 0;
export const RAIN_ALL_C = 2.5;

const smooth = (t) => t * t * (3 - 2 * t);
export function snowShareOf(celsius) {
  if (!Number.isFinite(celsius)) return 0;
  if (!(celsius > SNOW_ALL_C)) return 1;
  if (celsius >= RAIN_ALL_C) return 0;
  return 1 - smooth((celsius - SNOW_ALL_C) / (RAIN_ALL_C - SNOW_ALL_C));
}

export const seasonAir = (p, day) => p.mean - p.amp * Math.cos(2 * Math.PI * (day - COLDEST_DAY) / 360);
export const dayAir = (p, hour, cloud = 0) => p.day * Math.cos(2 * Math.PI * (hour - WARMEST_HOUR) / 24) * (1 - (1 - FALL.dayUnderCloud) * Math.min(1, Math.max(0, cloud)));

const hash3 = (i, j, k, salt) => seededFirst((Math.imul(i, 0x27d4eb2d) ^ Math.imul(j, 0x165667b1) ^ Math.imul(k, 0x9e3779b1) ^ salt) >>> 0);
function noise3(x, z, t, cell, minutes, salt) {
  const qx = x / cell, qz = z / cell, qt = t / minutes;
  const i = Math.floor(qx), j = Math.floor(qz), k = Math.floor(qt);
  const u = smooth(qx - i), v = smooth(qz - j), w = smooth(qt - k);
  const a0 = hash3(i, j, k, salt), b0 = hash3(i + 1, j, k, salt), c0 = hash3(i, j + 1, k, salt), d0 = hash3(i + 1, j + 1, k, salt);
  const a1 = hash3(i, j, k + 1, salt), b1 = hash3(i + 1, j, k + 1, salt), c1 = hash3(i, j + 1, k + 1, salt), d1 = hash3(i + 1, j + 1, k + 1, salt);
  const e0 = a0 + (b0 - a0) * u, f0 = c0 + (d0 - c0) * u, e1 = a1 + (b1 - a1) * u, f1 = c1 + (d1 - c1) * u;
  const z0 = e0 + (f0 - e0) * v, z1 = e1 + (f1 - e1) * v;
  return z0 + (z1 - z0) * w;
}
export function spellOf(x, z, t) {
  const oct = SPELL.octaves;
  let n = 0;
  for (let k = 0; k < oct.length; k++) n += oct[k].weight * noise3(x, z, t, oct[k].cell, oct[k].minutes, SPELL.salt + k);
  return Math.max(-1, Math.min(1, (n - 0.5) * 4));
}
export const spellAt = (x, z, t) => spellOf(x - SPELL.drift[0] * t, z - SPELL.drift[1] * t, t);

let _ground = null;
export function setAirGround(g) {
  _ground = g && typeof g.climateAt === 'function' ? g : null;
  _pixelAir.clear(); _tiles.clear();
}
export const airGround = () => _ground;

const _biomes = new Map();
export function setAirBiome(name, fn, air) {
  if (typeof fn === 'function' && air) _biomes.set(name, { fn, air });
  else _biomes.delete(name);
}

const OCEAN = CLIMATES.Ocean, OCEAN_AIR = CLIMATE_AIR[OCEAN];
const airOf = (c) => CLIMATE_AIR[c] ?? DEFAULT_AIR;
const smoothClamp = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));
const climateOf = (px, py) => {
  const c = _ground ? _ground.climateAt(px, py) : null;
  return c == null || c < 0 ? OCEAN : c;
};

export const MARITIME = Object.freeze({ coast: 0.5, inland: 12, offshore: 12, reach: 12 });
const TILE = 32;
const _tiles = new Map();
function maritimeTile(tx, ty) {
  const key = (tx + 4096) * 8192 + (ty + 4096);
  let tile = _tiles.get(key);
  if (tile) return tile;
  const R = MARITIME.reach, W = TILE + 2 * R, x0 = tx * TILE - R, y0 = ty * TILE - R, n = W * W, FAR = 1e9, D = Math.SQRT2;
  const toSea = new Float32Array(n), toLand = new Float32Array(n), near = new Int16Array(n), seaPx = new Uint8Array(n);
  for (let j = 0; j < W; j++) {
    for (let i = 0; i < W; i++) {
      const k = j * W + i, c = climateOf(x0 + i, y0 + j), sea = c === OCEAN;
      seaPx[k] = sea ? 1 : 0; toSea[k] = sea ? 0 : FAR; toLand[k] = sea ? FAR : 0; near[k] = sea ? -1 : c;
    }
  }
  const relax = (k, q, cost) => {
    if (toSea[q] + cost < toSea[k]) toSea[k] = toSea[q] + cost;
    if (toLand[q] + cost < toLand[k]) { toLand[k] = toLand[q] + cost; near[k] = near[q]; }
  };
  for (let j = 0; j < W; j++) {
    for (let i = 0; i < W; i++) {
      const k = j * W + i;
      if (i > 0) relax(k, k - 1, 1);
      if (j > 0) { relax(k, k - W, 1); if (i > 0) relax(k, k - W - 1, D); if (i < W - 1) relax(k, k - W + 1, D); }
    }
  }
  for (let j = W - 1; j >= 0; j--) {
    for (let i = W - 1; i >= 0; i--) {
      const k = j * W + i;
      if (i < W - 1) relax(k, k + 1, 1);
      if (j < W - 1) { relax(k, k + W, 1); if (i < W - 1) relax(k, k + W + 1, D); if (i > 0) relax(k, k + W - 1, D); }
    }
  }
  const share = new Float32Array(TILE * TILE), land = new Int16Array(TILE * TILE);
  const { coast, inland, offshore } = MARITIME;
  for (let j = 0; j < TILE; j++) {
    for (let i = 0; i < TILE; i++) {
      const k = (j + R) * W + (i + R), o = j * TILE + i;
      if (seaPx[k]) {
        const d = toLand[k];
        share[o] = d >= FAR ? 1 : coast + (1 - coast) * smoothClamp((d - 0.5) / offshore);
        land[o] = d >= FAR ? OCEAN : near[k];
      } else {
        share[o] = coast * (1 - smoothClamp((toSea[k] - 0.5) / inland));
        land[o] = near[k];
      }
    }
  }
  if (_tiles.size >= 512) _tiles.delete(_tiles.keys().next().value);
  _tiles.set(key, tile = { share, land });
  return tile;
}
export function maritimeAt(px, py) {
  const tx = Math.floor(px / TILE), ty = Math.floor(py / TILE), tile = maritimeTile(tx, ty), o = (py - ty * TILE) * TILE + (px - tx * TILE);
  return { share: tile.share[o], land: tile.land[o] };
}
const _pixelAir = new Map();
export function pixelAir(px, py) {
  const key = (px + 16384) * 32768 + (py + 16384);
  let a = _pixelAir.get(key);
  if (a) return a;
  const tx = Math.floor(px / TILE), ty = Math.floor(py / TILE), tile = maritimeTile(tx, ty), o = (py - ty * TILE) * TILE + (px - tx * TILE);
  const own = airOf(tile.land[o]), m = tile.share[o];
  const mix = (k) => own[k] + (OCEAN_AIR[k] - own[k]) * m;
  a = Object.freeze({ mean: mix('mean'), amp: mix('amp'), day: mix('day'), spell: mix('spell'), row: mix('row') });
  if (_pixelAir.size >= 65536) { let drop = 16384; for (const k of _pixelAir.keys()) { _pixelAir.delete(k); if (--drop <= 0) break; } }
  _pixelAir.set(key, a);
  return a;
}

function latitudeShare(fx, fy) {
  const m = ETHER_MARGIN, b = ETHER_BOX;
  const depth = Math.min(fx - (b.x0 - m), (b.x1 + m) - fx, fy - (b.y0 - m), (b.y1 + m) - fy);
  return depth <= 0 ? 1 : 1 - smoothClamp(depth / m);
}

const MAX_PY = MAX_MAP_PIXEL_Y - 1;
const pixelCoords = (x, z) => [x / TERRAIN_SIZE - 0.5, (MAX_MAP_PIXEL_Y - 1) - z / TERRAIN_SIZE + 0.5];

export function airParamsAt(x, z, out = { mean: 0, amp: 0, day: 0, spell: 0, ground: 0, row: 0 }) {
  const [fx, fy] = pixelCoords(x, z);
  const x0 = Math.floor(fx), y0 = Math.floor(fy), u = fx - x0, v = fy - y0;
  out.mean = 0; out.amp = 0; out.day = 0; out.spell = 0; out.row = 0;
  for (let k = 0; k < 4; k++) {
    const w = ((k & 1) ? u : 1 - u) * ((k >> 1) ? v : 1 - v);
    if (w === 0) continue;
    const p = pixelAir(x0 + (k & 1), y0 + (k >> 1));
    out.mean += w * p.mean; out.amp += w * p.amp; out.day += w * p.day; out.spell += w * p.spell; out.row += w * p.row;
  }
  out.mean += latitudeShare(fx, fy) * LATITUDE_C_PER_ROW * (Math.max(0, Math.min(MAX_PY, fy)) - out.row);
  const g = _ground?.groundAt ? _ground.groundAt(x, z) : 0;
  out.ground = Number.isFinite(g) && g > 0 ? g : 0;
  for (const { fn, air } of _biomes.values()) {
    const s = Math.max(0, Math.min(1, fn(x, z) || 0));
    if (s <= 0) continue;
    out.mean += (air.mean - out.mean) * s; out.amp += (air.amp - out.amp) * s;
    out.day += (air.day - out.day) * s; out.spell += (air.spell - out.spell) * s;
  }
  return out;
}
export const altitudeOfWorldY = (y) => y - SEA_LEVEL_M;

export function dayAndHourOf(skyMinutes) {
  const m = ((skyMinutes % 518400) + 518400) % 518400;
  return [m / 1440, (m % 1440) / 60];
}
export function dayOfSky(skyMinutes) {
  const m = ((skyMinutes % 518400) + 518400) % 518400;
  return m / 1440;
}

const _p = { mean: 0, amp: 0, day: 0, spell: 0, ground: 0, row: 0 };
export function airFall(fall) {
  return airFallInto(fall, { wet: 0, snow: 0, cover: 0, chill: 0 });
}
export function airFallInto(fall, out) {
  const wet = fall ? Math.max(0, Math.min(1, fall.intensity || 0)) : 0;
  const snow = fall?.snow === true ? wet : Math.max(0, Math.min(1, Number(fall?.snow) || 0));
  const cover = fall?.cover == null ? (wet > 0 ? 1 : 0) : Math.max(0, Math.min(1, Number(fall.cover) || 0));
  out.wet = wet; out.snow = snow; out.cover = cover; out.chill = wet * FALL.chill + snow * FALL.snowCold;
  return out;
}
export function airTemperature(x, z, altitude, t, skyMinutes = t, fall = null) {
  const p = airParamsAt(x, z, _p);
  const [day, hour] = dayAndHourOf(skyMinutes);
  const h = altitude == null || !Number.isFinite(altitude) ? p.ground : altitude;
  const f = airFall(fall);
  return seasonAir(p, day) + dayAir(p, hour, f.cover) + p.spell * spellAt(x, z, t) - LAPSE_C_PER_M * Math.max(0, h) - f.chill;
}
