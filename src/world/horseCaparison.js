// @ts-check
// The royal team's caparisons: royal purple cloth with an antique gold border and small gold stars, painted onto the
// 3D horse's own texture. Zones are in body units (the texel map's `body`): `along` from the nose back, `down` from
// the top of the back, both over the body's length.
import { ROYAL_PALETTE } from './royalCaravanArt.js';

export const CAPARISON = Object.freeze({
  // From the withers to the croup, down to the belly line.
  blanket: Object.freeze({ from: 0.46, to: 0.96, belly: 0.45 }),
  // Along the neck's top: its top line runs from `top0` behind the ears to `top1` at the withers, the cloth `depth` below.
  crinet: Object.freeze({ from: 0.27, to: 0.46, top0: 0.08, top1: 0.17, depth: 0.08 }),
  border: 0.03,
  stars: 0.08,
  purple: ROYAL_PALETTE.purple,
  gold: ROYAL_PALETTE.gold,
});

const STAR_REACH = 0.55;

// Purple shaded by the source texel's value, so the folds and the light of the bake still show.
function cloth(out, o, col, v, spread) {
  const k = 1 - spread / 2 + (spread * v) / 255;
  out[o] = Math.min(255, Math.round(col[0] * k)); out[o + 1] = Math.min(255, Math.round(col[1] * k)); out[o + 2] = Math.min(255, Math.round(col[2] * k));
  out[o + 3] = 255;
}

// A four-point star centred in each lattice cell, every other row shifted half a cell.
function onStar(a, d) {
  const s = CAPARISON.stars;
  const row = Math.floor(d / s);
  const u = a / s + (row & 1 ? 0.5 : 0);
  const du = Math.abs(u - Math.floor(u) - 0.5), dv = Math.abs(d / s - row - 0.5);
  return Math.sqrt(du) + Math.sqrt(dv) < STAR_REACH;
}

/** What the cloth paints at a place on the body: 0 nothing, 1 purple, 2 gold. */
function zoneAt(a, d) {
  const B = CAPARISON.blanket, C = CAPARISON.crinet, e = CAPARISON.border;
  if (a >= B.from && a <= B.to && d <= B.belly) {
    if (a < B.from + e || a > B.to - e || d > B.belly - e) return 2;
    return onStar(a, d) ? 2 : 1;
  }
  if (a >= C.from && a < C.to) {
    const top = C.top0 + ((C.top1 - C.top0) * (a - C.from)) / (C.to - C.from);
    if (d <= top + C.depth) return d > top + C.depth - e * 0.6 ? 2 : 1;
  }
  return 0;
}

/**
 * Paints the caparison into rows `r0`..`r1` of `out`, shading by `src`. Texels outside the cloth, and texels that are
 * not hide, are left as they are in `out`.
 * @param {Uint8Array} src
 * @param {Uint8Array} out
 * @param {number} width
 * @param {{ hide: Uint8Array, body: Float32Array }} map
 * @param {number} r0
 * @param {number} r1
 */
export function dressHorseTexelRows(src, out, width, map, r0, r1) {
  const { purple, gold } = CAPARISON;
  for (let i = r0 * width, end = r1 * width; i < end; i++) {
    const o = i * 4;
    if (!map.hide[i] || !src[o + 3]) continue;
    const z = zoneAt(map.body[i * 3], map.body[i * 3 + 1]);
    if (!z) continue;
    const v = Math.max(src[o], src[o + 1], src[o + 2]);
    if (z === 1) cloth(out, o, purple, v, 0.6);
    else cloth(out, o, gold, v, 0.3);
  }
}

/** The rig's cache key for a coat's dressed look: always negative, so never a coat code. */
export const dressedLookKey = (code) => -1 - (Number.isInteger(code) && code > 0 ? code : 0);
/** The coat code of a cache key, dressed or plain. */
export const lookOfKey = (key) => (key < 0 ? -1 - key : key);
