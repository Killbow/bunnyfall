// @ts-check
// BUNNYFALL (2026-12-03, deep caverns): a ROPE SHORTCUT's model (systems/mine/mineRopes.js): a coil lying on the floor
// and the line hanging up out of it, in the rope's own colour. Local space: the floor spot at the origin.
import { createMeshKit } from '../eliteGates/meshKit.js';
import { MINE_ART_ARCHIVE } from './mineArt.js';

// After the rock walls' 305-307 (mineRockModel.js).
export const MINE_ROPE_RECORD = 308;
const LINE_UP_M = 3.2, LINE_W = 0.045, COIL_R = 0.32, COIL_IN = 0.16, COIL_H = 0.14, SIDES = 10;

export function mineRopeModel() {
  const kit = createMeshKit();
  const ring = (/** @type {number} */ r) => Array.from({ length: SIDES }, (_, k) => [Math.cos((k / SIDES) * Math.PI * 2) * r, Math.sin((k / SIDES) * Math.PI * 2) * r]);
  // The coil: a short ring, walls in and out and a top, no floor under it.
  const outer = ring(COIL_R), inner = ring(COIL_IN);
  for (let k = 0; k < SIDES; k++) {
    const a = outer[k], b = outer[(k + 1) % SIDES], c = inner[k], d = inner[(k + 1) % SIDES];
    kit.quad(MINE_ROPE_RECORD, [a[0], 0, a[1]], [b[0], 0, b[1]], [b[0], COIL_H, b[1]], [a[0], COIL_H, a[1]], [0, COIL_H / 2, 0], false);
    kit.quad(MINE_ROPE_RECORD, [c[0], 0, c[1]], [d[0], 0, d[1]], [d[0], COIL_H, d[1]], [c[0], COIL_H, c[1]], [(c[0] + d[0]) * 4, COIL_H / 2, (c[1] + d[1]) * 4], false);
    kit.quad(MINE_ROPE_RECORD, [a[0], COIL_H, a[1]], [b[0], COIL_H, b[1]], [d[0], COIL_H, d[1]], [c[0], COIL_H, c[1]], [0, 1, 0], true);
  }
  // The line, from the coil's middle up.
  kit.box(MINE_ROPE_RECORD, [-LINE_W, 0, -LINE_W], [LINE_W, LINE_UP_M, LINE_W]);
  return kit.pack(MINE_ART_ARCHIVE);
}

/** The line alone, 1 m from the origin up: a hall's rope up draws it stretched to the roof (systems/mine/mineRopes.js `up`). */
export function mineRopeLineModel() {
  const kit = createMeshKit();
  kit.box(MINE_ROPE_RECORD, [-LINE_W, 0, -LINE_W], [LINE_W, 1, LINE_W]);
  return kit.pack(MINE_ART_ARCHIVE);
}
export const MINE_ROPE_LINE_UP_M = LINE_UP_M;

export function mineRopePicture() {
  const side = 16, colors = new Uint8Array(side * side * 4);
  for (let y = 0; y < side; y++) for (let x = 0; x < side; x++) {
    const g = ((x + y * 2) % 6 < 3 ? 18 : 0) + ((x * 7 + y * 3) % 5) * 3, i = (y * side + x) * 4;
    colors[i] = 150 + g; colors[i + 1] = 118 + g; colors[i + 2] = 72 + g; colors[i + 3] = 255;
  }
  return { width: side, height: side, colors };
}
