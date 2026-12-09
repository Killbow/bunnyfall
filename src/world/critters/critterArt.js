// @ts-check
// The critters' pictures: one strip per creature (public/art/bunnyfall-critters/<kind>.png, frames side by side in
// CRITTER_FRAMES order, written by tools/critterSprites.mjs). Each strip is fetched once, cut into its frames and
// uploaded under CRITTER_ARCHIVE as `<kind>:<frame>`, so a billboard batch only swaps its record to animate.
import { APP_ROOT } from '../../platform/appRoot.js';
import { decodePng } from '../../render/textureReplacement.js';
import { CRITTER_ARCHIVE, CRITTER_FRAMES, PX_METRES } from './critterLaw.js';

export const critterArtUrl = (/** @type {string} */ kind, root = APP_ROOT ?? globalThis.document?.baseURI ?? 'http://localhost/') =>
  new URL(`art/bunnyfall-critters/${encodeURIComponent(kind)}.png`, root).href;

/** The record key of a creature's frame. @param {string} kind @param {number} frame */
export const critterRecord = (kind, frame) => `${kind}:${frame}`;

/**
 * Cuts frame `k` of a strip out, bottom row first (billboard textures are uploaded bottom-up).
 * @param {{ width: number, height: number, data: Uint8Array | Uint8ClampedArray }} img @param {number} k @param {number} n frames
 */
export function stripFrame(img, k, n = CRITTER_FRAMES.length) {
  const fw = Math.floor(img.width / n), h = img.height, out = new Uint8Array(fw * h * 4);
  for (let y = 0; y < h; y++) out.set(img.data.subarray((y * img.width + k * fw) * 4, (y * img.width + (k + 1) * fw) * 4), (h - 1 - y) * fw * 4);
  return { width: fw, height: h, data: out };
}

/**
 * @param {{ renderer: any, fetchBytes?: (url: string) => Promise<Uint8Array>, decode?: (bytes: Uint8Array) => Promise<any> }} o
 */
export function createCritterArt({ renderer, fetchBytes = defaultFetch, decode = decodePng }) {
  /** @type {Map<string, { w: number, h: number } | null | Promise<any>>} */
  const sizes = new Map();
  return {
    /** The creature's billboard size in metres once its frames are up, else null (and the load starts). @param {string} kind */
    size(kind) {
      const have = sizes.get(kind);
      if (have && !(have instanceof Promise)) return have;
      if (have !== undefined) return null;
      const p = fetchBytes(critterArtUrl(kind)).then(decode).then((img) => {
        const n = CRITTER_FRAMES.length;
        for (let k = 0; k < n; k++) {
          const f = stripFrame(img, k, n);
          renderer.uploadTexture(CRITTER_ARCHIVE, critterRecord(kind, k), { width: f.width, height: f.height, colors: new Uint32Array(f.data.buffer) });
        }
        const fw = Math.floor(img.width / n);
        sizes.set(kind, { w: fw * PX_METRES, h: img.height * PX_METRES });
      }, (e) => { console.warn(`[critters] ${kind}: ${e?.message ?? e}`); sizes.set(kind, null); });
      sizes.set(kind, p);
      return null;
    },
    /** Lets every creature's frames go. */
    dispose() {
      for (const [kind, s] of sizes) {
        if (!s || s instanceof Promise) continue;
        for (let k = 0; k < CRITTER_FRAMES.length; k++) renderer.releaseTexture?.(CRITTER_ARCHIVE, critterRecord(kind, k));
      }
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
