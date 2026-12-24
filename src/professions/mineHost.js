// @ts-check
import { veins, boulders, nodeKey, VEIN_TABLES, dungeonVeins, dveinKey } from '../net/nodeLaw.js';
import { duskVeins, sveinKey } from '../net/dusk/duskLaw.js';
import { tierOpen, TIER_RANKS, PROF_RANK_MAX, pickAxeBand, minedMaterial, storesFullIn, goneIn, fullWordsIn, GROUND_WHERE, GROUND_WHERE_WORDS, SURVEYOR } from '../net/professionLaw.js';
import { natureStandsAt, groundAt, insideRocks } from '../world/terrainNature.js';
import { WORLD_MAP_TILE_DIM } from '../world/terrainTiles.js';
import { TERRAIN_SIZE } from '../world/terrainSampler.js';
import { createMineAct } from './mineAct.js';
import { FT } from './foragingLaw.js';
import { foragingActRefusal, foragingToolIn, actChecksRefusal } from './foragingInstall.js';
import { materialLabel } from './profItems.js';
import { templateByIndex } from '../items/itemTemplates.js';
import { liveStat } from '../characters/statMods.js';
import { getPref } from '../ui/uiPrefs.js';
import { MOTHERLODE_TIER, MOTHERLODE_RANK } from '../net/motherlodeLaw.js';
import { MOTHERLODE_TEXT } from '../net/motherlodeBook.js';
import { noteAct } from '../systems/questlines/qlActs.js';
import { mineVeins, cveinKey } from '../net/mine/mineVeins.js';
import { mineLayout } from '../net/mine/mineLayout.js';

export const ORE_FLAT_ARCHIVE = 254;
export const LODESTONE_RECORD = 66;
export const ORE_WASH = Object.freeze({
  'metal:copper': Object.freeze([1.9, 1.0, 0.45]),
  'metal:lodestone': Object.freeze([1.25, 0.6, 0.5]),
  'metal:silver': Object.freeze([1.6, 1.65, 1.8]),
  'metal:platinum': Object.freeze([1.75, 1.6, 1.05]),
  'ore:moonstone': Object.freeze([1.25, 1.55, 2.4]),
  'ore:dwarven': Object.freeze([1.75, 1.5, 0.4]),
  'ore:mithril': Object.freeze([0.55, 1.45, 1.6]),
  'ore:adamantium': Object.freeze([1.35, 0.6, 1.85]),
  'ore:ebony': Object.freeze([0.32, 0.28, 0.42]),
  'ore:orichalcum': Object.freeze([0.7, 1.7, 0.5]),
  'ore:duskglass': Object.freeze([0.55, 1.15, 2.7]),
});
export const mineWash = (node) => (node.what === 'boulder' ? null : ORE_WASH[node.material] ?? null);
export const ORE_DYE = 1;
export const VEIN_FLATS = 3;
export const VEIN_SCALE = 2.2;
export const VEIN_SPREAD = 0.45;
export const STONE_FLATS = 3;
export const STONE_SCALE = 1.8;
export const BOULDER_LIFT = 0.4;
export const ROCK_OFFSET = 0.4;
// Two rock-field nodes stay at least this far apart (m), on one piece's different sides or on two pieces.
export const NODE_SPACING_M = 6;
export const FOOT_INSET_M = 0.5;
// A node on the next pixel's ground is lit but no look finds it, so a foot stays inside its own pixel.
const onPixel = (x, z) => x >= FOOT_INSET_M && x <= TERRAIN_SIZE - FOOT_INSET_M && z >= FOOT_INSET_M && z <= TERRAIN_SIZE - FOOT_INSET_M;
export const VEIN_STONE_REACH = 24;
export const PROSPECT_M = 500;
// A Prospector's dungeon marks stay shorter, since 500 m would mark nearly every vein of a dungeon.
export const PROSPECT_DEEP_M = 200;
export const PROSPECT_REACH = Object.freeze({ walk: PROSPECT_M, max: 32 });
export const DEEP_DELVER_M = 2000;
export const MINE_MARKS = Object.freeze({
  vein: Object.freeze({ w: 1.6, h: 1.3 }), boulder: Object.freeze({ w: 2.1, h: 1.5 }), dvein: Object.freeze({ w: 1.4, h: 1.2 }),
});
const PROSPECTOR_MARKS = Object.freeze({ vein: Object.freeze({ ...MINE_MARKS.vein, reach: PROSPECT_M }), dvein: Object.freeze({ ...MINE_MARKS.dvein, reach: PROSPECT_DEEP_M }) });
const DEEP_DELVER_MARK = Object.freeze({ ...MINE_MARKS.dvein, reach: DEEP_DELVER_M });
export const MOTHERLODE_FLATS = 7;
export const MOTHERLODE_SCALE = 3.3;
export const MOTHERLODE_SPREAD = 1.1;
export const MOTHERLODE_MARK = Object.freeze({ w: 3.4, h: 2.6, reach: 400 });
export const PICK_HAND = Object.freeze({ group: 'Weapons', templateIndex: 126, material: 0 });
const STRIKE_FRAMES = 5;

const TILE_M = TERRAIN_SIZE / WORLD_MAP_TILE_DIM;
/** @param {number[]} box */
export function rockFoot(box, x, z) {
  const cx = (box[0] + box[3]) / 2, cz = (box[2] + box[5]) / 2;
  let qx = Math.max(box[0], Math.min(box[3], x)), qz = Math.max(box[2], Math.min(box[5], z));
  if (qx > box[0] && qx < box[3] && qz > box[2] && qz < box[5]) {
    const d = [qx - box[0], box[3] - qx, qz - box[2], box[5] - qz];
    const m = d.indexOf(Math.min(...d));
    if (m === 0) qx = box[0]; else if (m === 1) qx = box[3]; else if (m === 2) qz = box[2]; else qz = box[5];
  }
  let dx = qx - cx, dz = qz - cz;
  const l = Math.hypot(dx, dz) || 1;
  dx /= l; dz /= l;
  return [qx + dx * ROCK_OFFSET, qz + dz * ROCK_OFFSET];
}
const toBox = (box, x, z) => Math.hypot(Math.max(box[0] - x, 0, x - box[3]), Math.max(box[2] - z, 0, z - box[5]));
export const FOOT_SIDES = 8;
function footTargets(box, x, z) {
  const cx = (box[0] + box[3]) / 2, cz = (box[2] + box[5]) / 2;
  const far = Math.max(box[3] - box[0], box[5] - box[2]) + 10;
  const toward = Math.atan2(z - cz, x - cx);
  const sides = [];
  for (let k = 0; k < FOOT_SIDES; k++) {
    const a = (k * 2 * Math.PI) / FOOT_SIDES;
    sides.push({ a, off: Math.abs(Math.atan2(Math.sin(a - toward), Math.cos(a - toward))) });
  }
  sides.sort((p, q) => p.off - q.off || p.a - q.a);
  return [[x, z], ...sides.map(({ a }) => [cx + Math.cos(a) * far, cz + Math.sin(a) * far])];
}
// A stone tile whose stand lies inside a rock piece is skipped, since no look could reach a vein there.
function nearestStone(samples, tilemap, locationRect, tx, ty, reach, rocks, clear = null, beach = null, taken = []) {
  let best = null, bestD = Infinity;
  for (let dy = -reach; dy <= reach; dy++) {
    for (let dx = -reach; dx <= reach; dx++) {
      const d = dx * dx + dy * dy;
      if (d >= bestD || d > reach * reach) continue;
      const x = tx + dx, y = ty + dy;
      if (x < 0 || y < 0 || x >= WORLD_MAP_TILE_DIM || y >= WORLD_MAP_TILE_DIM) continue;
      if ((tilemap[y * WORLD_MAP_TILE_DIM + x] & 0x3f) !== 3) continue;
      const at = natureStandsAt(samples, tilemap, locationRect, x, y, clear, beach);
      if (at && !insideRocks(rocks, at.x, at.z) && !taken.some((t) => Math.hypot(t[0] - at.x, t[1] - at.z) < NODE_SPACING_M / 2)) { best = at; bestD = d; }
    }
  }
  return best;
}

/** @param {{ px: number, py: number, day: number, climate: number, region?: number|null, confirmed?: boolean, surveyed?: boolean, samples: Float32Array, tilemap: Uint8Array, locationRect?: any, rocks?: number[][], near?: number[][], verge?: ((x: number, z: number, reach: number) => boolean)|null, beach?: ?Float32Array }} p */
export function standMineNodes({ px, py, day, climate, region = null, confirmed = false, surveyed = false, samples, tilemap, locationRect = null, rocks = [], near = [], verge = null, beach = null }) {
  const out = [];
  const pieces = rocks ?? [];
  const solid = near?.length ? [...pieces, ...near] : pieces;
  const clear = verge ? (x, z) => verge(x, z, MINE_MARKS.vein.w / 2) : null;
  const taken = [];
  const claim = (x, z) => {
    const order = pieces.map((b, i) => ({ i, d: toBox(b, x, z) })).sort((a, b) => a.d - b.d || a.i - b.i);
    for (const { i } of order) {
      for (const [tx, tz] of footTargets(pieces[i], x, z)) {
        const foot = rockFoot(pieces[i], tx, tz);
        if (!onPixel(foot[0], foot[1]) || insideRocks(solid, foot[0], foot[1])) continue;
        if (taken.some((t) => Math.hypot(t[0] - foot[0], t[1] - foot[1]) < NODE_SPACING_M)) continue;
        taken.push(foot);
        return { rock: pieces[i], foot };
      }
    }
    return null;
  };
  // Boulders claim rock pieces before veins, so a vein with no piece left sits on the stone beside the field.
  const stones = [];
  for (const b of boulders({ x: px, y: py, day, climate })) {
    const claimed = claim(b.u * TERRAIN_SIZE, b.v * TERRAIN_SIZE);
    if (!claimed) continue;
    const { rock, foot: [fx, fz] } = claimed;
    const g = groundAt(samples, fx, fz);
    stones.push({ key: nodeKey({ kind: 'boulder', x: px, y: py, day, slot: b.slot }), what: 'boulder', slot: b.slot, tier: b.tier, material: b.material, local: [fx, g, fz], rock, lift: BOULDER_LIFT });
  }
  if (VEIN_TABLES[climate]) {
    for (const v of veins({ x: px, y: py, day, climate, region, confirmed, surveyed })) {
      const x = v.u * TERRAIN_SIZE, z = v.v * TERRAIN_SIZE;
      const claimed = claim(x, z);
      const rock = claimed?.rock ?? null;
      let local = null;
      if (claimed) {
        const [fx, fz] = claimed.foot;
        local = [fx, groundAt(samples, fx, fz), fz];
      }
      if (!local) {
        const apart = (a) => (a && !taken.some((t) => Math.hypot(t[0] - a.x, t[1] - a.z) < NODE_SPACING_M / 2) ? a : null);
        const tx = Math.min(WORLD_MAP_TILE_DIM - 1, Math.floor(v.u * WORLD_MAP_TILE_DIM));
        const ty = Math.min(WORLD_MAP_TILE_DIM - 1, Math.floor(v.v * WORLD_MAP_TILE_DIM));
        const outside = (a) => (a && !insideRocks(solid, a.x, a.z) ? a : null);
        const at = apart(nearestStone(samples, tilemap, locationRect, tx, ty, VEIN_STONE_REACH, solid, clear, beach, taken)) ?? apart(outside(natureStandsAt(samples, tilemap, locationRect, tx, ty, clear, beach)));
        if (at) { local = [at.x, at.y, at.z]; taken.push([at.x, at.z]); }
      }
      if (!local) continue;
      out.push({ key: nodeKey({ kind: 'vein', x: px, y: py, day, slot: v.slot }), what: 'vein', slot: v.slot, tier: v.tier, material: v.material, signature: v.signature, local, rock: rock ?? null, lift: 0.5 });
    }
  }
  out.push(...stones);
  return out;
}
const LODE_SEARCH_STEP = 4;
// Tiles are walked nearest the heart first with a fixed tie order, so every client places the lode in the same
// place.
function standAnywhere(samples, tilemap, locationRect, rocks, clear = null, beach = null) {
  const c = Math.floor(WORLD_MAP_TILE_DIM / 2);
  const tiles = [];
  for (let y = LODE_SEARCH_STEP / 2; y < WORLD_MAP_TILE_DIM; y += LODE_SEARCH_STEP) {
    for (let x = LODE_SEARCH_STEP / 2; x < WORLD_MAP_TILE_DIM; x += LODE_SEARCH_STEP) tiles.push({ x, y, d: (x - c) ** 2 + (y - c) ** 2 });
  }
  tiles.sort((a, b) => a.d - b.d || a.y - b.y || a.x - b.x);
  for (const { x, y } of tiles) {
    const at = natureStandsAt(samples, tilemap, locationRect, x, y, clear, beach);
    if (at && onPixel(at.x, at.z) && !insideRocks(rocks, at.x, at.z)) return at;
  }
  return null;
}
/** @param {{ lodes: any[], samples: Float32Array, tilemap: Uint8Array, locationRect?: any, rocks?: number[][], near?: number[][], taken?: number[][], verge?: ((x: number, z: number, reach: number) => boolean)|null, beach?: ?Float32Array }} p */
export function standMotherlodes({ lodes, samples, tilemap, locationRect = null, rocks = [], near = [], taken = [], verge = null, beach = null }) {
  const out = [];
  const pieces = rocks ?? [];
  const solid = near?.length ? [...pieces, ...near] : pieces;
  const stone = verge ? (x, z) => verge(x, z, MOTHERLODE_MARK.w / 2) : null;
  const clear = (x, z) => onPixel(x, z) && !insideRocks(solid, x, z) && ![...taken, ...out.map((n) => n.local)].some((t) => Math.hypot(t[0] - x, t[2] - z) < NODE_SPACING_M);
  for (const lode of lodes ?? []) {
    const cx = TERRAIN_SIZE / 2, cz = TERRAIN_SIZE / 2;
    let local = null, rock = null;
    const order = pieces.map((b, i) => ({ i, d: toBox(b, cx, cz) })).sort((a, b) => a.d - b.d || a.i - b.i);
    for (const { i } of order) {
      for (const [tx, tz] of footTargets(pieces[i], cx, cz)) {
        const foot = rockFoot(pieces[i], tx, tz);
        if (!clear(foot[0], foot[1])) continue;
        local = [foot[0], groundAt(samples, foot[0], foot[1]), foot[1]];
        rock = pieces[i];
        break;
      }
      if (local) break;
    }
    if (!local) {
      const t = Math.floor(WORLD_MAP_TILE_DIM / 2);
      const free = (a) => (a && onPixel(a.x, a.z) && !insideRocks(solid, a.x, a.z) ? a : null);
      const at = nearestStone(samples, tilemap, locationRect, t, t, VEIN_STONE_REACH, solid, stone, beach) ?? free(natureStandsAt(samples, tilemap, locationRect, t, t, stone, beach))
        ?? standAnywhere(samples, tilemap, locationRect, solid, stone, beach);
      if (free(at)) local = [at.x, at.y, at.z];
    }
    if (!local) continue;
    out.push({ key: lode.key, what: 'motherlode', slot: lode.k, tier: MOTHERLODE_TIER, material: lode.material, local, rock, lift: 0.9, lode });
  }
  return out;
}
export const DUNGEON_SKIP = Object.freeze(['inside', 'town', 'daylight', 'sea']);
/** A Duskglass vein stands by an interior marker (world/dusk/duskDungeon.js duskVeinMarkers). */
const DUSK_WALL = Object.freeze({ inner: true });
/** `dusk`: a Dusk Dungeon's run, whose Duskglass veins stand beside the dungeon's own (net/dusk/duskLaw.js).
 *  @param {{ dungeon: number, day: number, climate: number, confirmed?: boolean, dusk?: number|null, own?: boolean, wall: (marker: number, bearing: number, opts?: { inner?: boolean }) => (number[]|null) }} p */
export function standDungeonVeins({ dungeon, day, climate, confirmed = false, dusk = null, own = true, wall }) {
  const out = [];
  for (const v of dusk ? duskVeins({ run: dusk }) : []) {
    const at = wall(v.marker, v.bearing, DUSK_WALL);
    if (at) out.push({ key: sveinKey({ run: dusk, slot: v.slot }), what: 'dvein', slot: v.slot, tier: v.tier, material: v.material, local: at, lift: 0.4, reach: 2.5, star: true });
  }
  for (const v of own ? dungeonVeins({ dungeon, day, climate, confirmed }) : []) {
    const at = wall(v.marker, v.bearing);
    if (!at) continue;
    out.push({ key: dveinKey({ dungeon, day, slot: v.slot }), what: 'dvein', slot: v.slot, tier: v.tier, material: v.material, local: at, lift: 0.4, reach: 2.5 });
  }
  return out;
}
const CAVE_VEIN_OFF_M = 1.35;
/**
 * BUNNYFALL (2026-12-03, deep caverns): `ray(origin, dir, max)` - the distance to the stood cave's rock (the collider's
 * raycast), or Infinity. A cavern's walls wander off its plan, so with a ray each glint is moved onto the built rock: the
 * wall found from 3 m inside along the vein's facing, the floor found under that; a miss keeps the plan's spot. The
 * relay and the account service keep using the plan's `vein.at`.
 * @param {{ mine: number, reset: number, ray?: ((o: number[], d: number[], max: number) => number) | null }} p
 */
export function standCaveVeins({ mine, reset, ray = null }) {
  const L = mineLayout(mine, reset);
  const where = new Map();
  L.sections.forEach((sec, s) => sec.chambers.forEach((ch, c) => where.set(ch.id, { s, c, floor: ch.c[1] })));
  const snap = L.gen === 'cavern' && typeof ray === 'function';
  return mineVeins(L).map((v) => {
    const w = where.get(v.chamber) ?? { s: 0, c: 0, floor: v.at[1] - 1 };
    const local = [v.at[0] + v.n[0] * CAVE_VEIN_OFF_M, w.floor, v.at[2] + v.n[2] * CAVE_VEIN_OFF_M];
    if (snap) {
      const o = [v.at[0] + v.n[0] * 3, v.at[1] + 0.2, v.at[2] + v.n[2] * 3];
      const d = ray(o, [-v.n[0], 0, -v.n[2]], 6);
      if (Number.isFinite(d)) { local[0] = o[0] - v.n[0] * (d - CAVE_VEIN_OFF_M); local[2] = o[2] - v.n[2] * (d - CAVE_VEIN_OFF_M); }
      const top = v.at[1] + 1, f = ray([local[0], top, local[2]], [0, -1, 0], 4);
      if (Number.isFinite(f)) local[1] = top - f;
    }
    return { key: cveinKey({ mine, reset, slot: v.slot }), what: 'cvein', slot: v.slot, tier: v.tier, material: v.material, local, lift: 0.4, reach: 2.5, s: w.s, c: w.c };
  });
}
export function mineFlats(node) {
  const [x, y, z] = node.local;
  const n = node.what === 'boulder' ? STONE_FLATS : node.what === 'motherlode' ? MOTHERLODE_FLATS : VEIN_FLATS;
  const out = [];
  for (let i = 0; i < n; i++) {
    const a = node.slot * 1.7 + (i * 2 * Math.PI) / n;
    const r = i === 0 ? 0 : node.what === 'dvein' || node.what === 'cvein' ? VEIN_SPREAD / 2 : node.what === 'motherlode' ? MOTHERLODE_SPREAD : VEIN_SPREAD;
    out.push([x + Math.cos(a) * r, y, z + Math.sin(a) * r]);
  }
  return out;
}
export function mineRecord(node) {
  if (node.what === 'boulder') return LODESTONE_RECORD;
  const m = minedMaterial(node.material);
  const t = m?.group ? templateByIndex(m.templateIndex) : null;
  return Number.isInteger(t?.worldTextureRecord) ? t.worldTextureRecord : LODESTONE_RECORD;
}

/** @param {{ node: any, taken: boolean, counting: boolean, rank: number, pick: boolean, storesFull: (key: string) => boolean, fullWords?: string }} o */
export function minePlan({ node, taken, counting, rank, pick, storesFull, fullWords = 'Stores full' }) {
  const harvest = node.what === 'boulder' ? 'stone' : 'ore';
  const name = node.what === 'boulder' ? 'the stone' : materialLabel(node.material);
  const verb = node.what === 'boulder' ? 'Quarry the stone' : `Mine ${name}`;
  const rankWord = `Mining ${rank}`;
  if (taken) return { harvest, verb: `${node.what === 'boulder' ? 'The stone' : name} · worked today`, rest: '', ready: false };
  if (counting) return { harvest, verb, rest: 'being counted', ready: false };
  if (!tierOpen(rank, node.tier)) return { harvest, verb, rest: `needs Mining ${TIER_RANKS[node.tier - 1]}`, ready: false, needsRank: TIER_RANKS[node.tier - 1] };
  if (!pick) return { harvest, verb, rest: 'needs a Pick-Axe', ready: false };
  if (storesFull(node.material)) return { harvest, verb, rest: `${fullWords} - ${materialLabel(node.material)}`, ready: false };
  return { harvest, verb, rest: rankWord, ready: true };
}

/** @param {{ node: any, taken: boolean, counting: boolean, found: boolean, rank: number, pick: boolean, storesFull: (key: string) => boolean, fullWords?: string }} o */
export function motherlodePlan({ node, taken, counting, found, rank, pick, storesFull, fullWords = 'Stores full' }) {
  const name = materialLabel(node.material);
  const verb = `Strike the Motherlode of ${name}`;
  if (taken) return { harvest: 'ore', verb: 'The Motherlode: struck today', rest: '', ready: false };
  if (counting) return { harvest: 'ore', verb, rest: 'being counted', ready: false };
  if (found) return { harvest: 'ore', verb, rest: 'your Motherlode today is found', ready: false };
  if (rank < MOTHERLODE_RANK) return { harvest: 'ore', verb, rest: `needs Mining ${MOTHERLODE_RANK}`, ready: false, needsRank: MOTHERLODE_RANK };
  if (!pick) return { harvest: 'ore', verb, rest: 'needs a Pick-Axe', ready: false };
  if (storesFull(node.material)) return { harvest: 'ore', verb, rest: `${fullWords} - ${name}`, ready: false };
  return { harvest: 'ore', verb, rest: `Mining ${rank}`, ready: true };
}

export const mineNodeName = (n) => (n.what === 'boulder' ? 'Boulder' : n.what === 'motherlode' ? `Motherlode of ${materialLabel(n.material).replace(/ Ore$/, '')}` : `${materialLabel(n.material).replace(/ Ore$/, '')} Vein`);

export const pickHandFrame = (swing) => (swing > 0 ? { state: 'StrikeDown', frame: Math.min(STRIKE_FRAMES - 1, Math.floor((1 - swing) * STRIKE_FRAMES)) } : { state: 'Idle', frame: 0 });

const CAVE_CLOSED = new Set(['no-node', 'day-full', 'node-taken', 'bad-node']);

/**
 * @param {{ book: any, lodes?: any, marks?: any, cave?: (() => ({ id: number, reset: number, ray?: ((o: number[], d: number[], max: number) => number) } | null)) | null, struck?: ((node: any) => void) | null }} deps
 * @returns {import('./gatherHost.js').GatherKind}
 */
export function mineKind({ book, lodes = null, marks = null, cave = null, struck = null }) {
  const harvestOf = (n) => (n.what === 'boulder' ? 'stone' : 'ore');
  let lastCave = /** @type {any} */ (null);
  const closedCave = new Set();
  const gone = (n) => closedCave.has(n.key) || goneIn(book, n.key, harvestOf(n)) || (n.what === 'motherlode' && !!lodes?.found?.());
  return {
    id: 'mine',
    professions: Object.freeze(['mining']),
    nodesOf({ px, py, day, info, confirmed, specs, entry, near }) {
      const stone = {
        samples: entry.samples, tilemap: entry.tilemap, locationRect: entry.locationRect ?? entry.wodSite ?? null, rocks: entry.rocks ?? [],
        near: near ?? [],
        beach: entry.beach ?? null,
        verge: entry.verge ?? null,
      };
      const surveyed = specs?.('mining')?.[100] === SURVEYOR;
      const nodes = standMineNodes({ px, py, day, climate: info.climate, region: info.region, confirmed, surveyed, ...stone });
      const here = lodes?.standingOn?.(px, py) ?? [];
      return here.length ? [...nodes, ...standMotherlodes({ lodes: here, ...stone, taken: nodes.map((n) => n.local) })] : nodes;
    },
    dungeonNodesOf({ dungeon, day, info, confirmed, wall }) {
      const m = cave?.() ?? null;
      if (m && m.id === dungeon) return standCaveVeins({ mine: m.id, reset: m.reset, ray: m.ray ?? null });
      return standDungeonVeins({ dungeon, day, climate: info.climate, confirmed, dusk: info.dusk ?? null, own: info.own !== false, wall });
    },
    flatsOf: (n) => [{ archive: ORE_FLAT_ARCHIVE, record: mineRecord(n), scale: n.what === 'boulder' ? STONE_SCALE : n.what === 'motherlode' ? MOTHERLODE_SCALE : VEIN_SCALE, centers: mineFlats(n), tint: mineWash(n), dye: mineWash(n) ? ORE_DYE : 0 }],
    gone,
    mark(n, { specs }) {
      if (gone(n)) return null;
      if (n.what === 'motherlode') return MOTHERLODE_MARK;
      if (n.what === 'dvein' && (n.star || specs('mining')[50] === 'deep-delver')) return DEEP_DELVER_MARK;   // a Duskglass vein shows across its Dusk Dungeon
      return (specs('mining')[50] === 'prospector' && PROSPECTOR_MARKS[n.what]) || MINE_MARKS[n.what] || MINE_MARKS.vein;
    },
    overworldOne: (n, { specs }) => (n.what === 'vein' && specs('mining')[50] === 'prospector' ? mineNodeName(n) : null),
    markReach: ({ specs }) => (specs('mining')[50] === 'prospector' ? PROSPECT_REACH : null),
    tools: Object.freeze([FT.PickAxe]),
    goneSound: 'rubble',
    cracks: true,
    chunkOf: (n, entry = null) => ({
      archive: ORE_FLAT_ARCHIVE, record: mineRecord(n), tint: mineWash(n), dye: mineWash(n) ? ORE_DYE : 0, floor: n.local[1],
      ground: n.what !== 'dvein' && n.what !== 'cvein' && entry?.samples ? (x, z) => groundAt(entry.samples, x, z) : null,
    }),
    where: (n) => (n.what === 'dvein' || n.what === 'cvein' ? null : actChecksRefusal(GROUND_WHERE, GROUND_WHERE_WORDS)),
    nodeName: mineNodeName,
    plan(n, { entity, rank }) {
      if (n.what === 'motherlode') {
        const plan = motherlodePlan({
          node: n, taken: book.taken(n.key, 'ore'), counting: book.counting(n.key, 'ore'), found: !!lodes?.found?.(), rank: rank('mining'),
          pick: !!foragingToolIn(entity, FT.PickAxe), storesFull: (key) => storesFullIn(book, key), fullWords: fullWordsIn(book),
        });
        return { ...plan, profession: 'mining' };
      }
      const plan = minePlan({
        node: n, taken: book.taken(n.key, harvestOf(n)), counting: book.counting(n.key, harvestOf(n)), rank: rank('mining'),
        pick: !!foragingToolIn(entity, FT.PickAxe), storesFull: (key) => storesFullIn(book, key), fullWords: fullWordsIn(book),
      });
      return { ...plan, profession: 'mining' };
    },
    start(n, plan, { entity, rank }) {
      if (n.what === 'cvein') lastCave = n;
      const refusal = foragingActRefusal(FT.PickAxe, n.what === 'dvein' || n.what === 'cvein' ? DUNGEON_SKIP : null);
      if (refusal) return { refused: refusal };
      const watch = n.what === 'motherlode' ? lodes?.watchFor?.(n.lode.x, n.lode.y) ?? null : null;
      if (n.what === 'motherlode' && !watch) return { refused: MOTHERLODE_TEXT.watch };
      return {
        act: createMineAct({
          tier: n.tier, band: pickAxeBand({ intelligence: liveStat(entity, 'intelligence'), agility: liveStat(entity, 'agility') }),
          master: rank('mining') >= PROF_RANK_MAX, gentle: getPref('gentleActs') === true,
        }),
        harvest: plan.harvest, tool: foragingToolIn(entity, FT.PickAxe), profession: 'mining', label: '',
        ...(n.what === 'boulder' ? {} : { material: n.material }),
        hand: (a) => (a.tool ? { ...PICK_HAND, ...pickHandFrame(a.act.swing) } : null),
        // The receipt is asked again when the act ends, taking the newest one then held, else the start
        // receipt.
        ...(watch ? { ask: () => ({ watch: lodes?.watchFor?.(n.lode.x, n.lode.y, 0) ?? watch }) } : {}),
      };
    },
    refused(key, error) {
      if (lastCave?.key === key) lastCave = null;
      if (typeof key === 'string' && key.startsWith('cvein:') && CAVE_CLOSED.has(String(error))) closedCave.add(key);
      if (typeof key === 'string' && key.startsWith('mlode:')) lodes?.refused?.(key, error);
    },
    answered(d, toast, o = {}) {
      noteAct('ore-mined');
      if (lastCave && (d?.node === undefined || d.node === lastCave.key)) { const n = lastCave; lastCave = null; try { struck?.(n); } catch (e) { console.warn('[mine] struck', e); } }
      if (!d?.motherlode) return;
      lodes?.heard?.(d);
      const line = d.marks ? marks?.strikeLine?.(d.marks) ?? null : null;
      if (typeof line === 'string' && line && o?.hauled !== true) toast(line);
    },
    cleanNote: () => ' (every strike on the glint)',
    title: () => 'Miner',
  };
}
