// @ts-check
// The build gizmo: gold move arrows, a teal raise arrow, a violet turn ring and a rose-gold size rune drawn around a
// held piece (decorHold.js), plus a faint rune circle on the floor where it stands. The drag maths are the POI
// editor's (poi/poiGizmo.js); every result goes through the placer's absolute setters, under the placer's limits.

import { gizmoSize, beginGizmoDrag, dragResult, rayPlane, raySegment, POI_GIZMO_PICK_PX } from '../poi/poiGizmo.js';
import { GIZMO_ARM_PX } from '../poi/poiGizmoLook.js';
import { decorEntrySized } from './decorPlacer.js';

const hex = (h, a = 1) => Object.freeze([parseInt(h.slice(1, 3), 16) / 255, parseInt(h.slice(3, 5), 16) / 255, parseInt(h.slice(5, 7), 16) / 255, a]);
export const DECOR_GIZMO_COLORS = Object.freeze({
  x: hex('#f2c46b'), z: hex('#e0a94a'), y: hex('#5fe0c8'), view: hex('#ece4ff'), all: hex('#e8a68f'),
  hover: hex('#fff2c2'), ring: hex('#b48cff'), rune: hex('#f2c46b', 0.35),
});
export const DECOR_GIZMO_SNAP = Object.freeze({ move: 0.25, turn: 15, size: 0.1 });
const SIZE_RATE = 0.5, RING_R = 1.15, RING_SEGS = 48, RUNE_UP = 1.35, RUNE_K = 0.09, FOOT_SEGS = 32;

const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = (a) => { const l = Math.hypot(a[0], a[1], a[2]); return l > 0 ? mul(a, 1 / l) : [0, 0, 0]; };
const trim = (v) => String(+v.toFixed(2));

/**
 * @param {{ placer: any, entry: any, centre: () => number[] | null, room?: (dir: number[], from: number[]) => number }} deps
 * `room(dir, from)`: metres free on the floor from the piece's place when the drag began (`from` is the nudge it had
 * then) toward the unit world direction `dir` ([x, z]).
 */
export function createDecorGizmo({ placer, entry, centre, room = () => Infinity }) {
  const mount = !!entry?.mount;
  const sized = decorEntrySized(entry);
  /** @type {any} */
  let drag = null;
  let hot = null;

  // The piece's own axes: x and z turned by its yaw on the floor, or the wall's right, up and out for a mount.
  function frame() {
    if (mount) {
      const f = placer.mountFrame?.();
      if (!f) return null;
      return { axes: [f.right, f.up, f.n], up: f.up, turn: f.n };
    }
    const r = (placer.state().yaw * Math.PI) / 180;
    return { axes: [[Math.cos(r), 0, -Math.sin(r)], [0, 1, 0], [Math.sin(r), 0, Math.cos(r)]], up: [0, 1, 0], turn: [0, 1, 0] };
  }
  function shape(view) {
    const c = centre?.();
    const f = c && view ? frame() : null;
    if (!f) return null;
    const vd = norm(sub(c, view.eye));
    const L = gizmoSize(view.eye, vd, c, view.fovY, view.h, GIZMO_ARM_PX);
    return { c, ...f, L, vd, tol: (L / GIZMO_ARM_PX) * POI_GIZMO_PICK_PX };
  }
  const handles = () => (mount ? ['x', 'y', 'ring'] : ['x', 'z', 'y', 'xz', 'ring']).concat(sized ? ['size'] : []);
  const armOf = (s, h) => s.axes[h === 'x' ? 0 : h === 'y' ? 1 : 2];
  function ringPoint(s, k) {
    const a = (k / RING_SEGS) * 2 * Math.PI, u = s.axes[0], v = norm(cross(s.turn, u));
    return add(s.c, add(mul(u, Math.cos(a) * RING_R * s.L), mul(v, Math.sin(a) * RING_R * s.L)));
  }
  const runeAt = (s) => add(s.c, mul(s.up, RUNE_UP * s.L));
  function squareOf(s) {
    const u = s.axes[0], v = s.axes[2], p = (a, b) => add(add(s.c, mul(u, a * s.L)), mul(v, b * s.L));
    return [p(0.25, 0.25), p(0.45, 0.25), p(0.45, 0.45), p(0.25, 0.45)];
  }

  function nearOf(s, h, o, d) {
    if (h === 'x' || h === 'z') {
      const a = armOf(s, h);
      return Math.min(raySegment(o, d, add(s.c, mul(a, 0.15 * s.L)), add(s.c, mul(a, s.L))).dist,
        raySegment(o, d, add(s.c, mul(a, -0.15 * s.L)), add(s.c, mul(a, -s.L))).dist);
    }
    if (h === 'y') return raySegment(o, d, add(s.c, mul(s.up, 0.15 * s.L)), add(s.c, mul(s.up, s.L))).dist;
    if (h === 'xz') {
      const q = squareOf(s), t = rayPlane(o, d, q[0], [0, 1, 0]);
      if (t !== null) {
        const p = add(o, mul(d, t)), e1 = sub(q[1], q[0]), e2 = sub(q[3], q[0]), w = sub(p, q[0]);
        const a = dot(w, e1) / dot(e1, e1), b = dot(w, e2) / dot(e2, e2);
        if (a >= 0 && a <= 1 && b >= 0 && b <= 1) return 0;
      }
      return Infinity;
    }
    if (h === 'ring') {
      let best = Infinity;
      for (let k = 0; k < RING_SEGS; k++) best = Math.min(best, raySegment(o, d, ringPoint(s, k), ringPoint(s, k + 1)).dist);
      return best;
    }
    if (h === 'size') {
      const p = runeAt(s), t = Math.max(0, dot(sub(p, o), d));
      return Math.max(0, Math.hypot(...sub(add(o, mul(d, t)), p)) - RUNE_K * s.L);
    }
    return Infinity;
  }
  function onBody(s, o, d) {
    const r = Math.max(0.15, (placer.radius?.() ?? 0.4) * placer.state().scale);
    const mid = add(s.c, mul(s.up, r * 0.6));
    const t = Math.max(0, dot(sub(mid, o), d));
    return Math.hypot(...sub(add(o, mul(d, t)), mid)) <= r * 0.8;
  }

  function pick(o, d, view) {
    const s = shape(view);
    if (!s) return (hot = null);
    let best = null, bestNear = Infinity;
    for (const h of handles()) {
      const n = nearOf(s, h, o, d);
      if (n <= s.tol && n < bestNear) { best = h; bestNear = n; }
    }
    hot = best ?? (onBody(s, o, d) ? 'body' : null);
    return hot;
  }

  function begin(handle, o, d, view) {
    const s = shape(view);
    if (!s || !(handle === 'body' || handles().includes(handle))) return false;
    // A mount's body slides along the wall only, as its x arrow does.
    const h = handle === 'body' ? (mount ? 'x' : 'xz') : handle;
    const g = { c: s.c, axes: s.axes, L: s.L, viewDir: s.vd };
    let math;
    if (h === 'ring') math = beginGizmoDrag({ ...g, mode: 'turn', axes: [s.axes[0], s.turn, s.axes[2]] }, 'y', o, d);
    else if (h === 'size') math = beginGizmoDrag({ ...g, mode: 'size' }, 'all', o, d);
    else math = beginGizmoDrag({ ...g, mode: 'move' }, h, o, d);
    if (!math) return false;
    const st = placer.state();
    drag = { handle, h, math, up: s.up, start: { nudge: st.nudge, yaw: st.yaw, raise: st.raise, scale: st.scale } };
    hot = handle;
    return true;
  }

  function dragTo(o, d, { snap = false, fine = false } = {}) {
    if (!drag) return null;
    const grid = snap && !fine;
    const r = dragResult(drag.math, o, d, grid && drag.h !== 'size' ? DECOR_GIZMO_SNAP : null);
    if (!r) return null;
    const st = drag.start;
    if (r.turn) {
      placer.setYaw(st.yaw + r.turn.deg);
      return { readout: `${trim(r.turn.deg)}°` };
    }
    if (r.size) {
      // Half the editor's rate: one arm's drag grows a piece by half, in tenths on the grid.
      const f = (r.size[0] - 1) * SIZE_RATE;
      placer.setScale(st.scale * Math.max(0.05, 1 + (grid ? Math.round(f / DECOR_GIZMO_SNAP.size) * DECOR_GIZMO_SNAP.size : f)));
      return { readout: `×${trim(placer.state().scale)}` };
    }
    if (drag.h === 'y') {
      const along = dot(r.move, drag.up);
      placer.setRaise(st.raise + along);
      return { readout: `${trim(along)} m` };
    }
    let dx = r.move[0], dz = r.move[2];
    const far = Math.hypot(dx, dz);
    if (far > 1e-9) {
      const dir = [dx / far, dz / far], free = Math.max(0, room(dir, [...st.nudge]));
      const k = Math.min(far, free) / far;
      dx *= k; dz *= k;
    }
    placer.setNudge([st.nudge[0] + dx, st.nudge[1] + dz]);
    return { readout: `${trim(Math.hypot(dx, dz))} m` };
  }

  function end() { drag = null; }

  function lines(view) {
    const s = shape(view);
    if (!s) return null;
    const out = [], tris = [];
    const C = DECOR_GIZMO_COLORS, on = drag?.handle ?? hot;
    const colorOf = (h, base) => (h === on ? C.hover : base);
    const line = (a, b, color, w = 3) => out.push({ a, b, color, w, feather: 1.5, prev: null, next: null });
    const shown = (h) => !drag || drag.handle === h || (drag.handle === 'body' && (h === 'xz' || h === 'x'));
    const tip = (at, a, k, color) => {
      // A diamond arrow-head: four points around the arm's end.
      const u = norm(Math.abs(dot(a, s.up)) < 0.9 ? cross(a, s.up) : cross(a, s.axes[0])), v = cross(a, u);
      const back = add(at, mul(a, -2 * k)), pts = [add(back, mul(u, k)), add(back, mul(v, k)), add(back, mul(u, -k)), add(back, mul(v, -k))];
      for (let i = 0; i < 4; i++) {
        line(at, pts[i], color, 2); line(pts[i], pts[(i + 1) % 4], color, 2);
        tris.push({ a: at, b: pts[i], c: pts[(i + 1) % 4], color: [color[0], color[1], color[2], 0.85] });
      }
    };
    for (const h of handles()) {
      if (!shown(h)) continue;
      const k = 0.06 * s.L;
      if (h === 'x' || h === 'z' || h === 'y') {
        const a = h === 'y' ? s.up : armOf(s, h), col = colorOf(h, C[h]);
        for (const sg of h === 'y' ? [1] : [1, -1]) {
          const end = add(s.c, mul(a, sg * s.L));
          line(add(s.c, mul(a, sg * 0.15 * s.L)), end, col);
          tip(end, mul(a, sg), k, col);
        }
      } else if (h === 'xz') {
        const q = squareOf(s), col = colorOf(h, C.x);
        for (let i = 0; i < 4; i++) line(q[i], q[(i + 1) % 4], col, 2);
        const fill = [col[0], col[1], col[2], 0.3];
        tris.push({ a: q[0], b: q[1], c: q[2], color: fill }, { a: q[0], b: q[2], c: q[3], color: fill });
      } else if (h === 'ring') {
        const col = colorOf(h, C.ring);
        for (let i = 0; i < RING_SEGS; i++) line(ringPoint(s, i), ringPoint(s, i + 1), col, 4);
      } else if (h === 'size') {
        const p = runeAt(s), col = colorOf(h, C.all), R = RUNE_K * s.L, u = s.axes[0];
        const pts = [add(p, mul(s.up, R)), add(p, mul(u, R)), add(p, mul(s.up, -R)), add(p, mul(u, -R))];
        for (let i = 0; i < 4; i++) line(pts[i], pts[(i + 1) % 4], col, 2.5);
        tris.push({ a: pts[0], b: pts[1], c: pts[2], color: [col[0], col[1], col[2], 0.7] }, { a: pts[0], b: pts[2], c: pts[3], color: [col[0], col[1], col[2], 0.7] });
        line(add(s.c, mul(s.up, 1.05 * s.L)), add(p, mul(s.up, -R)), [col[0], col[1], col[2], 0.5], 1.5);
      }
    }
    // The rune footprint: how much floor the piece takes, with ticks at its quarters.
    const r = (placer.radius?.() ?? 0) * placer.state().scale;
    if (!mount && r > 0) {
      const y = s.c[1] - placer.state().raise + 0.02, at = (a, rr) => [s.c[0] + Math.cos(a) * rr, y, s.c[2] + Math.sin(a) * rr];
      for (let i = 0; i < FOOT_SEGS; i++) line(at((i / FOOT_SEGS) * 2 * Math.PI, r), at(((i + 1) / FOOT_SEGS) * 2 * Math.PI, r), C.rune, 2);
      for (let i = 0; i < 4; i++) line(at((i * Math.PI) / 2, r), at((i * Math.PI) / 2, r * 0.8), C.rune, 2);
    }
    return { lines: out, tris, L: s.L };
  }

  return { pick, begin, drag: dragTo, end, lines, dragging: () => !!drag, hot: () => hot };
}
