// The world's drawn ground: the triangle surface height that placed things sit on, and the player
// collider built over the walked height and that surface, with its cover index.
import { Collider } from '../player/collider.js';
import { createCoverIndex } from '../ai/cover.js';
import { surfaceHeightAt } from './terrainSurface.js';
import { TERRAIN_SIZE } from './terrainSampler.js';
import { terraceLiftLocal } from './city/terraceBuild.js';

// How far above the ground a placed figure looks for a floor built over it (a plaza, a dock, a stair).
export const STAND_PROBE_M = 3;
const DOWN = Object.freeze([0, -1, 0]);

/** @param {any} shared */
export function createTerrainSurfaceWorld(shared) {
  const { _stT, built, heightAt } = shared;
  const surfaceAt = (x, z) => {
    const c = shared.state.compensation;
    const px = shared.state.mapOrigin.x + Math.floor((x - c[0]) / TERRAIN_SIZE);
    const py = shared.state.mapOrigin.y - Math.floor((z - c[2]) / TERRAIN_SIZE);
    const p = built.get(`${px},${py}`);
    if (!p) return -Infinity;
    const t = shared.state.pixelTranslation(p.px, p.py, _stT);
    const lx = x - t[0], lz = z - t[2];
    if (lx < 0 || lz < 0 || lx >= TERRAIN_SIZE || lz >= TERRAIN_SIZE) return -Infinity;
    if (p.deepWaters) { const f = shared.deepWaters.floorLocalY(p, lx, lz); if (f != null) return f + t[1]; }
    return surfaceHeightAt(p.samples, lx, lz, p._stride ?? 1) + t[1] + (p.terraces ? terraceLiftLocal(p.terraces, lx, lz) : 0);   // GRAND CITIES: raised ground
  };
  const collider = new Collider(heightAt, surfaceAt);
  collider.cover = createCoverIndex();
  // The height a figure stands at: the top of whatever is built over the ground within STAND_PROBE_M, else the ground.
  const standAt = (x, z) => {
    const y = surfaceAt(x, z);
    if (!Number.isFinite(y)) return y;
    const d = collider.surfaceHit([x, y + STAND_PROBE_M, z], DOWN, STAND_PROBE_M + 0.5)?.dist;
    return Number.isFinite(d) ? Math.max(y, y + STAND_PROBE_M - d) : y;
  };
  return { collider, surfaceAt, standAt };
}
