// @ts-check
// GRAND CITIES, Part 2: taller houses (docs/archive/superpowers/specs/2026-12-06-grand-cities-design.md). A share of a
// town's houses, shops and taverns gains a storey or two, more of them toward the town's middle, so the town rises
// toward its heart. A building is cut just under its eave: everything above the cut (roof, gables, chimney tops)
// moves up, and every wall the cut crosses is drawn on up through the gap in its own picture. Classic wall pictures
// repeat once a storey (3.22 m, windows included), so the new storey is a whole repeat and joins without a seam.
// Doors, signs and the ground floor never move, the yard keeps measuring the classic ground floor, and the storey is
// outside only. Pure, from the town's blocks and its models, so every client raises the same houses.
import { homeLookPart } from '../homeLook.js';
import { BUILDING_TYPES as B } from '../buildingNames.js';
import { towerHash, townRank } from './towerLaw.js';
import { RMB_SIDE } from '../locationLayout.js';

/** Every number the storeys use. */
export const STOREY_LAW = Object.freeze({
  /** The share of eligible buildings raised, by rank, at the town's middle and at its edge. */
  share: Object.freeze([0, 0, 0.3, 0.45, 0.55]),
  edge: 0.45,
  /** Of the raised, the share that gains two storeys (cities and capitals), at the middle; none past half way out. */
  two: Object.freeze([0, 0, 0, 0.25, 0.4]),
  /** The storey wanted, metres: the classic walls' picture repeat. */
  storey: 3.22, minStorey: 2.6, maxStorey: 4.2,
  /** The cut stands this far under the eave; the ground floor is at least this tall. */
  underEave: 0.25, minGround: 2.4,
  /**
   * A roof face counts toward the eave when it starts this far above the doors (porches and awnings stay below), so
   * the cut always clears every door by roofOverDoor - underEave.
   */
  roofOverDoor: 0.6,
  /** A face the cut crosses must be upright: |n.y| at most this. */
  upright: 0.1,
  /** No eave rises past this over the ground. */
  maxEave: 12.5,
});

/** The buildings that may rise: houses, shops and taverns. Halls, temples, palaces, walls and ships keep their shape. */
export const STOREY_TYPES = Object.freeze(new Set([
  B.House1, B.House2, B.House3, B.House4, B.House5, B.House6, B.HouseForSale, B.Tavern, B.Alchemist, B.Armorer,
  B.Bank, B.Bookseller, B.ClothingStore, B.FurnitureStore, B.GemStore, B.GeneralStore, B.PawnShop, B.WeaponSmith,
]));

/**
 * Where a building is cut, from its parts (classic meshes with their matrices, y up and unscaled).
 * @param {Array<[any, ArrayLike<number>]>} parts (a part with no model is left out)
 * @returns {{ cut: number, storey: number, eave: number, ground: number } | { reason: string }} heights in the
 *   matrices' frame; `storey` is one storey's height.
 */
export function storeyCut(parts) {
  const L = STOREY_LAW;
  // A part with no model draws nothing in the game either (an id no data defines): it is left out.
  parts = parts.filter(([cpu]) => cpu?.positions?.length);
  if (!parts.length) return { reason: 'no mesh' };
  let ground = Infinity, doorTop = -Infinity;
  for (const [cpu, M] of parts) {
    if (!cpu.normals || !cpu.uvs) return { reason: 'no normals' };
    if (Math.abs(M[5] - 1) > 1e-4 || Math.abs(M[1]) > 1e-4 || Math.abs(M[9]) > 1e-4) return { reason: 'tilted' };
    const P = cpu.positions;
    for (let i = 1; i < P.length; i += 3) ground = Math.min(ground, P[i] + M[13]);
    for (const d of cpu.doors ?? []) for (const v of [d.vert0, d.vert1, d.vert2]) doorTop = Math.max(doorTop, v.y + M[13]);
  }
  if (!Number.isFinite(doorTop)) doorTop = ground;
  // The eave: the lowest roof face that starts well over the doors.
  let eave = Infinity;
  for (const [cpu, M] of parts) {
    const P = cpu.positions, I = cpu.indices;
    for (const s of cpu.subMeshes) {
      if (homeLookPart(s.textureArchive, s.textureRecord) !== 'roof') continue;
      for (let j = s.startIndex; j < s.startIndex + s.primitiveCount * 3; j += 3) {
        const y = Math.min(P[I[j] * 3 + 1], P[I[j + 1] * 3 + 1], P[I[j + 2] * 3 + 1]) + M[13];
        if (y > doorTop + L.roofOverDoor) eave = Math.min(eave, y);
      }
    }
  }
  if (!Number.isFinite(eave)) return { reason: 'no roof' };
  // The cut, nudged off any corner it would graze.
  let cut = eave - L.underEave;
  const grazes = (c) => parts.some(([cpu, M]) => { const P = cpu.positions; for (let i = 1; i < P.length; i += 3) if (Math.abs(P[i] + M[13] - c) < 0.02) return true; return false; });
  for (let n = 0; n < 8 && grazes(cut); n++) cut -= 0.03;
  if (grazes(cut)) return { reason: 'grazes' };
  if (cut - ground < L.minGround) return { reason: 'low eave' };
  // Every face the cut crosses is upright; the storey is a whole number of its walls' picture repeats.
  const grads = [];
  for (const [cpu, M] of parts) {
    const c = cut - M[13];
    let bad = false;
    eachCrossing(cpu, c, (t) => { if (!t.up) bad = true; else if (t.g > 1e-6) grads.push(t.g); });
    if (bad) return { reason: 'slanted' };
  }
  if (!grads.length) return { reason: 'nothing crosses' };
  grads.sort((a, b) => a - b);
  const g = grads[grads.length >> 1], k = Math.max(1, Math.round(L.storey * g)), h = k / g;
  const storey = h >= L.minStorey && h <= L.maxStorey ? h : L.storey;
  return { cut, storey, eave: eave - ground, ground };
}

/**
 * Calls `fn` for each triangle of `cpu` that the plane y = `c` crosses, with whether it is upright and the rate its
 * picture's v runs up it (|dv/dy| on its plane).
 */
function eachCrossing(cpu, c, fn) {
  const P = cpu.positions, I = cpu.indices, up = STOREY_LAW.upright;
  for (let j = 0; j + 2 < I.length; j += 3) {
    const a = I[j] * 3, b = I[j + 1] * 3, d = I[j + 2] * 3;
    const lo = Math.min(P[a + 1], P[b + 1], P[d + 1]), hi = Math.max(P[a + 1], P[b + 1], P[d + 1]);
    if (!(lo < c && hi > c)) continue;
    const e1 = [P[b] - P[a], P[b + 1] - P[a + 1], P[b + 2] - P[a + 2]], e2 = [P[d] - P[a], P[d + 1] - P[a + 1], P[d + 2] - P[a + 2]];
    const n = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]], len = Math.hypot(n[0], n[1], n[2]);
    if (!(len > 1e-9) || Math.abs(n[1]) / len > up) { fn({ up: false, g: 0 }); continue; }
    fn({ up: true, g: Math.abs(vRate(cpu, I[j], I[j + 1], I[j + 2]).v) });
  }
}

/** The rate (du/dy, dv/dy) a triangle's picture runs up its own (upright) plane. */
function vRate(cpu, i0, i1, i2) {
  const P = cpu.positions, UV = cpu.uvs;
  const p = (i, k) => P[i * 3 + k], u = (i) => UV[i * 2], v = (i) => UV[i * 2 + 1];
  const e1 = [p(i1, 0) - p(i0, 0), p(i1, 1) - p(i0, 1), p(i1, 2) - p(i0, 2)], e2 = [p(i2, 0) - p(i0, 0), p(i2, 1) - p(i0, 1), p(i2, 2) - p(i0, 2)];
  const nx = e1[1] * e2[2] - e1[2] * e2[1], nz = e1[0] * e2[1] - e1[1] * e2[0], h = Math.hypot(nx, nz) || 1;
  const tx = -nz / h, tz = nx / h, s1 = e1[0] * tx + e1[2] * tz, s2 = e2[0] * tx + e2[2] * tz, det = s1 * e2[1] - s2 * e1[1];
  if (Math.abs(det) < 1e-9) return { u: 0, v: 0 };
  return { u: (s1 * (u(i2) - u(i0)) - s2 * (u(i1) - u(i0))) / det, v: (s1 * (v(i2) - v(i0)) - s2 * (v(i1) - v(i0))) / det };
}

/**
 * A model raised at y = `c` (its own frame) by `h`: everything above moves up, each face the cut crosses is split, and
 * the gap is drawn on in the face's own picture, `h` tall, running a whole number of the picture's repeats, so the
 * band starts where the wall below leaves off and ends where the raised wall picks up. Doors stay as they are.
 * @param {any} cpu @param {number} c @param {number} h @param {number} storey one storey's height (h is n storeys)
 */
export function raiseMesh(cpu, c, h, storey) {
  const P = cpu.positions, N = cpu.normals, UV = cpu.uvs, I = cpu.indices;
  const pos = [], nor = [], uvs = [], idx = [], subMeshes = [];
  const kept = new Map();
  /** A vertex of the old mesh, raised when above the cut. */
  const old = (i) => {
    let k = kept.get(i);
    if (k === undefined) {
      kept.set(i, k = pos.length / 3);
      pos.push(P[i * 3], P[i * 3 + 1] > c ? P[i * 3 + 1] + h : P[i * 3 + 1], P[i * 3 + 2]);
      nor.push(N[i * 3], N[i * 3 + 1], N[i * 3 + 2]); uvs.push(UV[i * 2], UV[i * 2 + 1]);
    }
    return k;
  };
  const fresh = (p, n, t) => { const k = pos.length / 3; pos.push(p[0], p[1], p[2]); nor.push(n[0], n[1], n[2]); uvs.push(t[0], t[1]); return k; };
  const at = (i) => ({ p: [P[i * 3], P[i * 3 + 1], P[i * 3 + 2]], n: [N[i * 3], N[i * 3 + 1], N[i * 3 + 2]], t: [UV[i * 2], UV[i * 2 + 1]], i });
  const lerp = (a, b, s) => a.map((x, k) => x + (b[k] - x) * s);
  const fan = (ring) => { for (let k = 1; k + 1 < ring.length; k++) idx.push(ring[0], ring[k], ring[k + 1]); };
  for (const s of cpu.subMeshes) {
    const start = idx.length;
    for (let j = s.startIndex; j < s.startIndex + s.primitiveCount * 3; j += 3) {
      const tri = [I[j], I[j + 1], I[j + 2]], ys = tri.map((i) => P[i * 3 + 1]);
      if (!(Math.min(...ys) < c && Math.max(...ys) > c)) { idx.push(old(tri[0]), old(tri[1]), old(tri[2])); continue; }
      // Split along the cut: the part below, the band, the part above (raised); each keeps the face's winding.
      const r = vRate(cpu, tri[0], tri[1], tri[2]), whole = Math.max(1, Math.round(Math.abs(r.v) * storey)) * (h / storey);
      const scale = Math.abs(r.v) > 1e-6 ? whole / (Math.abs(r.v) * h) : 1;
      const lift = [r.u * h * scale, r.v * h * scale];
      const below = [], above = [], band = [];
      for (let k = 0; k < 3; k++) {
        const A = at(tri[k]), Bv = at(tri[(k + 1) % 3]), ya = A.p[1], yb = Bv.p[1];
        (ya < c ? below : above).push(old(A.i));
        if ((ya < c) === (yb < c)) continue;
        const sx = (c - ya) / (yb - ya), p = lerp(A.p, Bv.p, sx), n = lerp(A.n, Bv.n, sx), t = lerp(A.t, Bv.t, sx);
        p[1] = c;
        const lo = fresh(p, n, t), hi = fresh([p[0], c + h, p[2]], n, [t[0] + lift[0], t[1] + lift[1]]);
        const hiTop = fresh([p[0], c + h, p[2]], n, t);
        if (ya < c) { below.push(lo); band.push(lo, hi); above.push(hiTop); } else { above.push(hiTop); band.push(hi, lo); below.push(lo); }
      }
      fan(below); fan(above); fan(band);
    }
    if (idx.length > start) subMeshes.push({ ...s, startIndex: start, primitiveCount: (idx.length - start) / 3 });
  }
  return { ...cpu, positions: Float32Array.from(pos), normals: Float32Array.from(nor), uvs: Float32Array.from(uvs), indices: Uint32Array.from(idx), subMeshes };
}

/**
 * The storeys of a town: which buildings rise and their raised parts.
 * @param {{ width: number, height: number, blocks: any[] }} loc the town's layout (locationLayout.js)
 * @param {{ rank: number, town: number, modelOf: (id: number) => any, keyOf: (block: any, recordIndex: number) => number,
 *   skip?: (key: number) => boolean }} o `modelOf` the classic mesh of a model (loaded); `skip` keeps a building as it is
 * @returns {Map<any, any>} each raised placement (from the blocks' layouts) to its raised mesh
 */
export function planStoreys(loc, o) {
  const out = new Map();
  for (const b of loc?.blocks ?? []) planBlockStoreys(loc, b, o, out);
  return out;
}

/** The storeys of one block of `loc`, into `out`. @param {any} loc @param {any} b @param {Parameters<typeof planStoreys>[1]} o @param {Map<any, any>} out */
function planBlockStoreys(loc, b, { rank, town, modelOf, keyOf, skip = () => false }, out) {
  const L = STOREY_LAW;
  if (!(L.share[rank] > 0)) return;
  const mid = [(loc.width * RMB_SIDE) / 2, (loc.height * RMB_SIDE) / 2], reach = Math.hypot(mid[0], mid[1]) || 1;
  const list = b.dfBlock?.rmbBlock?.fldHeader?.buildingDataList ?? [];
  /** @type {Map<number, any[]>} */
  const byRecord = new Map();
  for (const p of b.layout?.models ?? []) {
    if (!Number.isSafeInteger(p.recordIndex)) continue;
    if (!byRecord.has(p.recordIndex)) byRecord.set(p.recordIndex, []);
    byRecord.get(p.recordIndex).push(p);
  }
  for (const [rec, placed] of byRecord) {
    if (!STOREY_TYPES.has(list[rec]?.buildingType)) continue;
    const key = keyOf(b, rec);
    if (skip(key)) continue;
    const first = placed[0].matrix, x = b.originX + first[12], z = b.originZ + first[14];
    const d = Math.min(1, Math.hypot(x - mid[0], z - mid[1]) / reach);
    const share = L.share[rank] * (1 - d * (1 - L.edge));
    if (towerHash(town, key, 21) >= share) continue;
    const parts = placed.map((p) => [modelOf(p.modelIdNum), p.matrix]);
    const cut = storeyCut(/** @type {Array<[any, ArrayLike<number>]>} */ (parts));
    if (!('cut' in cut)) continue;
    let n = towerHash(town, key, 22) < L.two[rank] * Math.max(0, 1 - 2 * d) ? 2 : 1;
    while (n > 0 && cut.eave + n * cut.storey > L.maxEave) n--;
    if (!n) continue;
    // Only the parts that reach over the cut change; a step or a fence of the house stays its classic self.
    placed.forEach((p, i) => {
      const m = parts[i][0], c = cut.cut - p.matrix[13];
      if (m?.positions?.length && reachesOver(m, c)) out.set(p, raiseMesh(m, c, n * cut.storey, cut.storey));
    });
  }
}

/** Whether any corner of a model stands over y = `c`. */
function reachesOver(m, c) {
  for (let i = 1; i < m.positions.length; i += 3) if (m.positions[i] > c) return true;
  return false;
}

/** The count of a town's buildings (its blocks' records), which sets its rank for the storeys. @param {{ blocks: any[] }} loc */
export function townBuildingCount(loc) {
  let n = 0;
  for (const b of loc?.blocks ?? []) {
    const seen = new Set();
    for (const p of b.layout?.models ?? []) if (Number.isSafeInteger(p.recordIndex)) seen.add(p.recordIndex);
    n += seen.size;
  }
  return n;
}

/**
 * The storeys of a town in the game (pixelBuild.js): loads its buildings' models with `load`, then plans as above, at
 * the rank its count of buildings gives.
 * @param {{ width: number, height: number, blocks: any[] }} loc
 * @param {{ town: number, load: (id: number) => Promise<any>, keyOf: (block: any, recordIndex: number) => number,
 *   skip?: (key: number) => boolean, breathe?: () => Promise<void> | void }} o `breathe` yields between blocks
 */
export async function townStoreys(loc, { town, load, keyOf, skip, breathe = () => {} }) {
  const models = new Map();
  for (const b of loc?.blocks ?? []) for (const p of b.layout?.models ?? []) {
    if (Number.isSafeInteger(p.recordIndex) && !models.has(p.modelIdNum)) models.set(p.modelIdNum, await load(p.modelIdNum));
  }
  const o = { rank: townRank({ buildings: townBuildingCount(loc) }), town, modelOf: (id) => models.get(id) ?? null, keyOf, skip }, out = new Map();
  for (const b of loc?.blocks ?? []) { planBlockStoreys(loc, b, o, out); await breathe(); }
  return out;
}
