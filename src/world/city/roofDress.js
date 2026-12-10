// @ts-check
// GRAND CITIES, Part 3: the classic buildings' roofs dressed (docs/superpowers/specs/2026-12-06-grand-cities-design.md,
// "Roofs", Dressing). A ridge cap runs along every ridge of a building's roof and a chimney stack straddles its main
// ridge near a gable end, with clay pots on its cap; the stacks of houses with a fire in smoke (chimneySmoke.js).
// The ridges are found on the model itself: a roof face's (texture family 69/70, roofLaw.js isClassicRoof) level top
// edge, where a face sloping the other way tops out on the same line, is a ridge. Nothing is placed by guess: a cap's
// feet are sunk below both slopes it sits on, and a stack only stands where both slopes run under all of it, its foot
// below them, so no piece can hang in the air. Built in the model's own frame, it draws with the building's own matrix
// and key resolver: the caps in the roof's picture (so in the town's roof material, and under snow in the winter), the
// stack in the building's own wall. Pure: the same dressing on every client.
import { MeshBench } from '../galleonMesh.js';
import { meshOf } from '../decorMeshKit.js';
import { PROP_ART_ARCHIVE, PROP_TEX as T, PROP_TILE } from './propArt.js';
import { buildingProbe } from './buildingProbe.js';
import { isClassicRoof } from './roofLaw.js';

/** Every number the dressing uses, in metres. */
export const ROOF_DRESS_LAW = Object.freeze({
  /** A top edge: level within `level`, at least `edge` long, its face falling at least `fall` below it; edges on one
   *  line within `line`; a ridge where both slopes overlap at least `min`, their pieces merged across `gap`. */
  ridge: Object.freeze({ level: 0.04, edge: 0.3, fall: 0.2, line: 0.06, min: 1.2, gap: 0.1 }),
  /** The ridge cap: half its width, its rise over the ridge, how far its feet sink below the slopes. */
  cap: Object.freeze({ half: 0.17, rise: 0.08, sink: 0.04 }),
  /** The stack: half its length along the ridge and across it, its top over the ridge, how far its foot runs on below
   *  the slopes, its distance in from the ridge's end; only on a main ridge at least `minRidge` long and `minRise` over
   *  the building's foot; a second at the far end of a ridge at least `twoRidge` long, on half of them. The cap slab's
   *  overhang and depth. */
  stack: Object.freeze({ half: [0.4, 0.3], top: 1.05, foot: 0.3, inset: 0.85, minRidge: 3, minRise: 3, twoRidge: 9, slab: [0.08, 0.14] }),
  /** A chimney pot's side and height. */
  pot: Object.freeze([0.24, 0.42]),
  /** The share of buildings with a stack. */
  stacks: 0.8,
});

/** The stand-ins the dressing is built in, swapped for the building's own pictures. */
const STAND = Object.freeze({ wall: 900, roof: 901 });

/**
 * @typedef {{ y: number, dir: number[], perp: number[], off: number, t0: number, t1: number, tanP: number, tanM: number,
 *   pic: number[] }} Ridge a level ridge in the model's frame: at height `y`, along `dir` ([x, z], unit) from `t0` to
 *   `t1`, on the line `off` along `perp` ([-dir z, dir x]); its slopes' rise per metre on the +perp and -perp sides;
 *   the raw classic picture its roof wears
 */

/**
 * The level ridges of a classic model's roof, in its own frame. @param {{ positions: ArrayLike<number>,
 * indices: ArrayLike<number>, normals?: ArrayLike<number>, subMeshes?: any[] }} mesh @returns {Ridge[]}
 */
export function roofRidges(mesh) {
  const L = ROOF_DRESS_LAW.ridge, P = mesh.positions, I = mesh.indices, N = mesh.normals;
  /** @type {{ y: number, dir: number[], perp: number[], off: number, t0: number, t1: number, side: number, tan: number, pic: number[] }[]} */
  const tops = [];
  for (const sm of mesh.subMeshes ?? []) {
    if (!isClassicRoof(sm.textureArchive, sm.textureRecord)) continue;
    for (let q = sm.startIndex; q < sm.startIndex + sm.primitiveCount * 3; q += 3) {
      const v = [I[q], I[q + 1], I[q + 2]].map((i) => [P[i * 3], P[i * 3 + 1], P[i * 3 + 2]]);
      // The face's slope from its corners; which way it faces (up, and downhill) from the model's own normal.
      const e1 = [0, 1, 2].map((k) => v[1][k] - v[0][k]), e2 = [0, 1, 2].map((k) => v[2][k] - v[0][k]);
      let n = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
      const l = Math.hypot(...n);
      if (!(l > 1e-6)) continue;
      n = n.map((x) => x / l);
      const i0 = I[q] * 3, up = N ? N[i0 + 1] : n[1];
      if (up < 0) n = n.map((x) => -x);
      if (!(n[1] >= 0.25 && n[1] <= 0.96)) continue;
      const tan = Math.hypot(n[0], n[2]) / n[1];
      for (let e = 0; e < 3; e++) {
        const a = v[e], b = v[(e + 1) % 3], c = v[(e + 2) % 3];
        if (Math.abs(a[1] - b[1]) > L.level || c[1] > Math.min(a[1], b[1]) - L.fall) continue;
        const dx = b[0] - a[0], dz = b[2] - a[2], len = Math.hypot(dx, dz);
        if (len < L.edge) continue;
        let dir = [dx / len, dz / len];
        if (dir[0] < -1e-6 || (Math.abs(dir[0]) <= 1e-6 && dir[1] < 0)) dir = [-dir[0], -dir[1]];
        const perp = [-dir[1], dir[0]], ta = a[0] * dir[0] + a[2] * dir[1], tb = b[0] * dir[0] + b[2] * dir[1];
        // The face falls away from its top edge on the side its normal leans to.
        const side = Math.sign(n[0] * perp[0] + n[2] * perp[1]);
        if (!side) continue;
        tops.push({ y: (a[1] + b[1]) / 2, dir, perp, off: a[0] * perp[0] + a[2] * perp[1], t0: Math.min(ta, tb), t1: Math.max(ta, tb), side, tan, pic: [sm.textureArchive, sm.textureRecord] });
      }
    }
  }
  /** Spans merged across the gap. @param {number[][]} s */
  const merge = (s) => {
    const out = [];
    for (const [a, b] of [...s].sort((p, q) => p[0] - q[0])) {
      const last = out[out.length - 1];
      if (last && a <= last[1] + L.gap) last[1] = Math.max(last[1], b); else out.push([a, b]);
    }
    return out;
  };
  /** @type {Ridge[]} */
  const ridges = [];
  const used = new Set();
  for (let i = 0; i < tops.length; i++) {
    if (used.has(i)) continue;
    const a = tops[i], line = [];
    for (let j = i; j < tops.length; j++) {
      const b = tops[j];
      if (used.has(j) || Math.abs(b.y - a.y) > L.line || Math.abs(a.dir[0] * b.dir[0] + a.dir[1] * b.dir[1]) < 0.999 || Math.abs(b.off - a.off) > L.line) continue;
      used.add(j); line.push(b);
    }
    const plus = line.filter((t) => t.side > 0), minus = line.filter((t) => t.side < 0);
    if (!plus.length || !minus.length) continue;
    const P1 = merge(plus.map((t) => [t.t0, t.t1])), M1 = merge(minus.map((t) => [t.t0, t.t1]));
    const mean = (list, f) => list.reduce((s, t) => s + f(t), 0) / list.length;
    for (const [p0, p1] of P1) for (const [m0, m1] of M1) {
      const t0 = Math.max(p0, m0), t1 = Math.min(p1, m1);
      if (t1 - t0 < L.min) continue;
      const on = (t) => t.t1 > t0 && t.t0 < t1;
      ridges.push({ y: mean(line, (t) => t.y), dir: a.dir, perp: a.perp, off: mean(line, (t) => t.off), t0, t1, tanP: Math.max(...plus.filter(on).map((t) => t.tan)), tanM: Math.max(...minus.filter(on).map((t) => t.tan)), pic: a.pic });
    }
  }
  return ridges;
}

/** A point on a ridge's frame: `t` along it, `s` across it (+perp), at height y. @param {Ridge} r */
const at = (r, t, s, y) => [r.dir[0] * t + r.perp[0] * (r.off + s), y, r.dir[1] * t + r.perp[1] * (r.off + s)];

/**
 * A box in a ridge's frame: `t` and `s` spans along and across it, `y` its foot and top; its faces but the bottom
 * unless `under`. UVs in metres, scaled by `tile` ([across, up], with `up` the way v runs).
 */
function ridgeBox(b, rec, r, [t0, t1], [s0, s1], [y0, y1], tile, under = false) {
  const D = [r.dir[0], 0, r.dir[1]], S = [r.perp[0], 0, r.perp[1]], uv = (u, v) => [u / tile[0], (v / tile[1]) * tile[2]];
  const sides = [[t1, s0, t1, s1, D], [t0, s1, t0, s0, D.map((x) => -x)], [t1, s1, t0, s1, S], [t0, s0, t1, s0, S.map((x) => -x)]];
  for (const [ta, sa, tb, sb, n] of sides) {
    const w = Math.hypot(tb - ta, sb - sa);
    b.quad(rec, at(r, ta, sa, y0), at(r, tb, sb, y0), at(r, tb, sb, y1), at(r, ta, sa, y1), [uv(0, y0), uv(w, y0), uv(w, y1), uv(0, y1)], n);
  }
  const top = [at(r, t0, s0, y1), at(r, t1, s0, y1), at(r, t1, s1, y1), at(r, t0, s1, y1)], tuv = top.map((p) => uv(p[0], p[2]));
  b.quad(rec, top[0], top[1], top[2], top[3], tuv, [0, 1, 0]);
  if (under) {
    const bot = top.map((p) => [p[0], y0, p[2]]);
    b.quad(rec, bot[0], bot[1], bot[2], bot[3], tuv, [0, -1, 0]);
  }
}

/**
 * A classic building's roof dressing, in the model's own frame, or null where it has no ridge.
 * @param {any} mesh the building's model (raised, where storeys.js raised it)
 * @param {{ seed: number, stacks?: boolean }} o `seed` the building's own (0..2^32), `stacks` whether chimneys stand
 *   (not on temples, not in the desert)
 * @returns {null | { mesh: any, flues: number[][], ridges: number, stacks: number, wall: number[] | null, caps: Ridge[] }}
 *   `flues` the mouths of its chimney pots, [x, y, z] in the model's frame; `caps` the ridges as capped
 */
export function dressRoof(mesh, { seed, stacks = true }) {
  const ridges = roofRidges(mesh);
  if (!ridges.length) return null;
  const C = ROOF_DRESS_LAW.cap, S = ROOF_DRESS_LAW.stack, [pw, ph] = ROOF_DRESS_LAW.pot;
  const probe = buildingProbe();
  probe.add(0, mesh, [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
  const roofPic = probe.roofOf(0), wallPic = probe.wallOf(0);
  const rt = [roofPic?.tileU || 3.4, roofPic?.tileV || 2.3, roofPic?.up ?? 1], b = new MeshBench(PROP_ART_ARCHIVE);
  // The caps: two slopes from feet sunk below the roof's own slopes up to a rise over the ridge, and its ends. Each end
  // drawn in to where the roof runs under both its feet: a gable can flare, its verge running in under the ridge's end.
  const covered = (r, t) => [[C.half, r.tanP], [-C.half, r.tanM]].every(([s, tan]) => {
    const p = at(r, t, s, 0), g = probe.at(0, p[0], p[2]);
    return g != null && g >= r.y - C.half * tan - C.sink / 2;
  });
  const caps = [];
  for (const r0 of ridges) {
    let t0 = r0.t0, t1 = r0.t1;
    for (let k = 0; k < 60 && t0 < t1 && !covered(r0, t0 + 0.005); k++) t0 += 0.02;
    for (let k = 0; k < 60 && t1 > t0 && !covered(r0, t1 - 0.005); k++) t1 -= 0.02;
    if (t1 - t0 < ROOF_DRESS_LAW.ridge.min) continue;
    const r = { ...r0, t0, t1 };
    caps.push(r);
    const fp = r.y - C.half * r.tanP - C.sink, fm = r.y - C.half * r.tanM - C.sink, top = r.y + C.rise;
    const sp = Math.hypot(C.half, top - fp), sm = Math.hypot(C.half, top - fm), uv = (u, v) => [u / rt[0], (v / rt[1]) * rt[2]];
    const len = r.t1 - r.t0, S2 = [r.perp[0], 0, r.perp[1]];
    b.quad(STAND.roof, at(r, r.t0, C.half, fp), at(r, r.t1, C.half, fp), at(r, r.t1, 0, top), at(r, r.t0, 0, top), [uv(0, 0), uv(len, 0), uv(len, sp), uv(0, sp)], [S2[0], 1, S2[2]]);
    b.quad(STAND.roof, at(r, r.t0, -C.half, fm), at(r, r.t1, -C.half, fm), at(r, r.t1, 0, top), at(r, r.t0, 0, top), [uv(0, 0), uv(len, 0), uv(len, sm), uv(0, sm)], [-S2[0], 1, -S2[2]]);
    for (const [t, d] of [[r.t0, -1], [r.t1, 1]]) {
      b.poly(STAND.roof, [at(r, t, -C.half, fm), at(r, t, C.half, fp), at(r, t, 0, top)], [uv(0, 0), uv(2 * C.half, 0), uv(C.half, C.rise)], [r.dir[0] * d, 0, r.dir[1] * d]);
    }
  }
  // The stacks: on the main ridge (the highest, the longest of those), near one end and, on a long one, both.
  const flues = [];
  let made = 0;
  const foot = minY(mesh.positions), hi = Math.max(...ridges.map((r) => r.y)), main = ridges.filter((r) => r.y >= hi - 0.5).sort((p, q) => q.t1 - q.t0 - (p.t1 - p.t0))[0];
  const h = seed >>> 0;
  if (stacks && wallPic && main && main.t1 - main.t0 >= S.minRidge && main.y - foot >= S.minRise && (h % 1000) / 1000 < ROOF_DRESS_LAW.stacks) {
    const ends = (h >> 10) & 1 ? [main.t1 - S.inset, main.t0 + S.inset] : [main.t0 + S.inset, main.t1 - S.inset];
    const n = main.t1 - main.t0 >= S.twoRidge && (h >> 11) & 1 ? 2 : 1, pots = 1 + ((h >> 12) & 1);
    const wt = [wallPic.tileU || 2.5, wallPic.tileV || 2.5, wallPic.up ?? 1];
    const [ha, hs] = S.half, low = main.y - hs * Math.max(main.tanP, main.tanM) - S.foot, top = main.y + S.top, [o, d] = S.slab;
    for (const tc of ends.slice(0, n)) {
      ridgeBox(b, STAND.wall, main, [tc - ha, tc + ha], [-hs, hs], [low, top], wt);
      // The cap slab in dressed stone (the climate's own, biomeLook.js): a wall picture's ivy or windows on a coping read wrong.
      ridgeBox(b, T.ashlar, main, [tc - ha - o, tc + ha + o], [-hs - o, hs + o], [top, top + d], [PROP_TILE[T.ashlar], PROP_TILE[T.ashlar], 1], true);
      const ct = [0.8, 0.8, 1];
      for (let i = 0; i < pots; i++) {
        const pt = pots === 1 ? tc : tc + (i ? 1 : -1) * (pw / 2 + 0.05), y0 = top + d, y1 = y0 + ph + i * 0.08;
        ridgeBox(b, T.clay, main, [pt - pw / 2, pt + pw / 2], [-pw / 2, pw / 2], [y0, y1], ct);
        ridgeBox(b, T.clay, main, [pt - pw / 2 - 0.03, pt + pw / 2 + 0.03], [-pw / 2 - 0.03, pw / 2 + 0.03], [y1 - 0.06, y1], ct, true);
      }
      const mt = pots === 2 ? tc + pw / 2 + 0.05 : tc;
      flues.push(at(main, mt, 0, top + d + ph + (pots - 1) * 0.08));
      made++;
    }
  }
  const raw = meshOf(b, 'roof-dressing');
  const wall = wallPic ? [wallPic.archive, 1] : null;
  const subMeshes = raw.subMeshes.map((sm) => {
    if (sm.textureRecord === STAND.roof) return { ...sm, textureArchive: ridges[0].pic[0], textureRecord: ridges[0].pic[1] };
    if (sm.textureRecord === STAND.wall && wall) return { ...sm, textureArchive: wall[0], textureRecord: wall[1] };
    return sm;
  });
  return { mesh: { ...raw, subMeshes }, flues, ridges: ridges.length, stacks: made, wall, caps };
}

/** @param {ArrayLike<number>} P */
function minY(P) {
  let m = Infinity;
  for (let i = 1; i < P.length; i += 3) if (P[i] < m) m = P[i];
  return m;
}

/**
 * A classic building's dressing into the pixel's batch (pixelBuild.js): drawn with the building's own matrix and roof,
 * its box into the pixel's, the pots of a house with a fire in onto `flues` (pixel-local, [x, y, z, seed]).
 * @param {{ cpu: any, local: ArrayLike<number>, seed: number, desert: boolean, temple: boolean, roof: any,
 *   addStatic: (cpu: any, local: any, own: boolean, nm: any, roof: any) => void, box: (cpu: any, local: any) => void,
 *   fire: (seed: number) => boolean, flues: number[][] }} o
 */
export function dressBuilding({ cpu, local: M, seed, desert, temple, roof, addStatic, box, fire, flues }) {
  const d = dressRoof(cpu, { seed, stacks: !desert && !temple });
  if (!d) return null;
  addStatic(d.mesh, M, false, null, roof);
  box(d.mesh, M);
  if (fire(seed)) for (const [x, y, z] of d.flues) flues.push([M[0] * x + M[4] * y + M[8] * z + M[12], M[1] * x + M[5] * y + M[9] * z + M[13], M[2] * x + M[6] * y + M[10] * z + M[14], seed]);
  return d;
}
