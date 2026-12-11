// @ts-check
// BUNNYFALL: what a calling room (callingRoomHost.js) reads of the world outside it: the account service, the Bay's
// land and regions for the Loom's map (the political map, with the heightmap's relief where the world has one), a
// town's map pixel and each region's middle. Kept out of the world hosts.
import { callingHallRead, callingRead } from '../net/accountClient.js';
import { MAP_WIDTH, MAP_HEIGHT } from '../formats/woodsFile.js';

// The regions' middles are found on a coarse grid of the political map: every STEP-th pixel.
const STEP = 4;
// The political map's sea value: every pixel the heightmap calls sea (under 3) carries it, and no other does.
const SEA_POLITIC = 64;
// The height given to land when the world has no heightmap to read (the test town).
const PLAIN_LAND = 60;

/**
 * @param {{ io: () => any, character: () => string | null, woods: () => any, maps: any, townOfMapId: Map<number, any> }} o
 */
export function createCallingWorld({ io, character, woods, maps, townOfMapId }) {
  /** @type {Map<number, { u: number, v: number }> | null} */
  let centres = null;
  function regionCentres() {
    if (centres) return centres;
    const sum = new Map();
    for (let y = 0; y < MAP_HEIGHT; y += STEP) for (let x = 0; x < MAP_WIDTH; x += STEP) {
      if (maps.getPoliticIndex(x, y) === SEA_POLITIC) continue;
      const r = maps.getRegionIndexAt(x, y);
      const s = sum.get(r) ?? [0, 0, 0];
      s[0] += x; s[1] += y; s[2]++;
      sum.set(r, s);
    }
    centres = new Map([...sum].map(([r, s]) => [r, { u: (s[0] / s[2] + 0.5) / MAP_WIDTH, v: (s[1] / s[2] + 0.5) / MAP_HEIGHT }]));
    return centres;
  }
  return {
    io,
    hall: (/** @type {any} */ i, /** @type {string} */ tag) => callingHallRead(i, tag),
    chronicle: (/** @type {any} */ i) => callingRead(i, character()),
    land(/** @type {number} */ u, /** @type {number} */ v) {
      const x = Math.min(MAP_WIDTH - 1, Math.floor(u * MAP_WIDTH)), y = Math.min(MAP_HEIGHT - 1, Math.floor(v * MAP_HEIGHT));
      if (maps.getPoliticIndex(x, y) === SEA_POLITIC) return 0;
      return Math.max(1, woods()?.getHeightMapValue?.(x, y) ?? PLAIN_LAND);
    },
    region: (/** @type {number} */ u, /** @type {number} */ v) => maps.getRegionIndexAt(Math.min(MAP_WIDTH - 1, Math.floor(u * MAP_WIDTH)), Math.min(MAP_HEIGHT - 1, Math.floor(v * MAP_HEIGHT))),
    townPixel: (/** @type {number} */ mapId) => { const tw = townOfMapId.get(mapId >>> 0); return tw ? { px: tw.px, py: tw.py } : null; },
    regionCentre: (/** @type {number} */ region) => regionCentres().get(region) ?? null,
  };
}
