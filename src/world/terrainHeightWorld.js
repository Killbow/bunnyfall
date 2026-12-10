// Terrain height for the world: the ground height the player walks on, the drawn surface's own triangles.
// It reads through the floating-origin translation of the current pixel, with the height cell size and sail pad.
import { HEIGHTMAP_DIMENSION, TERRAIN_SIZE } from './terrainSampler.js';
import { terraceLiftLocal } from './city/terraceBuild.js';

/** @param {any} shared */
export function createTerrainHeightWorld(shared) {
  const { built, worldHeight } = shared;
  const MILL_SAIL_PAD = 30;
  const heightCell = TERRAIN_SIZE / (HEIGHTMAP_DIMENSION - 1);
  const _htT = [0, 0, 0];
  /** @param {boolean} [terrainOnly] */
  const heightAt = (x, z, terrainOnly = false) => {
    const c = shared.state.compensation;
    const px = shared.state.mapOrigin.x + Math.floor((x - c[0]) / TERRAIN_SIZE);
    const py = shared.state.mapOrigin.y - Math.floor((z - c[2]) / TERRAIN_SIZE);
    const p = built.get(`${px},${py}`);
    if (p) {
      const t = shared.state.pixelTranslation(p.px, p.py, _htT);
      const lx = x - t[0];
      const lz = z - t[2];
      if (lx < 0 || lz < 0 || lx >= TERRAIN_SIZE || lz >= TERRAIN_SIZE) return -Infinity;
      if (p.deepWaters) { const f = shared.deepWaters.floorLocalY(p, lx, lz); if (f != null) return terrainOnly ? -Infinity : f + t[1]; }
      const fx = lx / heightCell;
      const fz = lz / heightCell;
      const ix = Math.min(HEIGHTMAP_DIMENSION - 2, Math.floor(fx));
      const iz = Math.min(HEIGHTMAP_DIMENSION - 2, Math.floor(fz));
      const sx = fx - ix;
      const sz = fz - iz;
      const at = (a, b) => p.samples[a * HEIGHTMAP_DIMENSION + b] * worldHeight;
      // BUNNYFALL (2026-12-09): the drawn surface's two planes a cell (terrainSurface.js surfaceHeightAt, stride 1), not
      // a bilinear blend: across a cliff cell the blend stood up to 6 m off the drawn face, a floor in the air beside the
      // cliff. The landform lift (landforms.js landformLiftField) splits its cells the same way.
      const h00 = at(ix, iz), h10 = at(ix + 1, iz), h01 = at(ix, iz + 1), h11 = at(ix + 1, iz + 1);
      const h = sz >= sx
        ? h00 + sz * (h01 - h00) + sx * (h11 - h01)
        : h00 + sx * (h10 - h00) + sz * (h11 - h10);
      // GRAND CITIES: a town's raised ground (world/city/terraceBuild.js)
      return h + t[1] + (p.terraces ? terraceLiftLocal(p.terraces, lx, lz) : 0);
    }
    return -Infinity;
  };
  const _stT = [0, 0, 0];
  return { MILL_SAIL_PAD, _stT, heightAt, heightCell };
}
