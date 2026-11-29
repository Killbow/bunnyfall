import { fitIcon, opaqueBounds, ICON_CAP } from './iconFit.js';

/**
 * @param {{width:number,height:number,data:Uint8Array}} bmp
 * @param {(index:number)=>[number,number,number]} palette
 * @param {{scale?:number}} opts
 * @returns {HTMLCanvasElement|null}
 */
export function bitmapCanvas(bmp, palette, { scale = 1 } = {}) {
  if (!bmp?.data?.length || !palette) return null;
  const { width: w, height: h, data } = bmp;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  if (!ctx) return null;
  const img = ctx.createImageData(w, h);
  for (let i = 0; i < w * h; i++) {
    const idx = data[i];
    const o = i * 4;
    if (idx === 0) { img.data[o + 3] = 0; continue; }
    const [r, g, b] = palette(idx);
    img.data[o] = r;
    img.data[o + 1] = g;
    img.data[o + 2] = b;
    img.data[o + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  if (scale === 1) return c;

  const out = document.createElement('canvas');
  out.width = w * scale;
  out.height = h * scale;
  const octx = out.getContext('2d');
  if (!octx) return c;
  octx.imageSmoothingEnabled = false;
  octx.drawImage(c, 0, 0, out.width, out.height);
  return out;
}


/**
 * @param {{width:number,height:number,colors:Uint8ClampedArray|Uint8Array}} image
 * @param {{scale?:number}} opts
 * @returns {HTMLCanvasElement|null}
 */
export function color32Canvas(image, { scale = 1 } = {}) {
  const w = image?.width | 0, h = image?.height | 0;
  const src = image?.colors;
  if (!w || !h || !src || src.length < w * h * 4) return null;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  if (!ctx) return null;
  const img = ctx.createImageData(w, h);
  const row = w * 4;
  for (let y = 0; y < h; y++) {
    const from = (h - 1 - y) * row;
    for (let i = 0; i < row; i++) img.data[y * row + i] = src[from + i];
  }
  ctx.putImageData(img, 0, 0);
  if (scale === 1) return c;

  const out = document.createElement('canvas');
  out.width = w * scale;
  out.height = h * scale;
  const octx = out.getContext('2d');
  if (!octx) return c;
  octx.imageSmoothingEnabled = false;
  octx.drawImage(c, 0, 0, out.width, out.height);
  return out;
}


export const TRIM_ALPHA = 8;

/**
 * @param {HTMLCanvasElement} src
 * @param {{ box: number, dpr?: number, cap?: number, trim?: boolean, snap?: boolean }} opts
 */
export function fitCanvas(src, { box, dpr = 1, cap = ICON_CAP, trim = true, snap = true } = /** @type {any} */ ({})) {
  const w = src?.width | 0, h = src?.height | 0;
  const sctx = w && h ? src.getContext?.('2d') : null;
  if (!sctx) return null;
  const { data } = sctx.getImageData(0, 0, w, h);
  const b = trim ? opaqueBounds(w, h, (x, y) => data[(y * w + x) * 4 + 3] > TRIM_ALPHA) : { x: 0, y: 0, w, h };
  const f = b ? fitIcon(b.w, b.h, { box, dpr, cap, snap }) : null;
  if (!b || !f) return null;
  const bigW = b.w * f.prescale, bigH = b.h * f.prescale;
  let cur = paintedCanvas(bigW, bigH, false, (c) => c.drawImage(src, b.x, b.y, b.w, b.h, 0, 0, bigW, bigH));
  if (cur && f.smooth) {
    while (cur && cur.width >= 2 * f.outW && cur.height >= 2 * f.outH) {
      const from = cur, hw = Math.ceil(from.width / 2), hh = Math.ceil(from.height / 2);
      cur = paintedCanvas(hw, hh, true, (c) => c.drawImage(from, 0, 0, hw, hh));
    }
    const from = cur;
    cur = from && paintedCanvas(f.outW, f.outH, true, (c) => c.drawImage(from, 0, 0, f.outW, f.outH));
  }
  return cur ? { canvas: cur, cssW: f.cssW, cssH: f.cssH, smooth: f.smooth } : null;
}

function paintedCanvas(w, h, smooth, paint) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  if (!ctx) return null;
  ctx.imageSmoothingEnabled = smooth;
  if (smooth) ctx.imageSmoothingQuality = 'high';
  paint(ctx);
  return c;
}
