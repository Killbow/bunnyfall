// @ts-check
import { FACET_ACT, bearingGap } from '../net/recipeLaw.js';
import { PRESS_LEAD_MAX_S } from './stitchAct.js';

/** @param {{ facets?: number, windowDeg?: number, gentle?: boolean, rng?: () => number }} [opts] */
export function createFacetAct({ facets = FACET_ACT.facets, windowDeg = FACET_ACT.windowDeg, gentle = false, rng = Math.random } = {}) {
  const light = () => FACET_ACT.lightLo + (FACET_ACT.lightHi - FACET_ACT.lightLo) * Math.max(0, Math.min(1, Number(rng()) || 0));
  const st = {
    kind: 'facet', t: 0, need: Math.max(1, facets | 0), half: Math.max(0, Number(windowDeg) || 0) / 2,
    turned: 0, light: light(),
    cuts: /** @type {boolean[]} */ ([]), passed: 0, lastAt: -Infinity, done: false,
  };
  const bearing = (turned) => ((turned % 360) + 360) % 360;
  const inWindow = (turned) => !gentle && bearingGap(bearing(turned), st.light) <= st.half;
  const end = (ok, at) => {
    st.cuts.push(ok);
    st.lastAt = at;
    if (st.cuts.length >= st.need) { st.done = true; return; }
    st.turned = 0;
    st.light = light();
  };
  return {
    state: st,
    get bearing() { return bearing(st.turned); },
    get inWindow() { return !st.done && inWindow(st.turned); },
    tick(dt) {
      if (st.done || !Number.isFinite(dt) || dt <= 0) return;
      st.t += dt;
      st.turned += FACET_ACT.degPerS * dt;
      if (st.turned >= 360 * FACET_ACT.turns) { st.passed++; end(false, st.t); }
    },
    stop(lead = 0) {
      const l = Math.max(0, Math.min(PRESS_LEAD_MAX_S, Number(lead) || 0));
      const at = st.t + l;
      if (st.done || at - st.lastAt < FACET_ACT.gapS) return null;
      const ok = inWindow(st.turned + FACET_ACT.degPerS * l);
      end(ok, at);
      return ok;
    },
    cancel() { st.done = true; },
    report() {
      const hits = st.cuts.filter(Boolean).length;
      return { facets: st.cuts.length, hits, passed: st.passed, clean: st.cuts.length >= st.need && hits === st.cuts.length };
    },
  };
}
