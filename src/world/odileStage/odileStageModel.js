// @ts-check
// ODILE'S STAGE: the empty tavern hall as one model with its own painted pictures - the floor, the plastered walls
// over a wainscot, the beams, the stage with its stair and curtain, the doors home - stood by
// systems/legend/odileStageHost.js the way James's timber is (world/jamesChase/jamesChaseModel.js). The tables, benches
// and counter are classic models in the made block (odileStageLocation.js).
import { createMeshKit } from '../eliteGates/meshKit.js';
import { ODILE_HALL, ODILE_STAGE, ODILE_STAIR, ODILE_EXIT_AT, ODILE_EXIT } from '../../systems/legend/odileStageLaw.js';

export const ODILE_HALL_ART = 38720;
export const HALL = Object.freeze({ floor: 0, plaster: 1, wainscot: 2, beam: 3, stage: 4, curtain: 5, door: 6 });
const SIDE = 64;

const hash = (/** @type {number} */ x, /** @type {number} */ y) => { let h = (x * 374761393 + y * 668265263) >>> 0; h = ((h ^ (h >>> 13)) * 1274126177) >>> 0; return (h ^ (h >>> 16)) / 4294967296; };
const clamp = (/** @type {number} */ v) => Math.max(0, Math.min(255, Math.round(v)));

/** The painted pictures, 64 px square. */
export function odileHallPictures() {
  const make = (/** @type {(x: number, y: number) => number[]} */ px) => {
    const colors = new Uint8Array(SIDE * SIDE * 4);
    for (let y = 0; y < SIDE; y++) for (let x = 0; x < SIDE; x++) { const c = px(x, y), i = (y * SIDE + x) * 4; colors[i] = clamp(c[0]); colors[i + 1] = clamp(c[1]); colors[i + 2] = clamp(c[2]); colors[i + 3] = 255; }
    return { width: SIDE, height: SIDE, colors };
  };
  const grain = (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ k) => Math.sin(x * 0.3 + Math.sin(y * 0.8 + k) * 2.4) * 7 + (hash(x, y) - 0.5) * 10;
  // Boards running along x, `n` to the picture, with a dark seam and a stagger of butt joints.
  const boards = (/** @type {number} */ n, /** @type {number[]} */ base) => (/** @type {number} */ x, /** @type {number} */ y) => {
    const w = SIDE / n, row = Math.floor(y / w), seam = y % w < 1, butt = (x + row * 23) % 64 < 1;
    if (seam || butt) return base.map((b) => b * 0.42);
    const v = (hash(row, 5) - 0.5) * 28 + grain(x + row * 17, y, row);
    return base.map((b) => b + v);
  };
  const plaster = (/** @type {number} */ x, /** @type {number} */ y) => {
    const v = (hash(x >> 1, y >> 1) - 0.5) * 14 + (hash(x >> 3, y >> 3) - 0.5) * 18;
    return [186 + v, 168 + v, 136 + v];
  };
  const beam = (/** @type {number} */ x, /** @type {number} */ y) => { const v = grain(y, x, 2) + (hash(x, y >> 2) - 0.5) * 16; return [70 + v, 48 + v, 30 + v]; };
  const curtain = (/** @type {number} */ x, /** @type {number} */ y) => {
    const fold = Math.sin((x / SIDE) * Math.PI * 8), v = fold * 26 + (hash(x, y) - 0.5) * 8;
    return [118 + v, 26 + v * 0.3, 34 + v * 0.3];
  };
  const door = (/** @type {number} */ x, /** @type {number} */ y) => {
    const strap = (y > 10 && y < 15) || (y > 49 && y < 54), stud = strap && x % 10 === 4;
    if (stud) return [140, 130, 110];
    if (strap) return [44, 40, 38];
    return boards(1, [104, 72, 44])(y, x).map((c, i) => c + (x % 16 < 1 ? -40 : 0) * (i < 3 ? 1 : 0));
  };
  return {
    [HALL.floor]: make(boards(6, [96, 66, 42])),
    [HALL.plaster]: make(plaster),
    [HALL.wainscot]: make(boards(4, [84, 56, 34])),
    [HALL.beam]: make(beam),
    [HALL.stage]: make(boards(5, [132, 96, 60])),
    [HALL.curtain]: make(curtain),
    [HALL.door]: make(door),
  };
}

/**
 * The hall, in dungeon coordinates. `tris` is what is walked on and run into: the stair is a smooth ramp there, not
 * its drawn steps, and the doorway is a wall.
 */
export function buildOdileHall() {
  const kit = createMeshKit(), wall = createMeshKit();
  const H = ODILE_HALL, S = ODILE_STAGE, R = ODILE_STAIR;
  const W = H.x1 - H.x0, D = H.z1 - H.z0, WAIN = 1.2;
  const both = (/** @type {(k: any) => void} */ f) => { f(kit); f(wall); };
  // Floor and ceiling.
  both((k) => k.quad(HALL.floor, [H.x0, 0, H.z0], [H.x1, 0, H.z0], [H.x1, 0, H.z1], [H.x0, 0, H.z1], [0, 1, 0], true, [[0, 0], [W / 2, 0], [W / 2, D / 2], [0, D / 2]]));
  kit.quad(HALL.wainscot, [H.x0, H.h, H.z0], [H.x1, H.h, H.z0], [H.x1, H.h, H.z1], [H.x0, H.h, H.z1], [0, -1, 0], true, [[0, 0], [W / 3, 0], [W / 3, D / 3], [0, D / 3]]);
  // Four walls, facing in: wainscot below, plaster above.
  /** @type {Array<[number[], number[], number[]]>} */
  const sides = [
    [[H.x0, H.z0], [H.x1, H.z0], [0, 0, 1]], [[H.x1, H.z1], [H.x0, H.z1], [0, 0, -1]],
    [[H.x0, H.z1], [H.x0, H.z0], [1, 0, 0]], [[H.x1, H.z0], [H.x1, H.z1], [-1, 0, 0]],
  ];
  for (const [a, b, n] of sides) {
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    both((k) => k.quad(HALL.wainscot, [a[0], 0, a[1]], [b[0], 0, b[1]], [b[0], WAIN, b[1]], [a[0], WAIN, a[1]], n, true, [[0, 0], [len / 2, 0], [len / 2, WAIN / 2], [0, WAIN / 2]]));
    both((k) => k.quad(HALL.plaster, [a[0], WAIN, a[1]], [b[0], WAIN, b[1]], [b[0], H.h, b[1]], [a[0], H.h, a[1]], n, true, [[0, 0], [len / 3, 0], [len / 3, (H.h - WAIN) / 3], [0, (H.h - WAIN) / 3]]));
    // the wainscot's cap rail
    const nx = n[0] * 0.08, nz = n[2] * 0.08;
    kit.quad(HALL.beam, [a[0] + nx, WAIN - 0.06, a[1] + nz], [b[0] + nx, WAIN - 0.06, b[1] + nz], [b[0] + nx, WAIN + 0.08, b[1] + nz], [a[0] + nx, WAIN + 0.08, a[1] + nz], n, true, [[0, 0], [len / 2, 0], [len / 2, 0.1], [0, 0.1]]);
  }
  // Beams across the ceiling, and posts at the stage's front corners.
  for (let z = 4; z < D; z += 4.5) kit.box(HALL.beam, [H.x0, H.h - 0.45, z - 0.18], [H.x1, H.h, z + 0.18], { skip: ['top'], uvScale: 0.5 });
  kit.box(HALL.beam, [H.x0 + 0.3, H.h - 0.7, H.z0], [H.x0 + 0.6, H.h, H.z1], { skip: ['top'] });
  kit.box(HALL.beam, [H.x1 - 0.6, H.h - 0.7, H.z0], [H.x1 - 0.3, H.h, H.z1], { skip: ['top'] });
  for (const x of [S.x0 + 0.2, S.x1 - 0.2]) both((k) => k.box(HALL.beam, [x - 0.2, S.y, S.z1 - 0.4], [x + 0.2, H.h, S.z1], { skip: ['bottom'] }));

  // The stage: its deck, its front and sides, and the curtain behind Odile.
  both((k) => k.box(HALL.stage, [S.x0, 0, S.z0], [S.x1, S.y, S.z1], { skip: ['bottom'], uvScale: 0.5 }));
  kit.box(HALL.beam, [S.x0 - 0.05, S.y - 0.12, S.z1 - 0.05], [S.x1 + 0.05, S.y + 0.02, S.z1 + 0.05], { skip: ['bottom'] });
  const cz = S.z0 + 0.15, cTop = H.h - 0.5;
  kit.quad(HALL.curtain, [S.x0, S.y, cz], [S.x1, S.y, cz], [S.x1, cTop, cz], [S.x0, cTop, cz], [0, 0, 1], true, [[0, 0], [(S.x1 - S.x0) / 2, 0], [(S.x1 - S.x0) / 2, 1], [0, 1]]);
  for (const x of [S.x0 + 0.5, S.x1 - 0.5]) kit.quad(HALL.curtain, [x, S.y, cz], [x, S.y, S.z0 + 2.6], [x, cTop, S.z0 + 2.6], [x, cTop, cz], [x < 10 ? 1 : -1, 0, 0], false, [[0, 0], [1.2, 0], [1.2, 1], [0, 1]]);
  kit.box(HALL.beam, [S.x0, cTop, cz - 0.1], [S.x1, cTop + 0.25, cz + 0.2]);

  // The stair: drawn as steps, walked as a ramp.
  const rise = S.y / R.steps, run = (R.zFoot - R.zTop) / R.steps;
  for (let s = 0; s < R.steps; s++) {
    const top = rise * (s + 1), z0 = R.zFoot - run * (s + 1);
    kit.box(HALL.stage, [R.x0, 0, z0], [R.x1, top, z0 + run], { skip: ['bottom'], uvScale: 0.5 });
  }
  wall.quad(HALL.stage, [R.x0, 0, R.zFoot], [R.x1, 0, R.zFoot], [R.x1, S.y, R.zTop], [R.x0, S.y, R.zTop], [0, 1, 0.5], true);
  for (const x of [R.x0, R.x1]) wall.quad(HALL.stage, [x, 0, R.zFoot], [x, 0, R.zTop], [x, S.y, R.zTop], [x, S.y, R.zTop], [x === R.x0 ? -1 : 1, 0, 0], true);

  // The doors home, in the south wall: a frame and two shut leaves (pressed, they are the way out).
  const dx0 = ODILE_EXIT_AT[0] - ODILE_EXIT.w / 2, dx1 = ODILE_EXIT_AT[0] + ODILE_EXIT.w / 2, dz = H.z1 - 0.06;
  kit.quad(HALL.door, [dx0, 0, dz], [dx1, 0, dz], [dx1, ODILE_EXIT.h, dz], [dx0, ODILE_EXIT.h, dz], [0, 0, -1], true, [[0, 0], [2, 0], [2, 1], [0, 1]]);
  for (const x of [dx0 - 0.15, dx1 + 0.15]) kit.box(HALL.beam, [x - 0.15, 0, H.z1 - 0.22], [x + 0.15, ODILE_EXIT.h + 0.2, H.z1]);
  kit.box(HALL.beam, [dx0 - 0.3, ODILE_EXIT.h, H.z1 - 0.22], [dx1 + 0.3, ODILE_EXIT.h + 0.3, H.z1]);

  const drawn = kit.pack(ODILE_HALL_ART), walked = wall.pack(ODILE_HALL_ART);
  return { ...drawn, tris: Float32Array.from(walked.positions) };
}
