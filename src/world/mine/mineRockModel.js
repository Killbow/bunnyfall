// @ts-check
// BUNNYFALL (2026-12-03, deep caverns): A ROCK WALL - a fall of rock across a cavern tunnel (cavernLayout.js `rocks`),
// broken with melee (net/mine/mineRocks.js). The plug is a lumpy ellipsoid on the passage's middle (the tunnel's floor
// point lifted half its radius, as cavernField.js digs it): MINE_ROCK_SPAN times the tunnel's radius across, so it beds
// into the walls, and MINE_ROCK_DEPTH_M deep along the tunnel. Lumps only push outward. Its texture shows the cracks
// of its stage (worn past a third, past two thirds); a broken rock leaves a low heap of rubble that nothing collides with.
import { createMeshKit } from '../eliteGates/meshKit.js';
import { gateHash } from '../../net/gateLaw.js';
import { MINE_ART_ARCHIVE } from './mineArt.js';

// After the drill's 300-302 and the lamp and wall markers' 303-304 (mineDrillModel.js).
export const MINE_ROCK_CRACK_RECORDS = Object.freeze([305, 306, 307]);
export const MINE_ROCK_SPAN = 1.15;
export const MINE_ROCK_DEPTH_M = 1.6;
const RUBBLE_H_M = 0.6;
const RINGS = 7, SIDES = 14, LUMP = 0.16;
const SIDE = 32;

const unit = (/** @type {number[]} */ ...k) => gateHash(0x70c4, ...k) / 4294967296;

/** The passage's middle at the rock: its floor point lifted half the tunnel's radius. @param {{ at: number[], r: number }} rock */
export const mineRockCentre = (rock) => [rock.at[0], rock.at[1] + rock.r * 0.5, rock.at[2]];

/** Two units across the tunnel at the rock: level sideways, and the one square to it and the tunnel. @param {number[]} d */
function across(d) {
  const sl = Math.hypot(d[2], d[0]) || 1, e1 = [d[2] / sl, 0, -d[0] / sl];
  const e2 = [d[1] * e1[2] - d[2] * e1[1], d[2] * e1[0] - d[0] * e1[2], d[0] * e1[1] - d[1] * e1[0]];
  const l2 = Math.hypot(...e2) || 1;
  return [e1, e2.map((v) => v / l2)];
}

/**
 * A lumpy ellipsoid: `ra` across, `rd` along `d`, about `c`; with `floor`, nothing below it (a heap).
 * @param {any} kit @param {number} rec @param {number[]} c @param {number[]} d @param {number} ra @param {number} rd @param {number} seed
 */
function lump(kit, rec, c, d, ra, rd, seed) {
  const [e1, e2] = across(d);
  /** @type {number[][][]} */
  const rows = [];
  for (let i = 0; i <= RINGS; i++) {
    const u = -1 + (2 * i) / RINGS, w = Math.sqrt(Math.max(0, 1 - u * u)), row = [];
    for (let j = 0; j < SIDES; j++) {
      const a = (j / SIDES) * Math.PI * 2, k = 1 + LUMP * unit(seed, i, j);
      const ca = Math.cos(a) * ra * w * k, sa = Math.sin(a) * ra * w * k, along = u * rd * (1 + 0.5 * LUMP * unit(seed, i, j, 1));
      row.push([0, 1, 2].map((q) => c[q] + e1[q] * ca + e2[q] * sa + d[q] * along));
    }
    rows.push(row);
  }
  for (let i = 0; i < RINGS; i++) for (let j = 0; j < SIDES; j++) {
    const a = rows[i][j], b = rows[i][(j + 1) % SIDES], p = rows[i + 1][(j + 1) % SIDES], q = rows[i + 1][j];
    if (i > 0) kit.tri(rec, a, b, p, c, false, [j / 4, i / 4], [(j + 1) / 4, i / 4], [(j + 1) / 4, (i + 1) / 4]);
    if (i < RINGS - 1) kit.tri(rec, a, p, q, c, false, [j / 4, i / 4], [(j + 1) / 4, (i + 1) / 4], [j / 4, (i + 1) / 4]);
  }
}

/**
 * @param {{ i: number, at: number[], dir: number[], r: number }} rock
 * @param {0|1|2} stage
 * @param {number} seed
 */
export function mineRockModel(rock, stage, seed) {
  const kit = createMeshKit();
  lump(kit, MINE_ROCK_CRACK_RECORDS[stage], mineRockCentre(rock), rock.dir, rock.r * MINE_ROCK_SPAN, MINE_ROCK_DEPTH_M / 2, seed);
  return kit.pack(MINE_ART_ARCHIVE);
}

/** @param {{ i: number, at: number[], dir: number[], r: number }} rock @param {number} seed */
export function mineRubbleModel(rock, seed) {
  const kit = createMeshKit();
  // A squashed lump, level, its top RUBBLE_H_M over the floor; lumps can lift it a little more.
  const d = [rock.dir[0], 0, rock.dir[2]], l = Math.hypot(d[0], d[2]) || 1;
  const flat = [d[0] / l, 0, d[2] / l];
  const c = [rock.at[0], rock.at[1] - 0.2, rock.at[2]];
  const kit2 = createMeshKit();
  lump(kit2, MINE_ROCK_CRACK_RECORDS[2], [0, 0, 0], flat, rock.r * 0.9, MINE_ROCK_DEPTH_M * 0.6, seed);
  const m = kit2.pack(MINE_ART_ARCHIVE), p = m.positions, top = RUBBLE_H_M + 0.2;
  let hi = 0;
  for (let i = 1; i < p.length; i += 3) hi = Math.max(hi, p[i]);
  for (let i = 0; i < p.length; i += 3) {
    const y = p[i + 1] < 0 ? 0 : (p[i + 1] / hi) * top;
    p[i] += c[0]; p[i + 1] = c[1] + y; p[i + 2] += c[2];
  }
  kit.mesh(MINE_ROCK_CRACK_RECORDS[2], m);
  return kit.pack(MINE_ART_ARCHIVE);
}

/** The three stages' pictures: rough grey stone, its cracks darker and longer each stage. */
export function mineRockPictures() {
  return [0, 1, 2].map((stage) => {
    const colors = new Uint8Array(SIDE * SIDE * 4);
    for (let y = 0; y < SIDE; y++) for (let x = 0; x < SIDE; x++) {
      const g = 92 + Math.floor(unit(7, x >> 1, y >> 1) * 26) + Math.floor(unit(8, x, y) * 10), i = (y * SIDE + x) * 4;
      colors[i] = g; colors[i + 1] = g - 4; colors[i + 2] = g - 10; colors[i + 3] = 255;
    }
    // Cracks: random walks from the middle, more and longer each stage.
    for (let n = 0; n < [0, 4, 7][stage]; n++) {
      let x = SIDE / 2 + (unit(9, stage, n) - 0.5) * 8, y = SIDE / 2 + (unit(10, stage, n) - 0.5) * 8, a = unit(11, stage, n) * Math.PI * 2;
      for (let s = 0; s < 10 + stage * 12; s++) {
        a += (unit(12, stage, n, s) - 0.5) * 1.2;
        x = (x + Math.cos(a) + SIDE) % SIDE; y = (y + Math.sin(a) + SIDE) % SIDE;
        const i = (Math.floor(y) * SIDE + Math.floor(x)) * 4;
        colors[i] = 34; colors[i + 1] = 30; colors[i + 2] = 28;
      }
    }
    return { width: SIDE, height: SIDE, colors };
  });
}
