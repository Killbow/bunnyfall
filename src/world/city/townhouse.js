// @ts-check
// GRAND CITIES, Part 6: the townhouse, the kit's infill house (docs/archive/superpowers/specs/2026-12-06-grand-cities-design.md,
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
  /** Roofscape: a dormer's face (width at most, height) and how far back of the wall it stands; a chimney pot's
   *  width and height; the ridge cap's width; a bargeboard's depth; a finial's and a weather vane's height. */
  dormer: [1.2, 1.25, 0.55], pot: [0.24, 0.42], ridgeCap: 0.24, barge: 0.22, finial: 0.95, vane: 1.6,
  /** The footing: how far every wall runs on below the floor, in its own stone, so ground a little lower than the
   *  house's middle (a slope, the drawn ground's triangles) shows wall and never a gap. */
  footing: 0.6,
  /** The desert's house (cityStyle 'desert'): no jetty and no timber; a flat roof behind a parapet (its height and
   *  thickness), a coping on it (depth, how far proud), merlons along half the fronts (width, height, spacing), a
   *  string course at every floor (depth, how far proud), oak water spouts (side, reach), and on half the houses of two
   *  storeys or more a stair hut on the roof (side, height). */
  flat: Object.freeze({
    parapet: 0.95, wallT: 0.22, coping: [0.1, 0.05], merlon: [0.32, 0.38, 0.8], course: [0.14, 0.05], spout: [0.12, 0.55], hut: [1.9, 2.25],
  }),
});

/** How far each upper storey stands out over the one below, in a town of this style (cityStyle): none in the desert. @param {string} [style] */
export const jettyOf = (style) => (style === 'desert' ? 0 : TOWNHOUSE_LAW.jetty);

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
 * `dressTownhouse`. In the desert (`style` 'desert') it stands flat-roofed behind a parapet, unjettied and untimbered.
 * @param {TownhouseSpec} s @param {number} [storey] the metres a storey stands @param {string} [style] cityStyle
 */
export function townhouseShape(s, storey = TOWNHOUSE_LAW.storey, style = 'temperate') {
  const L = TOWNHOUSE_LAW, b = new MeshBench(PROP_ART_ARCHIVE), W = s.w / 2, Z1 = s.d / 2, n = Math.max(1, s.storeys);
  const desert = style === 'desert', jetty = jettyOf(style);
  const wallQuad = (a, c, y0, y1, n3) => {
    // a, c: [x, z] the wall's ends; the picture's u runs along it from a, its v up from the storey's foot.
    const len = Math.hypot(c[0] - a[0], c[1] - a[1]);
    b.quad(STAND_IN.wall, [a[0], y0, a[1]], [c[0], y0, c[1]], [c[0], y1, c[1]], [a[0], y1, a[1]], [[0, 0], [len, 0], [len, y1 - y0], [0, y1 - y0]], n3);
  };
  const front = (k) => -Z1 - k * jetty;
  // The footing, under the ground floor all round, in the wall's stone.
  for (const [a, c, nrm] of [[[W, -Z1], [-W, -Z1], [0, 0, -1]], [[-W, Z1], [W, Z1], [0, 0, 1]], [[-W, -Z1], [-W, Z1], [-1, 0, 0]], [[W, Z1], [W, -Z1], [1, 0, 0]]]) {
    const len = Math.hypot(c[0] - a[0], c[1] - a[1]);
    b.quad(STAND_IN.wall, [a[0], -L.footing, a[1]], [c[0], -L.footing, c[1]], [c[0], 0, c[1]], [a[0], 0, a[1]], [[0, 0], [len, 0], [len, L.footing], [0, L.footing]], nrm);
  }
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
    if (desert) {
      // A string course of the wall's stone along the front and the back at the floor.
      const [cd, co] = L.flat.course;
      block(b, STAND_IN.wall, [-W - 0.01, y0 - cd / 2, z0 - co], [W + 0.01, y0 + cd / 2, z0 + 0.02], { uv: metricUv, skip: [[0, 0, 1]] });
      block(b, STAND_IN.wall, [-W - 0.01, y0 - cd / 2, Z1 - 0.02], [W + 0.01, y0 + cd / 2, Z1 + co], { uv: metricUv, skip: [[0, 0, -1]] });
      continue;
    }
    // The jetty: the floor's underside where it stands out, and a beam along the front at the floor.
    const zp = front(k - 1);
    b.quad(T.plank, [-W, y0, zp], [W, y0, zp], [W, y0, z0], [-W, y0, z0], [[0, 0], [s.w / 1.2, 0], [s.w / 1.2, L.jetty / 1.2], [0, L.jetty / 1.2]], [0, -1, 0]);
    block(b, T.darkWood, [-W - 0.02, y0 - L.beam / 2, z0 - L.beamOut], [W + 0.02, y0 + L.beam / 2, z0 + 0.02], { tile: [PROP_TILE[T.darkWood], PROP_TILE[T.darkWood]], skip: [[0, 0, 1]] });
  }
  // The roof: over the top storey, from its jettied front to the back.
  const yr = n * storey, zf = front(n - 1), E = L.eave, tan = Math.tan(L.pitch), roof = roofLook(s);
  /** The mouths of its chimney pots, [x, y, z] in its own frame: where smoke leaves (chimneySmoke.js). */
  const flues = /** @type {number[][]} */ ([]);
  const capRec = roof.cap === 'clay' ? T.clay : T.darkWood, capTile = { tile: [PROP_TILE[capRec], PROP_TILE[capRec]], skip: [[0, -1, 0]] }, cw = L.ridgeCap / 2;
  if (desert) flatRoof(b, s, yr, roof, flues);
  else if (s.gableToStreet) {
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
    if (roof.stacks) flues.push(stack(b, [W * 0.45, Z1 - 0.6 - (Z1 - zf - 1.2) * s.chimney], yr + (W - W * 0.45) * tan, ridge + 1.1, roof.pots));
    block(b, capRec, [-cw, ridge - 0.12, za], [cw, ridge + 0.1, zb], capTile);
    // Bargeboards down both verges of each gable, just proud of the roof's edge, and the front gable's crown.
    for (const z of [za - 0.03, zb + 0.03]) for (const sx of [-1, 1]) {
      // The board hangs below the verge: of the verge's two perpendiculars, the one pointing down.
      const A = [sx * xe, ye], B = [0, ridge], v = [B[0] - A[0], B[1] - A[1]], l = Math.hypot(v[0], v[1]);
      const d = v[0] / l > 0 ? [v[1] / l, -v[0] / l] : [-v[1] / l, v[0] / l];
      const P = [[A[0], A[1], z], [B[0], B[1], z], [B[0] + d[0] * L.barge, B[1] + d[1] * L.barge, z], [A[0] + d[0] * L.barge, A[1] + d[1] * L.barge, z]];
      const uv = [[0, 0], [l, 0], [l, L.barge], [0, L.barge]];
      if (roof.barge) for (const nz of [-1, 1]) b.quad(T.darkWood, P[0], P[1], P[2], P[3], uv, [0, 0, nz]);
    }
    if (roof.crown === 'finial') {
      block(b, T.darkWood, [-0.06, ridge, za - 0.09], [0.06, ridge + L.finial, za + 0.03], { tile: [1, 1] });
      block(b, T.darkWood, [-0.11, ridge + L.finial - 0.24, za - 0.14], [0.11, ridge + L.finial - 0.02, za + 0.08], { tile: [1, 1] });
    } else if (roof.crown === 'vane') {
      const top = ridge + L.vane, zv = za + 0.25;
      block(b, T.iron, [-0.03, ridge, zv - 0.03], [0.03, top, zv + 0.03], { tile: [1, 1] });
      block(b, T.iron, [-0.45, top - 0.32, zv - 0.015], [0.45, top - 0.26, zv + 0.015], { tile: [1, 1] });   // the arrow's shaft
      b.poly(T.iron, [[0.45, top - 0.42, zv], [0.62, top - 0.29, zv], [0.45, top - 0.16, zv]], [[0, 0], [0.17, 0.13], [0, 0.26]], [0, 0, -1]);
      b.poly(T.iron, [[0.45, top - 0.42, zv], [0.62, top - 0.29, zv], [0.45, top - 0.16, zv]], [[0, 0], [0.17, 0.13], [0, 0.26]], [0, 0, 1]);
      b.quad(T.iron, [-0.45, top - 0.44, zv], [-0.28, top - 0.44, zv], [-0.28, top - 0.14, zv], [-0.45, top - 0.14, zv], [[0, 0], [0.17, 0], [0.17, 0.3], [0, 0.3]], [0, 0, -1]);
      b.quad(T.iron, [-0.45, top - 0.44, zv], [-0.28, top - 0.44, zv], [-0.28, top - 0.14, zv], [-0.45, top - 0.14, zv], [[0, 0], [0.17, 0], [0.17, 0.3], [0, 0.3]], [0, 0, 1]);
      block(b, T.iron, [-0.015, top - 0.7, zv - 0.3], [0.015, top - 0.66, zv + 0.3], { tile: [1, 1] });   // the cross under it
      block(b, T.iron, [-0.3, top - 0.7, zv - 0.015], [0.3, top - 0.66, zv + 0.015], { tile: [1, 1] });
      block(b, T.iron, [-0.07, top - 0.06, zv - 0.07], [0.07, top + 0.08, zv + 0.07], { tile: [1, 1] });   // its ball
    }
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
    const x1 = -W + 0.6 + (s.w - 1.2) * s.chimney, foot = yr + (half - half * 0.45) * tan;
    if (roof.stacks) flues.push(stack(b, [x1, zm + half * 0.45], foot, ridge + 1.1, roof.pots));
    // A second stack on the far end wall's line, standing on the ridge.
    if (roof.stacks > 1) flues.push(stack(b, [(x1 > 0 ? -1 : 1) * (W - 0.6), zm], ridge - 0.2, ridge + 0.95, 1 + (roof.pots % 2)));
    block(b, capRec, [xa, ridge - 0.12, zm - cw], [xb, ridge + 0.1, zm + cw], capTile);
    if (roof.dormers) {
      const dh = Math.min(L.dormer[0] / 2, bw / 2 - 0.15);
      for (let i = 0; i < bays; i++) if (rhythm[i]) dormer(b, -W + (i + 0.5) * bw, dh, { zf, yr, tan, ridge });
    }
  }
  // The shut door: planks in an oak frame, a stone step before it.  (The same in every style.)
  const [dw, dh, out] = L.door, dx = Math.max(-W + dw / 2 + 0.2, Math.min(W - dw / 2 - 0.2, s.door)), z0 = -Z1;
  b.quad(T.darkWood, [dx + dw / 2, 0.18, z0 - out], [dx - dw / 2, 0.18, z0 - out], [dx - dw / 2, dh, z0 - out], [dx + dw / 2, dh, z0 - out], [[0, 0], [dw, 0], [dw, dh - 0.18], [0, dh - 0.18]], [0, 0, -1]);
  block(b, T.darkWood, [dx - dw / 2 - 0.12, dh, z0 - out - 0.03], [dx + dw / 2 + 0.12, dh + 0.16, z0 + 0.01], { tile: [1, 1], skip: [[0, 0, 1]] });
  for (const x of [dx - dw / 2 - 0.12, dx + dw / 2]) block(b, T.darkWood, [x, 0.18, z0 - out - 0.03], [x + 0.12, dh, z0 + 0.01], { tile: [1, 1], skip: [[0, 0, 1]] });
  block(b, STAND_IN.wall, [dx - dw / 2 - 0.2, 0, z0 - 0.45], [dx + dw / 2 + 0.2, 0.18, z0], { uv: (p, nn) => (Math.abs(nn[1]) > 0.5 ? [p[0], p[2]] : [p[0] + p[2], p[1]]), skip: [[0, 0, 1], [0, -1, 0]] });
  return { ...meshOf(b, 'townhouse'), flues };
}

/** Wall-picture UVs by the metre on a block: the top by its plan, the sides along and up. */
const metricUv = (p, nn) => (Math.abs(nn[1]) > 0.5 ? [p[0], p[2]] : [p[0] + p[2], p[1]]);

/**
 * The desert's roof over the top storey (whose top stands at `yr`): a lime-plastered deck (the kit's plaster, whitewash
 * in the desert: biomeLook.js) behind a parapet of the
 * wall's stone with a coping, merlons along the front of half the houses, oak spouts through the front, a stack where the
 * house has a chimney (its mouth pushed to `flues`) and on half the taller houses a stair hut. @param {MeshBench} b
 * @param {TownhouseSpec} s @param {number} yr @param {ReturnType<typeof roofLook>} roof @param {number[][]} flues
 */
function flatRoof(b, s, yr, roof, flues) {
  const F = TOWNHOUSE_LAW.flat, W = s.w / 2, Z1 = s.d / 2, t = F.wallT, yt = yr + F.parapet, h = houseHash(s) >>> 13;
  const [cd, co] = F.coping, [mw, mh, me] = F.merlon;
  const dw = (s.w - 2 * t) / PROP_TILE[T.plaster], dd = (s.d - 2 * t) / PROP_TILE[T.plaster];
  b.quad(T.plaster, [-W + t, yr, -Z1 + t], [W - t, yr, -Z1 + t], [W - t, yr, Z1 - t], [-W + t, yr, Z1 - t], [[0, 0], [dw, 0], [dw, dd], [0, dd]], [0, 1, 0]);
  const wall = { uv: metricUv, skip: [[0, -1, 0]] };
  block(b, STAND_IN.wall, [-W, yr, -Z1], [W, yt, -Z1 + t], wall);
  block(b, STAND_IN.wall, [-W, yr, Z1 - t], [W, yt, Z1], wall);
  for (const sx of [-1, 1]) block(b, STAND_IN.wall, [sx < 0 ? -W : W - t, yr, -Z1 + t], [sx < 0 ? -W + t : W, yt, Z1 - t], wall);
  // The coping all round, a little proud both ways.
  block(b, STAND_IN.wall, [-W - co, yt, -Z1 - co], [W + co, yt + cd, -Z1 + t + co], wall);
  block(b, STAND_IN.wall, [-W - co, yt, Z1 - t - co], [W + co, yt + cd, Z1 + co], wall);
  for (const sx of [-1, 1]) block(b, STAND_IN.wall, [sx < 0 ? -W - co : W - t - co, yt, -Z1 + t + co], [sx < 0 ? -W + t + co : W + co, yt + cd, Z1 - t - co], wall);
  if (h & 1) {
    // Merlons along the front, centred on it.
    const count = Math.max(1, Math.floor((s.w - mw) / me) + 1), x0 = -((count - 1) * me) / 2;
    for (let i = 0; i < count; i++) block(b, STAND_IN.wall, [x0 + i * me - mw / 2, yt + cd, -Z1 - co], [x0 + i * me + mw / 2, yt + cd + mh, -Z1 + t + co], wall);
  }
  // Oak spouts through the front's parapet, at the deck.
  const [ss, sr] = F.spout;
  for (const sx of [-1, 1]) {
    const x = sx * (W - 0.7);
    block(b, T.darkWood, [x - ss / 2, yr + 0.06, -Z1 - sr], [x + ss / 2, yr + 0.06 + ss, -Z1 + t], { tile: [1, 1] });
  }
  // The stair hut in a back corner, and the stack clear of it.
  const [hs, hh] = F.hut, hut = s.storeys >= 2 && s.w >= hs + 2.4 && h & 2, hx = h & 4 ? 1 : -1;
  if (hut) {
    const x0 = hx > 0 ? W - t - hs : -W + t, x1 = x0 + hs, z1 = Z1 - t, z0 = z1 - hs;
    block(b, STAND_IN.wall, [x0, yr, z0], [x1, yr + hh, z1], wall);
    block(b, STAND_IN.wall, [x0 - co, yr + hh, z0 - co], [x1 + co, yr + hh + cd, z1 + co], wall);
    const dx = (x0 + x1) / 2;
    b.quad(T.darkWood, [dx + 0.4, yr, z0 - 0.02], [dx - 0.4, yr, z0 - 0.02], [dx - 0.4, yr + 1.85, z0 - 0.02], [dx + 0.4, yr + 1.85, z0 - 0.02], [[0, 0], [0.8, 0], [0.8, 1.85], [0, 1.85]], [0, 0, -1]);
  }
  if (roof.stacks) {
    const lo = -W + 0.6, hi = hut && hx > 0 ? W - t - hs - 0.5 : W - 0.6, lo2 = hut && hx < 0 ? -W + t + hs + 0.5 : lo;
    const x = Math.max(lo2, Math.min(hi, lo2 + (hi - lo2) * s.chimney)), z = Z1 - t - 0.36;
    if (hi > lo2) flues.push(stack(b, [x, z], yr + 0.6, yt + 0.8, roof.pots));
  }
}

/**
 * A house's own look, a small whole number from its measures alone (the same on every client): bit 1 picks its
 * window rhythm, bit 2 whether its sides have a window. @param {TownhouseSpec} s
 */
export function houseLook(s) {
  return (houseHash(s) >>> 7) & 3;
}

/** A house's own number, from its measures alone (houseLook and roofLook read different bits). @param {TownhouseSpec} s */
export function houseHash(s) {
  return (Math.imul(Math.round(s.w * 10) + 1, 73856093) ^ Math.imul(Math.round(s.d * 10) + 1, 19349663) ^ Math.imul(s.storeys + 1, 83492791) ^ Math.imul(Math.round(s.door * 10) + 1000, 2654435761)) >>> 0;
}

/**
 * A house's roof furniture, from its measures alone (the same on every client, and never moving the house):
 * `dormers` over the front's window bays of three in four eave-to-street houses three bays or wider; `stacks` (0 with
 * no chimney; a second at the far end of half the wide eave-to-street houses); `pots` on each stack; the ridge `cap`
 * in clay or oak; on a gable to the street, `barge` boards along its verges and its `crown`: a finial, a weather vane
 * or nothing. @param {TownhouseSpec} s
 */
export function roofLook(s) {
  const h = houseHash(s) >>> 11, eave = !s.gableToStreet, bays = Math.max(1, Math.round(s.w / TOWNHOUSE_LAW.bay));
  return {
    dormers: eave && bays >= 3 && (h & 3) !== 0,
    stacks: s.chimney < 0 ? 0 : eave && s.w >= 6 && h & 4 ? 2 : 1,
    pots: 1 + ((h >> 3) & 1),
    cap: (h >> 4) & 1 ? 'clay' : 'oak',
    barge: !eave,
    crown: eave ? 'none' : /** @type {const} */ (['finial', 'finial', 'vane', 'none'])[(h >> 5) & 3],
  };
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

/**
 * A chimney stack from `foot` (where it leaves the roof) to `top`, at [x, z], in the wall's picture; returns the mouth
 * of its tallest pot (the cap's middle with none). @param {MeshBench} b
 */
function stack(b, [x, z], foot, top, pots = 0) {
  const r = 0.36, [pw, ph] = TOWNHOUSE_LAW.pot;
  block(b, STAND_IN.wall, [x - r, foot - 0.6, z - r], [x + r, top, z + r], { uv: (p, nn) => (Math.abs(nn[1]) > 0.5 ? [p[0], p[2]] : [p[0] + p[2], p[1]]), skip: [[0, -1, 0]] });
  block(b, STAND_IN.wall, [x - r - 0.08, top, z - r - 0.08], [x + r + 0.08, top + 0.14, z + r + 0.08], { uv: (p, nn) => (Math.abs(nn[1]) > 0.5 ? [p[0], p[2]] : [p[0] + p[2], p[1]]), skip: [[0, -1, 0]] });
  // Clay pots on the cap, one in the middle or two side by side; each a little taller than the last.
  for (let i = 0; i < pots; i++) {
    const px = pots === 1 ? x : x + (i ? 1 : -1) * (pw / 2 + 0.05), h = ph + i * 0.08;
    block(b, T.clay, [px - pw / 2, top + 0.14, z - pw / 2], [px + pw / 2, top + 0.14 + h, z + pw / 2], { tile: [0.8, 0.8], skip: [[0, -1, 0]] });
    block(b, T.clay, [px - pw / 2 - 0.03, top + 0.14 + h - 0.06, z - pw / 2 - 0.03], [px + pw / 2 + 0.03, top + 0.14 + h, z + pw / 2 + 0.03], { tile: [0.8, 0.8], skip: [[0, -1, 0]] });
  }
  const px = pots === 2 ? x + pw / 2 + 0.05 : x;
  return [px, top + 0.14 + (pots ? ph + (pots - 1) * 0.08 : 0), z];
}

/**
 * A dormer on the front slope of a roof whose ridge runs along the street: a gabled window standing up out of the slope
 * over bay `cx`, its face `back` metres behind the wall it rises from (at z = zf, the roof's foot at height yr).
 * Nothing when the slope is too short for it under the ridge.
 */
function dormer(b, cx, half, { zf, yr, tan, ridge }) {
  const [, fh, back] = TOWNHOUSE_LAW.dormer, zface = zf + back, yb = yr + back * tan, yt = yb + fh, rise = half * 0.9, e = 0.12;
  if (yt + rise > ridge - 0.35) return;
  const zAt = (y) => zf + (y - yr) / tan, zt = zAt(yt), zr = zAt(yt + rise), x0 = cx - half, x1 = cx + half;
  // Its face: the window band of the wall set's window bay (the middle of the picture, where the glazing is painted).
  b.quad(STAND_IN.window, [x0, yb, zface], [x1, yb, zface], [x1, yt, zface], [x0, yt, zface], [[1, 0.27], [0, 0.27], [0, 0.73], [1, 0.73]], [0, 0, -1]);
  b.poly(STAND_IN.wall, [[x0, yt, zface], [x1, yt, zface], [cx, yt + rise, zface]], [[0, 0], [2 * half, 0], [half, rise]], [0, 0, -1]);
  for (const sx of [-1, 1]) {
    const x = cx + sx * half, xe = cx + sx * (half + e), ye = yt - e * 0.9;
    b.poly(STAND_IN.wall, [[x, yb, zface], [x, yt, zface], [x, yt, zt]], [[0, 0], [0, fh], [zt - zface, fh]], [sx, 0, 0]);
    const len = zAt(ye) - (zface - 0.15), slope = Math.hypot(half + e, rise + e * 0.9);
    b.quad(STAND_IN.roof, [xe, ye, zface - 0.15], [xe, ye, zAt(ye)], [cx, yt + rise, zr], [cx, yt + rise, zface - 0.15], [[0, 0], [len, 0], [len, slope], [0, slope]], [sx * 0.67, 0.74, 0]);
  }
  // A sill under the window.
  block(b, T.darkWood, [x0 - 0.04, yb - 0.08, zface - 0.1], [x1 + 0.04, yb + 0.04, zface + 0.02], { tile: [1, 1], skip: [[0, 0, 1]] });
}

/**
 * The townhouse in its pictures: the stand-ins become the wall's and the roof's records, their metres the pictures'
 * repeats (v turned when the picture's v runs down); a bay wears its wall set's window (record 3) or plain picture.
 * @param {ReturnType<typeof meshOf> & { flues?: number[][] }} mesh @param {{ wall: Picture, roof: Picture }} pics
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

/** The share of townhouses with a fire in, their chimneys smoking (chimneySmoke.js). */
export const FIRE_SHARE = 0.45;
/** Whether a house (by a seed of its own, its measures and its place) has a fire in. @param {number} seed */
export const hasFire = (seed) => ((Math.imul(seed ^ 0x5bd1e995, 2654435761) >>> 0) % 1000) < FIRE_SHARE * 1000;

/** The metres a townhouse's storey stands in these pictures: the wall picture's repeat, when it is a storey's. @param {{ wall: Picture }} pics */
export const townhouseStorey = (pics) => (pics.wall.tileV >= 2.6 && pics.wall.tileV <= 4.2 ? pics.wall.tileV : TOWNHOUSE_LAW.storey);

/**
 * The townhouse, shaped and dressed: its storey the wall picture's repeat, its shape the town's style (cityStyle).
 * @param {TownhouseSpec} s @param {{ wall: Picture, roof: Picture }} pics @param {string} [style]
 */
export function townhouseMesh(s, pics, style = 'temperate') {
  return dressTownhouse(townhouseShape(s, townhouseStorey(pics), style), pics);
}
