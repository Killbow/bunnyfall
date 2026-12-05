// @ts-check
// WILD LANDS: the baked erosion field (tools/bakeErosion.mjs). Rivers carved over the whole bay leave a change in
// height, stored as tiles of 16 x 16 map pixels at EROSION_R cells per pixel. The ground shaper (landforms.js) adds it
// to the hills before towns pull the land and roads grade it, so towns, roads and doors keep their ground.
//
// The grid: u runs east and v north, in cells: u = mapPixelX * R + x, v = (500 - mapPixelY) * R + y, the frame of
// the shaper's gx and gy divided by (span / R). A tile holds (TILE + 1)^2 samples; its last row and column repeat its
// neighbours' first, so a point on a tile seam reads the same number from both sides.
//
// Tiles are fetched synchronously on first use (a worker or a page; tiles are small and one covers about 13 km) and
// kept in a small cache. A missing tile (the sea, a flat land) reads as no change. Off until setErosionSource is called,
// so tools, tests and other worlds see the uncarved shaper.

import { inflateRaw } from '../formats/rawDeflate.js';
import { APP_ROOT } from '../platform/appRoot.js';

/** Cells per map pixel in the stored field (25.6 m). */
export const EROSION_R = 32;
/** Map pixels per tile side. */
export const EROSION_TILE_PX = 16;
/** Cells per tile side. */
export const EROSION_TILE = EROSION_R * EROSION_TILE_PX;
/** The file's first four bytes. */
export const EROSION_MAGIC = 'ERO1';
const HEAD = 20;
const CACHE_MAX = 48;
// The bay's extent in cells (1000 map pixels east, 501 rows north); outside it nothing is fetched.
const BAY_U = 1000 * EROSION_R, BAY_V = 501 * EROSION_R;

/** @type {((tu: number, tv: number) => Uint8Array | null) | null} */
let source = null;
/** @type {Map<number, Float32Array | null>} */
const tiles = new Map();

/** The tile file's name. @param {number} tu @param {number} tv */
export const erosionTileName = (tu, tv) => `${tu}_${tv}.bin`;

/**
 * Turns the field on with a loader (bytes of one tile, or null where there is none), or off with null.
 * @param {((tu: number, tv: number) => Uint8Array | null) | null} load
 */
export function setErosionSource(load) {
  source = load;
  tiles.clear();
}

/**
 * The folder the page serves the tiles from (public/erosion), or null where there is no page or the address asks
 * for ?erode=off.
 * @returns {string | null}
 */
export function erosionFolder() {
  const root = APP_ROOT ?? globalThis.document?.baseURI, search = globalThis.location?.search ?? '';
  if (!root || /[?&]erode=off/.test(search)) return null;
  return new URL('erosion/', root).href;
}

/** True while a field is set. */
export const erosionOn = () => source !== null;

/**
 * A loader that reads tiles from a folder URL with a synchronous request (pages and workers).
 * @param {string} base the folder, ending in '/'
 * @returns {(tu: number, tv: number) => Uint8Array | null}
 */
export function erosionFetcher(base) {
  return (tu, tv) => {
    if (typeof XMLHttpRequest === 'undefined') return null;
    try {
      const x = new globalThis.XMLHttpRequest();
      x.open('GET', base + erosionTileName(tu, tv), false);
      x.overrideMimeType('text/plain; charset=x-user-defined');
      x.send();
      if (x.status !== 200 && x.status !== 0) return null;
      const s = x.responseText, bytes = new Uint8Array(s.length);
      for (let i = 0; i < s.length; i++) bytes[i] = s.charCodeAt(i) & 255;
      return bytes;
    } catch (e) {
      console.warn(`[erosion] tile ${tu},${tv} not loaded`, e);
      return null;
    }
  };
}

/**
 * Encodes one tile: the heights as whole steps, each written as its difference from the plane through its left, lower
 * and lower-left neighbours, then deflated.
 * @param {Float32Array} d (TILE + 1)^2 changes in scaled ground units, row v, column u
 * @param {number} tu @param {number} tv @param {number} step @param {(b: Uint8Array) => Uint8Array} deflate
 */
export function encodeErosionTile(d, tu, tv, step, deflate) {
  const n = EROSION_TILE + 1, q = new Int16Array(n * n), p = new Int16Array(n * n);
  for (let i = 0; i < n * n; i++) q[i] = Math.max(-32767, Math.min(32767, Math.round(d[i] / step)));
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const i = y * n + x, a = x ? q[i - 1] : 0, b = y ? q[i - n] : 0, c = x && y ? q[i - n - 1] : 0;
    p[i] = q[i] - (a + b - c);
  }
  const body = deflate(new Uint8Array(p.buffer));
  const out = new Uint8Array(HEAD + body.length), dv = new DataView(out.buffer);
  for (let k = 0; k < 4; k++) out[k] = EROSION_MAGIC.charCodeAt(k);
  dv.setUint16(4, EROSION_R, true); dv.setUint16(6, EROSION_TILE, true);
  dv.setInt16(8, tu, true); dv.setInt16(10, tv, true);
  dv.setFloat32(12, step, true); dv.setUint32(16, body.length, true);
  out.set(body, HEAD);
  return out;
}

/** @param {Uint8Array} bytes @returns {Float32Array | null} the tile, or null when the bytes are not one */
export function decodeErosionTile(bytes) {
  if (!bytes || bytes.length < HEAD) return null;
  for (let k = 0; k < 4; k++) if (bytes[k] !== EROSION_MAGIC.charCodeAt(k)) return null;
  const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (dv.getUint16(4, true) !== EROSION_R || dv.getUint16(6, true) !== EROSION_TILE) return null;
  const step = dv.getFloat32(12, true), len = dv.getUint32(16, true);
  const raw = inflateRaw(bytes.subarray(HEAD, HEAD + len));
  const n = EROSION_TILE + 1;
  if (raw.length !== n * n * 2) return null;
  const p = new Int16Array(raw.buffer, raw.byteOffset, n * n), q = new Int32Array(n * n), d = new Float32Array(n * n);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const i = y * n + x, a = x ? q[i - 1] : 0, b = y ? q[i - n] : 0, c = x && y ? q[i - n - 1] : 0;
    q[i] = p[i] + (a + b - c);
    d[i] = q[i] * step;
  }
  return d;
}

/** @param {number} tu @param {number} tv */
function tileAt(tu, tv) {
  const key = tu * 4096 + tv;
  if (tiles.has(key)) {
    const t = tiles.get(key) ?? null;
    tiles.delete(key); tiles.set(key, t);   // most recent last
    return t;
  }
  const t = source && tu >= 0 && tv >= 0 ? decodeErosionTile(/** @type {Uint8Array} */ (source(tu, tv))) : null;
  tiles.set(key, t);
  if (tiles.size > CACHE_MAX) tiles.delete(/** @type {number} */ (tiles.keys().next().value));
  return t;
}

/**
 * The change in height (scaled ground units) at a point of the grid, bilinear between cells; 0 with no field.
 * @param {number} u @param {number} v cells east and north
 */
export function erosionAt(u, v) {
  if (!source || !(u >= 0 && v >= 0 && u <= BAY_U && v <= BAY_V)) return 0;
  const tu = Math.floor(u / EROSION_TILE), tv = Math.floor(v / EROSION_TILE);
  const t = tileAt(tu, tv);
  if (!t) return 0;
  const lx = u - tu * EROSION_TILE, ly = v - tv * EROSION_TILE;
  const ix = Math.min(EROSION_TILE - 1, Math.floor(lx)), iy = Math.min(EROSION_TILE - 1, Math.floor(ly));
  const fx = lx - ix, fy = ly - iy, n = EROSION_TILE + 1, i = iy * n + ix;
  return (t[i] * (1 - fx) + t[i + 1] * fx) * (1 - fy) + (t[i + n] * (1 - fx) + t[i + n + 1] * fx) * fy;
}

/** The horizon's cells per map pixel (205 m): the bay's finished land, shaped and carved, for the far ring. */
export const HORIZON_R = 4;
/** The horizon file's first four bytes. */
export const HORIZON_MAGIC = 'ERH1';
const HZ_HEAD = 24;

/** Predicts each height from its left, lower and lower-left neighbours and keeps the difference in whole steps. */
function predictEncode(d, w, h, step) {
  const q = new Int32Array(w * h), p = new Int16Array(w * h);
  for (let i = 0; i < w * h; i++) q[i] = Math.round(d[i] / step);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x, a = x ? q[i - 1] : 0, b = y ? q[i - w] : 0, c = x && y ? q[i - w - 1] : 0;
    p[i] = Math.max(-32767, Math.min(32767, q[i] - (a + b - c)));
  }
  return p;
}
function predictDecode(p, w, h, step) {
  const q = new Int32Array(w * h), d = new Float32Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x, a = x ? q[i - 1] : 0, b = y ? q[i - w] : 0, c = x && y ? q[i - w - 1] : 0;
    q[i] = p[i] + (a + b - c);
    d[i] = q[i] * step;
  }
  return d;
}

/**
 * The horizon file: a w x h grid of heights in scaled ground units, u east and v north at HORIZON_R cells per pixel.
 * @param {Float32Array} d @param {number} w @param {number} h @param {number} r @param {number} step
 * @param {(b: Uint8Array) => Uint8Array} deflate
 */
export function encodeHorizon(d, w, h, r, step, deflate) {
  const body = deflate(new Uint8Array(predictEncode(d, w, h, step).buffer));
  const out = new Uint8Array(HZ_HEAD + body.length), dv = new DataView(out.buffer);
  for (let k = 0; k < 4; k++) out[k] = HORIZON_MAGIC.charCodeAt(k);
  dv.setUint16(4, r, true); dv.setUint32(8, w, true); dv.setUint32(12, h, true);
  dv.setFloat32(16, step, true); dv.setUint32(20, body.length, true);
  out.set(body, HZ_HEAD);
  return out;
}

/** @param {Uint8Array} bytes @returns {{ r: number, w: number, h: number, d: Float32Array } | null} */
export function decodeHorizon(bytes) {
  if (!bytes || bytes.length < HZ_HEAD) return null;
  for (let k = 0; k < 4; k++) if (bytes[k] !== HORIZON_MAGIC.charCodeAt(k)) return null;
  const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const r = dv.getUint16(4, true), w = dv.getUint32(8, true), h = dv.getUint32(12, true), step = dv.getFloat32(16, true);
  const raw = inflateRaw(bytes.subarray(HZ_HEAD, HZ_HEAD + dv.getUint32(20, true)));
  if (raw.length !== w * h * 2) return null;
  return { r, w, h, d: predictDecode(new Int16Array(raw.buffer, raw.byteOffset, w * h), w, h, step) };
}

/** @type {{ r: number, w: number, h: number, d: Float32Array } | null} */
let horizon = null;
let horizonGeneration = 0;
/** @type {Promise<void> | null} */
let horizonLoad = null;

/** Moves each time a horizon arrives, so the far ring knows to rebuild. */
export const horizonGen = () => horizonGeneration;

/**
 * Fetches the horizon (public/erosion/horizon.bin) once, in the background.
 * @param {string | null} folder the tiles' folder, ending in '/'; null leaves the horizon off
 */
export function loadHorizon(folder) {
  if (!folder || horizonLoad || typeof fetch === 'undefined') return horizonLoad;
  horizonLoad = fetch(folder + 'horizon.bin')
    .then((r) => (r.ok ? r.arrayBuffer() : null))
    .then((b) => {
      const hz = b ? decodeHorizon(new Uint8Array(b)) : null;
      if (hz) { horizon = hz; horizonGeneration++; console.log(`[erosion] horizon ${hz.w} x ${hz.h}`); }
    })
    .catch((e) => console.warn('[erosion] no horizon', e));
  return horizonLoad;
}

/** Sets the horizon directly (tests). @param {{ r: number, w: number, h: number, d: Float32Array } | null} hz */
export function setHorizon(hz) { horizon = hz; horizonGeneration++; }

/**
 * A map pixel's finished height (scaled ground units), the mean of the horizon's points over it; null where there is
 * no horizon or the pixel is outside the bay.
 * @param {number} px @param {number} py
 */
export function horizonHeight(px, py) {
  if (!horizon || px < 0 || py < 0 || px >= 1000 || py >= 500) return null;
  const { r, w, h, d } = horizon, u0 = px * r, v0 = (500 - py) * r;
  if (u0 + r >= w || v0 + r >= h) return null;
  let s = 0;
  for (let y = 0; y <= r; y++) for (let x = 0; x <= r; x++) s += d[(v0 + y) * w + u0 + x];
  return s / ((r + 1) * (r + 1));
}
