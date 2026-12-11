// @ts-check
// GRAND CITIES, Part 5 in the game: a city's kerbs and gutters (kerbPlan.js) as meshes on its ground, one to each of
// its blocks, into the pixel's static batch. A kerb is a dressed stone 0.22 m across standing 0.13 m proud, its outer
// edge chamfered, with a gutter of small setts beside it on the paving side; where a wall stands across the border,
// a gutter alone. They follow the ground (`groundAt`) station by station and are seen, not walked into: no collider.
import { MeshBench } from '../galleonMesh.js';
import { meshOf } from '../decorMeshKit.js';
import { PROP_ART_ARCHIVE, PROP_TEX as T, PROP_TILE } from './propArt.js';
import { kerbPlan, KERB_LAW } from './kerbPlan.js';
import { townRank } from './towerLaw.js';
import { townBuildingCount } from './storeys.js';

const L = KERB_LAW, TILE_DIM = 128, RMB_TILES_PER_BLOCK = 16;
/** A profile across a run: [s into the paving, height over the ground], its pictures by face (the face from point j to j + 1). */
const KERB_PROFILE = [[0, -L.sink], [0, L.height - L.chamfer], [L.chamfer, L.height], [L.kerb, L.height], [L.kerb, L.gutterLift], [L.kerb + L.gutter, L.gutterLift]];
const KERB_FACES = [T.kerb, T.kerb, T.kerb, T.kerb, T.gutter];
const GUTTER_PROFILE = [[0, -0.01], [0.03, L.gutterLift], [L.gutter, L.gutterLift]];
const GUTTER_FACES = [T.gutter, T.gutter];
/** The kerb picture's v by the profile's length round the stone (propArt.js kerbArt: 0.5 m once round). */
const KERB_ROUND = 0.5;

/**
 * Lays one run into the bench. @param {MeshBench} b @param {import('./kerbPlan.js').KerbRun} r
 * @param {(x: number, z: number) => number} groundAt
 * @returns {number} the faces laid
 */
export function layRun(b, r, groundAt) {
  const prof = r.gutter ? GUTTER_PROFILE : KERB_PROFILE, faces = r.gutter ? GUTTER_FACES : KERB_FACES, m = prof.length;
  const n0 = Math.max(1, Math.ceil(r.len / L.step));
  // Sample groundAt once per station inside the paving so a terrace step along the border never stretches a profile.
  const sSample = 0.12, diag = Math.abs(r.n[0]) > 0.1 && Math.abs(r.n[1]) > 0.1;
  const inset = Math.min((diag ? sSample : 0) + 0.02, r.len * 0.45);
  const P = [];
  for (let i = 0; i <= n0; i++) {
    const alongSample = Math.max(inset, Math.min(r.len - inset, (r.len * i) / n0));
    const y0 = groundAt(r.a[0] + r.d[0] * alongSample + r.n[0] * sSample, r.a[1] + r.d[1] * alongSample + r.n[1] * sSample);
    const row = [];
    for (const [s, dy] of prof) {
      const a0 = -r.k0 * s, a1 = r.len + r.k1 * s, along = a0 + ((a1 - a0) * i) / n0;
      const x = r.a[0] + r.d[0] * along + r.n[0] * s, z = r.a[1] + r.d[1] * along + r.n[1] * s;
      row.push({ p: [x, y0 + dy, z], along });
    }
    P.push(row);
  }
  // Drop a station where every point of it lies on the line between its neighbours kept (flat or evenly sloped).
  const keep = [0];
  for (let i = 0, j = 1; j <= n0; j++) {
    const straight = (k) => {
      for (let q = i + 1; q < k; q++) for (let c = 0; c < m; c++) {
        const t = (q - i) / (k - i), y = P[i][c].p[1] + (P[k][c].p[1] - P[i][c].p[1]) * t;
        if (Math.abs(P[q][c].p[1] - y) > L.flat) return false;
      }
      return true;
    };
    if (j === n0 || !straight(j + 1)) { keep.push(j); i = j; }
  }
  // The profile's length round to each point, for the kerb picture's v.
  const round = [0];
  for (let c = 1; c < m; c++) round.push(round[c - 1] + Math.hypot(prof[c][0] - prof[c - 1][0], prof[c][1] - prof[c - 1][1]));
  let laid = 0;
  for (let q = 0; q + 1 < keep.length; q++) {
    const A = P[keep[q]], B = P[keep[q + 1]], mid = Math.floor(m / 2);
    // A terrace's wall between two stations: the kerb stops at it.
    if (Math.abs(B[mid].p[1] - A[mid].p[1]) > L.jump * Math.max(1, (B[mid].along - A[mid].along) / L.step)) continue;
    for (let c = 0; c + 1 < m; c++) {
      const rec = faces[c], ds = prof[c + 1][0] - prof[c][0], dy = prof[c + 1][1] - prof[c][1];
      const facing = [r.n[0] * -dy, ds, r.n[1] * -dy];
      const tile = PROP_TILE[rec];
      const uv = rec === T.kerb
        ? (pt, cc) => [pt.along / tile, round[cc] / KERB_ROUND]
        : (pt, cc) => [pt.along / tile, (prof[cc][0] - (r.gutter ? 0 : L.kerb)) / L.gutter];
      b.quad(rec, A[c].p, B[c].p, B[c + 1].p, A[c + 1].p, [uv(A[c], c), uv(B[c], c), uv(B[c + 1], c + 1), uv(A[c + 1], c + 1)], facing);
      laid++;
    }
  }
  return laid;
}

/**
 * The pixel build's call (pixelBuild.js), after the paving and the streets: the city's kerbs into the static batch.
 * @param {{ dfLocation: any, loc: any, bytes: Uint8Array, tileOrigin: { x: number, y: number }, origin: number[],
 *   groundAt: (x: number, z: number) => number, frames?: Map<number, { rects: number[][] }>, skip?: Set<number>,
 *   walls?: number[][][] | null, addStatic: (mesh: any, M: number[], own: boolean) => void, unionBox: (box: number[]) => void }} o
 *   `frames` the buildings (pixel-local rects), `walls` the townhouses' footprints (pixel-local corners, cityStreetBuild.js)
 * @returns {{ runs: number, seams: number, borders: number, faces: number, at: number[][] }} `at` the middles of the
 *   longest kerbs, pixel-local [x, y, z, nx, nz] (`n` into the paving), for the probe
 */
export function raiseKerbs(o) {
  const got = { runs: 0, seams: 0, borders: 0, faces: 0, at: /** @type {number[][]} */ ([]) };
  const ex = o.dfLocation?.exterior?.exteriorData;
  if (!ex || !o.loc?.blocks?.length) return got;
  const rank = townRank({ buildings: townBuildingCount(o.loc) }), O = o.origin, tx = o.tileOrigin.x, ty = o.tileOrigin.y;
  const width = ex.width * RMB_TILES_PER_BLOCK, height = ex.height * RMB_TILES_PER_BLOCK;
  const byte = (x, y) => {
    const px = tx + x, py = ty + y;
    return x < 0 || y < 0 || x >= width || y >= height || px < 0 || py < 0 || px >= TILE_DIM || py >= TILE_DIM ? -1 : o.bytes[px + py * TILE_DIM];
  };
  // The buildings in the town's frame: the classic ones' boxes, the townhouses' turned footprints.
  const rects = [];
  for (const [k, f] of o.frames ?? []) if (!o.skip?.has(k)) for (const q of f.rects ?? []) rects.push([q[0] - O[0], q[1] - O[2], q[2] - O[0], q[3] - O[2]]);
  const polys = (o.walls ?? []).map((c) => c.map((p) => [p[0] - O[0], p[1] - O[2]]));
  const wallAt = (x, z) => rects.some((q) => x >= q[0] && x <= q[2] && z >= q[1] && z <= q[3]) || polys.some((c) => inside(c, x, z));
  const plan = kerbPlan({ width, height, rank, recordAt: (x, y) => { const v = byte(x, y); return v < 0 ? -1 : v >> 2; }, turnAt: (x, y) => Math.max(0, byte(x, y)) & 3, wallAt });
  got.runs = plan.runs.length; got.seams = plan.seams; got.borders = plan.borders;
  // One mesh to a block (102.4 m), each run by its middle.
  const benches = new Map(), side = RMB_TILES_PER_BLOCK * 6.4;
  for (const r of plan.runs) {
    const k = `${Math.floor((r.a[0] + r.b[0]) / 2 / side)},${Math.floor((r.a[1] + r.b[1]) / 2 / side)}`;
    if (!benches.has(k)) benches.set(k, new MeshBench(PROP_ART_ARCHIVE));
    got.faces += layRun(benches.get(k), r, o.groundAt);
  }
  for (const r of plan.runs.filter((q) => !q.gutter).sort((p, q) => q.len - p.len).slice(0, 24)) {
    const x = (r.a[0] + r.b[0]) / 2, z = (r.a[1] + r.b[1]) / 2;
    got.at.push([x + O[0], o.groundAt(x + r.n[0] * 0.12, z + r.n[1] * 0.12) + O[1], z + O[2], r.n[0], r.n[1]]);
  }
  const M = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, O[0], O[1], O[2], 1];
  for (const [k, b] of benches) {
    if (!b.triangleCount) continue;
    const mesh = meshOf(b, `kerbs ${k}`);
    o.addStatic(mesh, M, true);
    const box = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
    for (let i = 0; i < mesh.positions.length; i += 3) for (let a = 0; a < 3; a++) {
      const v = mesh.positions[i + a] + O[a];
      if (v < box[a]) box[a] = v;
      if (v > box[3 + a]) box[3 + a] = v;
    }
    o.unionBox(box);
  }
  console.log(`[city] ${o.dfLocation.name}: ${got.runs} kerbs (${plan.runs.filter((r) => r.gutter).length} gutters by walls), ${got.faces} faces`);
  return got;
}

/** A point inside a convex polygon [[x, z]...], either winding. */
function inside(c, x, z) {
  let sign = 0;
  for (let i = 0; i < c.length; i++) {
    const a = c[i], b = c[(i + 1) % c.length], cr = (b[0] - a[0]) * (z - a[1]) - (b[1] - a[1]) * (x - a[0]);
    if (Math.abs(cr) < 1e-9) continue;
    const s = cr > 0 ? 1 : -1;
    if (sign && s !== sign) return false;
    sign = s;
  }
  return true;
}
