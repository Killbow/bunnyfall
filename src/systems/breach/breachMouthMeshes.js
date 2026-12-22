// @ts-check
// BUNNYFALL (2026-12-22, The Breach): the hole the Great Cannon knocked in Cromwark's outer wall. A stretch of granite
// wall with a ragged hole, a dark passage behind it, cold rune crystals deep inside and blocks thrown out in front.
// Metres, y up, the foot of the hole's middle at the origin, the outer face toward +z. Pure and seeded, so every
// client builds the same wall; the host (breachMouth.js) uploads it once.
import { MeshBench, planarUv } from '../../world/galleonMesh.js';
import { meshOf, block } from '../../world/decorMeshKit.js';
import { PROP_ART_ARCHIVE, PROP_TEX as T } from '../../world/city/propArt.js';
import { cuboid, crystal } from '../../world/city/props/propKit.js';
import { mulberry32 } from '../../combat/bloodArt.js';

/** The wall's sizes: half its length, its height, half its depth, the hole's half width, how far it sinks below ground. */
export const MOUTH = Object.freeze({ halfLen: 16, height: 9, halfDepth: 1.5, holeHalf: 3.2, holeTop: 5.2, sink: 8, passage: 7.5 });
const COL = 0.8, STONE = [1.2, 1.2], FLOOR = 0.6, DOWN = [0, -1, 0];

/** The top of the wall over column `x`: whole away from the hole, knocked down in a notch above it. */
function topAt(/** @type {number} */ x, /** @type {() => number} */ r) {
  const a = Math.abs(x), notch = a < 7 ? 3.2 * (1 - a / 7) : 0, merlon = a > 8 && Math.round(a / COL) % 3 === 0 ? 1 : 0;
  return MOUTH.height - notch + merlon + (r() - 0.5) * (a < 7 ? 1.1 : 0.2);
}

/** The broken wall, its passage's walls and roof, and (unless `rubble` is false) the thrown blocks. The floor is its own
 *  mesh (breachFloor), so the host can lift it clear of a ground that rises behind the wall.
 *  @param {{ rubble?: boolean }} [o] */
export function breachWall({ rubble = true } = {}) {
  const b = new MeshBench(PROP_ART_ARCHIVE), r = mulberry32(0xb4ea), { halfLen, halfDepth: d, holeHalf, holeTop, sink, passage } = MOUTH;
  for (let x0 = -halfLen; x0 < halfLen - 1e-6; x0 += COL) {
    const x1 = x0 + COL, mid = (x0 + x1) / 2, top = topAt(mid, r), jut = (r() - 0.5) * 0.18;
    const z0 = -d, z1 = d + jut;
    if (Math.abs(mid) < holeHalf) {
      // Over the hole: a ragged arch of what is left.
      const low = holeTop + 1.1 * (Math.abs(mid) / holeHalf) ** 2 + (r() - 0.5) * 0.5;
      if (top > low + 0.3) block(b, T.granite, [x0, low, z0], [x1, top, z1], { tile: STONE });
    } else block(b, T.granite, [x0, -sink, z0], [x1, top, z1], { tile: STONE });
  }
  // The passage behind the hole: solid dark stone outside, and inside faces shaded as if no light reached them (their
  // normals point down), so the hole reads dark in full sun. Cold rune crystals stand at its end.
  const w = holeHalf, back = -d - passage, roof = holeTop - 0.2, X = w + 0.8;
  block(b, T.iron, [-X, -sink, back], [-w, holeTop, -d], { tile: STONE, skip: [[1, 0, 0]] });
  block(b, T.iron, [w, -sink, back], [X, holeTop, -d], { tile: STONE, skip: [[-1, 0, 0]] });
  block(b, T.iron, [-X, roof, back], [X, holeTop + 2.2, -d], { tile: STONE, skip: [[0, -1, 0]] });
  block(b, T.iron, [-X, -sink, back - 0.8], [X, holeTop + 2.2, back], { tile: STONE, skip: [[0, 0, 1]] });
  /** @type {Array<[number[], number[][]]>} */
  const inner = [
    [[1, 0, 0], [[-w, FLOOR, back], [-w, FLOOR, -d], [-w, roof, -d], [-w, roof, back]]],
    [[-1, 0, 0], [[w, FLOOR, -d], [w, FLOOR, back], [w, roof, back], [w, roof, -d]]],
    [[0, -1, 0], [[-w, roof, back], [-w, roof, -d], [w, roof, -d], [w, roof, back]]],
    [[0, 0, 1], [[-w, FLOOR, back], [w, FLOOR, back], [w, roof, back], [-w, roof, back]]],
  ];
  for (const [n, q] of inner) {
    const uv = q.map((p) => planarUv(p, n, STONE));
    b.tri(T.iron, q[0], q[1], q[2], uv[0], uv[1], uv[2], n, [DOWN, DOWN, DOWN]);
    b.tri(T.iron, q[0], q[2], q[3], uv[0], uv[2], uv[3], n, [DOWN, DOWN, DOWN]);
  }
  if (!rubble) return meshOf(b, 'breachWallSolid');
  // Blocks thrown out by the shots: a spill across the hole's foot and stones scattered in front.
  for (let i = 0; i < 26; i++) {
    const s = 0.35 + r() * 0.9, x = (r() - 0.5) * 2 * (w + 1.5), z = -d + 0.4 + r() * 4.5;
    cuboid(b, T.granite, [x, -0.3, z], [s * (0.8 + r() * 0.5), s * 0.55, s * (0.7 + r() * 0.5)], r() * Math.PI, { skipBottom: true });
  }
  for (let i = 0; i < 22; i++) {
    const s = 0.4 + r() * 1.1, a = (r() - 0.5) * 2.6, far = 3 + r() * 9;
    cuboid(b, T.granite, [Math.sin(a) * far * 1.4, -0.35, d + Math.cos(a) * far * 0.6 + 0.6], [s * 0.7, s * 0.5, s * 0.6], r() * Math.PI, { skipBottom: true });
  }
  return meshOf(b, 'breachWall');
}

/** The passage's floor, its top at FLOOR, with the cold rune crystals standing on it. Its faces are shaded like the
 *  passage's walls (normals down), so it stays dark in full sun. */
export function breachFloor() {
  const b = new MeshBench(PROP_ART_ARCHIVE), { halfDepth: d, holeHalf: w, sink, passage } = MOUTH, back = -d - passage;
  block(b, T.iron, [-w, -sink, back], [w, FLOOR, -d], { tile: STONE, skip: [[0, 1, 0]] });
  const q = [[-w, FLOOR, back], [w, FLOOR, back], [w, FLOOR, -d], [-w, FLOOR, -d]], n = [0, 1, 0], uv = q.map((p) => planarUv(p, n, STONE));
  b.tri(T.iron, q[0], q[1], q[2], uv[0], uv[1], uv[2], n, [DOWN, DOWN, DOWN]);
  b.tri(T.iron, q[0], q[2], q[3], uv[0], uv[2], uv[3], n, [DOWN, DOWN, DOWN]);
  for (const [x, z, h] of [[-1.5, back + 0.9, 2.4], [0.2, back + 0.6, 3.2], [1.7, back + 1.3, 1.8], [-0.5, back + 2.4, 1.1], [1.0, back + 2.8, 0.8]]) crystal(b, T.rune, [x, FLOOR + h / 2 - 0.1, z], h * 0.24, h);
  return meshOf(b, 'breachFloor');
}

/** How far the floor must rise over its place so its top clears the ground (heights above the wall's foot, sampled
 *  inside the passage) by `clear` metres; never below its place. @param {number[]} heights @param {number} [clear] */
export const breachFloorLift = (heights, clear = 0.08) => Math.max(0, ...heights.filter(Number.isFinite).map((h) => h + clear - FLOOR));

/** Points inside the passage, in the wall's own frame (x across, z out), where the host reads the ground. */
export const BREACH_FLOOR_SAMPLES = Object.freeze([-0.7, -0.35, 0, 0.35, 0.7].flatMap((u) => [0.1, 0.4, 0.7, 1].map((v) =>
  Object.freeze([u * MOUTH.holeHalf, -MOUTH.halfDepth - v * MOUTH.passage]))));
