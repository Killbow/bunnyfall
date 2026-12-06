// @ts-check
// GRAND CITIES, Part 6: the townhouse, the kit's infill house (docs/superpowers/specs/2026-12-06-grand-cities-design.md,
// "Crowding"). A narrow house of two to four storeys standing shoulder to shoulder with its neighbours along a street:
// each upper storey jettied out over the one below toward the street, a beam along every floor, a steep gable to the
// street (or, on a wide house, its eave), a stack of the wall's stone on the ridge, and a shut plank door. It wears the
// pictures of the house it stands beside (buildingProbe.js wallOf and roofOf), so a street keeps its look: a wall
// picture's repeat is a storey (3.22 m, its windows painted in) and a window bay (1.6 m), so a house is a whole number
// of bays wide and its windows line up. Front toward -z, its ground floor's footprint centred on the origin. Pure.
import { MeshBench } from '../galleonMesh.js';
import { meshOf, block } from '../decorMeshKit.js';
import { PROP_ART_ARCHIVE, PROP_TEX as T, PROP_TILE } from './propArt.js';

/** Every number the townhouse uses. */
export const TOWNHOUSE_LAW = Object.freeze({
  /** A window bay and a storey, metres, when the wall's picture says nothing else. */
  bay: 1.6, storey: 3.22,
  /** How far each upper storey stands out over the one below, toward the street. */
  jetty: 0.4,
  /** The roof's pitch over the flat, and how far its eaves and verges reach past the walls. */
  pitch: (52 * Math.PI) / 180, eave: 0.35,
  /** The floor beam's depth and how far it stands proud. */
  beam: 0.22, beamOut: 0.07,
  /** The shut door: width, height and how far it stands proud of the wall. */
  door: [1.05, 2.15, 0.04],
});

/**
 * The kit's stand-in records, swapped for the house's own pictures by `dressTownhouse`: `wall` and `roof` laid by the
 * metre (the party walls, gables, stacks; the roof), `bay` and `window` one whole picture per bay and storey.
 */
export const STAND_IN = Object.freeze({ wall: 900, roof: 901, bay: 902, window: 903 });

/**
 * Classic wall archives whose record 3 is no window bay (its middle no darker than record 1's): every other wall set
 * paints a window bay in record 3 and a plain bay in record 1. Measured from ARENA2 by tools/wallSetScan.mjs.
 */
export const WINDOWLESS_WALLS = Object.freeze(new Set([6, 11, 35, 42, 79, 80, 136, 151, 154, 172, 173, 332, 336, 338, 339, 343, 351, 353, 374, 474]));

/**
 * @typedef {{ w: number, d: number, storeys: number, gableToStreet: boolean, door: number, chimney: number }} TownhouseSpec
 *   `w` across the street side, `d` deep (the ground floor), `door` its offset along the front (metres from the middle),
 *   `chimney` -1 none, else where along the ridge (0..1) its stack stands; the door stands in the bay `door` falls in
 * @typedef {import('./buildingProbe.js').WallPicture} Picture
 */

/**
 * A townhouse's mesh in the kit's stand-in pictures: wall and roof UVs in metres (u across, v up), ready for
 * `dressTownhouse`. @param {TownhouseSpec} s @param {number} [storey] the metres a storey stands
 */
export function townhouseShape(s, storey = TOWNHOUSE_LAW.storey) {
  const L = TOWNHOUSE_LAW, b = new MeshBench(PROP_ART_ARCHIVE), W = s.w / 2, Z1 = s.d / 2, n = Math.max(1, s.storeys);
  const wallQuad = (a, c, y0, y1, n3) => {
    // a, c: [x, z] the wall's ends; the picture's u runs along it from a, its v up from the storey's foot.
    const len = Math.hypot(c[0] - a[0], c[1] - a[1]);
    b.quad(STAND_IN.wall, [a[0], y0, a[1]], [c[0], y0, c[1]], [c[0], y1, c[1]], [a[0], y1, a[1]], [[0, 0], [len, 0], [len, y1 - y0], [0, y1 - y0]], n3);
  };
  const front = (k) => -Z1 - k * L.jetty;
  // Front and back: whole bays, windows in the house's rhythm (windowRhythm), lined up storey over storey; the door's
  // bay plain, and the back's ground floor.
  const bays = Math.max(1, Math.round(s.w / L.bay)), bw = s.w / bays, doorBay = doorBayOf(s), look = houseLook(s);
  const rhythm = windowRhythm(bays, look);
  const bayQuad = (rec, x0, x1, z, y0, y1, nz) => {
    const [a, c] = nz < 0 ? [x1, x0] : [x0, x1];
    b.quad(rec, [a, y0, z], [c, y0, z], [c, y1, z], [a, y1, z], [[0, 0], [1, 0], [1, 1], [0, 1]], [0, 0, nz]);
  };
  for (let k = 0; k < n; k++) {
    const y0 = k * storey, y1 = y0 + storey, z0 = front(k);
    for (let i = 0; i < bays; i++) {
      const x0 = -W + i * bw, x1 = x0 + bw;
      bayQuad(rhythm[i] && !(k === 0 && i === doorBay) ? STAND_IN.window : STAND_IN.bay, x0, x1, z0, y0, y1, -1);
      bayQuad(rhythm[i] && k > 0 ? STAND_IN.window : STAND_IN.bay, x0, x1, Z1, y0, y1, 1);
    }
    // The sides in bays too, party walls: plain, but for one window in the middle bay of the upper floors of half the
    // houses (a house at a row's end or on its own shows a wall in its picture, not a blank one).
    const sideBays = Math.max(1, Math.round((Z1 - z0) / L.bay)), sw = (Z1 - z0) / sideBays, sideWindow = look & 2 ? Math.floor(sideBays / 2) : -1;
    for (let i = 0; i < sideBays; i++) for (const sx of [-1, 1]) {
      const za = z0 + i * sw, zb = za + sw, [p, q] = sx < 0 ? [za, zb] : [zb, za];
      b.quad(k > 0 && i === sideWindow ? STAND_IN.window : STAND_IN.bay, [sx * W, y0, p], [sx * W, y0, q], [sx * W, y1, q], [sx * W, y1, p], [[0, 0], [1, 0], [1, 1], [0, 1]], [sx, 0, 0]);
    }
    if (k === 0) continue;
    // The jetty: the floor's underside where it stands out, and a beam along the front at the floor.
    const zp = front(k - 1);
    b.quad(T.plank, [-W, y0, zp], [W, y0, zp], [W, y0, z0], [-W, y0, z0], [[0, 0], [s.w / 1.2, 0], [s.w / 1.2, L.jetty / 1.2], [0, L.jetty / 1.2]], [0, -1, 0]);
    block(b, T.darkWood, [-W - 0.02, y0 - L.beam / 2, z0 - L.beamOut], [W + 0.02, y0 + L.beam / 2, z0 + 0.02], { tile: [PROP_TILE[T.darkWood], PROP_TILE[T.darkWood]], skip: [[0, 0, 1]] });
  }
  // The roof: over the top storey, from its jettied front to the back.
  const yr = n * storey, zf = front(n - 1), E = L.eave, tan = Math.tan(L.pitch);
  if (s.gableToStreet) {
    // The ridge runs front to back; slopes to the sides; gables front and back in the wall's picture.
    const rise = W * tan, ridge = yr + rise, za = zf - E, zb = Z1 + E, xe = W + E, ye = yr - E * tan, slope = Math.hypot(xe, ridge - ye);
    for (const sx of [-1, 1]) {
      const P = [[sx * xe, ye, za], [sx * xe, ye, zb], [0, ridge, zb], [0, ridge, za]], len = zb - za;
      const uv = [[0, 0], [len, 0], [len, slope], [0, slope]], nrm = [sx * Math.sin(L.pitch), Math.cos(L.pitch), 0];
      b.quad(STAND_IN.roof, P[0], P[1], P[2], P[3], uv, nrm);
      b.quad(T.plank, P[0], P[1], P[2], P[3], uv.map(([u, v]) => [u / 1.2, v / 1.2]), nrm.map((c) => -c));
    }
    for (const [z, nz] of [[zf, -1], [Z1, 1]]) b.poly(STAND_IN.wall, [[-W, yr, z], [W, yr, z], [0, ridge, z]], [[0, 0], [s.w, 0], [W, rise]], [0, 0, nz]);
    // A beam across the gable's foot at the front.
    block(b, T.darkWood, [-W - 0.02, yr - L.beam / 2, zf - L.beamOut], [W + 0.02, yr + L.beam / 2, zf + 0.02], { tile: [1, 1], skip: [[0, 0, 1]] });
    if (s.chimney >= 0) stack(b, [W * 0.45, Z1 - 0.6 - (Z1 - zf - 1.2) * s.chimney], yr + (W - W * 0.45) * tan, ridge + 1.1);
  } else {
    // The ridge runs along the street; slopes front and back; gables on the sides.
    const depth = Z1 - zf, half = depth / 2, zm = (zf + Z1) / 2, rise = half * tan, ridge = yr + rise, xa = -W - E, xb = W + E;
    const ye = yr - E * tan, slope = Math.hypot(half + E, ridge - ye);
    for (const sz of [-1, 1]) {
      const zEdge = zm + sz * (half + E), P = [[xb, ye, zEdge], [xa, ye, zEdge], [xa, ridge, zm], [xb, ridge, zm]], len = xb - xa;
      const uv = [[0, 0], [len, 0], [len, slope], [0, slope]], nrm = [0, Math.cos(L.pitch), sz * Math.sin(L.pitch)];
      b.quad(STAND_IN.roof, P[0], P[1], P[2], P[3], uv, nrm);
      b.quad(T.plank, P[0], P[1], P[2], P[3], uv.map(([u, v]) => [u / 1.2, v / 1.2]), nrm.map((c) => -c));
    }
    for (const [x, nx] of [[-W, -1], [W, 1]]) b.poly(STAND_IN.wall, [[x, yr, zf], [x, yr, Z1], [x, ridge, zm]], [[0, 0], [depth, 0], [half, rise]], [nx, 0, 0]);
    block(b, T.darkWood, [-W - 0.02, yr - L.beam / 2, zf - L.beamOut], [W + 0.02, yr + L.beam / 2, zf + 0.02], { tile: [1, 1], skip: [[0, 0, 1]] });
    if (s.chimney >= 0) stack(b, [-W + 0.6 + (s.w - 1.2) * s.chimney, zm + half * 0.45], yr + (half - half * 0.45) * tan, ridge + 1.1);
  }
  // The shut door: planks in an oak frame, a stone step before it.
  const [dw, dh, out] = L.door, dx = Math.max(-W + dw / 2 + 0.2, Math.min(W - dw / 2 - 0.2, s.door)), z0 = -Z1;
  b.quad(T.darkWood, [dx + dw / 2, 0.18, z0 - out], [dx - dw / 2, 0.18, z0 - out], [dx - dw / 2, dh, z0 - out], [dx + dw / 2, dh, z0 - out], [[0, 0], [dw, 0], [dw, dh - 0.18], [0, dh - 0.18]], [0, 0, -1]);
  block(b, T.darkWood, [dx - dw / 2 - 0.12, dh, z0 - out - 0.03], [dx + dw / 2 + 0.12, dh + 0.16, z0 + 0.01], { tile: [1, 1], skip: [[0, 0, 1]] });
  for (const x of [dx - dw / 2 - 0.12, dx + dw / 2]) block(b, T.darkWood, [x, 0.18, z0 - out - 0.03], [x + 0.12, dh, z0 + 0.01], { tile: [1, 1], skip: [[0, 0, 1]] });
  block(b, STAND_IN.wall, [dx - dw / 2 - 0.2, 0, z0 - 0.45], [dx + dw / 2 + 0.2, 0.18, z0], { uv: (p, nn) => (Math.abs(nn[1]) > 0.5 ? [p[0], p[2]] : [p[0] + p[2], p[1]]), skip: [[0, 0, 1], [0, -1, 0]] });
  return meshOf(b, 'townhouse');
}

/**
 * A house's own look, a small whole number from its measures alone (the same on every client): bit 1 picks its
 * window rhythm, bit 2 whether its sides have a window. @param {TownhouseSpec} s
 */
export function houseLook(s) {
  const h = Math.imul(Math.round(s.w * 10) + 1, 73856093) ^ Math.imul(Math.round(s.d * 10) + 1, 19349663) ^ Math.imul(s.storeys + 1, 83492791) ^ Math.imul(Math.round(s.door * 10) + 1000, 2654435761);
  return (h >>> 7) & 3;
}

/**
 * Which of a front's bays have windows: every other bay, the same either side of the middle, so a row of them reads
 * as a facade and not as a wall of glass. `look` & 1 picks between the two rhythms a width has.
 * @param {number} bays @param {number} look @returns {boolean[]}
 */
export function windowRhythm(bays, look) {
  const alt = look & 1;
  if (bays <= 2) return Array.from({ length: bays }, () => true);
  if (bays === 4) return alt ? [false, true, true, false] : [true, false, false, true];
  // Odd widths alternate from the middle out; other even ones from the ends, in mirrored pairs.
  return Array.from({ length: bays }, (_, i) => {
    const d = bays % 2 ? Math.abs(i - (bays - 1) / 2) : Math.min(i, bays - 1 - i);
    return (d % 2 === 0) !== !!alt;
  });
}

/** The bay the door stands in. @param {TownhouseSpec} s */
function doorBayOf(s) {
  const bays = Math.max(1, Math.round(s.w / TOWNHOUSE_LAW.bay));
  return Math.max(0, Math.min(bays - 1, Math.floor((s.door + s.w / 2) / (s.w / bays))));
}

/**
 * Where a townhouse's door is, in its own frame: its middle at the foot of the front wall, its width and height
 * (what keeps the way to it free, propPlan.js). @param {TownhouseSpec} s
 */
export function townhouseDoor(s) {
  const bays = Math.max(1, Math.round(s.w / TOWNHOUSE_LAW.bay)), [w, h] = TOWNHOUSE_LAW.door;
  return { x: -s.w / 2 + (doorBayOf(s) + 0.5) * (s.w / bays), z: -s.d / 2, w, h };
}

/** A chimney stack from `foot` (where it leaves the roof) to `top`, at [x, z], in the wall's picture. @param {MeshBench} b */
function stack(b, [x, z], foot, top) {
  const r = 0.36;
  block(b, STAND_IN.wall, [x - r, foot - 0.6, z - r], [x + r, top, z + r], { uv: (p, nn) => (Math.abs(nn[1]) > 0.5 ? [p[0], p[2]] : [p[0] + p[2], p[1]]), skip: [[0, -1, 0]] });
  block(b, STAND_IN.wall, [x - r - 0.08, top, z - r - 0.08], [x + r + 0.08, top + 0.14, z + r + 0.08], { uv: (p, nn) => (Math.abs(nn[1]) > 0.5 ? [p[0], p[2]] : [p[0] + p[2], p[1]]), skip: [[0, -1, 0]] });
}

/**
 * The townhouse in its pictures: the stand-ins become the wall's and the roof's records, their metres the pictures'
 * repeats (v turned when the picture's v runs down); a bay wears its wall set's window (record 3) or plain picture.
 * @param {ReturnType<typeof townhouseShape>} mesh @param {{ wall: Picture, roof: Picture }} pics
 */
export function dressTownhouse(mesh, { wall, roof }) {
  const uvs = Float32Array.from(mesh.uvs), windowed = !WINDOWLESS_WALLS.has(wall.archive);
  // Every wall set's record 1 is its plain wall (tools/wallSetScan.mjs). The metric walls (gables, stacks, party walls)
  // wear it at the wall's own repeat, whatever record the house it borrows from wears: a window bay tiled by the metre
  // is a gable of endless windows. A bay is one whole picture: the window record (3), or the plain one.
  const metric = { ...wall, record: 1 }, plain = { ...metric, tileU: 1, tileV: 1 };
  const glazed = windowed ? { ...plain, record: 3 } : plain;
  const pics = { [STAND_IN.wall]: metric, [STAND_IN.roof]: roof, [STAND_IN.bay]: plain, [STAND_IN.window]: glazed };
  const subMeshes = mesh.subMeshes.map((sm) => {
    const pic = sm.textureArchive === PROP_ART_ARCHIVE ? pics[sm.textureRecord] ?? null : null;
    if (!pic) return sm;
    const seen = new Set(), su = 1 / pic.tileU, sv = (pic.up ?? 1) / pic.tileV;
    for (let q = sm.startIndex; q < sm.startIndex + sm.primitiveCount * 3; q++) {
      const v = mesh.indices[q];
      if (seen.has(v)) continue;
      seen.add(v); uvs[v * 2] *= su; uvs[v * 2 + 1] *= sv;
    }
    return { ...sm, textureArchive: pic.archive, textureRecord: pic.record };
  });
  return { ...mesh, uvs, subMeshes };
}

/** The townhouse, shaped and dressed: its storey the wall picture's repeat. @param {TownhouseSpec} s @param {{ wall: Picture, roof: Picture }} pics */
export function townhouseMesh(s, pics) {
  const storey = pics.wall.tileV >= 2.6 && pics.wall.tileV <= 4.2 ? pics.wall.tileV : TOWNHOUSE_LAW.storey;
  return dressTownhouse(townhouseShape(s, storey), pics);
}
