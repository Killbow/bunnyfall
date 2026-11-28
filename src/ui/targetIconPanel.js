import { drawImgCrop, shadowText } from './nativePanel.js';
import { DEFAULT_TOOLTIP_TEXT_FG } from './toolTip.js';
import { CifRciFile } from '../formats/cifRciFile.js';
import { TextureFile, texName } from '../formats/textureFile.js';
import { bitmapToColor32 } from '../formats/color32Order.js';

export const CONTAINER_IMAGES = Object.freeze({
  Corpse1: 0, Corpse2: 1, Ground: 2, Wagon: 3, Shelves: 4,
  Chest: 5, Merchant: 6, Anvil: 7, Magic: 8, Backpack: 9, Corpse3: 10,
});
export const CONTAINER_ICONS_FILE = 'INVE16I0.CIF';

export const LOCAL_TARGET_ICON_RECT = Object.freeze([165, 12, 55, 34]);
export const REMOTE_TARGET_ICON_RECT = Object.freeze([263, 12, 55, 34]);
export const TARGET_ICON_LABEL_POS = Object.freeze([1, 2]);

export function targetIconWeightText(weight, max) {
  const w = Number(weight) || 0;
  return `${w % 1 === 0 ? w.toFixed(0) : w.toFixed(2)} / ${max}`;
}

let _icons = null;
let _warned = false;
let _deps = null;

export async function preloadContainerIconArt(deps) {
  // Register the deps before the early return, or a second host leaves the drop icons without a renderer.
  if (deps?.renderer && deps?.fetchBytes && deps?.palette) _deps = deps;
  if (_icons) return;
  try {
    const cif = new CifRciFile();
    cif.load(await deps.fetchBytes(CONTAINER_ICONS_FILE), CONTAINER_ICONS_FILE, deps.palette);
    const icons = new Map();
    for (let r = 0; r < cif.recordCount; r++) {
      const bmp = cif.getDFBitmap(r, 0);
      icons.set(r, {
        tex: deps.renderer.uploadTexture('cif', `${CONTAINER_ICONS_FILE}#${r}`, bitmapToColor32(bmp, deps.palette)),
        w: bmp.width, h: bmp.height,
      });
    }
    _icons = icons;
  } catch (e) {
    if (!_warned) { _warned = true; console.warn('[inventory] INVE16I0 unavailable; the target icons keep the background art:', e?.message ?? e); }
  }
}
export const containerIconArtLoaded = () => !!_icons;
export function _setContainerIconsForTests(icons) { _icons = icons; _warned = false; }

const _flats = new Map();
const _flatsPending = new Set();
export function _resetDropIconsForTests() { _flats.clear(); _flatsPending.clear(); _deps = null; }
export function _setDropIconForTests(archive, record, image) { _flats.set(`${archive}:${record}`, image); }

export function dropIconImage(archive, record) {
  if (!(archive > 0) || !(record >= 0)) return null;
  const key = `${archive}:${record}`;
  if (_flats.has(key)) return _flats.get(key);
  if (!_deps || _flatsPending.has(key)) return null;
  _flatsPending.add(key);
  (async () => {
    try {
      const name = texName(archive);
      const t = new TextureFile();
      t.load(await _deps.fetchBytes(name), name, _deps.palette);
      const bmp = t.getDFBitmap(record, 0);
      if (!bmp?.width) throw new Error(`record ${record} is empty`);
      _flats.set(key, {
        tex: _deps.renderer.uploadTexture('img', `dropicon:${key}`, bitmapToColor32(bmp, _deps.palette)),
        w: bmp.width, h: bmp.height,
      });
    } catch (e) {
      console.warn(`[inventory] drop icon ${archive}.${record} unavailable:`, e?.message ?? e);
      _flats.set(key, null);
    } finally { _flatsPending.delete(key); }
  })();
  return null;
}

export function drawTargetIconPanel(renderer, m, font, rect, containerType, labelText, image = null) {
  const [rx, ry, rw, rh] = rect;
  const icon = image ?? _icons?.get(containerType) ?? null;
  if (icon && icon.w > 0 && icon.h > 0) {
    const fit = Math.min(rw / icon.w, rh / icon.h);
    const w = icon.w * fit, h = icon.h * fit;
    drawImgCrop(renderer, icon, m, [0, 0, icon.w, icon.h],
      [rx + (rw - w) / 2, ry + (rh - h) / 2, w, h]);
  }
  if (labelText && font) {
    shadowText(renderer, font, labelText, m,
      rx + TARGET_ICON_LABEL_POS[0], ry + TARGET_ICON_LABEL_POS[1],
      { color: DEFAULT_TOOLTIP_TEXT_FG });
  }
  return !!icon;
}
