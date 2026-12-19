// @ts-check
// The World Map's model of the Bay: heights on the far ring's law, the ground record and archive per map pixel, the
// discovered places, the regions, the trees and the stand-in houses. Pure: it reads the host's own woods, maps, roads
// and mapDict, so the map matches the world the player walks (Tamriel and Ether edits included).
import { ringHeight } from '../../render/farRing.js';
import { riverNet } from '../../world/riverField.js';
import { riverPathMasks } from '../../world/riverMap.js';
import { cliffFadeAt } from '../../world/landforms.js';
import { TERRAIN_SIZE } from '../../world/terrainSampler.js';
import { CLIMATES, LOCATION_TYPES, getPixelFromPixelID, getWorldClimateSettings, REGION_NAMES } from '../../formats/mapsFile.js';
import { TREE_RECORDS } from '../../world/terrainNature.js';

export const MAP_RELIEF = 24;
export const MESH_STEP = 2;
export const GROUND_ARCHIVES = Object.freeze([2, 102, 302, 402]);
export const WATER = 0, DIRT = 1, GRASS = 2, STONE = 3;
const KIND_OF_TYPE = Object.freeze({
  [LOCATION_TYPES.TownCity]: 'city', [LOCATION_TYPES.TownHamlet]: 'town', [LOCATION_TYPES.TownVillage]: 'village',
  [LOCATION_TYPES.DungeonLabyrinth]: 'dungeon', [LOCATION_TYPES.DungeonKeep]: 'dungeon',
  [LOCATION_TYPES.HomeFarms]: 'home', [LOCATION_TYPES.HomeWealthy]: 'home', [LOCATION_TYPES.HomePoor]: 'home',
  [LOCATION_TYPES.ReligionTemple]: 'temple', [LOCATION_TYPES.Graveyard]: 'graveyard',
});
const TOWN_RADIUS = Object.freeze({ city: 3.2, town: 1.8, village: 1.1 });
/** Trees per map pixel by climate (two tries a pixel, the second at 60%). */
export const TREE_DENSITY = Object.freeze({
  [CLIMATES.Woodlands]: 0.55, [CLIMATES.Rainforest]: 0.75, [CLIMATES.HauntedWoodlands]: 0.6, [CLIMATES.MountainWoods]: 0.5,
  [CLIMATES.Swamp]: 0.4, [CLIMATES.Subtropical]: 0.22, [CLIMATES.Desert]: 0.025, [CLIMATES.Desert2]: 0.04, [CLIMATES.Mountain]: 0.12,
});
const TREE_LINE_BYTE = 104;

/** @param {number} ix @param {number} iy @param {number} s */
export const hash2 = (ix, iy, s) => {
  let h = (Math.imul(ix | 0, 374761393) ^ Math.imul(iy | 0, 668265263) ^ Math.imul(s | 0, 1442695041)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16; return (h >>> 0) / 4294967296;
};
/** @param {number} x @param {number} y @param {number} s */
export const valueNoise = (x, y, s) => {
  const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
  const a = hash2(ix, iy, s), b = hash2(ix + 1, iy, s), c = hash2(ix, iy + 1, s), d = hash2(ix + 1, iy + 1, s);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
};

/**
 * The ground record of a land pixel: dirt on beaches and in thin patches, grass most of the way, stone up high.
 * @param {number} x @param {number} y @param {number} byte the WOODS height byte @param {number} seaDist pixels to water
 * @returns {0|1|2|3}
 */
export function groundRecordAt(x, y, byte, seaDist) {
  if (seaDist <= 0) return WATER;
  if (seaDist <= 1) return DIRT;
  let w = 0.55 + (valueNoise(x * 0.16, y * 0.16, 3) - 0.5) * 1.1 + (valueNoise(x * 0.55, y * 0.55, 4) - 0.5) * 0.4;
  if (byte > 66) w += (byte - 66) / 40;
  return w < 0.34 ? DIRT : w > 0.9 ? STONE : GRASS;
}

/** Distance in pixels (4-neighbour) from every cell to the nearest cell where `src` is 1. @param {Uint8Array} src */
export function distanceField(src, w, h) {
  const n = w * h, d = new Int16Array(n).fill(-1), q = new Int32Array(n); let head = 0, tail = 0;
  for (let i = 0; i < n; i++) if (src[i]) { d[i] = 0; q[tail++] = i; }
  while (head < tail) {
    const i = q[head++], x = i % w, y = (i / w) | 0, nd = d[i] + 1;
    if (x > 0 && d[i - 1] < 0) { d[i - 1] = nd; q[tail++] = i - 1; }
    if (x < w - 1 && d[i + 1] < 0) { d[i + 1] = nd; q[tail++] = i + 1; }
    if (y > 0 && d[i - w] < 0) { d[i - w] = nd; q[tail++] = i - w; }
    if (y < h - 1 && d[i + w] < 0) { d[i + w] = nd; q[tail++] = i + w; }
  }
  return d;
}

/**
 * @typedef {typeof KIND_OF_TYPE[keyof typeof KIND_OF_TYPE]} PlaceKind
 * @typedef {{ id: number, x: number, y: number, kind: PlaceKind, name: string, region: number, regionName: string, summary: any }} Place
 * @typedef {{ id: number, name: string, n: number, cx: number, cy: number, adj: Set<number>, labelled: boolean }} Region
 * @typedef {{ x: number, y: number, archive: number, pick: number, size: number, thin: number }} Tree
 * @typedef {{ x: number, y: number, w: number, d: number, h: number, rot: number, roof: boolean, wall: number, roofCol: number }} House
 */

/**
 * One location as a World Map place, or null when it is not a kind the map shows, lies off the map, or has no name.
 * @param {any} maps @param {any} s a mapDict summary @param {number} id
 * @param {{ w?: number, h?: number, names?: Map<number, string[]> }} [o] `names` caches each region's map names
 * @returns {Place|null}
 */
export function placeOfSummary(maps, s, id, { w = 1000, h = 500, names = new Map() } = {}) {
  const kind = KIND_OF_TYPE[s?.locationType];
  if (!kind) return null;
  const { x, y } = getPixelFromPixelID(s.id);
  if (x < 0 || y < 0 || x >= w || y >= h) return null;
  if (!names.has(s.regionIndex)) names.set(s.regionIndex, maps?.getRegion?.(s.regionIndex)?.mapNames ?? []);
  const name = String(names.get(s.regionIndex)[s.mapIndex] ?? '');
  if (!name) return null;
  return { id, x, y, kind, name, region: s.regionIndex, regionName: REGION_NAMES[s.regionIndex] ?? '', summary: s };
}

/**
 * @param {object} o
 * @param {{ heightMapBuffer: Uint8Array, getHeightMapValue?: (x: number, y: number) => number }} o.woods
 * @param {{ getClimateIndex: (x: number, y: number) => number, getRegionIndexAt?: (x: number, y: number) => number, getPoliticIndex?: (x: number, y: number) => number, getRegion?: (r: number) => any }} o.maps
 * @param {Map<number, any>|Iterable<any>} o.mapDict
 * @param {?{ roads: Uint8Array, tracks: Uint8Array, rivers?: Uint8Array, streams?: Uint8Array }} [o.roads]
 * @param {(summary: any) => boolean} o.isDiscovered @param {boolean} [o.landforms]
 * @param {number} [o.w] @param {number} [o.h]
 */
export function buildWorldModel({ woods, maps, mapDict, roads = null, isDiscovered, landforms = false, w = 1000, h = 500 }) {
  const n = w * h, bytes = woods.heightMapBuffer;
  const byteAt = (x, y) => bytes[Math.max(0, Math.min(h - 1, y)) * w + Math.max(0, Math.min(w - 1, x))];
  const climate = new Uint8Array(n), water = new Uint8Array(n), region = new Uint8Array(n).fill(255);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x, c = maps.getClimateIndex(x, y) | 0;
    climate[i] = c >= 0 && c < 255 ? c : CLIMATES.Woodlands;
    water[i] = c === CLIMATES.Ocean || bytes[i] <= 2 ? 1 : 0;
    const r = maps.getRegionIndexAt ? maps.getRegionIndexAt(x, y) : (maps.getPoliticIndex?.(x, y) ?? 0) - 128;
    if (!water[i] && r >= 0 && r < 62) region[i] = r;
  }
  const seaDist = distanceField(water, w, h);
  const landDist = distanceField(water.map((v) => 1 - v), w, h);

  // heights at every MESH_STEP pixel, in map pixels, on the far ring's own law
  const vw = Math.floor((w - 1) / MESH_STEP) + 1, vh = Math.floor((h - 1) / MESH_STEP) + 1, height = new Float32Array(vw * vh);
  const sea = ringHeight(0, landforms);
  for (let r = 0; r < vh; r++) for (let q = 0; q < vw; q++) {
    const x = q * MESH_STEP, y = r * MESH_STEP, i = y * w + x;
    if (water[i]) { height[r * vw + q] = -(0.02 + Math.min(landDist[i], 8) * 0.006) * MAP_RELIEF; continue; }
    const fade = landforms ? cliffFadeAt(byteAt, x, y) : 1;
    height[r * vw + q] = Math.max(0.01, (ringHeight(bytes[i], landforms, fade) - sea) / TERRAIN_SIZE) * MAP_RELIEF;
  }

  const ground = new Uint8Array(n), groundArchive = new Uint8Array(n);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x;
    ground[i] = water[i] ? WATER : groundRecordAt(x, y, bytes[i], seaDist[i]);
    groundArchive[i] = Math.max(0, GROUND_ARCHIVES.indexOf(getWorldClimateSettings(climate[i]).groundArchive));
  }

  /** @type {Place[]} */
  const places = [];
  const names = new Map();
  for (const s of mapDict instanceof Map ? mapDict.values() : mapDict) {
    if (!KIND_OF_TYPE[s?.locationType] || !isDiscovered(s)) continue;
    const p = placeOfSummary(maps, s, places.length, { w, h, names });
    if (p) places.push(p);
  }

  /** @type {Region[]} */
  const regions = REGION_NAMES.slice(0, 62).map((name, id) => ({ id, name, n: 0, cx: 0, cy: 0, adj: new Set(), labelled: false }));
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x, r = region[i]; if (r === 255) continue;
    const o = regions[r]; o.n++; o.cx += x; o.cy += y;
    if (x + 1 < w && region[i + 1] !== 255 && region[i + 1] !== r) { o.adj.add(region[i + 1]); regions[region[i + 1]].adj.add(r); }
    if (y + 1 < h && region[i + w] !== 255 && region[i + w] !== r) { o.adj.add(region[i + w]); regions[region[i + w]].adj.add(r); }
  }
  for (const r of regions) { if (r.n) { r.cx /= r.n; r.cy /= r.n; } r.labelled = r.n > 400 && !/^Gen |coast|Islands in|Area$/.test(r.name); }

  const rn = riverNet(), wet = rn ? riverPathMasks(rn).rivers : roads?.rivers;   // WILD LANDS: no tree on the network's rivers
  const path = roads ? (i) => (roads.roads[i] | roads.tracks[i] | (wet?.[i] ?? 0)) : () => 0;
  const nearTown = new Uint8Array(n);
  for (const p of places) {
    const r = Math.ceil(TOWN_RADIUS[p.kind] ?? 0); if (!r) continue;
    for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) { const X = p.x + dx, Y = p.y + dy; if (X >= 0 && Y >= 0 && X < w && Y < h) nearTown[Y * w + X] = 1; }
  }
  /** @type {Tree[]} */
  const trees = [];
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    const i = y * w + x; if (water[i] || path(i) || nearTown[i] || bytes[i] > TREE_LINE_BYTE) continue;
    const dn = TREE_DENSITY[climate[i]] ?? 0, archive = getWorldClimateSettings(climate[i]).natureArchive;
    if (!dn || !TREE_RECORDS[archive]) continue;
    for (let k = 0; k < 2; k++) {
      if (hash2(x, y, 20 + k) > dn * (k ? 0.6 : 1)) continue;
      trees.push({ x: x + hash2(x, y, 40 + k) - 0.5, y: y + hash2(x, y, 50 + k) - 0.5, archive, pick: hash2(x, y, 30 + k), size: 1.5 + hash2(x, y, 60 + k) * 1.3, thin: hash2(x, y, 70 + k) });
    }
  }

  /** @type {House[]} */
  const houses = [];
  for (const p of places) {
    if (p.kind === 'dungeon') { houses.push({ x: p.x, y: p.y, w: 0.55, d: 0.55, h: 1.2, rot: hash2(p.x, p.y, 9), roof: false, wall: 0x6f6a66, roofCol: 0 }); continue; }
    if (p.kind !== 'city' && p.kind !== 'town' && p.kind !== 'village') continue;
    const desert = getWorldClimateSettings(climate[p.y * w + p.x]).climateType === 0;
    const count = { city: 18, town: 7, village: 3 }[p.kind], rad = TOWN_RADIUS[p.kind] - 0.3, inner = p.kind === 'city' ? 0.9 : 0.2;
    if (p.kind === 'city') houses.push({ x: p.x, y: p.y, w: 1.2, d: 1.2, h: 2, rot: 0.3, roof: !desert, wall: desert ? 0xcdb48a : 0xa79c8c, roofCol: 0x5c5650 });
    for (let k = 0; k < count; k++) {
      const a = hash2(p.x * 7 + k, p.y, 70) * 6.283, rr = inner + (rad - inner) * Math.sqrt(hash2(p.x, p.y * 7 + k, 71));
      houses.push({ x: p.x + Math.cos(a) * rr, y: p.y + Math.sin(a) * rr, w: 0.38 + hash2(p.x, k, 72) * 0.3, d: 0.34 + hash2(p.y, k, 73) * 0.26,
        h: 0.28 + hash2(k, p.x, 74) * 0.26, rot: hash2(k, p.y, 75) * 3.14, roof: !desert,
        wall: desert ? [0xd8c39a, 0xcfb385, 0xe0cfa8][k % 3] : [0xcbb894, 0xb9a682, 0xd3c4a2][k % 3], roofCol: [0x6e4532, 0x5d5249, 0x7c3a28, 0x4f4337][(p.x + k) % 4] });
    }
    if (p.kind === 'city') for (let k = 0; k < 16; k++) {
      const a = k / 16 * 6.283;
      houses.push({ x: p.x + Math.cos(a) * (rad + 0.35), y: p.y + Math.sin(a) * (rad + 0.35), w: 0.75, d: 0.18, h: 0.42, rot: -a, roof: false, wall: desert ? 0xc9ae80 : 0x9d958a, roofCol: 0 });
    }
  }

  return { w, h, vw, vh, height, heightBytes: bytes, water, ground, groundArchive, climate, region, seaDist, landDist, paths: roads, places, regions, trees, houses };
}

/** Height of the surface at a map point, bilinear over the mesh grid. @param {{ vw: number, vh: number, height: Float32Array }} m */
export function surfaceAt(m, x, y, relief = 1) {
  const gx = Math.max(0, Math.min(m.vw - 1.001, x / MESH_STEP)), gy = Math.max(0, Math.min(m.vh - 1.001, y / MESH_STEP));
  const q = Math.floor(gx), r = Math.floor(gy), fx = gx - q, fy = gy - r, H = m.height, vw = m.vw;
  const a = H[r * vw + q], b = H[r * vw + q + 1], c = H[(r + 1) * vw + q], d = H[(r + 1) * vw + q + 1];
  return ((a * (1 - fx) + b * fx) * (1 - fy) + (c * (1 - fx) + d * fx) * fy) * relief;
}

const KIND_RANK = Object.freeze({ city: 0, town: 1, village: 2 });
/**
 * The place a search box's words mean. An entry the list offered ("name" or "name, region") wins; then a whole name,
 * then the start of a name, then a name holding the words. Ties go to cities before towns and villages, then to the
 * nearest place to `me`.
 * @param {Place[]} places @param {string} words
 * @param {(p: Place) => string} entryOf the list's own words for a place
 * @param {{ x: number, y: number }} [me] @returns {Place|null}
 */
export function findPlace(places, words, entryOf, me = { x: 0, y: 0 }) {
  const v = String(words ?? '').trim().toLowerCase().replace(/\s+/g, ' ');
  if (!v) return null;
  const best = (list) => {
    let out = null, rank = Infinity, dist = Infinity;
    for (const p of list) {
      const r = KIND_RANK[p.kind] ?? 3, d = Math.hypot(p.x - me.x, p.y - me.y);
      if (r < rank || (r === rank && d < dist)) { out = p; rank = r; dist = d; }
    }
    return out;
  };
  for (const test of [
    (p) => entryOf(p).toLowerCase() === v,
    (p) => p.name.toLowerCase() === v,
    (p) => p.name.toLowerCase().startsWith(v),
    (p) => p.name.toLowerCase().includes(v),
  ]) {
    const hit = best(places.filter(test));
    if (hit) return hit;
  }
  return null;
}
