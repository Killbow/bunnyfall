// @ts-check
// Moon Sugar's picture: a paper twist of pale lilac crystals (public/art/bunnyfall-street/moon-sugar.png), a stand-in
// under its own pseudo-archive. Fetched the first time something draws it.
import { APP_ROOT } from '../platform/appRoot.js';
import { decodePng } from '../render/textureReplacement.js';

export const MOON_SUGAR_ARCHIVE = 38421;
export const MOON_SUGAR_ART = Object.freeze({ archive: MOON_SUGAR_ARCHIVE, record: 0 });
export const moonSugarArtUrl = () => new URL('art/bunnyfall-street/moon-sugar.png', APP_ROOT ?? globalThis.location?.href ?? 'http://localhost/').href;

let _registered = false;
/** @param {(entries: any[]) => number} addVendorTextures */
export function registerMoonSugarArt(addVendorTextures) {
  if (_registered || typeof addVendorTextures !== 'function') return 0;
  _registered = true;
  return addVendorTextures([{
    archive: MOON_SUGAR_ART.archive, record: MOON_SUGAR_ART.record, frame: 0, standIn: true, fileName: `moon-sugar-${MOON_SUGAR_ARCHIVE}_0`,
    build: async () => {
      const res = await fetch(moonSugarArtUrl());
      if (!res.ok) throw new Error(`Moon Sugar art unavailable: ${res.status}`);
      return decodePng(await res.arrayBuffer());
    },
  }]);
}
