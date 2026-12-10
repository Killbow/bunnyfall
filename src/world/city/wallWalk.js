// @ts-check
// GRAND CITIES, the skyline: a covered wall walk on each of a walled town's long wall runs (classic model 445), as
// Rothenburg roofs its walls: a timber hoarding raised on the outer parapet, a lean-to roof of slate from it down over
// the walk toward the town, carried by a row of posts. A long roof line along the walls that reads from across the town
// and from the fields outside. The walk under it stays a path: the posts stand off its inner side, the roof's low edge
// is a head and more over the walk. Its roof is a record of its own (walkRoof), so a swamp town lays it in turf and
// the winter in snow (biomeLook.js). In the desert (`desert`) the walk is shaded instead: a striped canvas on slender
// poles, from a rail over the outer parapet down to the inner row, a scalloped valance along its low edge.
// In the run's own frame (x along it, y up from its walk, z out of the town), turned to the town by `yaw`. Pure.
import { MeshBench, planarUv } from '../galleonMesh.js';
import { meshOf } from '../decorMeshKit.js';
import { CITY_ART_ARCHIVE, CITY_TEX as T, CITY_TILE } from './cityArt.js';

/** The classic wall run (model 445), measured from ARENA2 (tools/groundTowers.test.mjs checks it with ARENA2_PATH
 *  set). Its parapet is no block: one face slopes from the walk at the inner face up to the top at the outer face, so
 *  whatever stands on it stands on that slope (`parapetAt`). */
export const RUN_445 = Object.freeze({
  /** Its walk's height, its parapets' inner and outer faces (|z|) and their top; the open stretch of walk along x
   *  (the turret over the walk stands from x 6.4 to 12.8). */
  walk: 6.45, inner: 4.4, outer: 4.8, parapet: 8.05, open: Object.freeze([-12.8, 6.4]),
});

/** Every number the covered walk uses, metres, from the walk's floor. */
export const WALL_WALK_LAW = Object.freeze({
  /** The hoarding over the outer parapet: up to `slot` under the roof (the archers' slot); its planks' thickness. */
  slot: 0.45, plank: 0.12,
  /** The roof: its high edge out past the hoarding, its low edge in over the walk, their heights. Pitched about 28
   *  degrees, so its slates show from the street 15 m in from the wall (a flatter roof shows only its edge). */
  eaveOut: 0.45, low: 2.3, high: 4.9,
  /** The posts: where they stand (z), their spacing, their half width; the plate over them. */
  postZ: 0.7, every: 3.2, post: 0.12, plate: 0.18,
  /** The roof's low edge stands this far in from the posts. */
  overhang: 0.4,
});

/** The desert's shade over the walk: the canvas's low and high edges, the poles' half width, the rails' depth, the
 *  valance's drop and its scallops' width. */
export const SHADE_LAW = Object.freeze({ low: 2.45, high: 3.35, pole: 0.06, rail: 0.1, valance: 0.32, scallop: 0.6 });

/** The parapet's slope over the walk's floor at `z` (the run's frame): 0 at its inner face, its top at the outer. */
export const parapetAt = (z) => ((Math.min(RUN_445.outer, Math.max(RUN_445.inner, z)) - RUN_445.inner) / (RUN_445.outer - RUN_445.inner)) * (RUN_445.parapet - RUN_445.walk);

/** A flat face laid with `rec` (city art) by planar projection. @param {MeshBench} b */
function face(b, rec, pts, n) {
  const t = CITY_TILE[rec] ?? 2;
  b.poly(rec, pts, pts.map((p) => planarUv(p, n, [t, t])), n);
}

/** A box of `rec` from lo to hi, every side but the bottom. @param {MeshBench} b */
function beam(b, rec, lo, hi) {
  const [x0, y0, z0] = lo, [x1, y1, z1] = hi;
  face(b, rec, [[x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]], [0, 1, 0]);
  face(b, rec, [[x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0]], [0, 0, -1]);
  face(b, rec, [[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], [0, 0, 1]);
  face(b, rec, [[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]], [-1, 0, 0]);
  face(b, rec, [[x1, y0, z0], [x1, y0, z1], [x1, y1, z1], [x1, y1, z0]], [1, 0, 0]);
}

/** Both sides of a face (a canvas seen from above and below). @param {MeshBench} b */
function sheet(b, rec, pts, n) {
  face(b, rec, pts, n);
  face(b, rec, [...pts].reverse(), n.map((v) => -v));
}

/**
 * The desert's shade over the walk from u0 to u1: canvas on poles, in the run's own frame. @param {MeshBench} b
 */
function shade(b, u0, u1) {
  const L = WALL_WALK_LAW, S = SHADE_LAW, R = RUN_445, zIn = L.postZ, zOut = (R.inner + R.outer) / 2;
  const yAt = (z) => S.low + ((S.high - S.low) * (z - zIn)) / (zOut - zIn), run = zOut - zIn, drop = S.high - S.low, len = Math.hypot(run, drop);
  const n = [0, run / len, -drop / len];
  sheet(b, T.walkCanvas, [[u0, yAt(zIn), zIn], [u1, yAt(zIn), zIn], [u1, yAt(zOut), zOut], [u0, yAt(zOut), zOut]], n);
  // The rails the canvas is laced to, the poles under them (the outer row on the parapet's top).
  beam(b, T.timber, [u0, S.low - S.rail, zIn - S.rail / 2], [u1, S.low, zIn + S.rail / 2]);
  beam(b, T.timber, [u0, S.high - S.rail, zOut - S.rail / 2], [u1, S.high, zOut + S.rail / 2]);
  const poles = Math.max(1, Math.round((u1 - u0) / L.every)), step = (u1 - u0) / poles;
  for (let k = 0; k <= poles; k++) {
    const u = Math.min(u1 - S.pole, Math.max(u0 + S.pole, u0 + k * step));
    beam(b, T.timber, [u - S.pole, 0, zIn - S.pole], [u + S.pole, S.low - S.rail, zIn + S.pole]);
    beam(b, T.timber, [u - S.pole, parapetAt(zOut - S.pole), zOut - S.pole], [u + S.pole, S.high - S.rail, zOut + S.pole]);   // its foot on the slope
  }
  // The valance: scallops hanging from the low edge, toward the town.
  const m = Math.max(1, Math.round((u1 - u0) / S.scallop)), w = (u1 - u0) / m, y = S.low - S.rail;
  for (let k = 0; k < m; k++) {
    const a = u0 + k * w, c = a + w;
    sheet(b, T.walkCanvas, [[a, y, zIn - S.rail / 2 - 0.01], [c, y, zIn - S.rail / 2 - 0.01], [(a + c) / 2, y - S.valance, zIn - S.rail / 2 - 0.01]], [0, 0, -1]);
  }
}

/**
 * The covered walk over a run's open stretch from u0 to u1 (along its x), turned by `yaw` (x to (cos, -sin), z to
 * (sin, cos)); the desert's canvas shade when `desert`.
 * @param {{ u0: number, u1: number, yaw: number, desert?: boolean }} o
 */
export function wallWalkMesh({ u0, u1, yaw, desert = false }) {
  const L = WALL_WALK_LAW, R = RUN_445, b = new MeshBench(CITY_ART_ARCHIVE), zo = R.outer;
  // The hoarding's inner face: just in from the wall's outer face, so its planks rise off the parapet's slope (their
  // foot meets the slope there, the rest of the foot buried in the wall) and never lie in the wall's own face.
  const zi = zo - 0.02 - L.plank;
  if (desert) { shade(b, u0, u1); return turn(meshOf(b, 'shaded wall walk'), yaw); }
  // The roof's line: from in over the walk (low) up to out past the hoarding (high).
  const zOut = zo + L.eaveOut, zIn = L.postZ - L.overhang, run = zOut - zIn, drop = L.high - L.low;
  const yAt = (z) => L.low + (drop * (z - zIn)) / run, len = Math.hypot(run, drop), hoard = yAt(zi) - L.slot;
  // The hoarding: planks from the parapet's slope up.
  beam(b, T.timber, [u0, parapetAt(zi), zi], [u1, hoard, zi + L.plank]);
  // The roof: slate, boards under it.
  const n = [0, run / len, -drop / len], top = [[u0, yAt(zIn), zIn], [u1, yAt(zIn), zIn], [u1, yAt(zOut), zOut], [u0, yAt(zOut), zOut]];
  face(b, T.walkRoof, top, n);
  const under = top.map((p) => [p[0], p[1] - 0.08, p[2]]);
  face(b, T.timber, under, n.map((v) => -v));
  // Its edges: the fascia at the low edge, the verge at each end.
  face(b, T.timber, [[u0, yAt(zIn) - 0.08, zIn], [u1, yAt(zIn) - 0.08, zIn], [u1, yAt(zIn), zIn], [u0, yAt(zIn), zIn]], [0, 0, -1]);
  face(b, T.timber, [[u0, yAt(zOut) - 0.08, zOut], [u1, yAt(zOut) - 0.08, zOut], [u1, yAt(zOut), zOut], [u0, yAt(zOut), zOut]], [0, 0, 1]);
  // The ends: boarded from the hoarding's top up to the roof, between the posts' line and the hoarding.
  for (const [u, s] of [[u0, -1], [u1, 1]]) {
    face(b, T.timber, [[u, hoard, zi], [u, hoard, zi + L.plank], [u, yAt(zi + L.plank), zi + L.plank], [u, yAt(zi), zi]], [s, 0, 0]);
  }
  // The posts and the plate: a row along the walk's inner side, braced to the plate.
  const posts = Math.max(1, Math.round((u1 - u0) / L.every)), step = (u1 - u0) / posts, py = yAt(L.postZ) - 0.08;
  beam(b, T.timber, [u0, py - L.plate, L.postZ - L.plate / 2], [u1, py, L.postZ + L.plate / 2]);
  for (let k = 0; k <= posts; k++) {
    const u = Math.min(u1 - L.post, Math.max(u0 + L.post, u0 + k * step));
    beam(b, T.timber, [u - L.post, 0, L.postZ - L.post], [u + L.post, py - L.plate, L.postZ + L.post]);
    beam(b, T.timber, [u - L.post * 0.7, hoard, zi + L.plank], [u + L.post * 0.7, yAt(zi + L.plank + 0.15), zi + L.plank + 0.15]);
    // Braces from the post up to the plate, along the walk.
    for (const s of [-1, 1]) {
      const a = u + s * L.post, c = u + s * 0.75;
      if (c < u0 || c > u1) continue;
      const y0 = py - L.plate - 0.7, y1 = py - L.plate, w = 0.06;
      for (const z of [L.postZ - w, L.postZ + w]) {
        const zn = z < L.postZ ? -1 : 1;
        face(b, T.timber, [[a, y0, z], [a, y0 + 0.14, z], [c, y1, z], [c, y1 - 0.14, z]], [0, 0, zn]);
      }
    }
  }
  return turn(meshOf(b, 'covered wall walk'), yaw);
}

/** A walk's mesh turned to the town by `yaw`. */
function turn(mesh, yaw) {
  const c = Math.cos(yaw), s = Math.sin(yaw), P = mesh.positions, N = mesh.normals;
  for (let i = 0; i < P.length; i += 3) {
    const x = P[i], z = P[i + 2];
    P[i] = c * x + s * z; P[i + 2] = -s * x + c * z;
    const nx = N[i], nz = N[i + 2];
    N[i] = c * nx + s * nz; N[i + 2] = -s * nx + c * nz;
  }
  return mesh;
}
