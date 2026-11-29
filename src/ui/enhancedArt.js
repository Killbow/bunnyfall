import { inventoryItemImage } from '../items/itemTemplates.js';
import { itemLongName } from '../items/itemInfo.js';
import { requestIcon, requestFittedPicture } from './textureCanvas.js';
import { SPELL_ICON_COUNT, SPELL_ICON_ROW_COUNT, isPackIcon, spellIconPackUrl } from './spellIcons.js';
import { screenDpr } from './iconFit.js';

export function itemIconUrl(item, identity = undefined) {
  const img = item ? inventoryItemImage(item, identity) : null;
  return img?.archive != null ? requestIcon(img.archive, img.record, { scale: 2, dye: img.dye, dyeTarget: img.dyeTarget }) : null;
}
export function itemName(item) {
  try { return itemLongName(item) || 'Item'; } catch { return 'Item'; }
}

const sheets = new Map();
const cuts = new Map();
const cutWaiting = new Map();
const CUT_WAKE_MAX = 8;

function loadSheet(name) {
  if (sheets.has(name)) return sheets.get(name);
  const p = (async () => {
    if (name === PACK_SHEET) return loadPngSheet(spellIconPackUrl());
    try {
      const [{ ImgFile }, { DFPalette }, { getBytes }, { bitmapToColor32 }] = await Promise.all([
        import('../formats/imgFile.js'), import('../formats/dfPalette.js'),
        import('../scenes/dataSource.js'), import('../formats/color32Order.js'),
      ]);
      const pal = new DFPalette();
      pal.load(await getBytes('ART_PAL.COL'), 'ART_PAL.COL');
      const img = new ImgFile();
      if (!img.load(await getBytes(name), name, pal)) return null;
      const { width, height, colors } = bitmapToColor32(img.getDFBitmap(), pal);
      const cv = document.createElement('canvas');
      cv.width = width; cv.height = height;
      cv.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(colors.buffer), width, height), 0, 0);
      return cv;
    } catch (e) {
      console.warn(`[port] ${name} unavailable; the window shows words`, e);
      return null;
    }
  })();
  sheets.set(name, p);
  return p;
}

const PACK_SHEET = 'spell-icon-pack';
function loadPngSheet(url) {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const cv = document.createElement('canvas');
      cv.width = img.naturalWidth; cv.height = img.naturalHeight;
      cv.getContext('2d').drawImage(img, 0, 0);
      resolve(cv);
    };
    img.onerror = () => { console.warn('[port] the added spell icon pack is unavailable'); resolve(null); };
    img.src = url;
  });
}

export function sheetCutUrl(name, [x, y, w, h], scale = 2, onReady = null) {
  const key = `${name}:${x},${y},${w},${h}@${scale}`;
  if (cuts.has(key)) {
    const wait = cutWaiting.get(key);
    if (onReady && wait && wait.size < CUT_WAKE_MAX) wait.add(onReady);
    return cuts.get(key);
  }
  cuts.set(key, null);
  const wake = new Set(onReady ? [onReady] : []);
  cutWaiting.set(key, wake);
  loadSheet(name).then((sheet) => {
    cutWaiting.delete(key);
    if (!sheet) return;
    const out = document.createElement('canvas');
    out.width = w * scale; out.height = h * scale;
    const ctx = out.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(sheet, x, y, w, h, 0, 0, out.width, out.height);
    cuts.set(key, out.toDataURL('image/png'));
    for (const f of wake) { try { f(); } catch (e) { console.warn('[port] a screen would not repaint', e); } }
  });
  return null;
}

function spellIconRect(index) {
  if (!Number.isInteger(index) || index < 0) return null;
  const pack = isPackIcon(index);
  if (!pack && index >= SPELL_ICON_COUNT) return null;
  const n = pack ? index - SPELL_ICON_COUNT : index;
  const d = 16;
  return [(n % SPELL_ICON_ROW_COUNT) * d, Math.trunc(n / SPELL_ICON_ROW_COUNT) * d, d, d];
}
const spellIconSheet = (index) => (isPackIcon(index) ? PACK_SHEET : 'ICON00I0.IMG');

export function spellIconPicture(index, { box, dpr = screenDpr(), onReady = null } = /** @type {any} */ ({})) {
  const rect = spellIconRect(index);
  if (!rect) return null;
  return requestFittedPicture(`spellicon${index}`, (wake) => sheetCutUrl(spellIconSheet(index), rect, 1, wake), { box, dpr, trim: false, onReady });
}

export function spellIconUrl(index, onReady = null) {
  const rect = spellIconRect(index | 0);
  return rect ? sheetCutUrl(spellIconSheet(index | 0), rect, 2, onReady) : null;
}

export function paintFrame(cv, frame) {
  if (!cv || !frame?.width || !frame?.colors) return;
  if (cv._frame === frame) return;
  cv._frame = frame;
  if (cv.width !== frame.width) cv.width = frame.width;
  if (cv.height !== frame.height) cv.height = frame.height;
  const bytes = frame.colors instanceof Uint8ClampedArray ? frame.colors : new Uint8ClampedArray(frame.colors.buffer ?? frame.colors);
  try { cv.getContext('2d').putImageData(new ImageData(bytes, frame.width, frame.height), 0, 0); } catch { }
}
