// @ts-check
import { PLANE_ACT, grainAt, planeTolerance } from '../net/recipeLaw.js';

/** @param {{ rank?: number, band?: number, gentle?: boolean, rng?: () => number }} [opts] */
export function createPlaneAct({ rank = 0, band = 1, gentle = false, rng = Math.random } = {}) {
  const st = {
    kind: 'plane', phase: rng(), tol: planeTolerance(rank, band), gentle,
    planing: false, t0: /** @type {number|null} */ (null), x: 0, y: 0, devs: /** @type {number[]} */ ([]),
    slips: 0, done: false, cancelled: false, deviation: 0, seconds: 0,
  };
  return {
    state: st,
    grain: (x) => grainAt(x, st.phase),
    get progress() { return st.planing ? Math.min(1, st.x / PLANE_ACT.footX) : st.done ? 1 : 0; },
    press(x, y, t) {
      if (st.done || st.cancelled || st.planing || !(x <= PLANE_ACT.headX)) return false;
      st.planing = true; st.t0 = null; st.x = Math.max(0, x); st.y = y; st.devs = [Math.abs(y - grainAt(Math.max(0, x), st.phase))];
      return true;
    },
    move(x, y, t) {
      if (!st.planing || st.done) return;
      if (x > st.x) {
        if (st.t0 == null) st.t0 = t;
        const x0 = st.x, y0 = st.y, x1 = Math.min(1, x);
        const n = Math.max(1, Math.ceil((x1 - x0) / PLANE_ACT.step - 1e-9));
        for (let i = 1; i <= n; i++) st.devs.push(Math.abs(y0 + ((y - y0) * i) / n - grainAt(x0 + ((x1 - x0) * i) / n, st.phase)));
        st.x = x1;
      }
      st.y = y;
      if (st.x >= PLANE_ACT.footX) {
        st.planing = false; st.done = true;
        st.seconds = t - (st.t0 ?? t);
        st.deviation = st.devs.reduce((a, b) => a + b, 0) / st.devs.length;
      }
    },
    release() {
      if (!st.planing || st.done) return;
      st.planing = false; st.slips++; st.devs = []; st.x = 0;
    },
    cancel() { st.cancelled = true; st.planing = false; },
    report() {
      if (!st.done) return null;
      const steady = st.seconds >= PLANE_ACT.minS && st.seconds <= PLANE_ACT.maxS;
      return { clean: !gentle && steady && st.deviation <= st.tol, deviation: st.deviation, seconds: st.seconds, slips: st.slips };
    },
  };
}
