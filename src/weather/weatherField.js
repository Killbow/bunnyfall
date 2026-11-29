// Weather field: a precipitating zone word (rain, thunder, snow) becomes cells on a seeded, jittered lattice that
// drift on the day wind, with the zone base sky between them. Sky-wide words stay the zone word, as in classic.
// Everything is seeded by day, lattice index, and word, so every client on the shared clock sees the same field.
// Positions are field meters: a pixel is TERRAIN_SIZE on a side, x east, z north.

import { TERRAIN_SIZE, WORLD_MAP_TERRAIN_DIM } from '../world/terrainSampler.js';
import { MAX_MAP_PIXEL_Y, CLIMATES } from '../formats/mapsFile.js';
import { seededRng } from './wind.js';

export const NATIVE_TO_METRES = TERRAIN_SIZE / WORLD_MAP_TERRAIN_DIM;
export const fieldFromNative = (x, z) => [x * NATIVE_TO_METRES, z * NATIVE_TO_METRES];
export const nativeFromField = (mx, mz) => [mx / NATIVE_TO_METRES, mz / NATIVE_TO_METRES];
export function pixelOfField(mx, mz) {
  return { x: Math.floor(mx / TERRAIN_SIZE), y: MAX_MAP_PIXEL_Y - 1 - Math.floor(mz / TERRAIN_SIZE) };
}
export const fieldOfPixelLocal = (px, py, x, z) => [px * TERRAIN_SIZE + x, (MAX_MAP_PIXEL_Y - 1 - py) * TERRAIN_SIZE + z];
export const pixelLocalOfField = (px, py, mx, mz) => [mx - px * TERRAIN_SIZE, mz - (MAX_MAP_PIXEL_Y - 1 - py) * TERRAIN_SIZE];

export const CELL_WORDS = Object.freeze({
  rain:    Object.freeze({ spacing: 24000, radius: [9000, 16000], p: 0.62, base: 'overcast' }),
  thunder: Object.freeze({ spacing: 22000, radius: [3500, 7500],  p: 0.55, base: 'cloudy' }),
  snow:    Object.freeze({ spacing: 26000, radius: [10000, 18000], p: 0.62, base: 'overcast' }),
  // The sandstorm is never a zone word: its cells seat on desert-table climates on days whose zone word is
  // cloudy or thunder.
  sandstorm: Object.freeze({ spacing: 30000, radius: [8000, 14000], p: 0.5, base: 'cloudy' }),
});
export const SAND_FROM = Object.freeze(['cloudy', 'thunder']);
export const sandCountry = (climateIndex) => climateIndex === CLIMATES.Desert || climateIndex === CLIMATES.Desert2;
export function cellSeats(word, climate, zoneWord) {
  if (word === 'sandstorm') return sandCountry(climate) && SAND_FROM.includes(zoneWord);
  return zoneWord === word;
}
export const CELL_JITTER = 0.35;
export const DRIFT_M_PER_MIN = 15;
export const FIELD_RANGE_M = 40000;
const FIELD_SEED = 0x4649454C;
const WORD_SALT = Object.freeze({ rain: 1, thunder: 2, snow: 3, sandstorm: 4 });

export function driftOfDay(day, minuteOfDay) {
  const r = seededRng((day * 2654435761) ^ FIELD_SEED);
  const h = r() * Math.PI * 2;
  const d = DRIFT_M_PER_MIN * Math.max(0, minuteOfDay);
  return [Math.cos(h) * d, Math.sin(h) * d];
}

export function cellCandidate(word, day, gx, gz) {
  const w = CELL_WORDS[word];
  if (!w) return null;
  const seed = (Math.imul(day, 73856093) ^ Math.imul(gx, 19349663) ^ Math.imul(gz, 83492791) ^ Math.imul(WORD_SALT[word], 2971215073) ^ FIELD_SEED) >>> 0;
  const r = seededRng(seed);
  if (r() >= w.p) return null;
  const jx = (r() - 0.5) * 2 * CELL_JITTER, jz = (r() - 0.5) * 2 * CELL_JITTER;
  const radius = w.radius[0] + r() * (w.radius[1] - w.radius[0]);
  return { x: (gx + 0.5 + jx) * w.spacing, z: (gz + 0.5 + jz) * w.spacing, r: radius };
}

export const baseWordOf = (word) => CELL_WORDS[word]?.base ?? word;

export function fieldAt({ day, minuteOfDay, at, climateAt, wordOfClimate }) {
  const p0 = pixelOfField(at[0], at[1]);
  const here = climateAt(p0.x, p0.y);
  const zoneWord = wordOfClimate(here);
  const drift = driftOfDay(day, minuteOfDay);
  const ux = at[0] - drift[0], uz = at[1] - drift[1];
  const cells = [];
  for (const word of Object.keys(CELL_WORDS)) {
    const s = CELL_WORDS[word].spacing;
    const n = Math.ceil(FIELD_RANGE_M / s) + 1;
    const gx0 = Math.floor(ux / s), gz0 = Math.floor(uz / s);
    for (let gx = gx0 - n; gx <= gx0 + n; gx++) {
      for (let gz = gz0 - n; gz <= gz0 + n; gz++) {
        const c = cellCandidate(word, day, gx, gz);
        if (!c) continue;
        const cx = c.x + drift[0], cz = c.z + drift[1];
        const dx = cx - at[0], dz = cz - at[1];
        const d = Math.hypot(dx, dz);
        if (d - c.r > FIELD_RANGE_M) continue;
        const p = pixelOfField(c.x, c.z);
        const seat = climateAt(p.x, p.y);
        if (!cellSeats(word, seat, wordOfClimate(seat))) continue;
        cells.push({ x: cx, z: cz, r: c.r, word, d });
      }
    }
  }
  cells.sort((a, b) => a.d - b.d);
  const inside = cells.find((c) => c.d < c.r) ?? null;
  return { word: inside ? inside.word : baseWordOf(zoneWord), zoneWord, inside, cells };
}
