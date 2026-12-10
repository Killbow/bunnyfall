// @ts-check
// JAMES'S NIGHT CHASE: the town's ground (a registered model the made block names, wearing the block's own ground tiles)
// and the timber the made town adds - the palisade and its gate, the rooftop gallery and its two ramps, the inn's
// stable and the market's crates - as one model with its own painted pictures, stood by
// systems/legend/jamesChaseHost.js the way Sifrit's court is (world/sifritArena/sifritArenaModel.js).
import { createMeshKit } from '../eliteGates/meshKit.js';
import { ARENA_GROUND_ARCHIVE, LAY } from '../arenaFloor.js';
import {
  JAMES_TOWN_SIDE, JAMES_EXIT_AT, JAMES_EXIT, GALLERY_Y, GALLERY, GALLERY_END, RAMP_WEST, RAMP_EAST, STABLE,
} from '../../systems/legend/jamesChaseLaw.js';

export const JAMES_GROUND_MODEL = 864120;
export const JAMES_TIMBER_ART = 38710;
export const TIMBER = Object.freeze({ planks: 0, logs: 1, thatch: 2, hay: 3, crate: 4 });
const SIDE = 64;

const hash = (/** @type {number} */ x, /** @type {number} */ y) => { let h = (x * 374761393 + y * 668265263) >>> 0; h = ((h ^ (h >>> 13)) * 1274126177) >>> 0; return (h ^ (h >>> 16)) / 4294967296; };
const clamp = (/** @type {number} */ v) => Math.max(0, Math.min(255, Math.round(v)));

/** The painted pictures, 64 px square: boards, logs, thatch, hay and a crate's side. */
export function jamesTimberPictures() {
  const make = (/** @type {(x: number, y: number) => number[]} */ px) => {
    const colors = new Uint8Array(SIDE * SIDE * 4);
    for (let y = 0; y < SIDE; y++) for (let x = 0; x < SIDE; x++) { const c = px(x, y), i = (y * SIDE + x) * 4; colors[i] = clamp(c[0]); colors[i + 1] = clamp(c[1]); colors[i + 2] = clamp(c[2]); colors[i + 3] = 255; }
    return { width: SIDE, height: SIDE, colors };
  };
  const grain = (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ k) => Math.sin(x * 0.35 + Math.sin(y * 0.9 + k) * 2.2) * 6 + (hash(x, y) - 0.5) * 10;
  const boards = (/** @type {number} */ n, /** @type {number[]} */ base) => (/** @type {number} */ x, /** @type {number} */ y) => {
    const row = Math.floor(y / (SIDE / n)), edge = y % (SIDE / n) < 1, v = (hash(row, 7) - 0.5) * 26 + grain(x + row * 13, y, row);
    if (edge) return base.map((b) => b * 0.45);
    const nail = (x % 32 === 3 || x % 32 === 4) && (y % (SIDE / n) === 3);
    return nail ? [40, 38, 36] : base.map((b) => b + v);
  };
  const logs = (/** @type {number} */ x, /** @type {number} */ y) => {
    const col = Math.floor(x / 8), u = (x % 8) / 8, round = Math.sin(u * Math.PI);
    const v = (hash(col, 3) - 0.5) * 24 + (hash(x >> 1, y) - 0.5) * 12, k = 0.55 + round * 0.55;
    return [92 * k + v, 66 * k + v, 44 * k + v];
  };
  const straw = (/** @type {number[]} */ base) => (/** @type {number} */ x, /** @type {number} */ y) => {
    const s = Math.sin(x * 1.7 + hash(x, 1) * 6 + y * 0.15) * 14 + (hash(x, y) - 0.5) * 30;
    return base.map((b) => b + s);
  };
  const crate = (/** @type {number} */ x, /** @type {number} */ y) => {
    const frame = x < 6 || x > 57 || y < 6 || y > 57 || Math.abs(x - y) < 4;
    const c = boards(4, [128, 94, 60])(x, y);
    return frame ? c.map((v) => v * 0.7) : c;
  };
  return {
    [TIMBER.planks]: make(boards(5, [112, 82, 54])),
    [TIMBER.logs]: make(logs),
    [TIMBER.thatch]: make(straw([118, 98, 58])),
    [TIMBER.hay]: make(straw([176, 150, 82])),
    [TIMBER.crate]: make(crate),
  };
}

/** A sloped slab from `foot` (y 0) to `top` (y `h`) along +z, `x0`..`x1` wide, with a thin side rail each side. */
function ramp(/** @type {any} */ kit, /** @type {{ x0: number, x1: number, zFoot: number, zTop: number }} */ r, /** @type {number} */ h) {
  const { x0, x1, zFoot: z0, zTop: z1 } = r, t = 0.2, len = Math.hypot(z1 - z0, h);
  kit.quad(TIMBER.planks, [x0, 0, z0], [x1, 0, z0], [x1, h, z1], [x0, h, z1], [0, 1, -0.5], true, [[0, 0], [(x1 - x0) / 2, 0], [(x1 - x0) / 2, len / 2], [0, len / 2]]);
  kit.quad(TIMBER.planks, [x0, -t, z0], [x1, -t, z0], [x1, h - t, z1], [x0, h - t, z1], [0, -1, 0.5], true);
  for (const [x, out] of [[x0, -1], [x1, 1]]) {
    kit.quad(TIMBER.planks, [x, -t, z0], [x, -t, z1], [x, h, z1], [x, 0, z0], [out, 0, 0], true, [[0, 0], [len / 2, 0], [len / 2, 0.2], [0, 0.2]]);
    // the rail: a thin board one metre over the slab, both faces
    const xi = x - out * 0.06;
    for (const side of [out, -out]) kit.quad(TIMBER.planks, [xi, 0.1, z0], [xi, h + 0.1, z1], [xi, h + 1.05, z1], [xi, 1.05, z0], [side, 0, 0], true, [[0, 0], [len / 2, 0], [len / 2, 0.5], [0, 0.5]]);
  }
}

/** A post: a square timber from `y0` to `y1`. */
const post = (/** @type {any} */ kit, /** @type {number} */ x, /** @type {number} */ z, /** @type {number} */ y0, /** @type {number} */ y1, w = 0.32) => kit.box(TIMBER.planks, [x - w / 2, y0, z - w / 2], [x + w / 2, y1, z + w / 2], { skip: ['bottom'] });

/** A rail board between two points at deck height `y`, both faces. */
function rail(/** @type {any} */ kit, /** @type {number[]} */ a, /** @type {number[]} */ b, /** @type {number} */ y) {
  kit.box(TIMBER.planks, [Math.min(a[0], b[0]) - 0.06, y + 0.15, Math.min(a[1], b[1]) - 0.06], [Math.max(a[0], b[0]) + 0.06, y + 1.05, Math.max(a[1], b[1]) + 0.06]);
}

/**
 * The timber, in dungeon coordinates. `tris` is every triangle unindexed for the collider, the collider-only walls at
 * the block's edge included; `drawn` is the model without them.
 */
export function buildJamesTimber() {
  const kit = createMeshKit();
  const W = JAMES_TOWN_SIDE, PAL_H = 4.6, PAL_IN = 0.3, PAL_T = 0.6;
  // The palisade, inside the block's edge, with the gate in the south side.
  const gx0 = JAMES_EXIT_AT[0] - JAMES_EXIT.w / 2, gx1 = JAMES_EXIT_AT[0] + JAMES_EXIT.w / 2;
  const wall = (/** @type {number[]} */ lo, /** @type {number[]} */ hi) => kit.box(TIMBER.logs, lo, hi, { skip: ['bottom'], uvScale: 0.25 });
  wall([PAL_IN, 0, PAL_IN], [gx0, PAL_H, PAL_IN + PAL_T]);
  wall([gx1, 0, PAL_IN], [W - PAL_IN, PAL_H, PAL_IN + PAL_T]);
  wall([PAL_IN, 0, W - PAL_IN - PAL_T], [W - PAL_IN, PAL_H, W - PAL_IN]);
  wall([PAL_IN, 0, PAL_IN], [PAL_IN + PAL_T, PAL_H, W - PAL_IN]);
  wall([W - PAL_IN - PAL_T, 0, PAL_IN], [W - PAL_IN, PAL_H, W - PAL_IN]);
  // The gate: two posts, a lintel and the shut leaves (pressed, it is the way out).
  post(kit, gx0, PAL_IN + PAL_T / 2, 0, PAL_H + 0.6, 0.5); post(kit, gx1, PAL_IN + PAL_T / 2, 0, PAL_H + 0.6, 0.5);
  kit.box(TIMBER.logs, [gx0 - 0.3, PAL_H, PAL_IN], [gx1 + 0.3, PAL_H + 0.6, PAL_IN + PAL_T]);
  kit.box(TIMBER.planks, [gx0 + 0.25, 0, PAL_IN + 0.15], [gx1 - 0.25, JAMES_EXIT.h, PAL_IN + 0.45]);

  // The gallery: deck, end platform, rails (open where the ramps meet it) and the posts that reach the street.
  const Y = GALLERY_Y, T = 0.25;
  kit.box(TIMBER.planks, [GALLERY.x0, Y - T, GALLERY.z0], [GALLERY_END.x0, Y, GALLERY.z1]);
  kit.box(TIMBER.planks, [GALLERY_END.x0, Y - T, GALLERY_END.z0], [GALLERY_END.x1, Y, GALLERY_END.z1]);
  rail(kit, [RAMP_WEST.x1, GALLERY.z0], [GALLERY_END.x0, GALLERY.z0], Y);
  rail(kit, [GALLERY.x0, GALLERY.z1], [GALLERY_END.x0, GALLERY.z1], Y);
  rail(kit, [GALLERY.x0, GALLERY.z0], [GALLERY.x0, GALLERY.z1], Y);
  rail(kit, [GALLERY_END.x0, GALLERY_END.z0], [GALLERY_END.x0, GALLERY.z0], Y);
  rail(kit, [GALLERY_END.x0, GALLERY.z1], [GALLERY_END.x0, GALLERY_END.z1], Y);
  rail(kit, [GALLERY_END.x0, GALLERY_END.z1], [GALLERY_END.x1, GALLERY_END.z1], Y);
  rail(kit, [GALLERY_END.x1, GALLERY_END.z0], [GALLERY_END.x1, GALLERY_END.z1], Y);
  rail(kit, [GALLERY_END.x0, GALLERY_END.z0], [RAMP_EAST.x0, GALLERY_END.z0], Y);
  for (const x of [52.6, 72, 77.5]) for (const z of [GALLERY.z0 + 0.2, GALLERY.z1 - 0.2]) post(kit, x, z, 0, Y - T);
  for (const [x, z] of [[97.4, 61.6], [99.6, 61.6]]) post(kit, x, z, 0, Y - T);
  ramp(kit, RAMP_WEST, Y);
  ramp(kit, RAMP_EAST, Y);

  // The stable: a lean-to of boards with a thatched roof, hay inside.
  const s = STABLE, roofT = 0.18;
  kit.box(TIMBER.planks, [s.x0, 0, s.z0], [s.x1, s.hBack, s.z0 + 0.2], { skip: ['bottom'] });
  kit.box(TIMBER.planks, [s.x0, 0, s.z0], [s.x0 + 0.2, s.hFront, s.z1 - 3.5], { skip: ['bottom'] });
  kit.box(TIMBER.planks, [s.x1 - 0.2, 0, s.z0], [s.x1, s.hFront, s.z1 - 3.5], { skip: ['bottom'] });
  for (const x of [s.x0 + 0.2, (s.x0 + s.x1) / 2, s.x1 - 0.2]) post(kit, x, s.z1, 0, s.hFront);
  const roofLen = Math.hypot(s.z1 - s.z0 + 0.6, s.hBack - s.hFront);
  kit.quad(TIMBER.thatch, [s.x0 - 0.3, s.hBack + roofT, s.z0 - 0.3], [s.x1 + 0.3, s.hBack + roofT, s.z0 - 0.3], [s.x1 + 0.3, s.hFront + roofT, s.z1 + 0.3], [s.x0 - 0.3, s.hFront + roofT, s.z1 + 0.3], [0, 1, 0], true, [[0, 0], [(s.x1 - s.x0) / 2, 0], [(s.x1 - s.x0) / 2, roofLen / 2], [0, roofLen / 2]]);
  kit.quad(TIMBER.thatch, [s.x0 - 0.3, s.hBack, s.z0 - 0.3], [s.x1 + 0.3, s.hBack, s.z0 - 0.3], [s.x1 + 0.3, s.hFront, s.z1 + 0.3], [s.x0 - 0.3, s.hFront, s.z1 + 0.3], [0, -1, 0], true);
  for (const [x, z, r] of [[s.x0 + 1.2, s.z0 + 1, 0], [s.x0 + 1.2, s.z0 + 2.2, 0], [s.x1 - 1.4, s.z0 + 1, 1], [s.x0 + 1.3, s.z0 + 1.6, 2]]) {
    const y0 = r === 2 ? 0.8 : 0;
    kit.box(TIMBER.hay, [x - 0.65, y0, z - 0.45], [x + 0.65, y0 + 0.8, z + 0.45], { skip: ['bottom'] });
  }

  // The market's crates, round the corner James is cut off in.
  for (const [x, z, k] of [[37.2, 25.6, 1.1], [37.4, 23.2, 1], [36.4, 27.4, 0.9], [33, 27.5, 1.1]]) {
    kit.box(TIMBER.crate, [x - k / 2, 0, z - k / 2], [x + k / 2, k, z + k / 2], { skip: ['bottom'], uvScale: 1 / k });
  }
  kit.box(TIMBER.crate, [36.75, 1.1, 25.15], [37.65, 2, 26.05], { skip: ['bottom'], uvScale: 1.1 });

  const drawn = kit.pack(JAMES_TIMBER_ART);
  // Collider only: the block's edge, high, so nobody leaves over the palisade.
  /** @type {number[]} */
  const edge = [];
  const quadTris = (/** @type {number[][]} */ q) => { edge.push(...q[0], ...q[1], ...q[2], ...q[0], ...q[2], ...q[3]); };
  for (const [a, b] of [[[0, 0], [W, 0]], [[W, 0], [W, W]], [[W, W], [0, W]], [[0, W], [0, 0]]]) quadTris([[a[0], -1, a[1]], [b[0], -1, b[1]], [b[0], 40, b[1]], [a[0], 40, a[1]]]);
  const tris = new Float32Array(drawn.positions.length + edge.length);
  tris.set(drawn.positions); tris.set(edge, drawn.positions.length);
  return { ...drawn, tris };
}

/**
 * The ground: the town block's 16 x 16 tiles (world/rmbLayout.js buildGroundTilemap, `tiles[y][x]`, y north), each
 * 6.4 m, wearing the climate's ground archive the way the Arena's floor does (world/arenaFloor.js arenaGroundModel).
 * @param {Array<Array<{ record: number, rotated: boolean, flipped: boolean }>>|null} tiles
 */
export function jamesGroundModel(tiles) {
  const T = JAMES_TOWN_SIDE / 16;
  /** @type {number[]} */ const pos = [], nor = [], uv = [];
  /** @type {Map<number, number[]>} */
  const byRecord = new Map();
  for (let ty = 0; ty < 16; ty++) for (let tx = 0; tx < 16; tx++) {
    const tile = tiles?.[ty]?.[tx] ?? { record: 2, rotated: false, flipped: false };
    const lay = (tile.rotated ? 1 : 0) + (tile.flipped ? 2 : 0);
    const base = pos.length / 3;
    for (const [s, t] of [[0, 0], [1, 0], [1, 1], [0, 1]]) {
      const [u, v] = LAY[lay](s, t);
      pos.push((tx + s) * T, 0, (ty + t) * T); nor.push(0, 1, 0); uv.push(u, v - 1);
    }
    if (!byRecord.has(tile.record)) byRecord.set(tile.record, []);
    byRecord.get(tile.record)?.push(base, base + 2, base + 1, base, base + 3, base + 2);
  }
  /** @type {number[]} */ const idx = [];
  /** @type {any[]} */ const subMeshes = [];
  for (const [record, list] of byRecord) { subMeshes.push({ textureArchive: ARENA_GROUND_ARCHIVE, textureRecord: record, startIndex: idx.length, primitiveCount: list.length / 3 }); idx.push(...list); }
  return { positions: Float32Array.from(pos), normals: Float32Array.from(nor), uvs: Float32Array.from(uv), indices: Uint32Array.from(idx), subMeshes, doors: [] };
}
