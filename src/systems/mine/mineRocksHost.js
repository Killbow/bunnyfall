// @ts-check
// BUNNYFALL (2026-12-03, deep caverns): A CAVERN'S ROCK WALLS, stood for mineHost.js: a draw and a collider bucket
// (`mine:rock:<i>`) per rock, the model swapped as the relay's hit points cross a stage (mineRockModel.js), and a broken
// rock's bucket taken away and its plug swapped for rubble. `ray` answers which rock a swing meets.
import { identity } from '../../world/mat4.js';
import { MINE_ART_ARCHIVE } from '../../world/mine/mineArt.js';
import { mineRockModel, mineRubbleModel, mineRockPictures, MINE_ROCK_CRACK_RECORDS } from '../../world/mine/mineRockModel.js';

/** @param {number} hp @param {number} full @returns {0|1|2|3} 3 is broken */
export const mineRockStage = (hp, full) => { const f = full > 0 ? hp / full : 0; return f <= 0 ? 3 : f > 2 / 3 ? 0 : f > 1 / 3 ? 1 : 2; };
export const mineRockBucket = (/** @type {number} */ i) => `mine:rock:${i}`;

/**
 * Möller-Trumbore: the distance along `d` from `o` to the triangle at `p[i..i+8]`, else Infinity. A hair of slack on the
 * edges, so a swing straight down a shared edge or vertex (a plug's pole) meets the triangles around it.
 */
const EDGE_SLACK = 1e-6;
function hitTri(/** @type {number[]} */ o, /** @type {number[]} */ d, /** @type {Float32Array} */ p, /** @type {number} */ i) {
  const ax = p[i], ay = p[i + 1], az = p[i + 2];
  const e1x = p[i + 3] - ax, e1y = p[i + 4] - ay, e1z = p[i + 5] - az, e2x = p[i + 6] - ax, e2y = p[i + 7] - ay, e2z = p[i + 8] - az;
  const px = d[1] * e2z - d[2] * e2y, py = d[2] * e2x - d[0] * e2z, pz = d[0] * e2y - d[1] * e2x;
  const det = e1x * px + e1y * py + e1z * pz;
  if (Math.abs(det) < 1e-12) return Infinity;
  const inv = 1 / det, tx = o[0] - ax, ty = o[1] - ay, tz = o[2] - az;
  const u = (tx * px + ty * py + tz * pz) * inv;
  if (u < -EDGE_SLACK || u > 1 + EDGE_SLACK) return Infinity;
  const qx = ty * e1z - tz * e1y, qy = tz * e1x - tx * e1z, qz = tx * e1y - ty * e1x;
  const v = (d[0] * qx + d[1] * qy + d[2] * qz) * inv;
  if (v < -EDGE_SLACK || u + v > 1 + EDGE_SLACK) return Infinity;
  const t = (e2x * qx + e2y * qy + e2z * qz) * inv;
  return t >= 0 ? t : Infinity;
}

/** @param {{ renderer: any, ctx: any, layout: any }} deps */
export function createMineRocksHost({ renderer, ctx, layout }) {
  const rocks = /** @type {any[]} */ (layout?.rocks ?? []);
  try {
    mineRockPictures().forEach((pic, k) => renderer?.uploadTexture?.(MINE_ART_ARCHIVE, MINE_ROCK_CRACK_RECORDS[k], pic));
  } catch (e) { console.warn('[mine] the rock pictures', /** @type {any} */ (e)?.message ?? e); }
  /** @type {Array<{ stage: number, mesh: any, draw: any, tris: Float32Array|null }>} */
  const stood = [];
  const unDraw = (/** @type {any} */ draw) => { const k = ctx.dynamicDraws?.indexOf(draw) ?? -1; if (k >= 0) ctx.dynamicDraws.splice(k, 1); };
  function show(/** @type {number} */ i, /** @type {number} */ stage) {
    const rock = rocks[i], old = stood[i];
    if (old?.stage === stage) return;
    if (old) {
      unDraw(old.draw);
      try { renderer?.destroyMesh?.(old.mesh); } catch { }
      if (old.tris && stage === 3) { try { ctx.collider?.removeBucket?.(mineRockBucket(i)); } catch { } }
    }
    const model = stage === 3 ? mineRubbleModel(rock, i) : mineRockModel(rock, /** @type {0|1|2} */ (stage), i);
    let mesh = null;
    try { mesh = renderer?.createMesh?.(model) ?? null; } catch (e) { console.warn('[mine] a rock wall', /** @type {any} */ (e)?.message ?? e); }
    const draw = mesh ? { gpu: mesh, object: { matrix: identity() }, hidden: false, noShadow: stage === 3, texRemap: null } : null;
    if (draw) ctx.dynamicDraws?.push(draw);
    let tris = stage === 3 ? null : old?.tris ?? null;
    if (stage !== 3 && !tris) {
      // The collider keeps the whole plug's shape at every stage; only breaking it opens the way.
      tris = model.positions;
      const idx = new Uint32Array(tris.length / 3);
      for (let k = 0; k < idx.length; k++) idx[k] = k;
      try { ctx.collider?.addMesh?.(mineRockBucket(i), tris, idx, identity()); } catch (e) { console.warn('[mine] a rock wall\'s collider', /** @type {any} */ (e)?.message ?? e); }
    }
    stood[i] = { stage, mesh, draw, tris };
  }
  rocks.forEach((_, i) => show(i, 0));
  return {
    /** The relay's hit points, one per rock. @param {number[]} hp */
    state(hp) {
      if (!Array.isArray(hp)) return;
      rocks.forEach((r, i) => { if (typeof hp[i] === 'number') show(i, mineRockStage(hp[i], r.hp)); });
    },
    /** The unbroken rock a swing from `eye` along unit `dir` meets within `reach`, else -1. */
    ray(/** @type {number[]} */ eye, /** @type {number[]} */ dir, /** @type {number} */ reach) {
      let best = -1, bestT = reach;
      stood.forEach((s, i) => {
        if (!s?.tris) return;
        for (let k = 0; k < s.tris.length; k += 9) { const t = hitTri(eye, dir, s.tris, k); if (t <= bestT) { bestT = t; best = i; } }
      });
      return best;
    },
    /** Whether rock `i` still stands. */
    standing: (/** @type {number} */ i) => !!stood[i]?.tris,
    dispose() {
      stood.forEach((s, i) => {
        if (!s) return;
        unDraw(s.draw);
        try { renderer?.destroyMesh?.(s.mesh); } catch { }
        if (s.tris) { try { ctx.collider?.removeBucket?.(mineRockBucket(i)); } catch { } }
      });
      stood.length = 0;
    },
  };
}
