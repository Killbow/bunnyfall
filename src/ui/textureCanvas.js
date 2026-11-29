import { dfmodGeneration } from '../mods/dfmodTextures.js';
import { studioGeneration } from '../systems/studioArt/studioArt.js';
import { bitmapCanvas, color32Canvas, fitCanvas } from './bitmapCanvas.js';
import { clampDpr, ICON_CAP } from './iconFit.js';
import { isVendorArchive, vendorRecordCount, hasTextureReplacement, preloadTextureRecord } from '../render/textureReplacement.js';
import { dyeToken, changeDyeBitmap } from '../characters/dyes.js';
import { texName } from '../formats/textureFile.js'; import { changeMask } from '../formats/baseImageFile.js';

export { texName };

const archives = new Map();
const icons = new Map();
const waiting = new Map();
const settling = new Map();
let palettePromise = null;

const WAKE_MAX = 8;
function hear(list, onReady) { if (onReady && list && list.size < WAKE_MAX) list.add(onReady); }
function wakeAll(list) {
  for (const f of list) {
    try { f(); } catch (e) { console.warn('[icons] a screen would not repaint', e); }
  }
}

function getPalette() {
  palettePromise ??= (async () => {
    try {
      const [{ DFPalette }, { getBytes }] = await Promise.all([
        import('../formats/dfPalette.js'),
        import('../scenes/dataSource.js'),
      ]);
      const pal = new DFPalette();
      pal.load(await getBytes('ART_PAL.COL'), 'ART_PAL.COL');
      return pal;
    } catch (e) {
      console.warn('[icons] ART_PAL.COL unavailable; the DOM screens keep their fallbacks', e);
      return null;
    }
  })();
  return palettePromise;
}

function getArchive(archive) {
  if (archives.has(archive)) return archives.get(archive);
  const p = (async () => {
    try {
      const [{ TextureFile }, { getBytes }] = await Promise.all([
        import('../formats/textureFile.js'),
        import('../scenes/dataSource.js'),
      ]);
      const pal = await getPalette();
      if (!pal) return null;
      const name = texName(archive);
      const t = new TextureFile();
      t.load(await getBytes(name), name, pal);
      return { file: t, palette: pal };
    } catch (e) {
      console.warn(`[icons] ${texName(archive)} unavailable`, e);
      return null;
    }
  })();
  archives.set(archive, p);
  return p;
}

export const textureArchive = (archive) => getArchive(archive);

const iconKey = (archive, record, scale, dye, dyeTarget) => {
  const token = dyeToken(dye);
  const dyed = dyeTarget != null && dye != null && dye !== '';
  return `${archive}_${record}_${scale}${token ? `_${token}` : ''}${dyed ? `_t${dyeTarget}d${dye}` : ''}`;
};

let _iconsGen = '';
const iconsGeneration = () => `${dfmodGeneration()}:${studioGeneration()}`;
export function requestIcon(archive, record, { scale = 2, onReady = null, dye = null, dyeTarget = null } = {}) {
  if (!Number.isInteger(archive) || !Number.isInteger(record) || record < 0) return null;
  if (_iconsGen !== iconsGeneration()) { icons.clear(); _iconsGen = iconsGeneration(); }
  const token = dyeToken(dye);
  const key = iconKey(archive, record, scale, dye, dyeTarget);
  if (icons.has(key)) { hear(waiting.get(key), onReady); return icons.get(key); }
  // A null entry marks the record in flight, so a repaint does not start a second decode.
  icons.set(key, null);
  const wake = new Set(onReady ? [onReady] : []);
  waiting.set(key, wake);
  /** @type {() => void} */ let settle = () => {};
  settling.set(key, new Promise((res) => { settle = res; }));
  const landed = (url) => { icons.set(key, url); waiting.delete(key); settling.delete(key); settle(); wakeAll(wake); };
  const missed = () => { waiting.delete(key); settling.delete(key); settle(); };
  // Vendored archives have no TEXTURE file, so the classic read below would cache a permanent miss.
  if (isVendorArchive(archive)) {
    if (record >= vendorRecordCount(archive)) { console.warn(`[icons] vendored archive ${archive} has no record ${record}`); missed(); return null; }
    preloadTextureRecord(archive, record, 0, 'Albedo', dye).then((img) => {
      if (!img) { console.warn(`[icons] vendored ${archive}_${record}-0${token ? `_${token}` : ''} would not decode`); missed(); return; }
      const canvas = color32Canvas(img, { scale });
      if (!canvas) { missed(); return; }
      landed(canvas.toDataURL('image/png'));
    }).catch((e) => { missed(); console.warn(`[icons] vendored ${archive}_${record}-0 would not load`, e); });
    return null;
  }
  const swap = hasTextureReplacement(archive, record, 0, 'Albedo', dye)
    ? preloadTextureRecord(archive, record, 0, 'Albedo', dye).catch(() => null)
    : Promise.resolve(null);
  swap.then((img) => {
    if (img) {
      const canvas = color32Canvas(img, { scale });
      if (!canvas) { missed(); return; }
      landed(canvas.toDataURL('image/png'));
      return;
    }
    return getArchive(archive).then((got) => {
    if (!got) { missed(); return; }
    try {
      if (record >= got.file.recordCount) {
        console.warn(`[icons] ${texName(archive)} has no record ${record}`);
        missed();
        return;
      }
      const bmp = changeDyeBitmap(changeMask(got.file.getDFBitmap(record, 0)), dye, dyeTarget);
      const rgb = (i) => { const c = got.palette.get(i); return [c.r, c.g, c.b]; };
      const canvas = bitmapCanvas(bmp, rgb, { scale });
      if (!canvas) { missed(); return; }
      landed(canvas.toDataURL('image/png'));
    } catch (e) {
      missed();
      console.warn(`[icons] ${texName(archive)} record ${record} would not draw`, e);
    }
    });
  }).catch((e) => { missed(); console.warn(`[icons] ${archive}_${record} would not draw`, e); });
  return null;
}

const fitted = new Map();
const fitWaiting = new Map();
let fittedBytes = 0;
let _fittedGen = '';
export const FIT_CACHE_MAX = 2000;
export const FIT_CACHE_BYTES = 12 * 1024 * 1024;
const picBytes = (pic) => pic?.src?.length ?? 0;
function trimFitted() {
  for (const k of fitted.keys()) {
    if (fitted.size <= FIT_CACHE_MAX && fittedBytes <= FIT_CACHE_BYTES) break;
    fittedBytes -= picBytes(fitted.get(k));
    fitted.delete(k);
    fitWaiting.delete(k);
  }
}

async function fitUrl(url, opts) {
  if (typeof Image === 'undefined' || typeof document === 'undefined') return null;
  const pic = new Image();
  pic.src = url;
  await pic.decode();
  const src = document.createElement('canvas');
  src.width = pic.naturalWidth;
  src.height = pic.naturalHeight;
  const ctx = src.getContext('2d');
  if (!ctx || !(src.width > 0) || !(src.height > 0)) return null;
  ctx.drawImage(pic, 0, 0);
  const out = fitCanvas(src, opts);
  return out ? { src: out.canvas.toDataURL('image/png'), w: out.cssW, h: out.cssH, smooth: out.smooth } : null;
}

/**
 * @param {string} name
 * @param {(onReady: (() => void)|null) => string|null} ask
 * @param {{ box: number, dpr?: number, cap?: number, trim?: boolean, snap?: boolean, onReady?: (() => void)|null }} opts
 */
export function requestFittedPicture(name, ask, { box, dpr = 1, cap = ICON_CAP, trim = true, snap = true, onReady = null } = /** @type {any} */ ({})) {
  if (!(box > 0) || typeof ask !== 'function') return null;
  if (_fittedGen !== iconsGeneration()) { fitted.clear(); fitWaiting.clear(); fittedBytes = 0; _fittedGen = iconsGeneration(); }
  const r = clampDpr(dpr);
  const key = `${name}@${box}x${r}c${cap}${trim ? '' : 'w'}${snap ? '' : 'nosnap'}`;
  if (fitted.has(key)) { const pic = fitted.get(key); fitted.delete(key); fitted.set(key, pic); hear(fitWaiting.get(key), onReady); return pic; }
  fitted.set(key, null);
  trimFitted();
  const wake = new Set(onReady ? [onReady] : []);
  fitWaiting.set(key, wake);
  const gen = _fittedGen;
  const make = () => {
    const url = ask(null);
    if (!url) { if (fitted.get(key) === null) fitted.delete(key); fitWaiting.delete(key); wakeAll(wake); return; }
    fitUrl(url, { box, dpr: r, cap, trim, snap }).then((pic) => {
      fitWaiting.delete(key);
      if (gen !== _fittedGen) { wakeAll(wake); return; }
      if (!pic) return;
      fittedBytes += picBytes(pic) - picBytes(fitted.get(key));
      fitted.delete(key);
      fitted.set(key, pic);
      trimFitted();
      wakeAll(wake);
    }, (e) => { fitWaiting.delete(key); console.warn(`[icons] ${name} would not fit its slot`, e); });
  };
  if (ask(make)) make();
  return null;
}

export const _fittedKeys = () => [...fitted.keys()];

export function iconName(archive, record, dye = null, dyeTarget = null) {
  const token = dyeToken(dye);
  const dyed = dyeTarget != null && dye != null && dye !== '';
  return `${archive}_${record}${token ? `_${token}` : ''}${dyed ? `_t${dyeTarget}d${dye}` : ''}`;
}

export function requestFittedIcon(archive, record, { box, dpr = 1, cap = ICON_CAP, dye = null, dyeTarget = null, onReady = null } = /** @type {any} */ ({})) {
  if (!Number.isInteger(archive) || !Number.isInteger(record) || record < 0) return null;
  return requestFittedPicture(iconName(archive, record, dye, dyeTarget),
    (wake) => requestIcon(archive, record, { scale: 1, dye, dyeTarget, onReady: wake }), { box, dpr, cap, onReady });
}

export function fittedImg(pic) {
  const img = document.createElement('img');
  img.alt = '';
  img.draggable = false;
  return showFitted(img, pic);
}

export function showFitted(img, pic) {
  img.classList.add('fit');
  img.classList.toggle('smooth', !!pic.smooth);
  img.src = pic.src;
  // Leave imageRendering unset: an inline 'auto' blends a device-size picture, and img.fit sets pixelated.
  Object.assign(img.style, {
    width: `${pic.w}px`, height: `${pic.h}px`, maxWidth: '100%', maxHeight: '100%', objectFit: 'contain', imageRendering: '',
  });
  return img;
}

export async function loadIcon(archive, record, { scale = 2, dye = null, dyeTarget = null } = {}) {
  const already = requestIcon(archive, record, { scale, dye, dyeTarget });
  if (already) return already;
  const key = iconKey(archive, record, scale, dye, dyeTarget);
  // A mod picture decodes after a classic read would finish, so wait for it to land or miss.
  await settling.get(key);
  return icons.get(key) ?? null;
}

let dollCache = null;

export function paperDollDataUrl(pixels, { scale: asked = 3 } = {}) {
  if (!pixels?.rgba) return null;
  const scale = Math.max(1, Math.round(asked / (pixels.density ?? 1)));
  if (dollCache && dollCache.version === pixels.version && dollCache.scale === scale) return dollCache.url;
  try {
    const canvas = document.createElement('canvas');
    canvas.width = pixels.width * scale;
    canvas.height = pixels.height * scale;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    const src = document.createElement('canvas');
    src.width = pixels.width;
    src.height = pixels.height;
    const sctx = src.getContext('2d');
    if (!sctx) return null;
    sctx.putImageData(new ImageData(new Uint8ClampedArray(pixels.rgba), pixels.width, pixels.height), 0, 0);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(src, 0, 0, canvas.width, canvas.height);
    const url = canvas.toDataURL('image/png');
    dollCache = { version: pixels.version, scale, url };
    return url;
  } catch (e) {
    console.warn('[paperdoll] the composite would not draw', e);
    return null;
  }
}
