// @ts-check
import { ImgFile } from '../formats/imgFile.js';
import { DFPalette } from '../formats/dfPalette.js';
import { seaIndices } from './provinceMap.js';
import { RACE_TEMPLATES } from '../characters/races.js';
import { IMPERIAL_ID } from '../world/tamrielLand.js';

export const SPECK_PX = 12;
export const HOLE_PX = 6;

const n4 = (i, w, h) => { const x = i % w, y = (i / w) | 0; return [x > 0 ? i - 1 : -1, x < w - 1 ? i + 1 : -1, y > 0 ? i - w : -1, y < h - 1 ? i + w : -1]; };

export function pieces(mask, w, h) {
  const seen = new Uint8Array(w * h);
  const out = [];
  for (let s = 0; s < w * h; s++) {
    if (!mask[s] || seen[s]) continue;
    const stack = [s]; const cells = []; let edge = false;
    seen[s] = 1;
    while (stack.length) {
      const i = /** @type {number} */ (stack.pop());
      cells.push(i);
      const x = i % w, y = (i / w) | 0;
      if (x === 0 || y === 0 || x === w - 1 || y === h - 1) edge = true;
      for (const k of n4(i, w, h)) {
        if (k >= 0 && mask[k] && !seen[k]) { seen[k] = 1; stack.push(k); }
      }
    }
    out.push({ cells, edge });
  }
  return out;
}

export function enclosedRemainder(claimed, coast, w, h) {
  const n = w * h;
  const seed = new Uint8Array(n);
  for (let i = 0; i < n; i++) if (claimed[i] || coast[i]) seed[i] = 1;
  const barrier = seed.slice();
  // Grown by one pixel, because the hand-drawn coastline has one-pixel gaps.
  for (let i = 0; i < n; i++) if (seed[i]) for (const k of n4(i, w, h)) if (k >= 0) barrier[k] = 1;
  const outside = new Uint8Array(n); const stack = [];
  for (let i = 0; i < n; i++) {
    const x = i % w, y = (i / w) | 0;
    if ((x === 0 || y === 0 || x === w - 1 || y === h - 1) && !barrier[i]) { outside[i] = 1; stack.push(i); }
  }
  while (stack.length) {
    const i = /** @type {number} */ (stack.pop());
    for (const k of n4(i, w, h)) if (k >= 0 && !outside[k] && !barrier[k]) { outside[k] = 1; stack.push(k); }
  }
  const cand = new Uint8Array(n);
  for (let i = 0; i < n; i++) cand[i] = !claimed[i] && !outside[i] && !coast[i] ? 1 : 0;
  let best = null;
  for (const p of pieces(cand, w, h)) {
    if (best && p.cells.length <= best.cells.length) continue;
    if (!p.cells.some((i) => n4(i, w, h).some((k) => k >= 0 && claimed[k]))) continue;
    best = p;
  }
  if (!best) return null;
  const mask = new Uint8Array(n);
  for (const i of best.cells) mask[i] = 1;
  return mask;
}

const n8 = (i, w) => [i - 1, i + 1, i - w, i + w, i - w - 1, i - w + 1, i + w - 1, i + w + 1];
function neighbourProvince(i, w, land, province) {
  const count = new Map();
  for (const k of n8(i, w)) if (land[k]) count.set(province[k], (count.get(province[k]) ?? 0) + 1);
  let best = 0, bn = 0;
  for (const [p, n] of count) if (n > bn || (n === bn && p < best)) { best = p; bn = n; }
  return best;
}

export function closeBorderLines(land, province, w, h) {
  let filled = 0;
  for (let pass = 0; pass < 4; pass++) {
    const add = [];
    for (let y = 1; y < h - 1; y++) {
      for (let x = 1; x < w - 1; x++) {
        const i = y * w + x;
        if (land[i]) continue;
        // Only the axis pairs are tested, never a diagonal, which would fill a coast's inner corner.
        if (!((land[i - 1] && land[i + 1] && province[i - 1] !== province[i + 1]) || (land[i - w] && land[i + w] && province[i - w] !== province[i + w]))) continue;
        add.push([i, neighbourProvince(i, w, land, province)]);
      }
    }
    if (!add.length) break;
    for (const [i, p] of add) { land[i] = 1; province[i] = p; }
    filled += add.length;
  }
  return filled;
}

export function fillSpecks(land, province, w, h, maxPx = HOLE_PX) {
  const water = new Uint8Array(w * h);
  for (let i = 0; i < water.length; i++) water[i] = land[i] ? 0 : 1;
  let filled = 0;
  for (const p of pieces(water, w, h)) {
    if (p.edge || p.cells.length >= maxPx) continue;
    const prov = new Map();
    for (const i of p.cells) { const q = neighbourProvince(i, w, land, province); if (q) prov.set(q, (prov.get(q) ?? 0) + 1); }
    let best = 0, bn = 0;
    for (const [q, n] of prov) if (n > bn || (n === bn && q < best)) { best = q; bn = n; }
    if (!best) continue;
    for (const i of p.cells) { land[i] = 1; province[i] = best; }
    filled += p.cells.length;
  }
  return filled;
}

export function traceTamrielPicture(picker, picture, palette) {
  if (!picker?.data?.length || !picture?.data?.length || picker.data.length !== picture.data.length) return null;
  const { width: w, height: h, data } = picker;
  const land = new Uint8Array(w * h), province = new Uint8Array(w * h);
  for (const race of RACE_TEMPLATES) {
    const mask = new Uint8Array(w * h);
    let n = 0;
    for (let i = 0; i < data.length; i++) if (data[i] === race.id) { mask[i] = 1; n++; }
    if (!n) continue;
    const ps = pieces(mask, w, h);
    const inland = ps.filter((p) => !p.edge);
    const kept = (inland.length ? inland : ps).filter((p) => p.cells.length >= SPECK_PX);
    for (const p of kept) for (const i of p.cells) { land[i] = 1; province[i] = race.id; }
  }
  const blue = seaIndices(palette);
  const coast = new Uint8Array(w * h);
  for (let i = 0; i < coast.length; i++) if (blue[picture.data[i]]) coast[i] = 1;
  const rem = enclosedRemainder(data, coast, w, h);
  if (rem) for (let i = 0; i < rem.length; i++) if (rem[i] && !land[i]) { land[i] = 1; province[i] = IMPERIAL_ID; }
  closeBorderLines(land, province, w, h);
  fillSpecks(land, province, w, h);
  return { w, h, land, province };
}

export const paletteReader = (pal) => (i) => [pal.getRed(i), pal.getGreen(i), pal.getBlue(i)];

export async function preloadTamrielTrace({ fetchBytes, palette }) {
  const picture = new ImgFile();
  picture.load(await fetchBytes('TMAP00I0.IMG'), 'TMAP00I0.IMG', palette);
  let pal = palette;
  if (picture.paletteName) {
    // The painting is read on its own palette, and the given one is used when that file is missing.
    try { const own = new DFPalette(); own.load(await fetchBytes(picture.paletteName), picture.paletteName); pal = own; } catch { }
  }
  const picker = new ImgFile();
  picker.load(await fetchBytes('TAMRIEL2.IMG'), 'TAMRIEL2.IMG', palette);
  return traceTamrielPicture(picker.getDFBitmap(), picture.getDFBitmap(), paletteReader(pal));
}
