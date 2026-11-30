import { APP_ROOT } from '../platform/appRoot.js';
import { addVendorTextures, decodePng } from '../render/textureReplacement.js';
import { cardTablePropModel, WOOD_RECORD } from '../world/cardTableProp.js';
import { registerCustomModel } from '../world/customModels.js';
import { MAP_HEIGHT, MAP_WIDTH } from '../formats/woodsFile.js';
import { HONOR_LANTERN_ARCHIVE, HONOR_MAID_ARCHIVE, HONOR_MAP_TABLE_MODEL } from './honorShopLaw.js';

const MAP_ARCHIVE = 99183;
const MAP_RECORD = 0;
const ATLAS_W = 512;
const ATLAS_H = 256;
let installed = false;

export const honorArtUrl = (name) => new URL(`art/honor/${name}.png`, APP_ROOT).href;

export function registerHonorShopArt() {
  if (installed) return;
  installed = true;
  const sprite = (archive, record, name, scale) => ({
    archive, record, fileName: name, standIn: true,
    build: async () => {
      const res = await fetch(honorArtUrl(name));
      if (!res.ok) throw new Error(`Honor Shop art unavailable: ${name}`);
      return { ...(await decodePng(await res.arrayBuffer())), scale: { width: scale, height: scale } };
    },
  });
  addVendorTextures([
    sprite(HONOR_MAID_ARCHIVE, 0, 'fox-0', -144),
    sprite(HONOR_MAID_ARCHIVE, 1, 'lungaris-0', -144),
    sprite(HONOR_MAID_ARCHIVE, 2, 'fox-1', -144),
    sprite(HONOR_MAID_ARCHIVE, 3, 'lungaris-1', -144),
    sprite(HONOR_LANTERN_ARCHIVE, 0, 'wayfarer-lantern', -192),
  ]);
  registerCustomModel(HONOR_MAP_TABLE_MODEL, () => {
    const model = cardTablePropModel({ stools: false });
    for (const mesh of model.subMeshes) {
      const wood = mesh.textureRecord === WOOD_RECORD;
      mesh.textureArchive = wood ? 67 : MAP_ARCHIVE;
      mesh.textureRecord = 0;
    }
    return model;
  }, () => true, { climateFree: true });
}

const pointsKey = (dots) => dots.map(({ px, py }) => `${px},${py}`).sort().join('|');

export function createHonorMapSurface(renderer, woods) {
  let plain = null;
  let drawn = null;
  return (dots) => {
    const sig = pointsKey(dots);
    if (sig === drawn && renderer.heldTexture(MAP_ARCHIVE, MAP_RECORD)) return;
    const map = woods()?.heightMapBuffer;
    if (!map) return;
    if (!plain) {
      plain = new Uint8ClampedArray(ATLAS_W * ATLAS_H * 4);
      for (let y = 0; y < ATLAS_H; y++) for (let x = 0; x < ATLAS_W; x++) {
        const h = map[Math.floor(y * MAP_HEIGHT / ATLAS_H) * MAP_WIDTH + Math.floor(x * MAP_WIDTH / ATLAS_W)];
        const grid = x % 64 === 0 || y % 64 === 0;
        const tone = (grid ? -12 : 0) + ((x * 73 ^ y * 29) % 7) + Math.min(42, h / 3);
        plain.set(h < 3 ? [49 + tone, 80 + tone, 86 + tone, 255] : [149 + tone, 126 + tone, 83 + tone / 2, 255], (y * ATLAS_W + x) * 4);
      }
    }
    const colors = plain.slice();
    for (const { px, py } of dots) {
      const cx = Math.floor(px * ATLAS_W / MAP_WIDTH), cy = Math.floor(py * ATLAS_H / MAP_HEIGHT);
      for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) {
        const d = dx * dx + dy * dy, x = cx + dx, y = cy + dy;
        if (d > 16 || x < 0 || x >= ATLAS_W || y < 0 || y >= ATLAS_H) continue;
        colors.set(d < 5 ? [249, 244, 185, 255] : [34, 143, 112, 255], (y * ATLAS_W + x) * 4);
      }
    }
    renderer.releaseTexture(MAP_ARCHIVE, MAP_RECORD);
    renderer.uploadTexture(MAP_ARCHIVE, MAP_RECORD, { width: ATLAS_W, height: ATLAS_H, colors });
    drawn = sig;
  };
}
