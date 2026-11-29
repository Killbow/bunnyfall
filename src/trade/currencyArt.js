// @ts-check
import { argentUrl, duskTokenUrl } from './currencyUrls.js';
import { addVendorTextures, decodePng } from '../render/textureReplacement.js';

export const CURRENCY_ARCHIVE = 38331;
export const DUSK_TOKEN_RECORD = 0;

export { argentUrl, duskTokenUrl };

let _installed = false;
/** @returns {number} */
export function installCurrencyArt({ fetchBytes = null } = {}) {
  if (_installed) return 0;
  _installed = true;
  const get = fetchBytes ?? (async () => {
    const r = await fetch(duskTokenUrl());
    if (!r.ok) throw new Error(`dusk-token: ${r.status}`);
    return new Uint8Array(await r.arrayBuffer());
  });
  return addVendorTextures([{
    archive: CURRENCY_ARCHIVE, record: DUSK_TOKEN_RECORD, frame: 0, standIn: true, fileName: 'bunnyfall-dusk-token',
    build: async () => ({ ...(await decodePng(await get())) }),
  }]);
}
export function _resetCurrencyArt() { _installed = false; }
