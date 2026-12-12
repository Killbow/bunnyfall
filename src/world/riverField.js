// @ts-check
// WILD LANDS: the river network (tools/bakeRivers.mjs writes public/rivers/rivers.bin): reaches of streams, rivers and
// great rivers as polylines with a width, a bed and a water surface per point, the falls between reaches, lakes with a
// flat level, and where roads and tracks cross (bridges and fords). Ground coordinates as landforms.js (gx east, gy
// north, 128 samples a map pixel, 6.4 m), heights in scaled units (1.25 m). Read by landforms.js (riverCarve, the
// channel in the ground), the river water and falls (riverMesh.js, waterfallMesh.js), swimming and boats (waterTop.js).
// The answer at a point never depends on which tile asked: the nearest segment wins, ties by segment order.
// More: tools/codex/cards/wild-lands-rivers-bake.md and wild-lands-river-water.md.

import { inflateRaw } from '../formats/rawDeflate.js';
import { APP_ROOT } from '../platform/appRoot.js';
import { isOnlinePage } from '../platform/onlineLane.js';
import { SCALED_BEACH_ELEVATION } from './terrainSampler.js';
import { BEACH_JITTER } from './terrainTiles.js';

/** Samples per index cell side (one map pixel): a ground sample scans only the segments near its own pixel. */
export const RIVER_TILE = 128;
/** How far past the water's edge the banks are shaped (samples), and how far a deep cut's banks may reach: a channel
 * cut into high ground (a river crossing a terrace band) widens its banks to BANK_GRADE units a sample, so a gorge's
 * sides stay under the walk limit (passSteer.js WALK_RISE) up to RIVER_BANK_MAX samples out. */
export const RIVER_BANK = 3;
export const RIVER_BANK_MAX = 16;
/** Around a town (riverCarve's `open`) a deep cut's banks may reach this far instead, so no gorge wall stands at the
 * edge of its pull: the way into and out of a town stays walkable. */
export const RIVER_BANK_TOWN = 48;
const BANK_GRADE = 6;
/**
 * How far (samples past the water, by class: stream, river, great river) cliffs stand back from a river: none over the
 * first half, fading back to full cliffs over the second (cliffQuiet). A river's course never cuts a slot through a
 * cliff band: the bake settles its water on this ground (tools/bakeRivers.mjs).
 */
export const CLIFF_CLEAR = Object.freeze([10, 18, 26]);
const INDEX_PAD = Math.max(RIVER_BANK_TOWN, CLIFF_CLEAR[2]) + 2;
/** The file's first four bytes. */
export const RIVER_MAGIC = 'RIV1';
/** Channel depth under the surface by class (units): stream 0.75 m, river 2.5 m, great river 5 m. */
export const RIVER_DEPTH = Object.freeze([0.6, 2, 4]);
/** Water speed by class (m/s) on the level; steeper reaches run faster. */
export const RIVER_SPEED = Object.freeze([1.2, 0.9, 0.6]);
export const CROSSING_KINDS = Object.freeze(['bridge-stone', 'bridge-timber', 'bridge-high', 'footbridge', 'ford']);
const FLOOR = SCALED_BEACH_ELEVATION + BEACH_JITTER + 0.5;
const BANK_RISE = 1.5;   // units per sample, outside the water's edge
const FORD_DEPTH = 0.4;  // units of water over a ford
const FORD_REACH = 3;    // samples either side of a ford's line

/**
 * @typedef {{ id: number, cls: number, pts: Float32Array, down: number }} Reach  pts: [gx, gy, width, bed, surf] * n
 * @typedef {{ reach: number, at: number, gx: number, gy: number, top: number, foot: number, width: number, dirX: number, dirY: number }} Fall
 * @typedef {{ gx: number, gy: number, r: number, level: number, outline: Float32Array }} Lake
 * @typedef {{ gx: number, gy: number, dirX: number, dirY: number, kind: string, span: number, deck: number }} Crossing
 * @typedef {{ reaches: Reach[], falls: Fall[], lakes: Lake[], crossings: Crossing[] }} RiverRecords
 * @typedef {RiverRecords & { tiles: Map<number, { segs: number[], lakes: number[], falls: number[], crossings: number[], reaches: number[] }> }} RiverNet
 */

/** @param {RiverRecords} net @param {(b: Uint8Array) => Uint8Array} deflate @returns {Uint8Array} */
export function encodeRivers(net, deflate) {
  let size = 16;
  for (const r of net.reaches) size += 9 + 4 * r.pts.length;
  size += net.falls.length * 36 + net.lakes.length * 20 + net.crossings.length * 25;
  for (const l of net.lakes) size += 4 * l.outline.length;
  const raw = new Uint8Array(size), dv = new DataView(raw.buffer);
  let o = 0;
  const u8 = (v) => { dv.setUint8(o, v); o += 1; }, u32 = (v) => { dv.setUint32(o, v, true); o += 4; };
  const i32 = (v) => { dv.setInt32(o, v, true); o += 4; }, f32 = (v) => { dv.setFloat32(o, v, true); o += 4; };
  u32(net.reaches.length);
  for (const r of net.reaches) { u8(r.cls); i32(r.down); u32(r.pts.length / 5); for (const v of r.pts) f32(v); }
  u32(net.falls.length);
  for (const f of net.falls) { i32(f.reach); u32(f.at); f32(f.gx); f32(f.gy); f32(f.top); f32(f.foot); f32(f.width); f32(f.dirX); f32(f.dirY); }
  u32(net.lakes.length);
  for (const l of net.lakes) { f32(l.gx); f32(l.gy); f32(l.r); f32(l.level); u32(l.outline.length / 2); for (const v of l.outline) f32(v); }
  u32(net.crossings.length);
  for (const c of net.crossings) { f32(c.gx); f32(c.gy); f32(c.dirX); f32(c.dirY); u8(Math.max(0, CROSSING_KINDS.indexOf(c.kind))); f32(c.span); f32(c.deck); }
  const body = deflate(raw.subarray(0, o)), out = new Uint8Array(8 + body.length), hv = new DataView(out.buffer);
  for (let i = 0; i < 4; i++) out[i] = RIVER_MAGIC.charCodeAt(i);
  hv.setUint32(4, o, true);
  out.set(body, 8);
  return out;
}

/** True when the bytes start with the file magic and hold a body. @param {Uint8Array} bytes */
export function riverBytesOk(bytes) {
  if (!bytes || bytes.length < 8) return false;
  for (let i = 0; i < 4; i++) if (bytes[i] !== RIVER_MAGIC.charCodeAt(i)) return false;
  return true;
}

/** Reads the records out of the inflated body, yielding now and then when `slice` says to. */
function* decodeSteps(raw, slice) {
  const dv = new DataView(raw.buffer, raw.byteOffset, raw.byteLength);
  let o = 0;
  const u8 = () => dv.getUint8(o++), u32 = () => { const v = dv.getUint32(o, true); o += 4; return v; };
  const i32 = () => { const v = dv.getInt32(o, true); o += 4; return v; }, f32 = () => { const v = dv.getFloat32(o, true); o += 4; return v; };
  const reaches = [], falls = [], lakes = [], crossings = [];
  for (let n = u32(), i = 0; i < n; i++) {
    const cls = u8(), down = i32(), m = u32(), pts = new Float32Array(5 * m);
    for (let k = 0; k < pts.length; k++) pts[k] = f32();
    reaches.push({ id: i, cls, pts, down });
    if (slice && slice()) yield;
  }
  for (let n = u32(), i = 0; i < n; i++) falls.push({ reach: i32(), at: u32(), gx: f32(), gy: f32(), top: f32(), foot: f32(), width: f32(), dirX: f32(), dirY: f32() });
  for (let n = u32(), i = 0; i < n; i++) {
    const gx = f32(), gy = f32(), r = f32(), level = f32(), m = u32(), outline = new Float32Array(2 * m);
    for (let k = 0; k < outline.length; k++) outline[k] = f32();
    lakes.push({ gx, gy, r, level, outline });
  }
  for (let n = u32(), i = 0; i < n; i++) crossings.push({ gx: f32(), gy: f32(), dirX: f32(), dirY: f32(), kind: CROSSING_KINDS[u8()] ?? 'ford', span: f32(), deck: f32() });
  return yield* indexSteps({ reaches, falls, lakes, crossings }, slice);
}

/** Runs a stepper to its end on this call. */
function runSteps(it) {
  for (let r = it.next(); ; r = it.next()) if (r.done) return r.value;
}

/** The 8 ms the page gets between turns of an async decode. */
function sliceClock() {
  let t = performance.now();
  const slice = () => { const n = performance.now(); if (n - t < 8) return false; t = n; return true; };
  return { slice, reset: () => { t = performance.now(); } };
}

/**
 * The records and index out of the inflated body of a rivers file.
 * @param {Uint8Array} raw @returns {RiverNet}
 */
export function decodeRiversRaw(raw) { return runSteps(decodeSteps(raw, null)); }

/**
 * The same, in turns of a few milliseconds, so the page keeps drawing while the file is read and indexed.
 * @param {Uint8Array} raw @returns {Promise<RiverNet>}
 */
export async function decodeRiversRawAsync(raw) {
  const clock = sliceClock(), it = decodeSteps(raw, clock.slice);
  for (let r = it.next(); ; r = it.next()) {
    if (r.done) return r.value;
    await new Promise((res) => setTimeout(res, 0));
    clock.reset();
  }
}

/**
 * @param {Uint8Array} bytes @param {(b: Uint8Array) => Uint8Array} [inflate]
 * @returns {RiverNet | null}
 */
export function decodeRivers(bytes, inflate = inflateRaw) {
  if (!riverBytesOk(bytes)) return null;
  return decodeRiversRaw(inflate(bytes.subarray(8)));
}

const tileKey = (tu, tv) => tu * 65536 + tv;

/** Builds the tile index: every record listed in each tile its reach (and banks) overlaps. @param {RiverRecords} net */
export function indexRivers(net) { return runSteps(indexSteps(net, null)); }

/** @param {RiverRecords} net @param {(() => boolean) | null} slice @returns {Generator<void, RiverNet>} */
function* indexSteps(net, slice) {
  /** @type {RiverNet['tiles']} */
  const tiles = new Map();
  const cell = (tu, tv) => { const k = tileKey(tu, tv); let t = tiles.get(k); if (!t) tiles.set(k, t = { segs: [], lakes: [], falls: [], crossings: [], reaches: [] }); return t; };
  const cover = (x0, y0, x1, y1, fn) => {
    for (let tv = Math.floor(y0 / RIVER_TILE); tv <= Math.floor(y1 / RIVER_TILE); tv++) for (let tu = Math.floor(x0 / RIVER_TILE); tu <= Math.floor(x1 / RIVER_TILE); tu++) fn(cell(tu, tv));
  };
  /** Segment s of reach r is stored as r * 65536 + s. */
  for (let ri = 0; ri < net.reaches.length; ri++) {
    const p = net.reaches[ri].pts, n = p.length / 5;
    const seen = new Set();
    for (let s = 0; s + 1 < n; s++) {
      const a = 5 * s, b = a + 5, pad = Math.max(p[a + 2], p[b + 2]) / 2 + INDEX_PAD;
      cover(Math.min(p[a], p[b]) - pad, Math.min(p[a + 1], p[b + 1]) - pad, Math.max(p[a], p[b]) + pad, Math.max(p[a + 1], p[b + 1]) + pad, (t) => {
        t.segs.push(ri * 65536 + s);
        if (!seen.has(t)) { seen.add(t); t.reaches.push(ri); }
      });
    }
    if (slice && slice()) yield;
  }
  net.lakes.forEach((l, i) => cover(l.gx - l.r * 1.5, l.gy - l.r * 1.5, l.gx + l.r * 1.5, l.gy + l.r * 1.5, (t) => t.lakes.push(i)));
  // at least 4 samples round a lip, so a boat's 12 m stop before a narrow fall finds it (the carve tests its own distance)
  net.falls.forEach((f, i) => { const R = Math.max(4, f.width * 2); cover(f.gx - R, f.gy - R, f.gx + R, f.gy + R, (t) => t.falls.push(i)); });
  net.crossings.forEach((c, i) => cover(c.gx - c.span, c.gy - c.span, c.gx + c.span, c.gy + c.span, (t) => t.crossings.push(i)));
  for (const t of tiles.values()) t.segs.sort((x, y) => x - y);
  return { ...net, tiles };
}

/** @type {RiverNet | null} */
let field = null;
/** The river bake's courses before there is a network (setCliffCorridors): what cliffQuiet reads then. */
let corridors = null;

/** Turns the network on (a decoded net) or off (null). @param {RiverNet | null} net */
export function setRiverSource(net) { field = net; }
/** True while a network is set. */
export const riversOnField = () => field !== null;
/** The network as set, for drawing maps (null when off). */
export const riverNet = () => field;

/**
 * The folder the page serves the network from (public/rivers), or null with no page or where an offline address asks
 * for ?rivers=off (online every player has the same rivers: they are part of GROUND_LAW).
 * @returns {string | null}
 */
export function riverFolder() {
  const root = APP_ROOT ?? globalThis.document?.baseURI, search = globalThis.location?.search ?? '';
  if (!root || (/[?&]rivers=off(&|$)/.test(search) && !isOnlinePage(search))) return null;
  return new URL('rivers/', root).href;
}

/**
 * Fetches the file's bytes once, in the background; null where the folder has none or the fetch fails.
 * @param {string} base @returns {Promise<Uint8Array | null>}
 */
export async function fetchRiverBytes(base) {
  if (typeof fetch === 'undefined') return null;
  try {
    const r = await fetch(base + 'rivers.bin');
    if (!r.ok) return null;
    const bytes = new Uint8Array(await r.arrayBuffer());
    return riverBytesOk(bytes) ? bytes : null;
  } catch { return null; }
}

/**
 * Inflates the file's body off the page's thread where the browser can, else on this one.
 * @param {Uint8Array} bytes @returns {Promise<Uint8Array>}
 */
export async function inflateRiverBody(bytes) {
  if (typeof DecompressionStream !== 'undefined') {
    try {
      const body = bytes.subarray(8);
      const stream = new globalThis.ReadableStream({ start(c) { c.enqueue(body); c.close(); } }).pipeThrough(new DecompressionStream('deflate-raw'));
      return new Uint8Array(await new Response(stream).arrayBuffer());
    } catch { /* the sync inflater below reads the same bytes */ }
  }
  return inflateRaw(bytes.subarray(8));
}

/** @param {string} base @returns {Promise<RiverNet | null>} */
export async function loadRivers(base) {
  const bytes = await fetchRiverBytes(base);
  return bytes ? decodeRiversRawAsync(await inflateRiverBody(bytes)) : null;
}

const _near = { seg: -1, t: 0, d2: Infinity };
/** The nearest segment whose water (plus `pad`) reaches the point, into _near; false when none. */
function nearestSeg(net, gx, gy, pad) {
  const t = net.tiles.get(tileKey(Math.floor(gx / RIVER_TILE), Math.floor(gy / RIVER_TILE)));
  _near.seg = -1; _near.d2 = Infinity;
  if (!t) return false;
  for (let i = 0; i < t.segs.length; i++) {
    const code = t.segs[i], p = net.reaches[code >>> 16].pts, a = 5 * (code & 65535), b = a + 5;
    const ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], L2 = ux * ux + uy * uy;
    let s = L2 > 0 ? ((gx - p[a]) * ux + (gy - p[a + 1]) * uy) / L2 : 0;
    if (s < 0) s = 0; else if (s > 1) s = 1;
    const qx = gx - p[a] - ux * s, qy = gy - p[a + 1] - uy * s, d2 = qx * qx + qy * qy;
    const half = (p[a + 2] + (p[b + 2] - p[a + 2]) * s) / 2 + pad;
    if (!(d2 <= half * half) || !(d2 < _near.d2)) continue;
    _near.seg = code; _near.t = s; _near.d2 = d2;
  }
  return _near.seg >= 0;
}

function inLake(l, gx, gy) {
  const o = l.outline, n = o.length / 2;
  let inside = false;
  for (let i = 0, j = n - 1; i < n; j = i++) {
    const xi = o[2 * i], yi = o[2 * i + 1], xj = o[2 * j], yj = o[2 * j + 1];
    if ((yi > gy) !== (yj > gy) && gx < ((xj - xi) * (gy - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

/**
 * The water at a point: a river's surface, channel depth and flow (m/s along gx, gy), or a lake's level; null on dry
 * ground or with no network.
 * @param {number} gx @param {number} gy
 * @returns {{ surf: number, depth: number, flowX: number, flowY: number, cls: number, kind: 'river' | 'lake' } | null}
 */
export function riverAt(gx, gy) {
  const net = field;
  if (!net) return null;
  if (nearestSeg(net, gx, gy, 0)) {
    const r = net.reaches[_near.seg >>> 16], p = r.pts, a = 5 * (_near.seg & 65535), b = a + 5, s = _near.t;
    const surf = p[a + 4] + (p[b + 4] - p[a + 4]) * s;
    const ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], L = Math.sqrt(ux * ux + uy * uy) || 1;
    const slope = ((p[a + 4] - p[b + 4]) * 1.25) / (L * 6.4);
    const speed = RIVER_SPEED[r.cls] + 4 * (slope > 0 ? slope : 0);
    return { surf, depth: RIVER_DEPTH[r.cls], flowX: (ux / L) * speed, flowY: (uy / L) * speed, cls: r.cls, kind: 'river' };
  }
  const t = net.tiles.get(tileKey(Math.floor(gx / RIVER_TILE), Math.floor(gy / RIVER_TILE)));
  if (t) for (const i of t.lakes) { const l = net.lakes[i]; if (inLake(l, gx, gy)) return { surf: l.level, depth: lakeDepth(l), flowX: 0, flowY: 0, cls: 1, kind: 'lake' }; }
  return null;
}

/**
 * True where a river's water is within `pad` samples, or inside a lake: what keeps trees and flats off the water.
 * @param {number} gx @param {number} gy @param {number} pad
 */
export function waterNear(gx, gy, pad) {
  const net = field;
  if (!net) return false;
  if (nearestSeg(net, gx, gy, pad)) return true;
  const t = net.tiles.get(tileKey(Math.floor(gx / RIVER_TILE), Math.floor(gy / RIVER_TILE)));
  if (t) for (const i of t.lakes) if (inLake(net.lakes[i], gx, gy)) return true;
  return false;
}

/**
 * The river bake sets its courses here (an indexRivers net: reaches with their widths) while it settles the water,
 * so the ground it settles on has the cliffs the finished game has; null clears them. @param {RiverNet | null} net
 */
export function setCliffCorridors(net) { corridors = net; }

/**
 * How much of the cliffs stand at a point: 0 over a river and the near half of its CLIFF_CLEAR, 1 past it (and with
 * no network). Ground maths: sqrt and smooth01 only.
 * @param {number} gx @param {number} gy
 */
export function cliffQuiet(gx, gy) {
  const net = field ?? corridors;
  if (!net) return 1;
  const t = net.tiles.get(tileKey(Math.floor(gx / RIVER_TILE), Math.floor(gy / RIVER_TILE)));
  if (!t) return 1;
  let q = 1;
  for (let i = 0; i < t.segs.length; i++) {
    const code = t.segs[i], r = net.reaches[code >>> 16], p = r.pts, a = 5 * (code & 65535), b = a + 5;
    const ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], L2 = ux * ux + uy * uy;
    let s = L2 > 0 ? ((gx - p[a]) * ux + (gy - p[a + 1]) * uy) / L2 : 0;
    if (s < 0) s = 0; else if (s > 1) s = 1;
    const qx = gx - p[a] - ux * s, qy = gy - p[a + 1] - uy * s, clear = CLIFF_CLEAR[r.cls] ?? CLIFF_CLEAR[1];
    const reach = (p[a + 2] + (p[b + 2] - p[a + 2]) * s) / 2 + clear, d2 = qx * qx + qy * qy;
    if (!(d2 < reach * reach)) continue;
    const k = smooth01((Math.sqrt(d2) - (reach - clear / 2)) / (clear / 2));
    if (k < q) q = k;
    if (q === 0) return 0;
  }
  return q;
}

/**
 * True where any point of a ground box (gx0..gx1, gy0..gy1), sampled at most 2 samples apart, is `waterNear`: what
 * keeps a placed site, a building or a formation off the water.
 * @param {number} gx0 @param {number} gy0 @param {number} gx1 @param {number} gy1 @param {number} pad
 */
export function waterInBox(gx0, gy0, gx1, gy1, pad) {
  if (!field) return false;
  const nx = Math.max(1, Math.ceil((gx1 - gx0) / 2)), ny = Math.max(1, Math.ceil((gy1 - gy0) / 2));
  for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) if (waterNear(gx0 + ((gx1 - gx0) * i) / nx, gy0 + ((gy1 - gy0) * j) / ny, pad)) return true;
  return false;
}

/**
 * The ground with the river's channel cut into it: never higher than `h`, a flat bed under the surface, banks rising
 * from the water's edge and fading out over RIVER_BANK; fords keep shallow water; a plunge pool under each fall.
 * `open` (0..1, near a town) lets a deep cut's banks widen up to RIVER_BANK_TOWN instead of RIVER_BANK_MAX.
 * @param {number} gx @param {number} gy @param {number} h @param {number} [open]
 * @returns {number}
 */
export function riverCarve(gx, gy, h, open = 0) {
  const net = field;
  if (!net) return h;
  const most = open > 0 ? RIVER_BANK_MAX + (RIVER_BANK_TOWN - RIVER_BANK_MAX) * (open < 1 ? open : 1) : RIVER_BANK_MAX;
  let out = h;
  // Every channel whose banks reach the point cuts it, the deepest cut wins: where a high stream meets a gorge the
  // gorge's bank is not hidden behind the nearer stream.
  const t = net.tiles.get(tileKey(Math.floor(gx / RIVER_TILE), Math.floor(gy / RIVER_TILE)));
  if (t) for (let i = 0; i < t.segs.length; i++) {
    const code = t.segs[i], r = net.reaches[code >>> 16], p = r.pts, a = 5 * (code & 65535), b = a + 5;
    const ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], L2 = ux * ux + uy * uy;
    let s = L2 > 0 ? ((gx - p[a]) * ux + (gy - p[a + 1]) * uy) / L2 : 0;
    if (s < 0) s = 0; else if (s > 1) s = 1;
    const qx = gx - p[a] - ux * s, qy = gy - p[a + 1] - uy * s, d2 = qx * qx + qy * qy;
    const half = (p[a + 2] + (p[b + 2] - p[a + 2]) * s) / 2, far = half + most;
    if (!(d2 <= far * far)) continue;
    const surf = p[a + 4] + (p[b + 4] - p[a + 4]) * s, d = Math.sqrt(d2), deep = RIVER_DEPTH[r.cls];
    // the bank's reach: RIVER_BANK, wider as the cut deepens (BANK_GRADE units a sample), at most `most`
    const edge = surf - 0.15 * deep, cutBy = h - edge, bank = cutBy > RIVER_BANK * BANK_GRADE ? (cutBy / BANK_GRADE < most ? cutBy / BANK_GRADE : most) : RIVER_BANK;
    if (d - half >= bank) continue;
    let target;
    if (d <= half) {
      const q = half > 0 ? d / half : 0;
      target = surf - deep * (q < 0.6 ? 1 : 1 - 0.85 * smooth01((q - 0.6) / 0.4));
    } else target = edge + (d - half) * BANK_RISE;
    for (const ci of t.crossings) {
      const c = net.crossings[ci];
      if (c.kind !== 'ford') continue;
      // Distance from the ford's line (the track's direction through the crossing point).
      const vx = gx - c.gx, vy = gy - c.gy, along = vx * c.dirX + vy * c.dirY, off2 = vx * vx + vy * vy - along * along;
      if (off2 < FORD_REACH * FORD_REACH && along * along < c.span * c.span && target < surf - FORD_DEPTH) target = surf - FORD_DEPTH;
    }
    let cut = target < h ? target : h;
    if (d > half) cut += (h - cut) * smooth01((d - half) / bank);
    if (surf > FLOOR + 1 && cut < FLOOR) cut = FLOOR;
    if (cut < out) out = cut;
  }
  return fallsCarve(net, gx, gy, out);
}

/** The plunge pools under the falls near a point, cut into `out`. */
function fallsCarve(net, gx, gy, out) {
  const t = net.tiles.get(tileKey(Math.floor(gx / RIVER_TILE), Math.floor(gy / RIVER_TILE)));
  if (t) for (const fi of t.falls) {
    const f = net.falls[fi], R = f.width * 0.75 + 1;
    const cx = f.gx + f.dirX * (f.width * 0.5 + 1), cy = f.gy + f.dirY * (f.width * 0.5 + 1);
    const dx = gx - cx, dy = gy - cy, d2 = dx * dx + dy * dy;
    if (!(d2 < R * R)) continue;
    const pool = f.foot - 2 - RIVER_DEPTH[1] * (1 - smooth01(Math.sqrt(d2) / R));
    if (pool < out) out = pool;
  }
  return out;
}

/** A lake's depth at its middle (units): its bed is the bowl the ground already has. @param {Lake} l */
export const lakeDepth = (l) => Math.min(4, l.r * 0.2);

/** The falls listed in the index tile holding a point (each fall is listed over twice its width around its lip). */
export function fallsAt(gx, gy) {
  const net = field, t = net?.tiles.get(tileKey(Math.floor(gx / RIVER_TILE), Math.floor(gy / RIVER_TILE)));
  return t && net ? t.falls.map((i) => net.falls[i]) : [];
}

const smooth01 = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));

/**
 * Everything that touches a map pixel or the ring of pixels around it.
 * @param {number} px @param {number} py
 * @returns {{ reaches: Reach[], falls: Fall[], lakes: Lake[], crossings: Crossing[] }}
 */
export function riversNearPixel(px, py) {
  const out = { reaches: [], falls: [], lakes: [], crossings: [] };
  const net = field;
  if (!net) return out;
  const x0 = (px - 1) * 128, x1 = (px + 2) * 128, y0 = (500 - py - 1) * 128, y1 = (500 - py + 2) * 128;
  const seen = { reaches: new Set(), falls: new Set(), lakes: new Set(), crossings: new Set() };
  for (let tv = Math.floor(y0 / RIVER_TILE); tv <= Math.floor(y1 / RIVER_TILE); tv++) for (let tu = Math.floor(x0 / RIVER_TILE); tu <= Math.floor(x1 / RIVER_TILE); tu++) {
    const t = net.tiles.get(tileKey(tu, tv));
    if (!t) continue;
    for (const k of /** @type {const} */ (['reaches', 'falls', 'lakes', 'crossings'])) for (const i of t[k]) seen[k].add(i);
  }
  const inBox = (x, y, pad) => x >= x0 - pad && x <= x1 + pad && y >= y0 - pad && y <= y1 + pad;
  for (const i of [...seen.reaches].sort((a, b) => a - b)) {
    const p = net.reaches[i].pts;
    for (let k = 0; k < p.length; k += 5) if (inBox(p[k], p[k + 1], p[k + 2] + 64)) { out.reaches.push(net.reaches[i]); break; }
  }
  for (const i of [...seen.falls].sort((a, b) => a - b)) if (inBox(net.falls[i].gx, net.falls[i].gy, 0)) out.falls.push(net.falls[i]);
  for (const i of [...seen.lakes].sort((a, b) => a - b)) if (inBox(net.lakes[i].gx, net.lakes[i].gy, net.lakes[i].r)) out.lakes.push(net.lakes[i]);
  for (const i of [...seen.crossings].sort((a, b) => a - b)) if (inBox(net.crossings[i].gx, net.crossings[i].gy, 0)) out.crossings.push(net.crossings[i]);
  return out;
}

/**
 * A pixel's 129 x 129 vertex-aligned river and lake mask (0 dry ground, 255 snow-free water and wet bank), or null on
 * dry pixels. Sampling grid vertices 0..128 makes adjacent pixel seams identical.
 * @param {number} px @param {number} py @returns {Uint8Array | null}
 */
export function buildRiverSnowMask(px, py) {
  const net = field;
  if (!net) return null;
  const ox = px * 128, oy = (500 - py) * 128;
  const segs = new Set(), lakes = new Set();
  for (let dv = -1; dv <= 1; dv++) for (let du = -1; du <= 1; du++) {
    const t = net.tiles.get(tileKey(px + du, 500 - py + dv));
    if (!t) continue;
    for (let i = 0; i < t.segs.length; i++) segs.add(t.segs[i]);
    for (let i = 0; i < t.lakes.length; i++) lakes.add(t.lakes[i]);
  }
  if (!segs.size && !lakes.size) return null;
  const DIM = 129;
  const out = new Uint8Array(DIM * DIM);
  const INNER = 0.15, OUTER = 0.7;
  let any = false;
  for (const code of segs) {
    const r = net.reaches[code >>> 16], p = r.pts, a = 5 * (code & 65535), b = a + 5;
    const ax = p[a] - ox, ay = p[a + 1] - oy, bx = p[b] - ox, by = p[b + 1] - oy;
    const maxH = Math.max(p[a + 2], p[b + 2]) * 0.5 + OUTER;
    const x0 = Math.max(0, Math.floor(Math.min(ax, bx) - maxH)), x1 = Math.min(128, Math.ceil(Math.max(ax, bx) + maxH));
    const y0 = Math.max(0, Math.floor(Math.min(ay, by) - maxH)), y1 = Math.min(128, Math.ceil(Math.max(ay, by) + maxH));
    if (x0 > x1 || y0 > y1) continue;
    const ux = bx - ax, uy = by - ay, L2 = ux * ux + uy * uy;
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        let s = L2 > 0 ? ((x - ax) * ux + (y - ay) * uy) / L2 : 0;
        if (s < 0) s = 0; else if (s > 1) s = 1;
        const d = Math.hypot(x - ax - ux * s, y - ay - uy * s);
        const half = (p[a + 2] + (p[b + 2] - p[a + 2]) * s) * 0.5;
        if (d >= half + OUTER) continue;
        const w = d <= half + INNER ? 255 : Math.round(255 * (1 - smooth01((d - (half + INNER)) / (OUTER - INNER))));
        const idx = y * DIM + x;
        if (w > out[idx]) { out[idx] = w; any = true; }
      }
    }
  }
  for (const li of lakes) {
    const l = net.lakes[li], cx = l.gx - ox, cy = l.gy - oy, R = l.r + OUTER;
    const x0 = Math.max(0, Math.floor(cx - R)), x1 = Math.min(128, Math.ceil(cx + R));
    const y0 = Math.max(0, Math.floor(cy - R)), y1 = Math.min(128, Math.ceil(cy + R));
    if (x0 > x1 || y0 > y1) continue;
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      if (inLake(l, ox + x, oy + y)) { out[y * DIM + x] = 255; any = true; }
    }
  }
  return any ? out : null;
}
