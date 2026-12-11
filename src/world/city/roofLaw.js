// @ts-check
// GRAND CITIES, Part 3: what each classic building's roof is laid in (docs/superpowers/specs/2026-12-06-grand-cities-design.md,
// "Roofs"). Daggerfall gives each climate four roof pictures and lays most of a capital in thatch; here a town's rank and
// its climate give a weighted set of materials (cityArt.js: slate, dark slate, pantile, grey tile, cedar shingle, the
// desert's flat plaster, or the classic picture kept), so a hamlet stays thatch and sod, a market town goes to shingle and
// tile and a capital to slate. A block picks the material its street mostly wears and each building keeps it or picks
// again by its own hash, so neighbours differ but a street keeps a family look; temples, palaces and guild halls take
// the set's best. Swapped at upload, through the building's own key resolver (withRoof): every roof face of the
// building (texture family 69, 70 in winter, at a climate base) takes the material's picture on its own UVs, which the
// pictures are painted to fit (CITY_TEX.roofSlate). Pure: the same roofs on every client.
import { CITY_ART_ARCHIVE, CITY_TEX as C } from './cityArt.js';
import { addCityTextures } from './cityTowerBuild.js';
import { towerHash, townRank } from './towerLaw.js';
import { townBuildingCount } from './storeys.js';
import { cityStyle } from './biomeLook.js';
import { homeLookPart, homeLookRemap } from '../homeLook.js';
import { homeLookOf } from '../../net/homeLaw.js';
import { SEASON } from '../climateSwaps.js';
import { BUILDING_TYPES as B } from '../buildingNames.js';

/** @typedef {'slate' | 'slateDark' | 'pantile' | 'greyTile' | 'shingle' | 'plaster'} RoofMaterial */

/** Each material's picture, and its snow twin (none: the desert's plaster, where no snow lies). */
export const ROOF_PICTURES = Object.freeze({
  slate: [C.roofSlate, C.roofSlateSnow], slateDark: [C.roofSlateDark, C.roofSlateDarkSnow], pantile: [C.roofPantile, C.roofPantileSnow],
  greyTile: [C.roofGreyTile, C.roofGreyTileSnow], shingle: [C.roofShingle, C.roofShingleSnow], plaster: [C.roofPlaster, C.roofPlaster],
});

/**
 * Every number the roofs use. `sets[style][rank]`: the materials a town of that rank and style lays, by weight
 * (`classic` keeps Daggerfall's own picture); `best[style]`: what its temples, palaces and guild halls take from a town
 * rank up; `street`: the share of a block's buildings that wear its own material.
 */
export const ROOF_LAW = Object.freeze({
  sets: Object.freeze({
    temperate: [{ classic: 1 }, { classic: 7, shingle: 3 }, { shingle: 4, pantile: 3, classic: 2, slate: 1 }, { slate: 5, slateDark: 3, pantile: 2 }, { slate: 5, slateDark: 4, pantile: 1 }],
    mountain: [{ classic: 1 }, { classic: 6, shingle: 4 }, { slateDark: 6, shingle: 3, classic: 1 }, { slateDark: 8, slate: 2 }, { slateDark: 8, slate: 2 }],
    swamp: [{ classic: 1 }, { classic: 7, shingle: 3 }, { greyTile: 4, shingle: 4, classic: 2 }, { greyTile: 5, slate: 4, slateDark: 1 }, { greyTile: 5, slate: 4, slateDark: 1 }],
    desert: [{ classic: 1 }, { classic: 1 }, { classic: 5, plaster: 5 }, { plaster: 7, classic: 3 }, { plaster: 8, classic: 2 }],
  }),
  best: Object.freeze({ temperate: 'slateDark', mountain: 'slateDark', swamp: 'slate', desert: 'plaster' }),
  street: 0.65,
});

/** @type {Set<number>} */
const GRAND = new Set([B.Temple, B.Palace, B.GuildHall]);

/** A weighted pick from a set by `t` in 0..1. @param {Record<string, number>} set @param {number} t */
function pickFrom(set, t) {
  const entries = Object.entries(set), total = entries.reduce((n, [, w]) => n + w, 0);
  let at = t * total;
  for (const [k, w] of entries) { if (at < w) return k; at -= w; }
  return entries[entries.length - 1][0];
}

/**
 * The material a classic building's roof is laid in, or null where it keeps Daggerfall's picture.
 * @param {{ town: number, block: number[], record: number, type?: number | null, climate: number, rank: number }} o
 *   `town` the location's id, `block` its [x, y] in the town, `record` the building's index in its block, `climate`
 *   the town's climate base, `rank` townRank's
 * @returns {RoofMaterial | null}
 */
export function roofOf({ town, block, record, type = null, climate, rank }) {
  const style = cityStyle(climate), sets = ROOF_LAW.sets[style], set = sets[Math.max(0, Math.min(sets.length - 1, rank))];
  if (type != null && GRAND.has(type) && rank >= 2) return /** @type {RoofMaterial} */ (ROOF_LAW.best[style]);
  const own = towerHash(town, block[0], block[1], record, 0x700f);
  const street = pickFrom(set, towerHash(town, block[0], block[1], 0x5eed));
  const got = own < ROOF_LAW.street ? street : pickFrom(set, towerHash(town, block[0], block[1], record, 0x7e57));
  return got === 'classic' ? null : /** @type {RoofMaterial} */ (got);
}

/** The picture's key a material lays, by the season. @param {RoofMaterial} material @param {boolean} winter */
export const roofKey = (material, winter) => `${CITY_ART_ARCHIVE}_${ROOF_PICTURES[material][winter ? 1 : 0]}`;

/** Whether a classic picture is a roof's (texture family 69 or 70 at a climate base). @param {number} archive @param {number} record */
export const isClassicRoof = (archive, record) => homeLookPart(archive, record) === 'roof';

/**
 * A key resolver that lays a building's roof faces in `material` and hands every other face to `base`.
 * @param {(a: number, r: number) => string} base @param {RoofMaterial | null} material @param {boolean} winter
 */
export function withRoof(base, material, winter) {
  if (!material) return base;
  const key = roofKey(material, winter);
  return (a, r) => (isClassicRoof(a, r) ? key : base(a, r));
}

/**
 * The roofs of a town as the pixel build asks for them: a building's material from its block, its record in the block
 * and its type. @param {{ blocks: any[] }} loc the town's layout @param {{ town: number, climate: number }} o
 * @returns {(block: { x: number, y: number }, record: number, type?: number | null) => RoofMaterial | null}
 */
export function townRoofs(loc, { town, climate }) {
  addCityTextures();
  const rank = townRank({ buildings: townBuildingCount(loc) });
  return (block, record, type = null) => roofOf({ town, block: [block.x, block.y], record, type, climate, rank });
}

/**
 * A building drawn outside the batch (a player's home) in its own remap: its roof faces in `material`, every other
 * face as `base` maps it. Into `into` when given (a home's chosen look without a roof of its own), which keeps its
 * other picks. @param {Array<{ textureArchive: number, textureRecord: number }>|undefined} subMeshes
 * @param {Map<string, string>} base @param {RoofMaterial} material @param {boolean} winter
 * @param {{ getTexture: (a: number) => Promise<any>, uploadRecord: (a: number, r: number, o?: any) => void }} deps
 * @param {Map<string, string> | null} [into]
 */
export async function roofRemap(subMeshes, base, material, winter, { getTexture, uploadRecord }, into = null) {
  addCityTextures();
  const out = into ?? new Map(), key = roofKey(material, winter), [a, r] = key.split('_').map(Number);
  let roofs = false;
  for (const sm of subMeshes ?? []) {
    const k = `${sm.textureArchive}_${sm.textureRecord}`;
    if (isClassicRoof(sm.textureArchive, sm.textureRecord)) { out.set(k, key); roofs = true; } else if (!out.has(k)) {
      const b = base?.get?.(k);
      if (b) out.set(k, b);
    }
  }
  if (roofs && (await getTexture(a).catch(() => null))) uploadRecord(a, r, { opaque: true });
  return out;
}

/** A home's pictures: its owner's look, and the town's roof where the owner chose no roof of their own.
 * @param {any[]} subMeshes @param {Map<string,string>} base @param {any} look @param {number} season
 * @param {{ getTexture: (a: number) => Promise<any>, uploadRecord: (a: number, r: number, o?: any) => any }} pipe
 * @param {RoofMaterial|null} roof the town's material for this building (townRoofs), or null
 * @returns {Promise<Map<string,string>|null>} null when nothing changes from the pixel's own map */
export async function homeRemapWithRoof(subMeshes, base, look, season, pipe, roof) {
  let map = look ? await homeLookRemap(subMeshes, base, look, season, pipe) : null;
  if (roof && !homeLookOf(look)?.roof) map = await roofRemap(subMeshes, base, roof, season === SEASON.Winter, pipe, map);
  return map;
}
