// @ts-check
// W5: the maps' one feed of found places (landmarks, then found bosses), in fractional map pixels. A boss whose
// site stands at a landmark is drawn once, as one mark with both names, instead of two marks on one spot.
import { TERRAIN_SIZE } from '../terrainSampler.js';

/** Two finds closer than this, in map pixels (about 80 m), are one place on the map. */
export const MERGE_PX = 0.1;

/**
 * Folds `extra` finds into `base` by point; the base list itself when nothing joins it.
 * @template {{ x: number, y: number, name: string, id: string }} M
 * @param {M[]} base @param {M[]} extra @returns {Array<M & { ids?: string[] }>}
 */
export function mergeFinds(base, extra) {
  if (!extra.length) return base;
  /** @type {Array<M & { ids?: string[] }>} */
  const out = [...base];
  for (const m of extra) {
    const i = out.findIndex((o) => Math.hypot(o.x - m.x, o.y - m.y) <= MERGE_PX);
    if (i < 0) { out.push(m); continue; }
    const o = out[i];
    out[i] = { ...o, name: `${o.name}: ${m.name}`, ids: [...(o.ids ?? [o.id]), m.id] };
  }
  return out;
}

/** Where a find stands in its map pixel, in metres (x east, z north), as the Land View places its marks. @param {{ x: number, y: number }} m */
export function findLocal(m) {
  const px = Math.floor(m.x), py = Math.floor(m.y);
  return { px, py, x: (m.x - px) * TERRAIN_SIZE, z: (py + 1 - m.y) * TERRAIN_SIZE };
}
