// @ts-check
// The Rain Bucket's pictures (public/art/bunnyfall-rain/, README there), registered as stand-in records of
// RAIN_ART_ARCHIVE (rainArtLaw.js says which shows when). The empty bucket is also the item's picture.
import { APP_ROOT } from '../platform/appRoot.js';
import { addVendorTextures } from '../render/textureReplacement.js';
import { registerOwnItemImage } from '../items/itemTemplates.js';
import { RAIN_BUCKET } from '../net/rainLaw.js';
import { RAIN_ART_ARCHIVE, RAIN_ART_FILES, RAIN_FILL_RECORD } from './rainArtLaw.js';

export const rainArtUrl = (/** @type {string} */ name, root = APP_ROOT ?? globalThis.document?.baseURI ?? 'http://localhost/') =>
  new URL(`art/bunnyfall-rain/${encodeURIComponent(name)}.png`, root).href;

let _installed = false;
/** @param {{ fetchBytes?: ((url: string) => Promise<Uint8Array>) | null, add?: (entries: any[]) => number }} [o] */
export function installRainArt({ fetchBytes = null, add = addVendorTextures } = {}) {
  if (_installed) return 0;
  _installed = true;
  const get = fetchBytes ?? (async (/** @type {string} */ url) => {
    const r = await fetch(url);
    if (!r.ok) throw new Error(`${url}: ${r.status}`);
    return new Uint8Array(await r.arrayBuffer());
  });
  registerOwnItemImage(RAIN_BUCKET.templateIndex, () => ({ archive: RAIN_ART_ARCHIVE, record: RAIN_FILL_RECORD }));
  return add(RAIN_ART_FILES.map((name, record) => ({
    archive: RAIN_ART_ARCHIVE, record, frame: 0, standIn: true, fileName: `bunnyfall-rain-${name}`,
    load: () => get(rainArtUrl(name)),
  })));
}
export function _resetRainArt() { _installed = false; }
