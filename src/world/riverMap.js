// @ts-check
// WILD LANDS: the river network on the maps. The ink maps draw each reach as a line in map pixels (great rivers thick,
// rivers thin, streams only at the close zoom); the classic travel map and the world map paint the pixels a reach
// runs through, with the ways it leaves them (src/world/pathData.js's compass), in place of Hazelnut's river pixels -
// the bake already took those in. Map pixels: x = gx / 128, y = 501 - gy / 128 (rows run south).
// More: tools/codex/cards/wild-lands-river-water.md.

import { N, NE, E, SE, S, SW, W, NW } from './pathData.js';

const MAP_W = 1000, MAP_H = 500;
/** How far a line may stray from its reach, in map pixels, at each zoom of the ink maps. */
const SIMPLIFY = Object.freeze({ far: 0.35, mid: 0.15, near: 0.05 });

export const mapX = (gx) => gx / 128;
export const mapY = (gy) => 501 - gy / 128;

/** Douglas-Peucker over [x, y, ...]. @param {number[]} p @param {number} eps @returns {Float32Array} */
function simplify(p, eps) {
  const n = p.length / 2;
  if (n < 3) return Float32Array.from(p);
  const keep = new Uint8Array(n);
  keep[0] = 1; keep[n - 1] = 1;
  const stack = [[0, n - 1]];
  while (stack.length) {
    const [a, b] = /** @type {[number, number]} */ (stack.pop());
    const ax = p[2 * a], ay = p[2 * a + 1], dx = p[2 * b] - ax, dy = p[2 * b + 1] - ay, L = Math.hypot(dx, dy) || 1;
    let far = -1, best = eps;
    for (let i = a + 1; i < b; i++) {
      const d = Math.abs((p[2 * i] - ax) * dy - (p[2 * i + 1] - ay) * dx) / L;
      if (d > best) { best = d; far = i; }
    }
    if (far >= 0) { keep[far] = 1; stack.push([a, far], [far, b]); }
  }
  const out = [];
  for (let i = 0; i < n; i++) if (keep[i]) out.push(p[2 * i], p[2 * i + 1]);
  return Float32Array.from(out);
}

/**
 * The network's lines for an ink map at a zoom ('far', 'mid' or 'near'): every river and great river, and the streams
 * only at 'near'. @param {import('./riverField.js').RiverNet | null} net @param {string} zoom
 * @returns {Array<{ cls: number, pts: Float32Array }>}
 */
export function riverMapChains(net, zoom) {
  if (!net) return [];
  const eps = SIMPLIFY[zoom] ?? SIMPLIFY.far, out = [];
  for (const r of net.reaches) {
    if (r.cls === 0 && zoom !== 'near') continue;
    const p = r.pts, line = [];
    for (let k = 0; k < p.length; k += 5) line.push(mapX(p[k]), mapY(p[k + 1]));
    if (line.length >= 4) out.push({ cls: r.cls, pts: simplify(line, eps) });
  }
  return out;
}

/** The ways out of a pixel to a neighbour (dx east, dy south), and their opposites. */
const WAY = new Map([['0,-1', N], ['1,-1', NE], ['1,0', E], ['1,1', SE], ['0,1', S], ['-1,1', SW], ['-1,0', W], ['-1,-1', NW]]);

const masks = new WeakMap();
/**
 * The network's pixels for the travel map: per map pixel the ways a river (or a stream) leaves it, as Hazelnut's
 * river data carries them. Made once a network. @param {import('./riverField.js').RiverNet} net
 * @returns {{ rivers: Uint8Array, streams: Uint8Array }}
 */
export function riverPathMasks(net) {
  let m = masks.get(net);
  if (m) return m;
  m = { rivers: new Uint8Array(MAP_W * MAP_H), streams: new Uint8Array(MAP_W * MAP_H) };
  for (const r of net.reaches) {
    const a = r.cls > 0 ? m.rivers : m.streams, p = r.pts;
    let cx = NaN, cy = NaN;
    const visit = (x, y) => {
      if (x === cx && y === cy) return;
      if (Number.isFinite(cx)) {
        // a skipped corner: step through the pixel beside it
        while (Math.max(Math.abs(x - cx), Math.abs(y - cy)) > 1) visit(cx + Math.sign(x - cx), cy + Math.sign(y - cy));
        const way = WAY.get(`${x - cx},${y - cy}`), back = WAY.get(`${cx - x},${cy - y}`);
        if (cx >= 0 && cy >= 0 && cx < MAP_W && cy < MAP_H && way) a[cy * MAP_W + cx] |= way;
        if (x >= 0 && y >= 0 && x < MAP_W && y < MAP_H && back) a[y * MAP_W + x] |= back;
      }
      cx = x; cy = y;
    };
    for (let k = 0; k + 5 < p.length; k += 5) {
      const x0 = mapX(p[k]), y0 = mapY(p[k + 1]), x1 = mapX(p[k + 5]), y1 = mapY(p[k + 6]);
      const steps = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 4));
      for (let s = 0; s <= steps; s++) visit(Math.floor(x0 + ((x1 - x0) * s) / steps), Math.floor(y0 + ((y1 - y0) * s) / steps));
    }
  }
  masks.set(net, m);
  return m;
}
