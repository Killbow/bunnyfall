// @ts-check
// Doors fitted to their own doorway, for the Close interior gaps row (mods/features.js). A building's action doors
// (models 9000-9004) are 48 units wide and 88 tall, and they hang in doorways a little larger, by different amounts, so
// the room behind shows through the gap. Daggerfall Unity hangs the same models in the same places and shows the same
// gaps (DaggerfallInterior.cs, AddActionDoors).
//
// Each closed door is measured against its room: from the middle of each narrow face (the two sides, the top, the
// foot), straight out, the distance to the first face of the room. An edge with a face between MIN_GAP and MAX_GAP away
// moves out by exactly that distance, so it stops on the jamb, the floor or the lintel; a fixed move would lay the
// door's border on the wall where the doorway is the door's own size. A door that stands proud of its wall first moves
// back into it along its thickness, its pivot with it. The door is drawn on its own fitted copy and keeps that size as
// it swings; its collider keeps Daggerfall Unity's size.

import { PROP_MODEL_TYPE } from './interiorLayout.js';

/** @typedef {[number, number, number]} Vec */
/** @typedef {{ positions: ArrayLike<number>, indices: ArrayLike<number> }} DoorModel */
/** @typedef {{ hinge: number, latch: number, top: number, foot: number }} DoorGaps */

/** A gap narrower than this is closed already, in metres. */
export const MIN_GAP = 0.0005;
/** A gap wider than this is not a doorway's: an arch, an open room. */
export const MAX_GAP = 0.1;
/** The rays start this far inside the door, so a face lying on the door's edge is met at once. */
const INSIDE = 0.002;
/** How far beside the door its wall is probed, past each side: two ARCH3D units. */
const WALL_PROBE = 0.05;
/** The furthest a wall's surface is looked for from the door's middle. */
const WALL_REACH = 0.4;
/** The furthest a door moves into its wall. */
export const MAX_DEPTH_MOVE = 0.1;
/** A moved door stops this far inside its wall's surface: flush with it, its border would z-fight with the wall. */
export const RECESS = 0.003;

/** @type {(a: Vec, b: Vec) => Vec} */
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
/** @type {(a: Vec, b: Vec) => number} */
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
/** @type {(a: Vec, b: Vec) => Vec} */
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

/**
 * A point through a column-major matrix; `w` 0 for a direction.
 * @param {ArrayLike<number>} m @param {Vec} p @param {number} [w]
 * @returns {Vec}
 */
function apply(m, p, w = 1) {
  return [
    m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12] * w,
    m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13] * w,
    m[2] * p[0] + m[6] * p[1] + m[10] * p[2] + m[14] * w,
  ];
}

/**
 * The first face of `room` (nine numbers a triangle) along o + t d, as t; Infinity when none before tMax.
 * @param {ArrayLike<number>} room @param {Vec} o @param {Vec} d @param {number} tMax
 */
function firstHit(room, o, d, tMax) {
  let best = Infinity;
  for (let k = 0; k + 8 < room.length; k += 9) {
    /** @type {Vec} */
    const a = [room[k], room[k + 1], room[k + 2]];
    const e1 = sub([room[k + 3], room[k + 4], room[k + 5]], a);
    const e2 = sub([room[k + 6], room[k + 7], room[k + 8]], a);
    const p = cross(d, e2);
    const det = dot(e1, p);
    if (Math.abs(det) < 1e-12) continue;
    const s = sub(o, a);
    const u = dot(s, p) / det;
    if (u < 0 || u > 1) continue;
    const q = cross(s, e1);
    const v = dot(d, q) / det;
    if (v < 0 || u + v > 1) continue;
    const t = dot(e2, q) / det;
    if (t > 0 && t < best && t < tMax) best = t;
  }
  return best;
}

/**
 * The model's box in its own space.
 * @param {DoorModel} model
 * @returns {[Vec, Vec]}
 */
function box(model) {
  /** @type {Vec} */
  const low = [Infinity, Infinity, Infinity];
  /** @type {Vec} */
  const high = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i + 2 < model.positions.length; i += 3) {
    for (let k = 0; k < 3; k++) {
      low[k] = Math.min(low[k], model.positions[i + k]);
      high[k] = Math.max(high[k], model.positions[i + k]);
    }
  }
  return [low, high];
}

/**
 * The gaps of a closed door under `matrix` (a placement's rotation and position) against `room`, the room's faces in
 * the same frame. The door's width runs along its own x, its height along its own y, its thickness along z.
 * @param {DoorModel} model @param {ArrayLike<number>} matrix @param {ArrayLike<number>} room
 * @returns {DoorGaps}
 */
export function measureDoorGaps(model, matrix, room) {
  const [low, high] = box(model);
  /** @type {Vec} */
  const middle = [(low[0] + high[0]) / 2, (low[1] + high[1]) / 2, (low[2] + high[2]) / 2];
  /** @type {(point: Vec, out: Vec) => number} */
  const gap = (point, out) => {
    const d = apply(matrix, out, 0);
    const o = apply(matrix, point);
    const t = firstHit(room, [o[0] - d[0] * INSIDE, o[1] - d[1] * INSIDE, o[2] - d[2] * INSIDE], d, MAX_GAP + INSIDE) - INSIDE;
    return t > MIN_GAP && t <= MAX_GAP ? t : 0;
  };
  return {
    hinge: gap([low[0], middle[1], middle[2]], [-1, 0, 0]),
    latch: gap([high[0], middle[1], middle[2]], [1, 0, 0]),
    top: gap([middle[0], high[1], middle[2]], [0, 1, 0]),
    foot: gap([middle[0], low[1], middle[2]], [0, -1, 0]),
  };
}

/**
 * How far the door must move along its own z to sit within its wall: 0 when it does already, or when no wall stands
 * beside it. Beside each side, the wall's two surfaces are found along the door's normal; a door standing out of either
 * surface moves back by that much and RECESS more, and a door thicker than its wall is set at the wall's middle.
 * @param {DoorModel} model @param {ArrayLike<number>} matrix @param {ArrayLike<number>} room
 */
export function measureDoorDepth(model, matrix, room) {
  const [low, high] = box(model);
  const half = (high[2] - low[2]) / 2;
  const middle = [(low[0] + high[0]) / 2, (low[1] + high[1]) / 2, (low[2] + high[2]) / 2];
  const forward = apply(matrix, [0, 0, 1], 0);
  /** @type {Vec} */
  const back = [-forward[0], -forward[1], -forward[2]];
  for (const x of [low[0] - WALL_PROBE, high[0] + WALL_PROBE]) {
    const o = apply(matrix, [x, middle[1], middle[2]]);
    const front = firstHit(room, o, forward, WALL_REACH);
    const rear = firstHit(room, o, back, WALL_REACH);
    if (!Number.isFinite(front) || !Number.isFinite(rear)) continue;
    let move = 0;
    if (front + rear < 2 * half) move = (front - rear) / 2;
    else if (half - front > MIN_GAP) move = front - half - RECESS;
    else if (half - rear > MIN_GAP) move = half - rear + RECESS;
    return Math.abs(move) > MIN_GAP && Math.abs(move) <= MAX_DEPTH_MOVE ? move : 0;
  }
  return 0;
}

/** @param {DoorGaps} gaps */
export const hasGap = (gaps) => gaps.hinge > 0 || gaps.latch > 0 || gaps.top > 0 || gaps.foot > 0;

/**
 * A copy of the door model with each edge moved out by its gap. Every other field is the original's.
 * @template {DoorModel} M
 * @param {M} model @param {DoorGaps} gaps
 * @returns {M}
 */
export function fitDoorModel(model, gaps) {
  const [low, high] = box(model);
  const EDGE = 1e-4;
  const positions = Float32Array.from(model.positions);
  for (let i = 0; i + 2 < positions.length; i += 3) {
    if (Math.abs(positions[i] - low[0]) < EDGE) positions[i] -= gaps.hinge;
    else if (Math.abs(positions[i] - high[0]) < EDGE) positions[i] += gaps.latch;
    if (Math.abs(positions[i + 1] - high[1]) < EDGE) positions[i + 1] += gaps.top;
    else if (Math.abs(positions[i + 1] - low[1]) < EDGE) positions[i + 1] -= gaps.foot;
  }
  return { ...model, positions };
}

/**
 * The door's matrix moved along its own z by `depth`; the pivot it swings about moves with it.
 * @param {ArrayLike<number>} matrix @param {number} depth
 */
export function moveDoorMatrix(matrix, depth) {
  const moved = Float32Array.from(matrix);
  for (let k = 0; k < 3; k++) moved[12 + k] += matrix[8 + k] * depth;
  return moved;
}

/**
 * The doors of one room, fitted as they are hung. `door` answers the mesh to draw, the model for the collider and the
 * matrix: with the row on (`on`), a fitted copy when the door has a gap and the matrix moved when it stood proud;
 * otherwise the shared mesh and the door's own matrix. `destroy` frees the copies.
 * @param {boolean} on
 * @param {{ createMesh(model: any): any, destroyMesh(mesh: any): void }} renderer
 * @param {ReadonlyArray<{ modelIdNum: number, objectType: number, matrix: ArrayLike<number> }>} placements
 * @param {{ get(id: number): any }} models the room's models (cpuModels)
 */
export function doorFitter(on, renderer, placements, models) {
  /** @type {any[]} */
  const own = [];
  /** @type {Float32Array | null} */
  let room = null;
  // The room's faces, nine numbers a triangle, built at the first door that asks. Props stand free in a room: a door
  // closes against its walls, never against its furniture.
  const roomFaces = () => {
    if (room) return room;
    const faces = [];
    for (const placement of placements) {
      if (placement.objectType === PROP_MODEL_TYPE) continue;
      const model = models.get(placement.modelIdNum);
      if (!model) continue;
      const p = model.positions;
      for (let t = 0; t + 2 < model.indices.length; t += 3) {
        for (let k = 0; k < 3; k++) {
          const v = model.indices[t + k] * 3;
          faces.push(...apply(placement.matrix, [p[v], p[v + 1], p[v + 2]]));
        }
      }
    }
    room = new Float32Array(faces);
    return room;
  };
  return {
    /**
     * @param {number} modelId @param {ArrayLike<number>} matrix @param {(id: number) => Promise<any>} shared
     * @returns {Promise<{ gpu: any, cpu: any, matrix: ArrayLike<number> }>}
     */
    async door(modelId, matrix, shared) {
      const gpu = await shared(modelId);
      const cpu = models.get(modelId);
      if (!on || !gpu || !cpu) return { gpu, cpu, matrix };
      // The depth first: the gaps are measured where the door will stand.
      const depth = measureDoorDepth(cpu, matrix, roomFaces());
      const hung = depth ? moveDoorMatrix(matrix, depth) : matrix;
      const gaps = measureDoorGaps(cpu, hung, roomFaces());
      if (!hasGap(gaps)) return { gpu, cpu, matrix: hung };
      const fitted = renderer.createMesh(fitDoorModel(cpu, gaps));
      own.push(fitted);
      return { gpu: fitted, cpu, matrix: hung };
    },
    destroy() {
      for (const mesh of own) renderer.destroyMesh(mesh);
      own.length = 0;
    },
  };
}
