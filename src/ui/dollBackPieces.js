// @ts-check
// Grey back pieces for the paperdoll's back view: a small library of hand-made (AI-drawn) greyscale backs, one per kind
// of thing worn (a plate cuirass, a robe, long hair...). dollBackPixels tints each with the colour of the layer it
// stands for and fits it row by row to that layer's own outline, so one grey plate back serves every race, sex, metal
// and dye. A layer with no piece keeps the procedural shading.
import { EQUIP_SLOTS, getTemplate } from '../characters/paperdoll.js';
import { familyOfNative, isShieldTemplate } from '../items/armorMaterials.js';
import { APP_ROOT } from '../platform/appRoot.js';

export const BACK_PIECE_KEYS = Object.freeze([
  'body-m', 'body-f', 'hair-m', 'hair-f',
  'shirt', 'robe', 'pants', 'skirt', 'straps', 'boots', 'cloak',
  'cuirass-leather', 'cuirass-chain', 'cuirass-plate',
  'greaves-leather', 'greaves-chain', 'greaves-plate',
  'pauldron-leather', 'pauldron-chain', 'pauldron-plate',
  'helm-leather', 'helm-chain', 'helm-plate',
  'gauntlet-leather', 'gauntlet-metal', 'boots-metal', 'shield',
]);

const FAMILY = ['leather', 'chain', 'plate'];
// Pieces drawn as one of a pair while the doll draws both in one layer: fitted to each run of the layer separately.
const SPLIT = new Set(['gauntlet-leather', 'gauntlet-metal']);
const CLOAK_TEMPLATES = new Set([154, 155, 191, 192]);

/** Clothing by its template name, first match wins. */
const CLOTHES = /** @type {[RegExp, string][]} */ ([
  [/cloak/, 'cloak'],
  [/robe|gown|dress|kimono|toga|surcoat|suit/, 'robe'],
  [/shirt|tunic|blouse|vest|eodoric/, 'shirt'],
  [/pants|breeches|tights/, 'pants'],
  [/skirt|loincloth|wrap/, 'skirt'],
  [/strap|armband|sash|brassiere/, 'straps'],
  [/shoe|boot|sandal/, 'boots'],
]);

/**
 * The back piece for a worn item, or null when none fits (it then keeps the procedural back).
 * @param {any} item
 * @returns {string | null}
 */
export function backPieceOf(item) {
  if (!item) return null;
  const slot = item.equipSlot;
  if (CLOAK_TEMPLATES.has(item.templateIndex) || slot === EQUIP_SLOTS.Cloak1 || slot === EQUIP_SLOTS.Cloak2) return 'cloak';
  if (item.group === 'Armor') {
    if (isShieldTemplate(item.templateIndex) || slot === EQUIP_SLOTS.LeftHand || slot === EQUIP_SLOTS.RightHand) return 'shield';
    const fam = FAMILY[familyOfNative(item.material ?? 0) ?? 2];
    if (slot === EQUIP_SLOTS.Head) return `helm-${fam}`;
    if (slot === EQUIP_SLOTS.ChestArmor) return `cuirass-${fam}`;
    if (slot === EQUIP_SLOTS.LegsArmor) return `greaves-${fam}`;
    if (slot === EQUIP_SLOTS.RightArm || slot === EQUIP_SLOTS.LeftArm) return `pauldron-${fam}`;
    if (slot === EQUIP_SLOTS.Gloves) return fam === 'leather' ? 'gauntlet-leather' : 'gauntlet-metal';
    if (slot === EQUIP_SLOTS.Feet) return fam === 'leather' ? 'boots' : 'boots-metal';
    return null;
  }
  if (item.group === 'MensClothing' || item.group === 'WomensClothing') {
    const name = String(getTemplate(item.templateIndex)?.name ?? '').toLowerCase();
    for (const [re, key] of CLOTHES) if (re.test(name)) return key;
  }
  return null;
}

/**
 * Average each row's left and right edge with the rows within `reach` that have one, in place. `edges` holds the left
 * edge at [y * 2] and the right at [y * 2 + 1], -1 for a row with none.
 * @param {Int16Array} edges
 * @param {number} h
 * @param {number} reach
 */
export function smoothEdges(edges, h, reach) {
  if (reach < 1) return;
  const src = Int16Array.from(edges);
  for (let y = 0; y < h; y++) {
    if (src[y * 2] < 0) continue;
    let l = 0, r = 0, c = 0;
    for (let yy = Math.max(0, y - reach); yy <= Math.min(h - 1, y + reach); yy++) {
      if (src[yy * 2] < 0) continue;
      l += src[yy * 2]; r += src[yy * 2 + 1]; c++;
    }
    edges[y * 2] = Math.round(l / c);
    edges[y * 2 + 1] = Math.round(r / c);
  }
}

/**
 * @typedef {{ w: number, h: number, grey: Float32Array, top: number, bottom: number, edges: Int16Array,
 *   x0: number, x1: number, split?: boolean }} BackPiece
 */

/**
 * A decoded RGBA picture as a fit-ready piece: luminance over its mean (so tinting keeps the layer's own average
 * colour), and the left and right edge of its shape on every row.
 * @param {{ width: number, height: number, data: Uint8Array | Uint8ClampedArray }} img
 * @returns {BackPiece | null}
 */
export function prepareBackPiece(img) {
  const { width: w, height: h, data } = img;
  const grey = new Float32Array(w * h);
  const edges = new Int16Array(h * 2).fill(-1);
  let sum = 0, n = 0, top = -1, bottom = -1, x0 = w, x1 = -1;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      if (data[i + 3] < 128) { grey[y * w + x] = -1; continue; }
      const g = (0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2]) / 255;
      grey[y * w + x] = g;
      sum += g; n++;
      if (edges[y * 2] < 0) edges[y * 2] = x;
      edges[y * 2 + 1] = x;
      if (top < 0) top = y;
      bottom = y;
      if (x < x0) x0 = x;
      if (x > x1) x1 = x;
    }
  }
  if (!n) return null;
  const mean = sum / n || 0.5;
  for (let p = 0; p < grey.length; p++) if (grey[p] >= 0) grey[p] /= mean;
  smoothEdges(edges, h, Math.round(h / 40));
  return { w, h, grey, top, bottom, edges, x0, x1 };
}

/**
 * The piece's shade (1 = the layer's average) at a spot given as fractions of the target's row (u, 0 = its left
 * edge) and of its height (v, 0 = its top). Averages a small window, since pieces are drawn larger than the doll.
 * @param {BackPiece} pc
 * @param {number} u
 * @param {number} v
 * @param {number} reach  half the window, in piece pixels
 */
export function backPieceShade(pc, u, v, reach = 1) {
  const ty = Math.round(pc.top + Math.min(1, Math.max(0, v)) * (pc.bottom - pc.top));
  let l = pc.edges[ty * 2], r = pc.edges[ty * 2 + 1];
  if (l < 0) { l = pc.x0; r = pc.x1; }
  const tx = Math.round(l + Math.min(1, Math.max(0, u)) * (r - l));
  let s = 0, c = 0;
  for (let dy = -reach; dy <= reach; dy++) {
    const yy = ty + dy;
    if (yy < 0 || yy >= pc.h) continue;
    for (let dx = -reach; dx <= reach; dx++) {
      const xx = tx + dx;
      if (xx < 0 || xx >= pc.w) continue;
      const g = pc.grey[yy * pc.w + xx];
      if (g >= 0) { s += g; c++; }
    }
  }
  return c ? s / c : 1;
}

export const backPieceUrl = (/** @type {string} */ key, root = APP_ROOT ?? globalThis.document?.baseURI ?? 'http://localhost/') =>
  new URL(`art/bunnyfall-doll-backs/${key}.png`, root).href;

/** @type {Promise<Map<string, BackPiece>> | null} */
let _pieces = null;

/**
 * Every back piece, loaded once. Resolves to an empty map where pictures can't be decoded (node), so the back stays
 * procedural there.
 * @returns {Promise<Map<string, BackPiece>>}
 */
export function loadBackPieces() {
  if (_pieces) return _pieces;
  const can = typeof fetch === 'function' && typeof createImageBitmap === 'function' && typeof OffscreenCanvas !== 'undefined';
  _pieces = !can ? Promise.resolve(new Map()) : Promise.all(BACK_PIECE_KEYS.map(async (key) => {
    try {
      const res = await fetch(backPieceUrl(key));
      if (!res.ok) return null;
      const bmp = await createImageBitmap(await res.blob());
      const canvas = new OffscreenCanvas(bmp.width, bmp.height);
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      if (!ctx) return null;
      ctx.drawImage(bmp, 0, 0);
      const d = ctx.getImageData(0, 0, bmp.width, bmp.height);
      bmp.close?.();
      const pc = prepareBackPiece({ width: d.width, height: d.height, data: d.data });
      if (pc && SPLIT.has(key)) pc.split = true;
      return pc ? /** @type {[string, BackPiece]} */ ([key, pc]) : null;
    } catch {
      return null;
    }
  })).then((rows) => new Map(/** @type {[string, BackPiece][]} */ (rows.filter(Boolean))));
  return _pieces;
}
