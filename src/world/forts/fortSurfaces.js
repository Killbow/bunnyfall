// BUNNYFALL: Forts of Daggerfall's surfaces (FortLevel.cs Surface, FortHammerfell.cs DesertTexture, FortDaedric.cs
// DaedricSurface): a surface kind to a classic texture. Every picture is ARENA2's own.
import { applyClimate, getGroundArchive, SEASON } from '../climateSwaps.js';

// Kinds 0-10 (FortLevel.cs): 0 masonry, 1 dressed stone, 2 timber, 3 paving, 4 iron, 5 thatch/plaster, 6 banded
// corner stone, 7 the climate's ground water, 8 its dirt, 9 slate shingle (conical roofs), 10 its stone ground tile.
const ARCHIVES = [309, 317, 171, 132, 119, 154, 133, 0, 0, 469, 0, 0];
const RECORDS = [1, 0, 0, 1, 0, 2, 0, 0, 1, 2, 3, 0];
export const KAREN_HARLING = 11, KAREN_GOLD = 12;
export const DAEDRIC_BLOCKS = 30, DAEDRIC_SWIRL = 31, DAEDRIC_DARK = 32, DAEDRIC_PAVE = 33, DAEDRIC_FACE = 34, DAEDRIC_LAVA = 35;
// FortDaedric.cs DaedricSurface. The C# also tinted these (reddish stone); the static batch draws them untinted.
const DAEDRIC_ARCHIVES = [22, 447, 447, 468, 25, 157], DAEDRIC_RECORDS = [0, 0, 2, 2, 2, 1];

// Height over width of the records the forts use (measured from ARENA2, tools-free: a texture absent here is square).
const TALL = new Set(['9:0', '9:1', '9:3', '12:0', '12:1', '12:2', '12:3', '14:0', '14:1', '14:2', '14:3', '39:0', '39:1', '39:2', '39:3',
  '58:0', '58:1', '58:2', '58:3', '62:0', '62:1', '62:2', '62:3', '109:0', '109:1', '109:3', '110:0', '110:1', '110:3',
  '133:0', '133:1', '133:2', '133:3', '154:0', '154:1', '154:2', '154:3', '157:0', '171:0', '171:1', '171:2',
  '309:0', '309:1', '309:3', '310:0', '310:1', '310:3', '409:0', '409:1', '409:3', '410:0', '410:1', '410:3']);
const SHORT = new Set(['22:0', '22:1', '22:4', '119:0', '119:1', '119:4', '468:0', '468:1', '468:4', '468:5', '468:7', '468:8']);
/** @param {number} archive @param {number} record */
export const textureAspect = (archive, record) => (TALL.has(`${archive}:${record}`) ? 2 : SHORT.has(`${archive}:${record}`) ? 0.5 : 1);

/**
 * The texture of each surface kind for one fort.
 * @param {{ climate: number, desertPalette?: string | null, special?: string | null }} o
 *   `climate` the location's climate base (CLIMATE_BASE_TYPES), `desertPalette` the plan's DesertPalette
 * @returns {(kind: number) => { archive: number, record: number, aspect: number }}
 */
export function fortSurfaces({ climate, desertPalette = null, special = null }) {
  const memo = new Map();
  return (kind) => {
    let got = memo.get(kind);
    if (got) return got;
    let archive, record;
    if (kind >= DAEDRIC_BLOCKS && kind <= DAEDRIC_LAVA) { archive = DAEDRIC_ARCHIVES[kind - DAEDRIC_BLOCKS]; record = DAEDRIC_RECORDS[kind - DAEDRIC_BLOCKS]; }
    else if (kind === KAREN_GOLD) { archive = 154; record = 2; }   // Dungeon Systems drew a gold picture; a plain classic plaster stands in
    else {
      const k = kind === KAREN_HARLING || kind < 0 || kind >= ARCHIVES.length ? 0 : kind;   // Karis's harling (owner art) is not bundled: masonry
      record = RECORDS[k];
      archive = k < 2 ? applyClimate(ARCHIVES[k], RECORDS[k], climate, SEASON.Summer)
        : k === 7 || k === 8 || k === 10 ? getGroundArchive(climate, SEASON.Summer) : ARCHIVES[k];
      if (desertPalette) {
        // Native desert castle stone, city adobe, plaster and terrain from TEXTURE.009/.012/.039/.002.
        if (k === 0) { archive = desertPalette === 'Limestone' ? 39 : desertPalette === 'Sandstone' ? 17 : 12; record = desertPalette === 'Sandstone' ? 0 : 1; }
        else if (k === 1) { archive = desertPalette === 'Clay' ? 14 : 9; record = 1; }
        else if (k === 3) { archive = 2; record = 2; }
        else if (k === 6) { archive = desertPalette === 'Clay' ? 58 : 39; record = 1; }
        else if (k === 9) { archive = special === 'MagesRetreat' ? 62 : desertPalette === 'Clay' ? 58 : 39; record = special === 'MagesRetreat' ? 1 : 0; }
      }
    }
    got = { archive, record, aspect: textureAspect(archive, record) };
    memo.set(kind, got);
    return got;
  };
}
