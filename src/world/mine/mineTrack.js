// @ts-check
// BUNNYFALL (2026-12-21, mine track): THE CAVERN MINES' TRACK AND TIMBER - a cart track down the mine's main line (the
// plan's tunnels that `rails` runs through, src/net/mine/cavernLayout.js), a timber frame every few metres in every
// tunnel, and a cart parked at each end of the line. The pieces are Loafbrr's "Mines and Caves Set" (CC0), baked by
// tools/mineTrackBake.mjs into public/art/bunnyfall-mine/mine-track.{json,bin}.
//
// Everything is laid from the plan alone, so every visitor sees the same track, and nothing goes on the wire. The
// pieces are merged into one model (two textures), so a mine adds one draw however long its line is. Like the drill
// rigs and the lamps, the track has no collider: the rails stand 12 cm off the floor, the posts keep to the walls.
import { APP_ROOT } from '../../platform/appRoot.js';
import { MINE_ART_ARCHIVE } from './mineArt.js';

/** The baked pieces, in the manifest's order (tools/mineTrackBake.mjs names the set's node for each). */
export const MINE_TRACK_PIECES = Object.freeze(/** @type {const} */ (['rail', 'railEnd', 'post', 'beam', 'cartA', 'cartB']));
/** The track's pictures take records from here in MINE_ART_ARCHIVE (tools/mineArtRecords.test.mjs keeps them apart). */
export const MINE_TRACK_RECORD_FROM = 370;
export const MINE_TRACK_RECORDS = Object.freeze([MINE_TRACK_RECORD_FROM, MINE_TRACK_RECORD_FROM + 1]);
export const MINE_TRACK_FILES = Object.freeze({ manifest: 'art/bunnyfall-mine/mine-track.json', bin: 'art/bunnyfall-mine/mine-track.bin' });

/**
 * How the track is laid. A tunnel's points are about 2 m apart on its floor (cavernLayout.js PT_STEP_M).
 * - railLift: metres the rails sit over the plan's floor (the cave mesh's 1 m cells round the floor by a few cm)
 * - frameEvery: a timber frame on every this many tunnel points; frameSkip: none on this many points at either end
 *   (a hall's mouth) or within frameClearR tunnel radii of a rock wall (a rock fills the tunnel there)
 * - frameOut: a post stands this share of the tunnel's radius out from the middle; frameRoom: metres left under the roof
 * - cartBack: a parked cart stands this many metres in from the bumper at a line's end
 */
export const MINE_TRACK = Object.freeze({ railLift: 0.03, frameEvery: 4, frameSkip: 2, frameClearR: 1.5, frameOut: 0.72, frameRoom: 0.2, cartBack: 1.4 });
/** The set's own sizes (metres): a rail piece runs x -1..1, a post stands 3.8 m tall, a beam runs x -2..2. */
const RAIL_HALF_M = 1, POST_M = 3.8, BEAM_M = 4, BEAM_HALF_THICK_M = 0.1;

/**
 * A matrix (column-major, as the renderer takes it) that carries a piece's x along `dir` (its length scaled by `sx`),
 * its y up (scaled by `sy`) and stands it at `at`. A sloped `dir` tips the piece's y back so the axes stay square.
 * @param {number[]} at @param {number[]} dir @param {number} [sx] @param {number} [sy]
 */
export function mineTrackMatrix(at, dir, sx = 1, sy = 1) {
  const l = Math.hypot(dir[0], dir[1], dir[2]) || 1;
  const X = [dir[0] / l, dir[1] / l, dir[2] / l];
  // Z = X x up (level, to the piece's side), Y = Z x X
  let Z = [-X[2], 0, X[0]];
  const zl = Math.hypot(Z[0], Z[2]);
  Z = zl > 1e-6 ? [Z[0] / zl, 0, Z[2] / zl] : [0, 0, 1];
  const Y = [Z[1] * X[2] - Z[2] * X[1], Z[2] * X[0] - Z[0] * X[2], Z[0] * X[1] - Z[1] * X[0]];
  return [X[0] * sx, X[1] * sx, X[2] * sx, 0, Y[0] * sy, Y[1] * sy, Y[2] * sy, 0, Z[0], Z[1], Z[2], 0, at[0], at[1], at[2], 1];
}

const key = (/** @type {number[]} */ p) => `${p[0]},${p[1]},${p[2]}`;

/**
 * Where every piece goes in a cavern: `{ piece, matrix }` for each, in plan order. A dome mine (no `gen: 'cavern'`) gets
 * none: its bores are drawn by mineModel.js with no room for a track.
 * @param {any} layout
 * @returns {{ piece: typeof MINE_TRACK_PIECES[number], matrix: number[] }[]}
 */
export function mineTrackPlan(layout) {
  /** @type {{ piece: typeof MINE_TRACK_PIECES[number], matrix: number[] }[]} */
  const out = [];
  if (layout?.gen !== 'cavern' || !Array.isArray(layout.tunnels)) return out;
  const T = MINE_TRACK;
  const onLine = new Set((layout.rails ?? []).map(key));
  const rocks = (layout.rocks ?? []).map((/** @type {any} */ r) => ({ at: r.at, r: r.r }));
  const mainLine = layout.tunnels.filter((/** @type {any} */ t) => t.pts.length > 1 && t.pts.every((/** @type {number[]} */ p) => onLine.has(key(p))));
  const lifted = (/** @type {number[]} */ p) => [p[0], p[1] + T.railLift, p[2]];
  // the rails: one piece between each pair of points, its length the gap's
  for (const t of mainLine) {
    const p = t.pts;
    for (let i = 1; i < p.length; i++) {
      const a = p[i - 1], b = p[i], d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
      const len = Math.hypot(d[0], d[1], d[2]);
      if (len < 0.05) continue;
      out.push({ piece: 'rail', matrix: mineTrackMatrix(lifted([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2]), d, len / (2 * RAIL_HALF_M)) });
    }
  }
  // the line's two ends: a bumper, and a cart parked against it
  const first = mainLine[0]?.pts, last = mainLine[mainLine.length - 1]?.pts;
  /** @param {number[][]} pts @param {boolean} atStart @param {'cartA'|'cartB'} cart */
  const end = (pts, atStart, cart) => {
    if (!pts || pts.length < 3) return;
    const tip = atStart ? pts[0] : pts[pts.length - 1], next = atStart ? pts[1] : pts[pts.length - 2];
    const dir = [next[0] - tip[0], 0, next[2] - tip[2]];
    const dl = Math.hypot(dir[0], dir[2]) || 1;
    out.push({ piece: 'railEnd', matrix: mineTrackMatrix(lifted(tip), dir) });
    const back = Math.min(T.cartBack, dl * 0.9);
    const at = [tip[0] + (dir[0] / dl) * back, tip[1] + ((next[1] - tip[1]) * back) / dl, tip[2] + (dir[2] / dl) * back];
    out.push({ piece: cart, matrix: mineTrackMatrix(lifted(at), [next[0] - tip[0], next[1] - tip[1], next[2] - tip[2]]) });
  };
  if (first) end(first, true, 'cartA');
  if (last && last !== first) end(last, false, 'cartB');
  // the timber: two posts and a beam across the tunnel, square to its run
  for (const t of layout.tunnels) {
    const p = t.pts, r = Number(t.r) || 0;
    if (p.length < 2 * T.frameSkip + 2 || r <= 0) continue;
    const w = T.frameOut * r;
    // the capsule's roof over a post: its middle is lifted half a radius over the floor (cavernField.js tube)
    const h = 0.5 * r + Math.sqrt(Math.max(0, r * r - w * w)) - T.frameRoom;
    for (let i = T.frameSkip; i < p.length - T.frameSkip; i += T.frameEvery) {
      const at = p[i];
      if (rocks.some((/** @type {{ at: number[], r: number }} */ k) => Math.hypot(k.at[0] - at[0], k.at[1] - at[1], k.at[2] - at[2]) < T.frameClearR * Math.max(k.r, r))) continue;
      const prev = p[i - 1], next = p[i + 1];
      const run = [next[0] - prev[0], 0, next[2] - prev[2]], rl = Math.hypot(run[0], run[2]);
      if (rl < 1e-3) continue;
      const side = [-run[2] / rl, 0, run[0] / rl];
      const sy = h / POST_M;
      for (const s of [-1, 1]) out.push({ piece: 'post', matrix: mineTrackMatrix([at[0] + side[0] * w * s, at[1], at[2] + side[2] * w * s], run, 1, sy) });
      out.push({ piece: 'beam', matrix: mineTrackMatrix([at[0], at[1] + h - BEAM_HALF_THICK_M, at[2]], side, (2 * w + 0.3) / BEAM_M) });
    }
  }
  return out;
}

/**
 * The plan merged into one model: every piece's triangles carried by its matrix (normals by the inverse transpose),
 * one sub-mesh per picture.
 * @param {{ piece: string, matrix: number[] }[]} plan
 * @param {Record<string, { positions: Float32Array, normals: Float32Array, uvs: Float32Array, indices: Uint32Array, subMeshes: { record: number, start: number, count: number }[] }>} pieces
 */
export function mergeMineTrack(plan, pieces) {
  /** @type {Map<number, { pos: number[], nrm: number[], uv: number[] }>} */
  const byRecord = new Map();
  for (const { piece, matrix: m } of plan) {
    const src = pieces[piece];
    if (!src) continue;
    // the columns' lengths are the scales; the inverse transpose of [X sx | Y sy | Z] is [X / sx | Y / sy | Z]
    const sx = Math.hypot(m[0], m[1], m[2]) || 1, sy = Math.hypot(m[4], m[5], m[6]) || 1, sz = Math.hypot(m[8], m[9], m[10]) || 1;
    const n0 = [m[0] / (sx * sx), m[1] / (sx * sx), m[2] / (sx * sx)], n1 = [m[4] / (sy * sy), m[5] / (sy * sy), m[6] / (sy * sy)], n2 = [m[8] / (sz * sz), m[9] / (sz * sz), m[10] / (sz * sz)];
    for (const s of src.subMeshes) {
      let run = byRecord.get(s.record);
      if (!run) byRecord.set(s.record, (run = { pos: [], nrm: [], uv: [] }));
      for (let k = s.start; k < s.start + s.count * 3; k++) {
        const v = src.indices[k], x = src.positions[v * 3], y = src.positions[v * 3 + 1], z = src.positions[v * 3 + 2];
        run.pos.push(m[0] * x + m[4] * y + m[8] * z + m[12], m[1] * x + m[5] * y + m[9] * z + m[13], m[2] * x + m[6] * y + m[10] * z + m[14]);
        const a = src.normals[v * 3], b = src.normals[v * 3 + 1], c = src.normals[v * 3 + 2];
        const nx = n0[0] * a + n1[0] * b + n2[0] * c, ny = n0[1] * a + n1[1] * b + n2[1] * c, nz = n0[2] * a + n1[2] * b + n2[2] * c;
        const nl = Math.hypot(nx, ny, nz) || 1;
        run.nrm.push(nx / nl, ny / nl, nz / nl);
        run.uv.push(src.uvs[v * 2], src.uvs[v * 2 + 1]);
      }
    }
  }
  let verts = 0;
  for (const r of byRecord.values()) verts += r.pos.length / 3;
  const positions = new Float32Array(verts * 3), normals = new Float32Array(verts * 3), uvs = new Float32Array(verts * 2), indices = new Uint32Array(verts);
  /** @type {{ textureArchive: number, textureRecord: number, startIndex: number, primitiveCount: number }[]} */
  const subMeshes = [];
  let at = 0;
  for (const [record, r] of byRecord) {
    const n = r.pos.length / 3;
    positions.set(r.pos, at * 3); normals.set(r.nrm, at * 3); uvs.set(r.uv, at * 2);
    for (let i = 0; i < n; i++) indices[at + i] = at + i;
    subMeshes.push({ textureArchive: MINE_ART_ARCHIVE, textureRecord: record, startIndex: at, primitiveCount: n / 3 });
    at += n;
  }
  return { positions, normals, uvs, indices, subMeshes };
}

/** A baked piece as plain arrays (positions are 16 bits across its box, normals 8, as tools/mineTrackBake.mjs packs them). @param {any} m @param {ArrayBuffer} bin */
export function unpackMineTrackPiece(m, bin) {
  const q = new Int16Array(bin, m.positions.at, m.vertices * 3), positions = new Float32Array(m.vertices * 3);
  for (let i = 0; i < positions.length; i++) { const k = i % 3; positions[i] = m.box[k] + ((q[i] + 32768) / 65535) * (m.box[k + 3] - m.box[k]); }
  const n8 = new Int8Array(bin, m.normals.at, m.vertices * 3), normals = new Float32Array(m.vertices * 3);
  for (let i = 0; i < normals.length; i++) normals[i] = n8[i] / 127;
  const uvs = new Float32Array(bin.slice(m.uvs.at, m.uvs.at + m.uvs.bytes));
  const indices = new Uint32Array(bin.slice(m.index.at, m.index.at + m.index.bytes));
  return { positions, normals, uvs, indices, subMeshes: m.subMeshes };
}

const url = (/** @type {string} */ file) => new URL(file, APP_ROOT ?? globalThis.document?.baseURI ?? 'http://localhost/').href;
let _pieces = /** @type {Promise<Record<string, any>|null>|null} */ (null);

/**
 * The baked pieces, read once a page; their pictures go up to the renderer on the first read.
 * @param {any} renderer
 * @param {{ fetchBytes?: ((file: string) => Promise<ArrayBuffer>) | null }} [o]
 */
export function loadMineTrack(renderer, { fetchBytes = null } = {}) {
  _pieces ??= (async () => {
    const get = fetchBytes ?? (async (/** @type {string} */ file) => { const r = await fetch(url(file)); if (!r.ok) throw new Error(`${file}: ${r.status}`); return r.arrayBuffer(); });
    const manifest = JSON.parse(new TextDecoder().decode(await get(MINE_TRACK_FILES.manifest)));
    const bin = await get(MINE_TRACK_FILES.bin);
    for (const t of manifest.textures) renderer.uploadTexture(MINE_ART_ARCHIVE, t.record, { width: t.width, height: t.height, colors: new Uint8Array(bin, t.at, t.bytes) });
    /** @type {Record<string, any>} */
    const pieces = {};
    for (const [k, m] of Object.entries(manifest.pieces)) pieces[k] = unpackMineTrackPiece(m, bin);
    return pieces;
  })().catch((e) => { console.warn('[mine] the track', e?.message ?? e); _pieces = null; return null; });
  return _pieces;
}
