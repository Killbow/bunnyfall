import { ImgFile } from '../formats/imgFile.js';
import { CifRciFile } from '../formats/cifRciFile.js';
import { bitmapToColor32 } from '../formats/color32Order.js';
import { raceArt, artRaceOf } from '../characters/races.js';
import { classicFaceRecord } from '../characters/roxArgonians.js';
import { racialOverrideHeadArt } from '../afflictions/vampirism.js';
import { playerHeadImage, playerHeadKey } from '../characters/headPortraits.js';

export const CLASSIC_BAR_FILE = 'MAIN00I0.IMG';
export const CLASSIC_DIAL = Object.freeze({
  magic: Object.freeze({ box: Object.freeze([97, 2, 21, 20]), rows: Object.freeze([
    '10-11', '9-12', '9-12', '4-7 8-12 14-16', '4-7 8-12 13-17', '3-17', '4-16', '5-15', '1-20', '0-21',
    '0-20', '1-18', '5-15', '4-17', '4-17', '3-12 13-16', '4-6 8-12 14-15', '8-12', '8-11', '9-10']) }),
  items: Object.freeze({ box: Object.freeze([184, 2, 34, 20]), rows: Object.freeze([
    '27-29', '25-31', '24-32', '23-33', '9-11 22-34', '6-12 13-20 22-34', '3-21 22-33', '2-32', '1-29', '1-30',
    '0-31', '0-31', '1-32', '3-32', '7-32', '9-10 11-31', '12-31', '15-17 19-30', '19-31', '20-30']) }),
  map: Object.freeze({ box: Object.freeze([193, 25, 22, 19]), rows: Object.freeze([
    '16-18 20-21', '1-21', '0-21', '0-21', '1-20', '2-20', '2-20', '2-20', '2-20', '2-20',
    '2-20', '2-20', '2-20', '2-20', '1-20', '0-21', '0-22', '0-22', '1-21']) }),
});
export const CLASSIC_ICON_SCALE = 4;
export const CLASSIC_FACE_SCALE = 3;
export const CLASSIC_FACE_MAX = 108;
export const faceScale = (w, h) => Math.min(CLASSIC_FACE_SCALE, CLASSIC_FACE_MAX / Math.max(1, w, h));
export function paintedBox(bmp, clear = 0) {
  let x0 = Infinity, y0 = Infinity, x1 = -1, y1 = -1;
  for (let y = 0; y < bmp.height; y++) for (let x = 0; x < bmp.width; x++) {
    if (bmp.data[y * bmp.width + x] === clear) continue;
    if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
  }
  return x1 < 0 ? null : [x0, y0, x1 - x0 + 1, y1 - y0 + 1];
}
export const spansOf = (row) => (row ? row.split(' ').map((sp) => sp.split('-').map(Number)) : []);

export function cutBarIcon(bar, palette, name) {
  const { box: [bx, by, bw, bh], rows } = CLASSIC_DIAL[name];
  const rgba = new Uint8ClampedArray(bw * bh * 4);
  rows.forEach((row, y) => {
    for (const [a, b] of spansOf(row)) {
      for (let x = a; x < b; x++) {
        const idx = bar.data[(by + y) * bar.width + bx + x];
        if (idx === 0) continue;
        const c = palette.get(idx), o = (y * bw + x) * 4;
        rgba[o] = c.r; rgba[o + 1] = c.g; rgba[o + 2] = c.b; rgba[o + 3] = 255;
      }
    }
  });
  return { width: bw, height: bh, rgba, scale: CLASSIC_ICON_SCALE };
}

export function faceSourceOf(entity) {
  const ov = racialOverrideHeadArt(entity);
  if (ov) return ov;
  return { file: raceArt(artRaceOf(entity), entity?.gender ?? 'male').heads, record: classicFaceRecord(entity?.faceIndex ?? 0) };
}
const faceKey = (entity) => { const f = faceSourceOf(entity); return `${f.file}#${f.record}|mw${playerHeadKey(entity)}`; };

export const HEAD_DIAL_PX = CLASSIC_FACE_MAX * 2;
export function alphaBox(img) {
  let x0 = Infinity, y0 = Infinity, x1 = -1, y1 = -1;
  for (let y = 0; y < img.height; y++) for (let x = 0; x < img.width; x++) {
    if (img.data[(y * img.width + x) * 4 + 3] === 0) continue;
    if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
  }
  return x1 < 0 ? null : [x0, y0, x1 - x0 + 1, y1 - y0 + 1];
}
/** @param {{ width: number, height: number, data: Uint8Array|Uint8ClampedArray } | null} img */
export function headDialPicture(img) {
  const box = img ? alphaBox(img) : null;
  if (!box) return null;
  const [bx, by, bw, bh] = box;
  const rgba = new Uint8ClampedArray(bw * bh * 4);
  for (let y = 0; y < bh; y++) rgba.set(img.data.subarray(((by + y) * img.width + bx) * 4, ((by + y) * img.width + bx + bw) * 4), y * bw * 4);
  return { width: bw, height: bh, rgba, scale: CLASSIC_FACE_MAX / HEAD_DIAL_PX, smooth: true };
}
export async function readHeadDial(entity) {
  return headDialPicture(await playerHeadImage(entity, { px: HEAD_DIAL_PX, ph: HEAD_DIAL_PX }).catch(() => null));
}

export async function readClassicDial({ fetchBytes, palette }, entity) {
  const out = {};
  try {
    const bar = new ImgFile();
    bar.load(await fetchBytes(CLASSIC_BAR_FILE), CLASSIC_BAR_FILE, palette);
    const bmp = bar.getDFBitmap();
    for (const name of Object.keys(CLASSIC_DIAL)) out[name] = cutBarIcon(bmp, palette, name);
  } catch { }
  const head = await readHeadDial(entity);
  if (head) { out.skills = head; return out; }
  try {
    const f = faceSourceOf(entity);
    let bmp;
    if (f.file.endsWith('.IMG')) { const i = new ImgFile(); i.load(await fetchBytes(f.file), f.file, palette); bmp = i.getDFBitmap(); }
    else { const c = new CifRciFile(); c.load(await fetchBytes(f.file), f.file, palette); bmp = c.getDFBitmap(f.record, 0); }
    const box = bmp?.width ? paintedBox(bmp) : null;
    if (box) {
      const [bx, by, bw, bh] = box;
      const c32 = new Uint8Array(bitmapToColor32(bmp, palette).colors.buffer);
      const rgba = new Uint8ClampedArray(bw * bh * 4);
      for (let y = 0; y < bh; y++) rgba.set(c32.subarray(((by + y) * bmp.width + bx) * 4, ((by + y) * bmp.width + bx + bw) * 4), y * bw * 4);
      out.skills = { width: bw, height: bh, rgba, scale: faceScale(bw, bh) };
    }
  } catch { }
  return out;
}

export function wearClassicDial(doc, pics) {
  const root = doc?.documentElement;
  if (!root?.style) return false;
  let n = 0;
  for (const [name, p] of Object.entries(pics)) {
    const cv = doc.createElement('canvas');
    cv.width = p.width; cv.height = p.height;
    const g = cv.getContext('2d');
    if (!g) continue;
    g.putImageData(new ImageData(p.rgba, p.width, p.height), 0, 0);
    root.style.setProperty(`--dial-classic-${name}`, `url("${cv.toDataURL('image/png')}")`);
    root.style.setProperty(`--dial-classic-w-${name}`, `${Math.round(p.width * p.scale)}px`);
    root.style.setProperty(`--dial-classic-h-${name}`, `${Math.round(p.height * p.scale)}px`);
    n++;
  }
  if (n) root.dataset.grimDialArt = 'classic';
  if (pics.skills?.smooth) root.dataset.grimDialFace = 'head';
  else delete root.dataset.grimDialFace;
  return n;
}

let _source = null, _worn = null, _pending = null;
export function setClassicDialSource(src) { _source = src; _worn = null; }
export function refreshClassicDial(doc = globalThis.document) {
  if (!_source || !doc) return null;
  const entity = _source.entity?.();
  const key = faceKey(entity);
  if (_worn === key || _pending) return _pending;
  _pending = readClassicDial(_source, entity)
    .then((pics) => { if (wearClassicDial(doc, pics) === 4) _worn = key; })
    .catch((e) => console.warn('[dial] classic art unavailable:', e?.message ?? e))
    .finally(() => { _pending = null; });
  return _pending;
}
