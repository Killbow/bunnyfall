// @ts-check
// Objective line: an optional red floor line from the player toward the place the quest compass points to.
// Outdoors it follows the ground around walls for a stretch ahead (a far town is aimed at along its bearing);
// in a dungeon it walks the dungeon's navigation mesh to the Exact tier's quest mark. The red twin of the
// blue dungeon exit route (player/wayOut.js), drawn the same way.
import { getPref } from '../ui/uiPrefs.js';
import { groundRoute } from '../party/partyPing.js';
import { findPath } from '../ai/navmesh.js';
import { PartyPingDraw } from '../render/partyPingDraw.js';

export const OBJECTIVE_LINE_PREF = 'questObjectiveLine';
/** How far ahead the outdoor route is worked out; the line fades out past about 70 m anyway. */
export const OBJECTIVE_LOOK_M = 80;
/** Closer than this to the objective, no line. */
export const OBJECTIVE_HERE_M = 4;
/** The route is worked out again once the feet have moved this far from where it was last worked out... */
export const OBJECTIVE_MOVE_M = 2;
/** ...and no more often than this. */
export const OBJECTIVE_REROUTE_MS = 600;
/** A route that failed is asked again after this long. */
export const OBJECTIVE_RETRY_MS = 1500;
/** The outdoor search grid: finer than a ping's 3 m, so a town gate or an alley is found. */
export const OBJECTIVE_CELL_M = 2;
export const OBJECTIVE_MARGIN_M = 10;
/** The drawn line samples the ground about this often. */
export const OBJECTIVE_STEP_M = 1.5;

export const OBJECTIVE_LINE_STYLE = Object.freeze([
  Object.freeze({ color: Object.freeze([.62, .05, .04]), alpha: .55, style: Object.freeze({ dash: 100, gap: 0, lift: .07, half: .16 }) }),
  Object.freeze({ color: Object.freeze([1, .32, .26]), alpha: .95, style: Object.freeze({ dash: 100, gap: 0, lift: .075, half: .045 }) }),
]);

export const objectiveLineOn = () => getPref(OBJECTIVE_LINE_PREF) === true;

/**
 * The point to route to: the objective itself when within `look` (on the ground plane), else the point `look`
 * metres along its bearing.
 * @param {ArrayLike<number>} feet @param {ArrayLike<number>} at @param {number} [look]
 * @returns {number[]}
 */
export function aimToward(feet, at, look = OBJECTIVE_LOOK_M) {
  const dx = at[0] - feet[0], dz = at[2] - feet[2], d = Math.hypot(dx, dz);
  if (!(d > look)) return [at[0], at[1], at[2]];
  const k = look / d;
  return [feet[0] + dx * k, at[1], feet[2] + dz * k];
}

/**
 * @typedef {{ space: 'world'|'dungeon', at: number[] }} ObjectiveTarget
 *   `at` is [x, y, z]; outdoors y is ignored and taken from the ground.
 */

/**
 * Straightens a grid route: from each point, the farthest later point (up to `reach` ahead) reached by a clear
 * straight walk replaces the grid's steps, and every straight run is sampled on the ground each `step` metres so
 * the line lies on the slope. A step no straight walk takes is kept as it was.
 * @param {number[][]} pts @param {(x: number, z: number) => number} ground
 * @param {((a: number[], b: number[]) => boolean)|undefined} clear
 * @returns {number[][]}
 */
export function smoothRoute(pts, ground, clear, { reach = 16, step = OBJECTIVE_STEP_M } = {}) {
  if (!pts || pts.length < 2) return pts ?? [];
  /** @param {number[]} a @param {number[]} b */
  const walk = (a, b) => {
    const h = Math.hypot(b[0] - a[0], b[2] - a[2]);
    const n = Math.max(1, Math.ceil(h / step));
    /** @type {number[][]} */ const out = [];
    let prev = a;
    for (let k = 1; k <= n; k++) {
      const t = k / n, x = a[0] + (b[0] - a[0]) * t, z = a[2] + (b[2] - a[2]) * t;
      const y = k === n ? b[1] : ground(x, z);
      if (!Number.isFinite(y)) return null;
      const p = [x, y, z], hh = Math.hypot(p[0] - prev[0], p[2] - prev[2]);
      if (hh > 1e-4 && Math.abs(p[1] - prev[1]) / hh > 2.5) return null;
      if (clear && clear(prev, p) === false) return null;
      out.push(p);
      prev = p;
    }
    return out;
  };
  const out = [pts[0]];
  let i = 0;
  while (i < pts.length - 1) {
    let j = Math.min(pts.length - 1, i + reach), run = null;
    for (; j > i; j--) if ((run = walk(pts[i], pts[j]))) break;
    if (run) { out.push(...run); i = j; } else { out.push(pts[i + 1]); i++; }
  }
  return out;
}

/**
 * Where the line leads in this mode: outdoors the quest compass's mark ([x, z], from the tracked quest's latest
 * entry), in a dungeon its Exact-tier quest mark ([x, y, z]). Buildings get no line.
 * @param {string} mode
 * @param {{ outdoors: () => ArrayLike<number>|null, dungeon: () => ArrayLike<number>|null }} marks
 * @returns {ObjectiveTarget|null}
 */
export function objectiveTargetOf(mode, marks) {
  if (mode === 'exterior') {
    const xz = marks.outdoors();
    return xz && Number.isFinite(xz[0]) && Number.isFinite(xz[1]) ? { space: 'world', at: [xz[0], 0, xz[1]] } : null;
  }
  if (mode === 'dungeon') {
    const p = marks.dungeon();
    return p && [0, 1, 2].every((i) => Number.isFinite(p[i])) ? { space: 'dungeon', at: [p[0], p[1], p[2]] } : null;
  }
  return null;
}

/**
 * @param {{
 *   on?: () => boolean,
 *   hidden: () => boolean,
 *   feet: () => ArrayLike<number>|null,
 *   target: (feet: ArrayLike<number>) => ObjectiveTarget|null,
 *   ground: (x: number, z: number) => number,
 *   clear?: (a: number[], b: number[]) => boolean,
 *   navMesh: () => object|null,
 *   now?: () => number,
 *   route?: typeof groundRoute,
 *   meshRoute?: (chf: object, from: ArrayLike<number>, to: number[]) => number[][]|null,
 *   style?: typeof OBJECTIVE_LINE_STYLE,
 * }} deps
 */
export function createObjectiveLine(deps) {
  const on = deps.on ?? objectiveLineOn;
  const now = deps.now ?? (() => performance.now());
  const route = deps.route ?? groundRoute;
  const meshRoute = deps.meshRoute ?? ((chf, from, to) => findPath(chf, from, to));
  const lineStyle = deps.style ?? OBJECTIVE_LINE_STYLE;
  /** @type {number[][]|null} */ let path = null;
  /** @type {number[]|null} */ let from = null;
  /** @type {number[]|null} */ let goal = null;
  let space = '', at = -Infinity;
  /** @type {PartyPingDraw|null} */ let pass = null;

  const forget = () => { path = null; from = null; goal = null; space = ''; at = -Infinity; };

  /** @param {ArrayLike<number>} feet @param {ObjectiveTarget} tgt @param {number} t */
  function reroute(feet, tgt, t) {
    at = t;
    from = [feet[0], feet[1], feet[2]];
    goal = [tgt.at[0], tgt.at[1], tgt.at[2]];
    space = tgt.space;
    let pts = null;
    try {
      if (tgt.space === 'world') {
        pts = route(feet, aimToward(feet, tgt.at), deps.ground, deps.clear, { nearest: true, cell: OBJECTIVE_CELL_M, margin: OBJECTIVE_MARGIN_M });
        if (pts && pts.length > 2) pts = smoothRoute(pts, deps.ground, deps.clear);
      }
      else { const mesh = deps.navMesh(); pts = mesh ? meshRoute(mesh, feet, goal) : null; }
    } catch { pts = null; }
    path = pts && pts.length > 1 ? pts : null;
  }

  /** Works out (when due) and returns the points to draw this frame; empty for none. */
  function points() {
    if (!on() || deps.hidden()) { forget(); return []; }
    const feet = deps.feet();
    const tgt = feet ? deps.target(feet) : null;
    if (!feet || !tgt) { forget(); return []; }
    const flat = tgt.space === 'world';
    const off = Math.hypot(tgt.at[0] - feet[0], flat ? 0 : tgt.at[1] - feet[1], tgt.at[2] - feet[2]);
    if (off <= OBJECTIVE_HERE_M) { forget(); return []; }
    const t = now();
    const moved = !from || Math.hypot(feet[0] - from[0], feet[2] - from[2]) > OBJECTIVE_MOVE_M;
    const newGoal = !goal || space !== tgt.space || Math.hypot(tgt.at[0] - goal[0], tgt.at[2] - goal[2]) > 1;
    if (newGoal || (moved && t - at >= OBJECTIVE_REROUTE_MS) || (!path && t - at >= OBJECTIVE_RETRY_MS)) reroute(feet, tgt, t);
    return path ?? [];
  }

  return {
    points,
    /** The objective the last route was worked out for, [x, y, z] (outdoors y is 0). */
    goal: () => goal,
    /** @param {any} renderer */
    draw(renderer) {
      const pts = points();
      if (pts.length < 2 || !renderer?.gl) return;
      try {
        pass ??= new PartyPingDraw(renderer.gl);
        pass.draw(renderer, [], lineStyle.map((r) => ({ pts, color: r.color, alpha: r.alpha, style: r.style })));
      } catch (e) { console.warn('[objective-line] draw', /** @type {any} */ (e)?.message ?? e); }
    },
    dispose() {
      forget();
      try { pass?.dispose(); } catch { /* the context may be gone */ }
      pass = null;
    },
  };
}
