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
export const ICON_CACHE_MAX = 600;
export const ICON_CACHE_BYTES = 24 * 1024 * 1024;
let iconCount = 0;
let iconBytes = 0;
function clearIcons() { icons.clear(); iconCount = 0; iconBytes = 0; }
// Least recently used first. A null entry is in flight and stays; the newest entry is never dropped.
function trimIcons() {
  for (const [k, v] of icons) {
    if (iconCount <= 1 || (iconCount <= ICON_CACHE_MAX && iconBytes <= ICON_CACHE_BYTES)) break;
    if (v === null) continue;
    iconBytes -= v.length; iconCount--;
    icons.delete(k);
  }
}
export const _iconCacheSize = () => ({ count: iconCount, bytes: iconBytes });

let _decodeForTests = null;
export function _setIconDecoderForTests(fn) { _decodeForTests = fn ?? null; }
const decoding = new Map();

/** The icon as a canvas, or null when it cannot be drawn. Never encodes a picture. */
function decodeIconCanvas(archive, record, { scale = 2, dye = null, dyeTarget = null } = {}) {
  if (_decodeForTests) return Promise.resolve(_decodeForTests(archive, record, { scale, dye, dyeTarget }));
  const token = dyeToken(dye);
  // Vendored archives have no TEXTURE file, so the classic read below would cache a permanent miss.
  if (isVendorArchive(archive)) {
    if (record >= vendorRecordCount(archive)) { console.warn(`[icons] vendored archive ${archive} has no record ${record}`); return Promise.resolve(null); }
    return preloadTextureRecord(archive, record, 0, 'Albedo', dye).then((img) => {
      if (!img) { console.warn(`[icons] vendored ${archive}_${record}-0${token ? `_${token}` : ''} would not decode`); return null; }
      return color32Canvas(img, { scale });
    }).catch((e) => { console.warn(`[icons] vendored ${archive}_${record}-0 would not load`, e); return null; });
  }
  const swap = hasTextureReplacement(archive, record, 0, 'Albedo', dye)
    ? preloadTextureRecord(archive, record, 0, 'Albedo', dye).catch(() => null)
    : Promise.resolve(null);
  return swap.then((img) => {
    if (img) return color32Canvas(img, { scale });
    return getArchive(archive).then((got) => {
      if (!got) return null;
      try {
        if (record >= got.file.recordCount) {
          console.warn(`[icons] ${texName(archive)} has no record ${record}`);
          return null;
        }
        const bmp = changeDyeBitmap(changeMask(got.file.getDFBitmap(record, 0)), dye, dyeTarget);
        const rgb = (i) => { const c = got.palette.get(i); return [c.r, c.g, c.b]; };
        return bitmapCanvas(bmp, rgb, { scale });
      } catch (e) {
        console.warn(`[icons] ${texName(archive)} record ${record} would not draw`, e);
        return null;
      }
    });
  }).catch((e) => { console.warn(`[icons] ${archive}_${record} would not draw`, e); return null; });
}

// Callers that fit one icon at several sizes at once share one decode.
function sharedIconCanvas(archive, record, opts) {
  const key = iconKey(archive, record, opts.scale ?? 2, opts.dye ?? null, opts.dyeTarget ?? null);
  let p = decoding.get(key);
  if (!p) {
    p = decodeIconCanvas(archive, record, opts).finally(() => { if (decoding.get(key) === p) decoding.delete(key); });
    decoding.set(key, p);
  }
  return p;
}

export function requestIcon(archive, record, { scale = 2, onReady = null, dye = null, dyeTarget = null } = {}) {
  if (!Number.isInteger(archive) || !Number.isInteger(record) || record < 0) return null;
  if (_iconsGen !== iconsGeneration()) { clearIcons(); _iconsGen = iconsGeneration(); }
  const key = iconKey(archive, record, scale, dye, dyeTarget);
  if (icons.has(key)) {
    const url = icons.get(key);
    if (url !== null) { icons.delete(key); icons.set(key, url); }
    hear(waiting.get(key), onReady);
    return url;
  }
  // A null entry marks the record in flight, so a repaint does not start a second decode.
  icons.set(key, null);
  const wake = new Set(onReady ? [onReady] : []);
  waiting.set(key, wake);
  /** @type {(url: string|null) => void} */ let settle = () => {};
  settling.set(key, new Promise((res) => { settle = res; }));
  const landed = (url) => {
    const was = icons.get(key);
    if (typeof was === 'string') { iconBytes -= was.length; iconCount--; }
    icons.delete(key);
    icons.set(key, url);
    iconBytes += url.length; iconCount++;
    trimIcons();
    waiting.delete(key); settling.delete(key); settle(url); wakeAll(wake);
  };
  const missed = () => { waiting.delete(key); settling.delete(key); settle(null); };
  decodeIconCanvas(archive, record, { scale, dye, dyeTarget }).then((canvas) => {
    if (!canvas) { missed(); return; }
    landed(canvas.toDataURL('image/png'));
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

function fitDrawn(src, opts) {
  const out = fitCanvas(src, opts);
  return out ? { src: out.canvas.toDataURL('image/png'), w: out.cssW, h: out.cssH, smooth: out.smooth } : null;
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
  return fitDrawn(src, opts);
}

/**
 * @param {string} name
 * @param {(onReady: (() => void)|null) => string|null} ask
 * @param {{ box: number, dpr?: number, cap?: number, trim?: boolean, snap?: boolean, onReady?: (() => void)|null, source?: (() => Promise<any>)|null }} opts
 * `source` yields a canvas to fit directly, so no picture is encoded on the way.
 */
export function requestFittedPicture(name, ask, { box, dpr = 1, cap = ICON_CAP, trim = true, snap = true, onReady = null, source = null } = /** @type {any} */ ({})) {
  if (!(box > 0) || (typeof ask !== 'function' && typeof source !== 'function')) return null;
  if (_fittedGen !== iconsGeneration()) { fitted.clear(); fitWaiting.clear(); fittedBytes = 0; _fittedGen = iconsGeneration(); }
  const r = clampDpr(dpr);
  const key = `${name}@${box}x${r}c${cap}${trim ? '' : 'w'}${snap ? '' : 'nosnap'}`;
  if (fitted.has(key)) { const pic = fitted.get(key); fitted.delete(key); fitted.set(key, pic); hear(fitWaiting.get(key), onReady); return pic; }
  fitted.set(key, null);
  trimFitted();
  const wake = new Set(onReady ? [onReady] : []);
  fitWaiting.set(key, wake);
  const gen = _fittedGen;
  const keep = (pic) => {
    fitWaiting.delete(key);
    if (gen !== _fittedGen) { wakeAll(wake); return; }
    if (!pic) return;
    fittedBytes += picBytes(pic) - picBytes(fitted.get(key));
    fitted.delete(key);
    fitted.set(key, pic);
    trimFitted();
    wakeAll(wake);
  };
  if (source) {
    source().then((canvas) => keep(canvas ? fitDrawn(canvas, { box, dpr: r, cap, trim, snap }) : null),
      (e) => { fitWaiting.delete(key); console.warn(`[icons] ${name} would not fit its slot`, e); });
    return null;
  }
  const make = () => {
    const url = ask(null);
    if (!url) { if (fitted.get(key) === null) fitted.delete(key); fitWaiting.delete(key); wakeAll(wake); return; }
    fitUrl(url, { box, dpr: r, cap, trim, snap }).then(keep, (e) => { fitWaiting.delete(key); console.warn(`[icons] ${name} would not fit its slot`, e); });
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

export function requestFittedIcon(archive, record, { box, dpr = 1, cap = ICON_CAP, dye = null, dyeTarget = null, onReady = null, snap = true } = /** @type {any} */ ({})) {
  if (!Number.isInteger(archive) || !Number.isInteger(record) || record < 0) return null;
  return requestFittedPicture(iconName(archive, record, dye, dyeTarget), null,
    { box, dpr, cap, onReady, snap, source: () => sharedIconCanvas(archive, record, { scale: 1, dye, dyeTarget }) });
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
  return (await settling.get(key)) ?? null;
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
