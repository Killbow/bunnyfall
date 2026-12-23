// @ts-check
import { TRACE_ACT, tracePoints, traceTolerance } from '../net/professionLaw.js';

/**
 * @param {{ yaw: number, pitch: number }} a
 * @param {readonly number[]} p
 */
const off = (a, p) => Math.hypot(a.yaw - p[0], a.pitch - p[1]);
function toSegment(x, y, a, b) {
  const dx = b[0] - a[0], dy = b[1] - a[1];
  const l2 = dx * dx + dy * dy;
  const t = l2 > 0 ? Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / l2)) : 0;
  return Math.hypot(x - (a[0] + t * dx), y - (a[1] + t * dy));
}
/** @param {readonly (readonly number[])[]} points */
export function toLine(x, y, points) {
  let d = Infinity;
  for (let i = 1; i < points.length; i++) d = Math.min(d, toSegment(x, y, points[i - 1], points[i]));
  return points.length === 1 ? Math.hypot(x - points[0][0], y - points[0][1]) : d;
}
export function traceLine(n, rng = Math.random) {
  const out = [];
  for (let i = 0; i < n; i++) {
    const x = -TRACE_ACT.spanYawDeg / 2 + (TRACE_ACT.spanYawDeg * i) / Math.max(1, n - 1);
    out.push(Object.freeze([x, (rng() * 2 - 1) * TRACE_ACT.spanPitchDeg]));
  }
  return Object.freeze(out);
}

/** @param {{ tier: number, rank?: number, band?: number, tracker?: boolean, gentle?: boolean, rng?: () => number }} o */
export function createTraceAct({ tier, rank = 0, band = 1, tracker = false, gentle = false, rng = Math.random }) {
  const points = traceLine(tracePoints(tier), rng);
  const endYaw = points[points.length - 1][0];
  const st = {
    kind: 'trace', points, tol: traceTolerance(rank, band, tracker), gentle, t: 0, done: false, cancelled: false,
    tracing: false, t0: /** @type {number|null} */ (null), reached: 0, far: 0, devs: /** @type {number[]} */ ([]),
    last: /** @type {{ yaw: number, pitch: number }|null} */ (null), path: /** @type {number[][]} */ ([]),
    aim: /** @type {{ yaw: number, pitch: number }|null} */ (null),
    slips: 0, held: 0, score: 0, seconds: 0,
  };
  const reset = () => { st.tracing = false; st.t0 = null; st.devs = []; st.reached = 0; st.last = null; st.path = []; };
  // Deviation is sampled every stepDeg of new yaw progress along the chord, capped at the line's end.
  function draw(a, b, step) {
    const pa = [a.yaw, a.pitch], pb = [b.yaw, b.pitch];
    for (let next = points[st.reached + 1]; next && toSegment(next[0], next[1], pa, pb) <= TRACE_ACT.startDeg; next = points[st.reached + 1]) st.reached++;
    const hi = Math.min(b.yaw, endYaw);
    if (hi > st.far) {
      if (st.t0 == null) st.t0 = st.t - step;
      const lo = st.far, n = Math.ceil((hi - lo) / TRACE_ACT.stepDeg - 1e-9);
      for (let i = 1; i <= n; i++) {
        const x = lo + ((hi - lo) * i) / n;
        const y = b.yaw === a.yaw ? b.pitch : a.pitch + ((b.pitch - a.pitch) * (x - a.yaw)) / (b.yaw - a.yaw);
        st.devs.push(toLine(x, y, points));
      }
      st.far = hi;
    }
    if (b.yaw !== a.yaw || b.pitch !== a.pitch) st.path.push(pb);
  }
  return {
    state: st,
    get progress() { return st.done ? 1 : gentle ? Math.min(1, st.held / TRACE_ACT.gentleS) : st.reached / Math.max(1, points.length - 1); },
    /**
     * @param {number} dt
     * @param {{ held?: boolean, aim?: { yaw: number, pitch: number }|null }} input
     */
    tick(dt, { held = false, aim: given = null } = {}) {
      if (st.done || st.cancelled) return;
      const step = Math.max(0, Math.min(0.25, Number(dt) || 0));
      st.t += step;
      const aim = given && Number.isFinite(given.yaw) && Number.isFinite(given.pitch) ? given : null;
      st.aim = aim;
      if (gentle) {
        st.held = held ? st.held + step : 0;
        if (st.held >= TRACE_ACT.gentleS) st.done = true;
        return;
      }
      if (!st.tracing) {
        if (held && aim && off(aim, points[0]) <= TRACE_ACT.startDeg) {
          st.tracing = true; st.t0 = null; st.far = aim.yaw; st.devs = [toLine(aim.yaw, aim.pitch, points)]; st.reached = 0; st.last = aim; st.path = [[aim.yaw, aim.pitch]];
        }
        return;
      }
      if (!held || !aim) { reset(); st.slips++; return; }
      draw(/** @type {{ yaw: number, pitch: number }} */ (st.last), aim, step);
      st.last = aim;
      if (st.reached >= points.length - 1) {
        st.done = true; st.tracing = false;
        st.seconds = st.t - (st.t0 ?? st.t);
        const dev = st.devs.reduce((s, d) => s + d, 0) / st.devs.length;
        st.score = Math.max(0, 1 - dev / st.tol);
      }
    },
    cancel() { st.cancelled = true; st.tracing = false; },
    report() {
      if (!st.done) return null;
      if (gentle) return { score: 0, clean: false, torn: false, seconds: 0, slips: 0 };
      const steady = st.seconds >= TRACE_ACT.minS && st.seconds <= TRACE_ACT.maxS;
      return {
        score: Math.round(st.score * 100) / 100, clean: steady && st.score >= TRACE_ACT.clean, torn: st.score < TRACE_ACT.torn,
        seconds: st.seconds, slips: st.slips,
      };
    },
  };
}
