import { packImgUrl, packCifRciUrl, packColourUrl, packBytes } from './uiPack.js';

const _byRenderer = new WeakMap();
let _decode = null;

export function packTexture(renderer, url) {
  if (!url || typeof renderer?.uploadTexture !== 'function') return Promise.resolve(null);
  let cache = _byRenderer.get(renderer);
  if (!cache) _byRenderer.set(renderer, (cache = new Map()));
  let p = cache.get(url);
  if (!p) {
    p = (async () => {
      const { toScreenOrder } = await import('../formats/color32Order.js');
      const decode = _decode ?? (await import('../render/textureReplacement.js')).decodePng;
      const px = toScreenOrder(await decode(await packBytes(url)));
      return renderer.uploadTexture('pack', url, px, { smooth: true, alpha: true });
    })().catch((e) => { console.warn(`[ui pack] ${url} did not load - the classic art stands:`, e?.message ?? e); return null; });
    cache.set(url, p);
  }
  return p;
}
export const packImgTexture = (renderer, name) => packTexture(renderer, packImgUrl(name));
export const packCifRciTexture = (renderer, file, record, frame = 0) => packTexture(renderer, packCifRciUrl(file, record, frame));
export const packColourTexture = (renderer, name) => packTexture(renderer, packColourUrl(name));

export function _setPackDecodeForTests(fn) { _decode = fn; }
