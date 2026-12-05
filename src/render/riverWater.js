// @ts-check
// WILD LANDS: the rivers' and lakes' water on screen. Each built pixel's river mesh (world/riverMesh.js) is made the
// first frame the pixel is drawn (a few a frame, nearest first as the ring builds them), kept on the pixel's own
// object and let go when the pixel is. It draws right after the pixels' water sheets with the same program, frame copy
// and uniforms in the water shader's river mode (render/waterSurface.js uOpen 2: all water, no tilemap, no swell; the
// wind's ripples carried downstream by the current, the current's own ripple, white water where it runs fast, foam on
// the banks by depth), so fog, reflections, wakes, weather and every lighting lane are the sea's.
// More: tools/codex/cards/wild-lands-river-water.md.

import { buildRiverMeshes } from '../world/riverMesh.js';
import { riversNearPixel } from '../world/riverField.js';

const BUILDS_A_FRAME = 3;

/**
 * @param {any} renderer
 * @returns {{ draw(pixels: Iterable<any>, u: any, arrayOf: (p: any) => any): void, release(p: any): void }}
 */
export function createRiverWater(renderer) {
  /** @type {Map<any, any>} pixel object -> its sheet (null: none) */
  const sheets = new Map();
  const rows = [];
  let frame = 0;
  const release = (p) => {
    const s = sheets.get(p);
    if (s) renderer.destroyWaterSurface(s);
    sheets.delete(p);
  };
  return {
    release,
    draw(pixels, u, arrayOf) {
      let n = 0, builds = 0;
      const live = ++frame % 120 === 0 ? new Set() : null;
      for (const p of pixels) {
        live?.add(p);
        if (!p._visible || p.deepWaters?.hide) continue;
        let s = sheets.get(p);
        if (s === undefined) {
          if (builds >= BUILDS_A_FRAME) continue;
          builds++;
          const m = buildRiverMeshes(p.px, p.py, riversNearPixel(p.px, p.py));
          s = m ? renderer.createWaterSheet(m.indices, { positions: m.positions, depths: m.depth, flow: m.flow }) : null;
          sheets.set(p, s);
        }
        if (!s) continue;
        const row = rows[n++] ??= [null, null, null, null, null];
        row[0] = s; row[1] = p._pixelMatrix; row[2] = arrayOf(p);
      }
      renderer.drawRiverSurfaces(rows, n, u);
      for (let i = 0; i < n; i++) rows[i].fill(null);
      // a pixel let go since: its sheet goes with it
      if (live) for (const p of [...sheets.keys()]) if (!live.has(p)) release(p);
    },
  };
}
