// @ts-check
import { inventoryItemImage } from '../items/itemTemplates.js';
import { requestIcon } from './textureCanvas.js';
import { dyeToken } from '../characters/dyes.js';
import { toColor32 } from '../formats/color32Order.js';

export const ICON_WAIT_MS = 4000;
export const ICON_ASK_MS = 200;

export function itemIconKey(img) {
  const dye = img?.dye ?? null, dyeTarget = img?.dyeTarget ?? null;
  const token = dyeToken(dye);
  const dyed = dyeTarget != null && dye != null && dye !== '';
  return `${img?.archive}_${img?.record}${token ? `_${token}` : ''}${dyed ? `_t${dyeTarget}d${dye}` : ''}`;
}

/**
 * @param {any} item
 * @param {{ wait?: (ms: number) => Promise<void>, identity?: any }} [opts]
 * @returns {Promise<{key: string, width: number, height: number, colors: Uint8ClampedArray}|null>}
 */
export async function itemIconColor32(item, { wait = (ms) => new Promise((r) => setTimeout(r, ms)), identity = undefined } = {}) {
  const img = item ? inventoryItemImage(item, identity) : null;
  if (img?.archive == null || !Number.isInteger(img.record) || typeof document === 'undefined' || typeof Image === 'undefined') return null;
  let url = null;
  for (let t = 0; !url && t <= ICON_WAIT_MS; t += ICON_ASK_MS) {
    url = requestIcon(img.archive, img.record, { scale: 1, dye: img.dye, dyeTarget: img.dyeTarget ?? null });
    if (!url) await wait(ICON_ASK_MS);
  }
  if (!url) return null;
  try {
    const el = new Image();
    el.src = url;
    await el.decode();
    const cv = document.createElement('canvas');
    cv.width = el.naturalWidth; cv.height = el.naturalHeight;
    const cx = cv.getContext('2d');
    if (!cx || !(cv.width > 0) || !(cv.height > 0)) return null;
    cx.drawImage(el, 0, 0);
    const raster = cx.getImageData(0, 0, cv.width, cv.height).data;
    const c = toColor32({ width: cv.width, height: cv.height, data: new Uint8Array(raster.buffer, raster.byteOffset, raster.byteLength) });
    return { key: itemIconKey(img), ...c };
  } catch { return null; }
}
