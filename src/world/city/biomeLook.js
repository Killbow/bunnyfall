// Grand Cities by climate: which look a town's own street pieces take (the souk's domes or the Breton hall, a canvas
// or a slate wall walk) and which pictures stand in for the temperate ones (sandstone for ashlar in the desert, thatch
// for roof tiles in the mountains, turf in the swamps, snow on every roof in the winter). The shapes read
// `cityStyle`; the pictures are swapped at upload by `biomeRemap`, so a season's turn re-dresses the same meshes.
// See tools/codex/cards/grand-cities-squares.md.
import { PROP_ART_ARCHIVE, PROP_TEX as P } from './propArt.js';
import { CITY_ART_ARCHIVE, CITY_TEX as C } from './cityArt.js';

/** The four looks a city's pieces come in, by its climate's base set (climateSwaps.js BASE). */
export const CITY_STYLES = Object.freeze(['temperate', 'desert', 'mountain', 'swamp']);

/**
 * The look of a town's pieces from its climate base (0 desert, 100 mountain, 300 temperate, 400 swamp; anything else,
 * such as a missing climate, is temperate).
 * @param {number | null | undefined} climateBase
 * @returns {'temperate' | 'desert' | 'mountain' | 'swamp'}
 */
export function cityStyle(climateBase) {
  return climateBase === 0 ? 'desert' : climateBase === 100 ? 'mountain' : climateBase === 400 ? 'swamp' : 'temperate';
}

const prop = (r) => `${PROP_ART_ARCHIVE}_${r}`, city = (r) => `${CITY_ART_ARCHIVE}_${r}`;

/** Each climate's swaps, as [the temperate record's key, the one laid in its place]. */
const SWAPS = {
  temperate: [],
  desert: [[prop(P.ashlar), prop(P.sandstone)], [prop(P.fieldstone), prop(P.sandstone)], [prop(P.plaster), prop(P.whitewash)], [prop(P.bunting), prop(P.buntingDesert)]],
  mountain: [[prop(P.ashlar), prop(P.granite)], [prop(P.roofTiles), prop(P.thatch)]],
  swamp: [[prop(P.ashlar), prop(P.mossStone)], [prop(P.roofTiles), prop(P.turf)], [city(C.walkRoof), prop(P.turf)]],
};

/** Each roof under snow, whatever it was laid in after the climate's swaps (the desert has no winter of snow). */
const SNOW = new Map([
  [prop(P.roofTiles), prop(P.roofTilesSnow)], [prop(P.thatch), prop(P.thatchSnow)], [prop(P.turf), prop(P.turfSnow)],
  [city(C.slate), city(C.slateSnow)], [city(C.slateDark), city(C.slateDarkSnow)], [city(C.walkRoof), city(C.slateSnow)],
]);

const remaps = new Map();

/**
 * The pictures a town's own pieces swap, keyed `"archive_record"` as staticBatch.js keyResolver reads them: the
 * climate's own stone, plaster, roofs and bunting, then snow on the roofs when `winter` (never in the desert).
 * @param {number | null | undefined} climateBase
 * @param {boolean} winter
 * @returns {Map<string, string>}
 */
export function biomeRemap(climateBase, winter) {
  const style = cityStyle(climateBase), snow = winter && style !== 'desert', key = `${style}.${snow}`;
  if (remaps.has(key)) return remaps.get(key);
  const out = new Map(SWAPS[style]);
  if (snow) {
    for (const [from, to] of out) if (SNOW.has(to)) out.set(from, SNOW.get(to));
    for (const [from, to] of SNOW) if (!out.has(from)) out.set(from, to);
  }
  remaps.set(key, out);
  return out;
}

/**
 * A key resolver (staticBatch.js keyResolver's shape) that lays a town's biome pictures over `base`'s answer.
 * @param {(archive: number, record: number) => string} base
 * @param {Map<string, string>} biome
 */
export const withBiome = (base, biome) => (archive, record) => biome.get(`${archive}_${record}`) ?? base(archive, record);
