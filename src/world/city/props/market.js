// @ts-check
// GRAND CITIES, Part 7: the market's pieces (docs/archive/superpowers/specs/2026-12-06-grand-cities-design.md, "Markets"): a
// stall under a striped awning with its goods heaped on the table (four variants: canvas and goods), a stack of
// crates, barrels, sacks of grain and a handcart. Each stands on the ground at its origin, its front (the buyer's side,
// the cart's shafts) toward -z. Bigger than the Merchant's Counter stall (counterStallArt.js), so the two never pass
// for one another. Pure: a variant number gives the same mesh on every client.
import { MeshBench } from '../../galleonMesh.js';
import { meshOf, block } from '../../decorMeshKit.js';
import { PROP_ART_ARCHIVE, PROP_TEX as T, CANVASES, GOODS, PROP_TILE } from '../propArt.js';
import { cuboid, crate, barrel, sack, post, canvas, lathe } from './propKit.js';

/** @typedef {import('../../galleonMesh.js').MeshBench} Bench */
const wood = (rec) => ({ tile: [PROP_TILE[rec], PROP_TILE[rec]] });

/** A heap of goods on a table: a low mound from (x0, z0) to (x1, z1) at `y`, its sides and top the goods' picture. @param {Bench} b */
function goodsHeap(b, rec, x0, z0, x1, z1, y, h = 0.14, inset = 0.1) {
  const lo = [[x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1]], hi = [[x0 + inset, y + h, z0 + inset], [x1 - inset, y + h, z0 + inset], [x1 - inset, y + h, z1 - inset], [x0 + inset, y + h, z1 - inset]];
  const uv = (p) => [p[0] / 0.9, p[2] / 0.9];
  b.poly(rec, hi, hi.map(uv), [0, 1, 0]);
  for (let k = 0; k < 4; k++) {
    const k1 = (k + 1) % 4, pts = [lo[k], lo[k1], hi[k1], hi[k]], mx = (lo[k][0] + lo[k1][0]) / 2 - (x0 + x1) / 2, mz = (lo[k][2] + lo[k1][2]) / 2 - (z0 + z1) / 2;
    b.poly(rec, pts, pts.map(uv), [Math.sign(mx) * (Math.abs(mx) > 1e-6 ? 1 : 0), 0.6, Math.sign(mz) * (Math.abs(mz) > 1e-6 ? 1 : 0)]);
  }
}

/**
 * A market stall, 3 m wide: a plank table skirted in the awning's canvas, its goods heaped on top, four posts, the
 * awning sloping to the front with a scalloped valance, and the stock of its trade at one end.
 * @param {number} variant 0..3: the canvas and the goods
 */
export function marketStall(variant = 0) {
  const b = new MeshBench(PROP_ART_ARCHIVE), cloth = CANVASES[variant % CANVASES.length], goods = GOODS[variant % GOODS.length];
  const X = 1.5, FZ = -0.55, BZ = 0.3, TOP = 0.9;
  block(b, T.plank, [-X, TOP - 0.06, FZ], [X, TOP, BZ], wood(T.plank));
  // The skirt: the canvas round the front and sides of the table, from the top to a hand above the ground.
  const skirt = (a, c, n) => b.quad(cloth, [a[0], 0.12, a[1]], [c[0], 0.12, c[1]], [c[0], TOP - 0.06, c[1]], [a[0], TOP - 0.06, a[1]],
    [[0, 0], [Math.hypot(c[0] - a[0], c[1] - a[1]) / 1.6, 0], [Math.hypot(c[0] - a[0], c[1] - a[1]) / 1.6, 0.48], [0, 0.48]], n);
  skirt([-X, FZ - 0.01], [X, FZ - 0.01], [0, 0, -1]);
  skirt([-X - 0.01, BZ], [-X - 0.01, FZ], [-1, 0, 0]);
  skirt([X + 0.01, FZ], [X + 0.01, BZ], [1, 0, 0]);
  block(b, T.darkWood, [-X, 0, BZ - 0.04], [X, TOP - 0.06, BZ], { ...wood(T.darkWood), skip: [[0, 0, -1]] });
  goodsHeap(b, goods, -X + 0.08, FZ + 0.04, X - 0.08, BZ - 0.1, TOP);
  // Posts and the awning: high at the back, low at the front, reaching past the table toward the buyers.
  const PX = X + 0.05, PFZ = FZ - 0.25, PBZ = BZ + 0.25, FY = 2.15, BY = 2.6;
  for (const x of [-PX, PX]) { post(b, T.darkWood, [x, 0, PFZ], [x, FY, PFZ]); post(b, T.darkWood, [x, 0, PBZ], [x, BY, PBZ]); }
  post(b, T.darkWood, [-PX, BY - 0.05, PBZ], [PX, BY - 0.05, PBZ], 0.04);
  const ext = 0.45, s = (BY - FY) / (PBZ - PFZ), AFZ = PFZ - ext, AFY = FY - ext * s;
  canvas(b, cloth, [[-PX - 0.15, AFY, AFZ], [PX + 0.15, AFY, AFZ], [PX + 0.15, BY + 0.06, PBZ + 0.1], [-PX - 0.15, BY + 0.06, PBZ + 0.1]], 0.26, 0.2);
  // The trade's stock at the left end.
  if (goods === T.produce) { crate(b, [-X - 0.45, 0, -0.1], 0.55, 0.2); crate(b, [-X - 0.45, 0.55, -0.1], 0.45, -0.25); }
  else if (goods === T.cloth) { barrel(b, [-X - 0.42, 0, 0]); }
  else if (goods === T.bread) { sack(b, [-X - 0.4, 0, -0.25]); sack(b, [-X - 0.45, 0, 0.25], 0.9); }
  else { barrel(b, [-X - 0.42, 0, -0.1], 0.75, 0.28); crate(b, [-X - 0.45, 0, 0.55], 0.45, 0.4); }
  return meshOf(b, `marketStall${variant}`);
}

/** A stack of crates: two on the ground, one across them, a small one beside. */
export function crateStack() {
  const b = new MeshBench(PROP_ART_ARCHIVE);
  crate(b, [-0.32, 0, 0], 0.62, 0.06); crate(b, [0.34, 0, 0.04], 0.6, -0.1);
  crate(b, [0, 0.61, 0.02], 0.58, 0.42); crate(b, [0.2, 0, -0.62], 0.44, 0.3);
  return meshOf(b, 'crateStack');
}

/** Barrels: three standing together and one on its side in front. */
export function barrelGroup() {
  const b = new MeshBench(PROP_ART_ARCHIVE);
  barrel(b, [-0.33, 0, 0.1]); barrel(b, [0.33, 0, 0.1]); barrel(b, [0, 0, 0.66], 0.82, 0.28);
  barrel(b, [-0.42, 0.29, -0.6], 0.8, 0.29, [1, 0, 0]);
  return meshOf(b, 'barrelGroup');
}

/** Sacks of grain: three standing and one laid over them. */
export function sackPile() {
  const b = new MeshBench(PROP_ART_ARCHIVE);
  sack(b, [-0.3, 0, 0]); sack(b, [0.28, 0, 0.05], 0.95); sack(b, [0, 0, 0.46], 0.9);
  sack(b, [0, 0.52, 0.18], 0.9, true);
  return meshOf(b, 'sackPile');
}

/** A handcart: a plank bed between two board wheels, its shafts down on the ground in front, a load of sacks and a crate. */
export function handcart() {
  const b = new MeshBench(PROP_ART_ARCHIVE), W = 0.48, Z0 = -0.6, Z1 = 0.8, Y = 0.55;
  cuboid(b, T.plank, [0, Y, (Z0 + Z1) / 2], [W, 0.04, (Z1 - Z0) / 2], 0, { skipBottom: false });
  for (const x of [-W, W]) cuboid(b, T.plank, [x, Y + 0.08, (Z0 + Z1) / 2], [0.025, 0.14, (Z1 - Z0) / 2]);
  cuboid(b, T.plank, [0, Y + 0.08, Z1], [W, 0.14, 0.025]);
  // Board wheels with iron tyres (the lid's picture), on an axle under the bed's middle.
  for (const s of [-1, 1]) lathe(b, T.darkWood, [s * (W + 0.04), 0.45, 0.15], [s, 0, 0], 0.08, [[0, 0.45], [1, 0.45]], 14, { capRec: T.lid, caps: [true, true] });
  post(b, T.iron, [-W - 0.04, 0.45, 0.15], [W + 0.04, 0.45, 0.15], 0.035);
  // Shafts: from under the bed's front corners down to the ground ahead.
  for (const x of [-0.36, 0.36]) post(b, T.darkWood, [x, Y, Z0 + 0.2], [x * 0.85, 0.06, Z0 - 1.25], 0.045);
  post(b, T.darkWood, [-0.32, 0.25, Z0 - 0.75], [0.32, 0.25, Z0 - 0.75], 0.03);
  sack(b, [-0.18, Y + 0.04, 0.35], 0.8); sack(b, [0.2, Y + 0.04, 0.4], 0.75); crate(b, [0.05, Y + 0.04, -0.25], 0.45, 0.3);
  return meshOf(b, 'handcart');
}
