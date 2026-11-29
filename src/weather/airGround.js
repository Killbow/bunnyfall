// @ts-check
import { meanGroundField, groundTopOf } from '../world/landforms.js';
import { groundWoods, groundClimateIndex } from '../world/tamrielGround.js';
import { etherWoods, etherClimateIndex } from '../world/ethericSea.js';
import { TERRAIN_SIZE, STREAMING_TERRAIN_SCALE, HEIGHTMAP_DIMENSION } from '../world/terrainSampler.js';
import { MAX_MAP_PIXEL_X, MAX_MAP_PIXEL_Y } from '../formats/mapsFile.js';
import { PAK_WIDTH } from '../formats/pakFile.js';
import { SEA_LEVEL_M } from './airTemperature.js';

export function bayReader(woods) {
  let w = woods;
  for (;;) {
    if (w?.isEtherGround) w = w.under;
    else if (w?.isTamrielGround) w = w.bay;
    else return w;
  }
}

export const metresOfUnits = (units) => units * STREAMING_TERRAIN_SCALE - SEA_LEVEL_M;

/** @param {{ woods: any, maps: any, landforms: boolean, climates?: () => ?Uint8Array }} o */
export function lawAirGround({ woods, maps, landforms, climates = () => null }) {
  const bay = bayReader(woods);
  const law = etherWoods(groundWoods(bay));
  const pak = maps.climatePak;
  const raw = pak.undilated ?? pak.buffer;
  const bayClimate = (x, y) => (x >= 0 && y >= 0 && x < MAX_MAP_PIXEL_X && y < MAX_MAP_PIXEL_Y ? raw[y * PAK_WIDTH + x + 1] : -1);
  const climateAt = etherClimateIndex(groundClimateIndex(bayClimate));
  const span = HEIGHTMAP_DIMENSION - 1;
  const fields = new Map();
  const fieldOf = (px, py) => {
    const key = (px + 16384) * 32768 + (py + 16384);
    let f = fields.get(key);
    if (f) { fields.delete(key); fields.set(key, f); return f; }
    f = meanGroundField(law, px, py, landforms);
    if (fields.size >= 64) fields.delete(fields.keys().next().value);
    fields.set(key, f);
    return f;
  };
  const tops = new Map();
  return {
    climateAt,
    groundAt(x, z) {
      const px = Math.floor(x / TERRAIN_SIZE), row = Math.floor(z / TERRAIN_SIZE), py = MAX_MAP_PIXEL_Y - 1 - row;
      const sx = (x / TERRAIN_SIZE - px) * span, sy = (z / TERRAIN_SIZE - row) * span;
      return metresOfUnits(fieldOf(px, py)(sx, sy));
    },
    topAt(px, py) {
      const table = climates();
      const key = ((px + 16384) * 32768 + (py + 16384)) * 2 + (table ? 1 : 0);
      let t = tops.get(key);
      if (t === undefined) {
        t = metresOfUnits(groundTopOf(law, px, py, landforms, table));
        if (tops.size >= 65536) tops.delete(tops.keys().next().value);
        tops.set(key, t);
      }
      return t;
    },
  };
}
