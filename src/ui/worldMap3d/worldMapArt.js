// @ts-check
// The World Map's art, read from the player's own ARENA2 at runtime (nothing ships): the four ground tile sets
// (water, dirt, grass, stone of TEXTURE.002/102/302/402) shrunk to 16 px, and the climate tree flats of TREE_RECORDS in
// one atlas. Atlas: 2048 x 256, row 0 the 16 ground tiles at 64 px, rows 64..255 the tree cells at 64 x 192.
import { textureArchive } from '../textureCanvas.js';
import { TREE_RECORDS } from '../../world/terrainNature.js';
import { GROUND_ARCHIVES } from './worldMapData.js';

export const ATLAS_W = 2048, ATLAS_H = 256, CELL_W = 64, CELL_H = 192, TILE_PX = 16, TREES_PER_ARCHIVE = 4;

let cached = null;
/** @returns {Promise<{ atlas: HTMLCanvasElement, tiles: Uint8ClampedArray[][], trees: Record<number, { cell: number, h: number }[]> }>} */
export function loadMapArt() {
  cached ??= build().catch((e) => { cached = null; throw e; });
  return cached;
}

async function build() {
  const atlas = document.createElement('canvas'); atlas.width = ATLAS_W; atlas.height = ATLAS_H;
  const ctx = /** @type {CanvasRenderingContext2D} */ (atlas.getContext('2d', { willReadFrequently: true }));
  const img = ctx.createImageData(ATLAS_W, ATLAS_H), px = img.data;
  /** Nearest-scales a bitmap into a box, bottom-centred, keeping its aspect. */
  const blit = (bm, palette, dx, dy, dw, dh, clear0) => {
    const s = Math.min(dw / bm.width, dh / bm.height), w = Math.max(1, Math.round(bm.width * s)), h = Math.max(1, Math.round(bm.height * s));
    const ox = dx + ((dw - w) >> 1), oy = dy + dh - h;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const idx = bm.data[Math.min(bm.height - 1, Math.floor(y / s)) * bm.width + Math.min(bm.width - 1, Math.floor(x / s))];
      if (clear0 && idx === 0) continue;
      const c = palette.get(idx), o = ((oy + y) * ATLAS_W + ox + x) * 4; px[o] = c.r; px[o + 1] = c.g; px[o + 2] = c.b; px[o + 3] = 255;
    }
    return h;
  };
  const grounds = await Promise.all(GROUND_ARCHIVES.map((a) => textureArchive(a)));
  if (grounds.some((g) => !g)) throw new Error('ground textures unavailable');
  grounds.forEach((g, k) => { for (let r = 0; r < 4; r++) { const bm = g.file.getDFBitmap(r, 0); if (bm?.data) blit(bm, g.palette, (k * 4 + r) * 64, 0, 64, 64, false); } });
  /** @type {Record<number, { cell: number, h: number }[]>} */
  const trees = {};
  let cell = 0;
  for (const a of Object.keys(TREE_RECORDS).map(Number)) {
    const arc = await textureArchive(a); trees[a] = [];
    if (!arc) continue;
    for (const r of TREE_RECORDS[a].slice(0, TREES_PER_ARCHIVE)) {
      const bm = arc.file.getDFBitmap(r, 0); if (!bm?.data || cell >= ATLAS_W / CELL_W) continue;
      trees[a].push({ cell, h: blit(bm, arc.palette, cell * CELL_W, 64, CELL_W, CELL_H, true) }); cell++;
    }
  }
  ctx.putImageData(img, 0, 0);
  /** @type {Uint8ClampedArray[][]} */
  const tiles = [];
  for (let k = 0; k < 4; k++) {
    tiles[k] = [];
    for (let r = 0; r < 4; r++) {
      const t = new Uint8ClampedArray(TILE_PX * TILE_PX * 4);
      for (let y = 0; y < TILE_PX; y++) for (let x = 0; x < TILE_PX; x++) {
        let a = 0, b = 0, c = 0;
        for (let dy = 0; dy < 4; dy++) for (let dx = 0; dx < 4; dx++) { const o = ((y * 4 + dy) * ATLAS_W + (k * 4 + r) * 64 + x * 4 + dx) * 4; a += px[o]; b += px[o + 1]; c += px[o + 2]; }
        const o = (y * TILE_PX + x) * 4; t[o] = a / 16; t[o + 1] = b / 16; t[o + 2] = c / 16; t[o + 3] = 255;
      }
      tiles[k][r] = t;
    }
  }
  return { atlas, tiles, trees };
}
