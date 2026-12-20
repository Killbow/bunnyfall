// @ts-check
// GRAND CITIES, Part 7: the pieces by doors and along streets (docs/archive/superpowers/specs/2026-12-06-grand-cities-design.md,
// "By doors", "Edges"): a trade's sign hung from an iron bracket, a bench, a tub and a box of flowers, a shop's
// awning, a lantern on a post, a lantern on a wall bracket, and the rune lantern: a crystal held in iron claws that
// lights a street with cold blue light (the lived-in city's magic, chosen by the owner). Ground pieces stand at their
// origin, front toward -z. Wall pieces hang from a wall whose face is the plane z = 0, standing out toward -z, their
// origin where they meet the wall (the placer sets its height). Pure.
import { MeshBench, prism } from '../../galleonMesh.js';
import { meshOf, block, sphere, bead } from '../../decorMeshKit.js';
import { PROP_ART_ARCHIVE, PROP_TEX as T, PROP_TILE, CANVASES, signRecord } from '../propArt.js';
import { cuboid, post, canvas, lathe, crystal } from './propKit.js';

/** @typedef {import('../../galleonMesh.js').MeshBench} Bench */
const tiled = (rec) => ({ tile: [PROP_TILE[rec], PROP_TILE[rec]] });

/**
 * A trade's sign (wall): an iron bracket a metre out from the wall with a strut beneath and a scroll at its end, and a
 * board on two short chains, its picture on both faces, read the right way from either side of the street.
 * @param {string} trade one of propArt.js SIGN_TRADES
 */
export function hangingSign(trade = 'tavern') {
  const b = new MeshBench(PROP_ART_ARCHIVE), rec = signRecord(trade);
  post(b, T.iron, [0, 0, 0], [0, 0, -1.12], 0.025, 4);
  post(b, T.iron, [0, -0.5, 0], [0, -0.02, -0.72], 0.02, 4);
  bead(b, T.iron, [0, 0, -1.14], [0, 0, -1], 0.05, 0.05, 6);
  for (const z of [-0.3, -0.98]) post(b, T.iron, [0, 0, z], [0, -0.14, z], 0.012, 4);
  const Z0 = -0.24, Z1 = -1.04, Y0 = -0.94, Y1 = -0.14, D = 0.025;
  b.quad(rec, [D, Y0, Z0], [D, Y0, Z1], [D, Y1, Z1], [D, Y1, Z0], [[0, 0], [1, 0], [1, 1], [0, 1]], [1, 0, 0]);
  b.quad(rec, [-D, Y0, Z1], [-D, Y0, Z0], [-D, Y1, Z0], [-D, Y1, Z1], [[0, 0], [1, 0], [1, 1], [0, 1]], [-1, 0, 0]);
  block(b, T.darkWood, [-D, Y0, Z1], [D, Y1, Z0], { ...tiled(T.darkWood), skip: [[1, 0, 0], [-1, 0, 0]] });
  return meshOf(b, `sign_${trade}`);
}

/** A bench: a plank seat and back on dark legs, 1.6 m long. */
export function bench() {
  const b = new MeshBench(PROP_ART_ARCHIVE), L = 0.8;
  block(b, T.plank, [-L, 0.42, -0.2], [L, 0.47, 0.2], tiled(T.plank));
  for (const x of [-L + 0.1, L - 0.14]) {
    block(b, T.darkWood, [x, 0, -0.17], [x + 0.06, 0.42, -0.11], tiled(T.darkWood));
    block(b, T.darkWood, [x, 0, 0.12], [x + 0.06, 0.95, 0.18], tiled(T.darkWood));
  }
  block(b, T.plank, [-L, 0.6, 0.18], [L, 0.9, 0.22], tiled(T.plank));
  return meshOf(b, 'bench');
}

/** A half barrel of flowers standing on the street. */
export function flowerTub() {
  const b = new MeshBench(PROP_ART_ARCHIVE);
  lathe(b, T.staves, [0, 0, 0], [0, 1, 0], 0.48, [[0, 0.36], [1, 0.42]], 10, { caps: [false, false], v: [0.62, 1] });
  sphere(b, T.flowers, [0, 0.44, 0], 1, { rings: 4, sides: 10, scale: [0.4, 0.24, 0.4] });
  return meshOf(b, 'flowerTub');
}

/** A box of flowers under a window (wall): its foot at the origin, on two iron brackets. */
export function windowBox() {
  const b = new MeshBench(PROP_ART_ARCHIVE);
  cuboid(b, T.plank, [0, 0, -0.14], [0.55, 0.11, 0.13], 0, { skipBottom: false });
  sphere(b, T.flowers, [0, 0.2, -0.14], 1, { rings: 4, sides: 10, scale: [0.55, 0.13, 0.15] });
  for (const x of [-0.38, 0.38]) post(b, T.iron, [x, -0.2, 0], [x, 0, -0.24], 0.015, 4);
  return meshOf(b, 'windowBox');
}

/** A shop's awning (wall): a striped canvas from the wall out 1.2 m and down, a valance, two iron arms. @param {number} variant */
export function shopAwning(variant = 0) {
  const b = new MeshBench(PROP_ART_ARCHIVE), cloth = CANVASES[variant % CANVASES.length], X = 1.2;
  canvas(b, cloth, [[-X, -0.5, -1.2], [X, -0.5, -1.2], [X, 0, 0], [-X, 0, 0]], 0.24, 0.2);
  for (const x of [-X + 0.05, X - 0.05]) post(b, T.iron, [x, -0.95, 0], [x, -0.5, -1.18], 0.018, 4);
  post(b, T.iron, [-X, 0.02, -0.02], [X, 0.02, -0.02], 0.02, 4);
  return meshOf(b, `shopAwning${variant}`);
}

/** A lantern's cage at `c` (its foot): four lit panes, iron corners, a pyramid cap and a ring, in lampIron (propArt.js):
 *  a frame a few centimetres from the flame would throw shadows metres wide. @param {Bench} b */
function lanternCage(b, c, w = 0.3, h = 0.42) {
  const [x, y, z] = c, r = w / 2;
  const pane = (a, d, n) => b.quad(T.glass, [a[0], y, a[1]], [d[0], y, d[1]], [d[0], y + h, d[1]], [a[0], y + h, a[1]], [[0, 0], [1, 0], [1, 1], [0, 1]], n);
  pane([x - r, z - r], [x + r, z - r], [0, 0, -1]); pane([x + r, z + r], [x - r, z + r], [0, 0, 1]);
  pane([x - r, z + r], [x - r, z - r], [-1, 0, 0]); pane([x + r, z - r], [x + r, z + r], [1, 0, 0]);
  cuboid(b, T.lampIron, [x, y - 0.04, z], [r + 0.03, 0.02, r + 0.03], 0, { skipBottom: false });
  prism(b, T.lampIron, [x, y + h, z], [x, y + h + 0.2, z], (r + 0.06) * Math.SQRT2, 0.02, 4, { twist: Math.PI / 4, caps: [true, false] });
  bead(b, T.lampIron, [x, y + h + 0.26, z], [0, 1, 0], 0.05, 0.05, 6);
}

/** A street lantern: an iron post on a stepped foot, the lantern on top. */
export function lanternPost() {
  const b = new MeshBench(PROP_ART_ARCHIVE);
  lathe(b, T.iron, [0, 0, 0], [0, 1, 0], 0.5, [[0, 0.17], [0.3, 0.15], [0.4, 0.09], [1, 0.06]], 8, { caps: [false, true] });
  // The post's top, from its collar up under the cage, is the head's (lampIron): a quarter metre under the flame.
  post(b, T.iron, [0, 0.5, 0], [0, 2.6, 0], 0.05, 8);
  post(b, T.lampIron, [0, 2.6, 0], [0, 3.0, 0], 0.05, 8);
  bead(b, T.lampIron, [0, 2.6, 0], [0, 1, 0], 0.08, 0.06, 8);
  lanternCage(b, [0, 3.04, 0]);
  return meshOf(b, 'lanternPost');
}

/**
 * The rune lantern: the street lantern's post, its top opening into three iron claws that hold a floating crystal of
 * cold blue light, cut with runes. Lit at night through the street lights' lane, a blue flame for the lit city's warm ones.
 */
export function runeLantern() {
  const b = new MeshBench(PROP_ART_ARCHIVE);
  lathe(b, T.iron, [0, 0, 0], [0, 1, 0], 0.5, [[0, 0.17], [0.3, 0.15], [0.4, 0.09], [1, 0.06]], 8, { caps: [false, true] });
  post(b, T.iron, [0, 0.5, 0], [0, 2.9, 0], 0.05, 8);
  lathe(b, T.lampIron, [0, 2.9, 0], [0, 1, 0], 0.12, [[0, 0.06], [1, 0.14]], 8, { caps: [false, true] });
  for (let k = 0; k < 3; k++) {
    const a = (k / 3) * Math.PI * 2, out = (r) => [Math.cos(a) * r, 0, Math.sin(a) * r];
    const p0 = [out(0.12)[0], 3.02, out(0.12)[2]], p1 = [out(0.34)[0], 3.42, out(0.34)[2]], p2 = [out(0.2)[0], 3.95, out(0.2)[2]];
    post(b, T.lampIron, p0, p1, 0.026, 4); post(b, T.lampIron, p1, p2, 0.02, 4);
    bead(b, T.lampIron, p2, [0, 1, 0], 0.035, 0.05, 4);
  }
  // The crystal floats free of the claws, big enough to read from down the street; two shards ride beside it.
  crystal(b, T.rune, [0, 3.5, 0], 0.2, 0.74);
  crystal(b, T.rune, [0.3, 3.72, 0.08], 0.05, 0.16, 0.3);
  crystal(b, T.rune, [-0.22, 3.28, -0.24], 0.04, 0.13, 0.9);
  return meshOf(b, 'runeLantern');
}

/** A lantern on a wall bracket (wall): an iron arm with a scroll beneath, the cage hanging from its end; all of it the
 *  head's iron (lampIron), the bracket a hand's width over the flame. */
export function wallLantern() {
  const b = new MeshBench(PROP_ART_ARCHIVE);
  post(b, T.lampIron, [0, 0, 0], [0, 0, -0.5], 0.02, 4);
  post(b, T.lampIron, [0, -0.3, 0], [0, -0.01, -0.32], 0.016, 4);
  post(b, T.lampIron, [0, 0, -0.46], [0, -0.1, -0.46], 0.012, 4);
  lanternCage(b, [0, -0.48, -0.46], 0.22, 0.3);
  return meshOf(b, 'wallLantern');
}
