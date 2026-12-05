// @ts-check
// WILD FORESTS: the floor carpet. Where the canopy (render/forestFloorGlsl.js canopyAt) is thick, the meadow yields and
// the wood's own low plants stand instead (render/forestFloorArt.js): one renderer and field for the nature archive
// under the eye, rebuilt when the walker crosses into another wood. Shaped like the jungle floor
// (world/jungle/jungleFloorHost.js): claims, update, pair, drawBeside, destroy. Card: wild-forests-floor.
import { LabGrassRenderer, createGrassField, grassStagesOf, LAB_GRASS, GRASS_CELL } from '../../render/labGrass.js';
import { MEADOW_BLADES_PER_TUFT } from '../../render/grassMeadow.js';
import { forestFloorArt, forestFloorPlants, forestFloorPlantsM2 } from '../../render/forestFloorArt.js';

// The seed differs from the meadow's and the jungle floor's, so the carpet's plants do not sit on the meadow's spots.
export const FOREST_FLOOR_CARPET = Object.freeze({ seed: 0x46464c52, from: 0.35, spread: 0.15 });

const hash01 = (x, z) => {
  let h = Math.imul(Math.floor(x) | 0, 0x9e3779b1) ^ Math.imul(Math.floor(z) | 0, 0x85ebca77);
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d);
  return ((h ^ (h >>> 12)) >>> 0) / 4294967296;
};

/** Whether the carpet takes a spot, given the canopy there (0 to 1): a ragged edge, not a line.
 * @param {number} x @param {number} z world metres @param {number} canopy */
export const floorClaims = (x, z, canopy) => canopy >= FOREST_FLOOR_CARPET.from + FOREST_FLOOR_CARPET.spread * hash01(x, z);

const carpetDensity = (archive, scale) => forestFloorPlantsM2(archive) * MEADOW_BLADES_PER_TUFT * (2 * LAB_GRASS.densitySpan) ** 2 * scale;

/** @param {{ gl: WebGL2RenderingContext, pictures: (archive: number, records: number[]) => Promise<Map<number, any>>, density?: number, provoke?: boolean, onArrive?: () => void }} deps */
export function createForestFloorHost({ gl, pictures, density = 1, provoke = true, onArrive = () => {} }) {
  let archive = null, renderer = null, field = null, loading = null;
  const failed = new Set();
  /** @type {((x: number, z: number) => number) | null} */
  let canopyAt = null;
  /** @type {((x: number, z: number) => number | null) | null} */
  let archiveAt = null;
  const claimsAt = (x, z) => !!field && !!canopyAt && archiveAt?.(x, z) === archive && floorClaims(x, z, canopyAt(x, z));
  const make = (a) => {
    const records = forestFloorPlants(a).map((p) => p.record).filter((r) => r != null);
    loading = pictures(a, records).then((pics) => {
      const art = forestFloorArt(a, (r) => pics.get(r) ?? null);
      if (!art) { failed.add(a); return; }
      renderer?.destroy();
      renderer = new LabGrassRenderer(gl, { art, stages: grassStagesOf(art), provoke });
      archive = a; field = null;
      onArrive();   // the meadow re-pairs, and the pairing makes this archive's field
    }).catch((e) => { failed.add(a); console.warn('[forest] the floor stands no plants:', e?.message ?? e); })
      .finally(() => { loading = null; });
  };
  return {
    get on() { return !!field; },
    claims: claimsAt,
    /**
     * @param {number} ex @param {number} ez the eye
     * @param {(x: number, z: number) => number | null} keep @param {any} ground @param {any} slope the meadow's own
     * @param {(x: number, z: number) => number} canopy the canopy at a world point, 0 to 1
     * @param {(x: number, z: number) => number | null} archiveOf the nature archive of the wild wood there, or null
     */
    update(ex, ez, keep, ground, slope, canopy, archiveOf) {
      canopyAt = canopy; archiveAt = archiveOf;
      const a = archiveOf(ex, ez);
      if (a != null && a !== archive && !loading && !failed.has(a) && forestFloorPlants(a)) make(a);
      if (field) field.update(ex, ez, (x, z) => (claimsAt(x, z) ? keep(x, z) : null), ground, slope);
    },
    drawBeside(meadow) {
      if (field && meadow?.frame) renderer.draw(...meadow.frame, 'meadow');
    },
    /** As the jungle floor's: calls that invalidate or shift the meadow keep this field in step. @param {any} meadow */
    pair(meadow) {
      if (renderer) field = createGrassField(renderer, { keep: () => null, density: carpetDensity(archive, density), seed: FOREST_FLOOR_CARPET.seed, cell: GRASS_CELL });
      return Object.assign(Object.create(meadow), {
        invalidate(x0, z0, x1, z1) { meadow.invalidate(x0, z0, x1, z1); field?.invalidate(x0, z0, x1, z1); },
        shiftOrigin(offset) { meadow.shiftOrigin(offset); field?.shiftOrigin(offset); },
      });
    },
    destroy() { renderer?.destroy(); renderer = null; field = null; archive = null; },
    get renderer() { return renderer; },
    get field() { return field; },
    get archive() { return archive; },
  };
}
