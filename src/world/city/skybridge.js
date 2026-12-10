// @ts-check
// GRAND CITIES, the skyline: a covered bridge across a street or lane between two townhouses facing each other, at their
// second floor (bridgePlan.js finds the pairs). A timber-framed gallery: its sides in window bays of the houses' own wall
// set (the window band of each bay's picture), a gabled roof of their roof along it, a plank soffit under the floor,
// oak beams along its sills and oak braces from each house's wall up under its ends. Built like the townhouse, in the
// kit's stand-ins (townhouse.js STAND_IN), and dressed by dressTownhouse. Local frame: the floor's middle at the origin,
// the span along z (its ends `span / 2` out, each sunk `BRIDGE_LAW.sink` into its house's wall), the street along x. Pure.
import { MeshBench } from '../galleonMesh.js';
import { meshOf, block } from '../decorMeshKit.js';
import { PROP_ART_ARCHIVE, PROP_TEX as T, PROP_TILE } from './propArt.js';
import { STAND_IN, dressTownhouse, windowRhythm } from './townhouse.js';

/** Every number the covered bridge uses. */
export const BRIDGE_LAW = Object.freeze({
  /** Its width across the street, its walls' height over the floor, its roof's rise and eave. */
  width: 2.6, wall: 2.2, rise: 0.75, eave: 0.25,
  /** The floor's depth under its top; how far each end sinks into its house's wall (hiding a gap where the two
   *  walls are not quite parallel). */
  floor: 0.32, sink: 0.35,
  /** The window band of a wall picture's storey (v, 0 at its foot): the middle, where the glazing is painted. */
  band: [0.13, 0.87],
  /** A bay along it, at most; the braces' reach down the wall and out under the floor. */
  bay: 1.6, brace: [1.6, 1.1],
});

/** A square beam of side `t` from A to B, its four long faces. */
function beam(b, rec, A, B, t) {
  const d = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], l = Math.hypot(...d), u = d.map((c) => c / l);
  const side = Math.abs(u[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0];
  const n1 = norm(cross(u, side)), n2 = cross(u, n1), h = t / 2;
  const at = (P, a, c) => [P[0] + (n1[0] * a + n2[0] * c) * h, P[1] + (n1[1] * a + n2[1] * c) * h, P[2] + (n1[2] * a + n2[2] * c) * h];
  for (const [a0, c0, a1, c1, n] of [[1, -1, 1, 1, n1], [-1, 1, -1, -1, n1.map((c) => -c)], [1, 1, -1, 1, n2], [-1, -1, 1, -1, n2.map((c) => -c)]]) {
    b.quad(rec, at(A, a0, c0), at(B, a0, c0), at(B, a1, c1), at(A, a1, c1), [[0, 0], [l, 0], [l, t], [0, t]], n);
  }
}
const cross = (a, c) => [a[1] * c[2] - a[2] * c[1], a[2] * c[0] - a[0] * c[2], a[0] * c[1] - a[1] * c[0]];
const norm = (a) => { const l = Math.hypot(...a) || 1; return a.map((c) => c / l); };

/**
 * The bridge in the kit's stand-ins. `span` the metres from wall to wall; `look` picks its sides' rhythm: bit 1 a window in
 * every bay (a gallery), else windowRhythm's (bit 2 picks which). In the desert (`style` 'desert') it is masonry, as the
 * houses it joins: no oak, its floor's edge and soffit in the wall's stone, a plastered flat roof behind a low parapet.
 * @param {{ span: number, look?: number, style?: string }} o
 */
export function bridgeShape({ span, look = 0, style = 'temperate' }) {
  if (style === 'desert') return sabatShape({ span, look });
  const L = BRIDGE_LAW, b = new MeshBench(PROP_ART_ARCHIVE), hw = L.width / 2, z0 = -span / 2 - L.sink, z1 = span / 2 + L.sink;
  const bays = Math.max(1, Math.round(span / L.bay)), bl = span / bays, [v0, v1] = L.band, rhythm = windowRhythm(bays, look >> 1);
  // The sides: whole bays between the walls, each the window band of a storey's picture; the sunk ends plain.
  for (const sx of [-1, 1]) {
    for (let i = 0; i < bays; i++) {
      const za = -span / 2 + i * bl, zb = za + bl, glazed = look & 1 ? true : rhythm[i];
      const [p, q] = sx < 0 ? [za, zb] : [zb, za];
      b.quad(glazed ? STAND_IN.window : STAND_IN.bay, [sx * hw, 0, p], [sx * hw, 0, q], [sx * hw, L.wall, q], [sx * hw, L.wall, p], [[0, v0], [1, v0], [1, v1], [0, v1]], [sx, 0, 0]);
    }
    for (const [za, zb] of [[z0, -span / 2], [span / 2, z1]]) b.quad(STAND_IN.wall, [sx * hw, 0, za], [sx * hw, 0, zb], [sx * hw, L.wall, zb], [sx * hw, L.wall, za], [[0, 0], [zb - za, 0], [zb - za, L.wall], [0, L.wall]], [sx, 0, 0]);
    // Oak along the sill and the head, and a post at every bay's edge.
    block(b, T.darkWood, [sx * hw - 0.09, -L.floor, z0], [sx * hw + 0.09, 0.12, z1], { tile: [1, 1] });
    block(b, T.darkWood, [sx * hw - 0.07, L.wall - 0.12, z0], [sx * hw + 0.07, L.wall + 0.02, z1], { tile: [1, 1] });
    for (let i = 0; i <= bays; i++) { const z = -span / 2 + i * bl; block(b, T.darkWood, [sx * hw - 0.06, 0.12, z - 0.07], [sx * hw + 0.06, L.wall - 0.12, z + 0.07], { tile: [1, 1], skip: [[0, 1, 0], [0, -1, 0]] }); }
  }
  // The floor's soffit, planks under it, and its edge between the sills.
  b.quad(T.plank, [-hw, -L.floor, z0], [hw, -L.floor, z0], [hw, -L.floor, z1], [-hw, -L.floor, z1], [[0, 0], [L.width / 1.2, 0], [L.width / 1.2, (z1 - z0) / 1.2], [0, (z1 - z0) / 1.2]], [0, -1, 0]);
  // The roof: a gable along the span, its slopes over the sides, plank under the eaves.
  const ye = L.wall - L.eave * (L.rise / hw), xe = hw + L.eave, ridge = L.wall + L.rise, slope = Math.hypot(xe, ridge - ye);
  for (const sx of [-1, 1]) {
    const P = [[sx * xe, ye, z0], [sx * xe, ye, z1], [0, ridge, z1], [0, ridge, z0]], nrm = norm([sx * (ridge - ye), xe, 0]);
    b.quad(STAND_IN.roof, P[0], P[1], P[2], P[3], [[0, 0], [z1 - z0, 0], [z1 - z0, slope], [0, slope]], nrm);
    b.quad(T.plank, P[0], P[1], P[2], P[3], [[0, 0], [(z1 - z0) / 1.2, 0], [(z1 - z0) / 1.2, slope / 1.2], [0, slope / 1.2]], nrm.map((c) => -c));
  }
  block(b, T.darkWood, [-0.1, ridge - 0.1, z0], [0.1, ridge + 0.08, z1], { tile: [1, 1], skip: [[0, -1, 0]] });
  // Oak braces under each end: from the wall below up and out to the sill.
  const [down, outward] = L.brace;
  for (const sz of [-1, 1]) for (const sx of [-1, 1]) {
    const x = sx * (hw - 0.15), zw = sz * (span / 2), zf = sz * (span / 2 - outward);
    beam(b, T.darkWood, [x, -L.floor - down, zw + sz * 0.05], [x, -L.floor - 0.02, zf], 0.16);
  }
  return meshOf(b, 'skybridge');
}

/** The desert's covered bridge: bridgeShape's sides, the rest in the wall's stone. @param {{ span: number, look: number }} o */
function sabatShape({ span, look }) {
  const L = BRIDGE_LAW, b = new MeshBench(PROP_ART_ARCHIVE), hw = L.width / 2, z0 = -span / 2 - L.sink, z1 = span / 2 + L.sink;
  const bays = Math.max(1, Math.round(span / L.bay)), bl = span / bays, [v0, v1] = L.band, rhythm = windowRhythm(bays, look >> 1);
  const uv = (p, nn) => (Math.abs(nn[1]) > 0.5 ? [p[0], p[2]] : [p[0] + p[2], p[1]]), wall = { uv };
  for (const sx of [-1, 1]) {
    for (let i = 0; i < bays; i++) {
      const za = -span / 2 + i * bl, zb = za + bl, glazed = look & 1 ? true : rhythm[i], [p, q] = sx < 0 ? [za, zb] : [zb, za];
      b.quad(glazed ? STAND_IN.window : STAND_IN.bay, [sx * hw, 0, p], [sx * hw, 0, q], [sx * hw, L.wall, q], [sx * hw, L.wall, p], [[0, v0], [1, v0], [1, v1], [0, v1]], [sx, 0, 0]);
    }
    for (const [za, zb] of [[z0, -span / 2], [span / 2, z1]]) b.quad(STAND_IN.wall, [sx * hw, 0, za], [sx * hw, 0, zb], [sx * hw, L.wall, zb], [sx * hw, L.wall, za], [[0, 0], [zb - za, 0], [zb - za, L.wall], [0, L.wall]], [sx, 0, 0]);
    // The floor's edge, a course of stone along the sill, and the parapet over the roof.
    block(b, STAND_IN.wall, [sx * hw - (sx < 0 ? 0.06 : 0), -L.floor, z0], [sx * hw + (sx > 0 ? 0.06 : 0), 0.1, z1], { ...wall, skip: [[-sx, 0, 0]] });
    block(b, STAND_IN.wall, [sx < 0 ? -hw : hw - 0.2, L.wall, z0], [sx < 0 ? -hw + 0.2 : hw, L.wall + 0.55, z1], wall);
    block(b, STAND_IN.wall, [sx < 0 ? -hw - 0.05 : hw - 0.25, L.wall + 0.55, z0], [sx < 0 ? -hw + 0.25 : hw + 0.05, L.wall + 0.63, z1], wall);
  }
  b.quad(STAND_IN.wall, [-hw, -L.floor, z0], [hw, -L.floor, z0], [hw, -L.floor, z1], [-hw, -L.floor, z1], [[0, 0], [L.width, 0], [L.width, z1 - z0], [0, z1 - z0]], [0, -1, 0]);
  const tw = (L.width - 0.4) / PROP_TILE[T.plaster], tl = (z1 - z0) / PROP_TILE[T.plaster];
  b.quad(T.plaster, [-hw + 0.2, L.wall, z0], [hw - 0.2, L.wall, z0], [hw - 0.2, L.wall, z1], [-hw + 0.2, L.wall, z1], [[0, 0], [tw, 0], [tw, tl], [0, tl]], [0, 1, 0]);
  return meshOf(b, 'skybridge');
}

/** The bridge dressed in the houses' pictures. @param {{ span: number, look?: number, style?: string }} o @param {{ wall: any, roof: any }} pics */
export function bridgeMesh(o, pics) {
  return dressTownhouse(bridgeShape(o), pics);
}
