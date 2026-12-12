// BUNNYFALL: Forts of Daggerfall, the port of FortTerrainStitch.cs (a fort tile's terrain edges matched to its neighbours),
// plus the ground a built fort asks of its tile. In DFU a fort tile and its neighbour could disagree at their shared edge
// (the generator's samples differ by centimetres and Unity stores heights in steps), opening a see-through slit; once a
// fort tile or a neighbour is loaded, the fort tile's edge takes the neighbour's heights. Pure functions: the host owns
// the heightmaps and applies the results.

/**
 * A terrain tile's heightmap as the host holds it.
 * @typedef {{ heights: Float32Array | number[], res: number, y?: number, size?: number }} FortTile
 *   `heights` row-major, heights[row * res + col], rows running north (+z) and columns east (+x); each value is
 *   normalised (0..1) when `size` is given (world height = value * size + y), else already a world height in metres.
 */

/** World height of a sample. @param {FortTile} t @param {number} i */
const worldAt = (t, i) => t.heights[i] * (t.size ?? 1) + (t.y ?? 0);

/**
 * One shared edge: the fort tile's row or column takes its neighbour's world heights (the C#'s Edge). Edits
 * `fort.heights` in place. @param {FortTile} fort @param {FortTile | null | undefined} other
 * @param {boolean} column true for an east or west edge @param {number} ours the fort's row or column
 * @param {number} theirs the neighbour's @returns {number} the largest change, metres (0 when nothing changed)
 */
export function stitchEdge(fort, other, column, ours, theirs) {
  const res = fort.res;
  if (!other || !other.heights || other.res !== res) return 0;
  let worst = 0;
  const changed = [];
  for (let i = 0; i < res; i++) {
    const src = column ? i * res + theirs : theirs * res + i, dst = column ? i * res + ours : ours * res + i;
    const want = (worldAt(other, src) - (fort.y ?? 0)) / (fort.size ?? 1);   // the neighbour's height, in the fort tile's units
    const diff = Math.abs(want - fort.heights[dst]) * (fort.size ?? 1);
    if (diff > worst) worst = diff;
    changed.push([dst, want]);
  }
  if (worst < 0.001) return 0;
  for (const [dst, want] of changed) fort.heights[dst] = want;
  return worst;
}

/**
 * All four edges of a fort tile (the C#'s Stitch). Neighbours may be missing (not loaded yet): call again when one
 * loads. @param {FortTile} fort @param {{ east?: FortTile, west?: FortTile, north?: FortTile, south?: FortTile }} n
 * @returns {number} the largest change, metres
 */
export function stitchFortTile(fort, { east, west, north, south } = {}) {
  const last = fort.res - 1;
  return Math.max(
    stitchEdge(fort, east, true, last, 0),     // east: our last column, their first
    stitchEdge(fort, west, true, 0, last),     // west
    stitchEdge(fort, north, false, last, 0),   // north: our last row, their first
    stitchEdge(fort, south, false, 0, last),   // south
  );
}

/**
 * The map pixels whose loading should re-stitch fort tiles: the tile itself and its four neighbours, each a fort
 * candidate (the C#'s Later). @param {number} x @param {number} y map pixel @param {(x: number, y: number) => boolean} isFort
 * @returns {Array<[number, number]>} fort tiles to stitch
 */
export function fortTilesToStitch(x, y, isFort) {
  return /** @type {Array<[number, number]>} */ ([[x, y], [x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]]).filter(([px, py]) => isFort(px, py));
}

/**
 * What a built fort asks of its ground, in the fort's frame: the footprint rect (x0, z0, x1, z1, metres from the
 * layout's centre) to level at `height` (the fort's lift over its block, 0 for most forts), and the tile and height
 * edits passes recorded in level.terrain (moats, mesas). @param {any} level a built FortLevel
 * @returns {{ rect: { x0: number, z0: number, x1: number, z1: number }, height: number, tiles: any[], heights: any[] }}
 */
export function fortGround(level) {
  return {
    rect: { x0: -level.HalfX, z0: -level.HalfZ, x1: level.HalfX, z1: level.HalfZ },
    height: level.lift ?? 0,
    tiles: level.terrain?.tiles ?? [],
    heights: level.terrain?.heights ?? [],
  };
}
