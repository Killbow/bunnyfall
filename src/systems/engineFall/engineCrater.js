// @ts-check
// BUNNYFALL (2026-12-02, engine fall): the engine's crater (world/engineFall/craterModel.js, once Starfall's) in dark
// glass and with no thread, placed on its spot, laid on the ground and made solid.
import { buildStarModel, rimAt, STAR_RIM_H } from '../../world/engineFall/craterModel.js';
import { starArt, STAR_ARCHIVE, STAR_DARK_RECORD } from '../../world/engineFall/craterArt.js';
import { STAR_RING_SEGS } from '../../render/engineFall/fallPass.js';
// How often the crater rereads the ground (frames), the change that rebuilds it, and the floor's depth offset.
const STAR_GROUND_EVERY = 20;
const STAR_GROUND_TOL = 0.01;
const STAR_COARSE_EVERY = 600;
const STAR_FLOOR_OFFSET = Object.freeze([-1, -4]);
import { lateSolidsOf } from '../../player/lateSolid.js';
import { trs } from '../../world/mat4.js';

const DOWN = [0, -1, 0];
const sameAt = (a, b) => !!a && !!b && a[0] === b[0] && a[1] === b[1] && a[2] === b[2];
const sameMatrix = (a, b) => { if (!a || !b) return false; for (let i = 0; i < 16; i++) if (Math.abs(a[i] - b[i]) >= 5e-4) return false; return true; };
const hitDistance = (hit) => (hit && Number.isFinite(hit.dist) ? hit.dist : null);

/**
 * @param {{ renderer: any, collider: () => any, groundAt: (x: number, z: number) => number,
 *   coarseGround: ((px: number, py: number, x: number, z: number) => number) | null,
 *   pixelTranslation: (px: number, py: number, out: number[]) => number[] }} o
 */
export function createEngineCrater({ renderer, collider, groundAt, coarseGround, pixelTranslation }) {
  const T3 = [0, 0, 0];
  let artUp = false, frameN = 0;
  /** @type {{ n: number, px: number, py: number, spot: number[] } | null} */ let site = null;
  const C = {
    key: '', heart: [0, 0, 0], known: false, coarseAt: -Infinity, coarseDy: NaN, sig: new Float64Array(12).fill(NaN),
    sampledAt: -Infinity, sampledHeart: null, groundGen: 0, mesh: null, floor: null, stone: null, meshGen: -1,
    stoneGen: -1, mat: null, madeAt: null, colliderAt: null, colliderGen: -1,
    /** @type {Array<{ g: Float32Array, key: string, at: number }>} */ rings: [],
  };
  const heightAt = (lx, lz) => { const y = groundAt(C.heart[0] + lx, C.heart[2] + lz); return Number.isFinite(y) ? y - C.heart[1] : 0; };

  function placeOf() {
    const t = pixelTranslation(site.px, site.py, T3);
    const x = t[0] + site.spot[0], z = t[2] + site.spot[1];
    let y = groundAt(x, z);
    C.known = Number.isFinite(y);
    if (!C.known) {
      if (frameN - C.coarseAt >= STAR_COARSE_EVERY) {
        C.coarseAt = frameN;
        const c = coarseGround ? coarseGround(site.px, site.py, x, z) : NaN;
        C.coarseDy = Number.isFinite(c) ? c - t[1] : NaN;
      }
      y = t[1] + C.coarseDy;
    }
    C.heart[0] = x; C.heart[1] = Number.isFinite(y) ? y : t[1]; C.heart[2] = z;
  }
  function ground() {
    if (!C.known) return;
    if (sameAt(C.sampledHeart, C.heart) && frameN - C.sampledAt < STAR_GROUND_EVERY) return;
    C.sampledAt = frameN; C.sampledHeart = [...C.heart];
    let changed = false;
    for (let i = 0; i < C.sig.length; i++) {
      const a = (i / C.sig.length) * 2 * Math.PI, r = i % 2 ? 3 : 8;
      const v = heightAt(Math.sin(a) * r, Math.cos(a) * r);
      if (!(Math.abs(v - C.sig[i]) <= STAR_GROUND_TOL)) { changed = true; C.sig[i] = v; }
    }
    if (changed) C.groundGen++;
  }
  function ensureMesh() {
    if (!renderer?.createMesh || !C.known || C.meshGen === C.groundGen) return;
    const n = site.n;
    try {
      if (!artUp) {
        for (const [rec, art] of starArt()) { renderer.uploadTexture?.(STAR_ARCHIVE, rec, art.albedo); renderer.uploadEmissionTexture?.(STAR_ARCHIVE, rec, art.emission, { white: true }); }
        artUp = true;
      }
      const next = renderer.createMesh(buildStarModel(n, 0, heightAt, { ground: false, glass: STAR_DARK_RECORD, thread: false }));
      if (C.mesh) renderer.destroyMesh?.(C.mesh);
      C.mesh = next;
      const floor = renderer.createMesh(buildStarModel(n, 0, heightAt, { stone: false, thread: false }));
      if (C.floor) renderer.destroyMesh?.(C.floor);
      C.floor = floor;
      C.stone = buildStarModel(n, 0, heightAt, { thread: false, glass: STAR_DARK_RECORD });
      C.stoneGen = C.groundGen;
    } catch (e) { console.warn('[ef] the crater would not build', e?.message ?? e); }
    C.meshGen = C.groundGen;
  }
  // The crater is a late solid, withheld while a body stands in it; a recenter moves the same solid.
  function solid() {
    if (!sameAt(C.madeAt, C.heart)) { C.madeAt = [...C.heart]; C.mat = trs(C.heart[0], C.heart[1], C.heart[2], 0, 0, 0); }
    const col = collider(), late = lateSolidsOf(col);
    if (!col?.addMesh || !late || !C.stone || !C.mat) return;
    if (C.colliderGen === C.stoneGen && sameMatrix(C.colliderAt, C.mat)) return;
    if (C.colliderAt && C.colliderGen === C.stoneGen) late.replace(C.key, C.stone.positions, C.stone.indices, C.mat);
    else { if (C.colliderAt) late.remove(C.key); late.add(C.key, C.stone.positions, C.stone.indices, C.mat); }
    C.colliderAt = C.mat; C.colliderGen = C.stoneGen;
  }
  function drop() {
    if (C.mesh) { renderer?.destroyMesh?.(C.mesh); C.mesh = null; }
    if (C.floor) { renderer?.destroyMesh?.(C.floor); C.floor = null; }
    C.stone = null; C.stoneGen = -1; C.meshGen = -1;
    if (C.colliderAt) { lateSolidsOf(collider())?.remove(C.key); C.colliderAt = null; C.colliderGen = -1; }
  }

  return {
    heart: C.heart,
    get known() { return C.known; },
    /**
     * Places the crater at a site's spot this frame; `build` lays the mesh and the solid (near enough to see).
     * @param {{ n: number, px: number, py: number, spot: number[] }} s
     * @param {boolean} build
     */
    place(s, build) {
      frameN++;
      const key = `engine:${s.n}@${s.px},${s.py}`;
      if (key !== C.key) { drop(); C.key = key; site = s; C.groundGen++; C.coarseAt = -Infinity; C.sig.fill(NaN); C.sampledHeart = null; }
      placeOf();
      if (!build) { if (C.mesh || C.colliderAt) drop(); return; }
      ground();
      ensureMesh();
      if (C.mesh) solid();
    },
    /** A body standing on the crater's rim, as Starfall's stand: the ray starts over the rim's crest. */
    standOn(x, z) {
      const y = groundAt(x, z);
      if (!Number.isFinite(y)) return null;
      const top = y + STAR_RIM_H + 1;
      const d = hitDistance(collider()?.surfaceHit?.([x, top, z], DOWN, top - y + 3));
      if (d != null) return { y: top - d, hitDist: 0.2 };
      return { y, hitDist: hitDistance(collider()?.surfaceHit?.([x, y + 0.2, z], DOWN, 3)) };
    },
    /**
     * The ground under a ring of radius r (each edge at r ± w), relative to the heart, read again every few frames.
     * Each ring drawn in one frame keeps its own slot.
     * @param {number} r @param {number} w @param {number} [slot]
     */
    ringGround(r, w, slot = 0) {
      const key = `${r}:${w}:${C.heart[0]},${C.heart[1]},${C.heart[2]}`;
      const R = C.rings[slot] ?? (C.rings[slot] = { g: new Float32Array(STAR_RING_SEGS * 2), key: '', at: -Infinity });
      if (key === R.key && frameN - R.at < STAR_GROUND_EVERY) return R.g;
      const g = R.g;
      for (let i = 0; i < STAR_RING_SEGS; i++) {
        const a = (i / STAR_RING_SEGS) * 2 * Math.PI, sa = Math.sin(a), ca = Math.cos(a);
        for (let j = 0; j < 2; j++) {
          const rr = j ? r + w : Math.max(0, r - w);
          const y = groundAt(C.heart[0] + sa * rr, C.heart[2] + ca * rr);
          g[i * 2 + j] = (Number.isFinite(y) ? y - C.heart[1] : 0) + rimAt(rr);
        }
      }
      R.key = key; R.at = frameN;
      return g;
    },
    draw(r = renderer) {
      if (!r?.drawMesh || !C.mat) return 0;
      let n = 0;
      if (C.mesh) { r.drawMesh(C.mesh, C.mat, null); n++; }
      if (C.floor) {
        const gl = r.gl ?? null;
        try {
          if (gl) { gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(STAR_FLOOR_OFFSET[0], STAR_FLOOR_OFFSET[1]); }
          r.drawMesh(C.floor, C.mat, null); n++;
        } finally { if (gl) { gl.disable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(0, 0); } }
      }
      return n;
    },
    drop() { drop(); C.key = ''; site = null; },
    state: () => ({ key: C.key, known: C.known, mesh: !!C.mesh, floor: !!C.floor, solid: !!C.colliderAt, heart: [...C.heart] }),
  };
}
