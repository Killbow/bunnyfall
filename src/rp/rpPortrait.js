// @ts-check
// RP7: the inspect window leads with a portrait, the peer's own 2D doll from their look (net/remotePlayers.js
// portrait), drawn into a canvas when its pixels come. A few looks are kept so a second open draws at once.
import { lookKey } from '../net/remotePlayers.js';

export const PORTRAIT_KEEP = 8;
/** @type {Map<string, Promise<{width: number, height: number, rgba: Uint8Array|Uint8ClampedArray}|null>>} */
const kept = new Map();

/** The pixels for a look, asked of `compose` once per look. @param {any} look @param {(look: any) => Promise<any>} compose */
export function portraitPixels(look, compose) {
  const key = lookKey(look);
  let p = kept.get(key);
  if (!p) {
    p = Promise.resolve().then(() => compose(look)).catch(() => null);
    kept.set(key, p);
    p.then((px) => { if (!px?.rgba) kept.delete(key); });
    while (kept.size > PORTRAIT_KEEP) kept.delete(/** @type {string} */ (kept.keys().next().value));
  }
  return p;
}

/** A canvas filled with the look's doll when it is ready; null without a look.
 *  @param {Document} doc @param {any} look @param {(look: any) => Promise<any>} compose */
export function portraitNode(doc, look, compose) {
  if (!look || typeof compose !== 'function') return null;
  const c = doc.createElement('canvas');
  c.className = 'dfprofile-portrait';
  c.width = 1; c.height = 1;
  portraitPixels(look, compose).then((px) => {
    if (!px?.rgba || !px.width || !px.height) { c.remove?.(); return; }
    c.width = px.width; c.height = px.height;
    const g = c.getContext?.('2d');
    if (g) g.putImageData(new ImageData(Uint8ClampedArray.from(px.rgba.subarray(0, px.width * px.height * 4)), px.width, px.height), 0, 0);
  });
  return c;
}
