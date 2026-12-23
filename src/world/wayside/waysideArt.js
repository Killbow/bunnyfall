// @ts-check
// The wayside finds' own pictures (public/art/bunnyfall-wayside/<name>.png, generated art made for the project). Each is
// fetched once and uploaded under WAYSIDE_ARCHIVE with its name as the record; classic flats stay with the texture loader.
import { APP_ROOT } from '../../platform/appRoot.js';
import { decodePng } from '../../render/textureReplacement.js';
import { WAYSIDE_ARCHIVE } from './waysideLaw.js';

/** Metres per picture pixel. */
export const WAYSIDE_PX_METRES = 0.025;
/**
 * Pictures drawn larger than true size, as the classic flats are (a classic person stands about 2 m, a sack 1 m), so
 * they read from the road beside them: the signpost stands about 3.2 m, the cart 2.5 m.
 */
export const WAYSIDE_PX_METRES_OF = Object.freeze({ signpost: 0.035, cart: 0.035, cairn: 0.03, 'cairn-open': 0.03, grave: 0.03, 'grave-tended': 0.03, 'camp-cold': 0.03 });
export const waysidePxMetres = (/** @type {string} */ name) => WAYSIDE_PX_METRES_OF[name] ?? WAYSIDE_PX_METRES;

export const waysideArtUrl = (/** @type {string} */ name, root = APP_ROOT ?? globalThis.document?.baseURI ?? 'http://localhost/') =>
  new URL(`art/bunnyfall-wayside/${encodeURIComponent(name)}.png`, root).href;

/** A picture flipped to bottom row first, as billboard textures are uploaded. @param {{ width: number, height: number, data: Uint8Array | Uint8ClampedArray }} img */
export function bottomUp(img) {
  const { width: w, height: h } = img, out = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++) out.set(img.data.subarray(y * w * 4, (y + 1) * w * 4), (h - 1 - y) * w * 4);
  return { width: w, height: h, data: out };
}

/** @param {{ renderer: any, fetchBytes?: (url: string) => Promise<Uint8Array>, decode?: (bytes: Uint8Array) => Promise<any> }} o */
export function createWaysideArt({ renderer, fetchBytes = defaultFetch, decode = decodePng }) {
  /** @type {Map<string, { w: number, h: number } | null | Promise<any>>} */
  const sizes = new Map();
  return {
    /** The picture's billboard size in metres once it is up, else null (and the load starts). @param {string} name */
    size(name) {
      const have = sizes.get(name);
      if (have && !(have instanceof Promise)) return have;
      if (have !== undefined) return null;
      const p = fetchBytes(waysideArtUrl(name)).then(decode).then((img) => {
        const f = bottomUp(img);
        renderer.uploadTexture(WAYSIDE_ARCHIVE, name, { width: f.width, height: f.height, colors: new Uint32Array(f.data.buffer) });
        const m = waysidePxMetres(name);
        sizes.set(name, { w: img.width * m, h: img.height * m });
      }, (e) => { console.warn(`[wayside] ${name}: ${e?.message ?? e}`); sizes.set(name, null); });
      sizes.set(name, p);
      return null;
    },
    dispose() {
      for (const [name, s] of sizes) if (s && !(s instanceof Promise)) renderer.releaseTexture?.(WAYSIDE_ARCHIVE, name);
      sizes.clear();
    },
  };
}

/** @param {string} url */
async function defaultFetch(url) {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`${url}: ${r.status}`);
  return new Uint8Array(await r.arrayBuffer());
}
