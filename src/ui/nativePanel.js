import { ImgFile } from '../formats/imgFile.js';
import { bitmapToColor32 } from '../formats/color32Order.js';
import { drawText, measureText, sdfOf, SDF_SHADOW_SCALE } from './text.js';
import { packImgTexture } from './packArt.js';

export const NATIVE_W = 320;
export const NATIVE_H = 200;
export const DEFAULT_TEXT_COLOR = [243 / 255, 239 / 255, 44 / 255, 1];
export const DEFAULT_SHADOW_COLOR = [93 / 255, 77 / 255, 12 / 255, 1];
export const SCREEN_DIM = [0, 0, 0, 0];

export function nativeMetrics(canvas) {
  const s = Math.max(1, Math.floor(Math.min(canvas.width / NATIVE_W, canvas.height / NATIVE_H)));
  return { s, ox: Math.floor((canvas.width - NATIVE_W * s) / 2), oy: Math.floor((canvas.height - NATIVE_H * s) / 2) };
}

export async function loadImg({ renderer, fetchBytes, palette }, name) {
  const img = new ImgFile();
  img.load(await fetchBytes(name), name, palette);
  const bmp = img.getDFBitmap();
  const packed = await packImgTexture(renderer, name);
  return { tex: packed ?? renderer.uploadTexture('img', name, bitmapToColor32(bmp, palette)), w: bmp.width, h: bmp.height };
}

export function drawImg(renderer, img, m, x, y, w = img.w, h = img.h, color = undefined, opts = undefined) {
  renderer.drawScreenQuad(img.tex, { x: m.ox + x * m.s, y: m.oy + y * m.s, w: w * m.s, h: h * m.s }, undefined, color, opts);
}

export function drawImgSub(renderer, img, m, x, y, w, h) {
  renderer.drawScreenQuad(img.tex, { x: m.ox + x * m.s, y: m.oy + y * m.s, w: w * m.s, h: h * m.s },
    { u0: x / img.w, v0: y / img.h, u1: (x + w) / img.w, v1: (y + h) / img.h });
}

export function drawImgCrop(renderer, img, m, [sx, sy, sw, sh], [dx, dy, dw, dh]) {
  renderer.drawScreenQuad(img.tex, { x: m.ox + dx * m.s, y: m.oy + dy * m.s, w: dw * m.s, h: dh * m.s },
    { u0: sx / img.w, v0: sy / img.h, u1: (sx + sw) / img.w, v1: (sy + sh) / img.h });
}

export function drawRect(renderer, m, x, y, w, h, color) {
  renderer.drawScreenQuad(null, { x: m.ox + x * m.s, y: m.oy + y * m.s, w: w * m.s, h: h * m.s }, undefined, color);
}

export function shadowText(renderer, font, text, m, x, y, { color = DEFAULT_TEXT_COLOR, align = 'left', w = 0, shadow = DEFAULT_SHADOW_COLOR, scale = 1, shadowOffset = 1 } = {}) {
  const tw = measureText(font.fnt, text) * scale;
  const ax = align === 'center' ? x + (w - tw) / 2 : x;
  if (shadowOffset !== 0) {
    const so = sdfOf(font.fnt) ? shadowOffset * SDF_SHADOW_SCALE : shadowOffset;
    drawText(renderer, font, text, m.ox + (ax + so) * m.s, m.oy + (y + so) * m.s, m.s * scale, shadow);
  }
  drawText(renderer, font, text, m.ox + ax * m.s, m.oy + y * m.s, m.s * scale, color);
  return tw;
}

export function pointToNative(m, px, py) {
  const x = (px - m.ox) / m.s, y = (py - m.oy) / m.s;
  return x >= 0 && y >= 0 && x < NATIVE_W && y < NATIVE_H ? [x, y] : null;
}
