// @ts-check
import { HEAT_ACT, heatWindow, glowAt } from '../net/recipeLaw.js';
import { PRESS_LEAD_MAX_S } from './stitchAct.js';

/** @param {{ band?: number, gentle?: boolean }} [opts] */
export function createHeatAct({ band = 1, gentle = false } = {}) {
  const [lo, hi] = heatWindow(band);
  const st = { kind: 'heat', t: 0, lo, hi, strikes: /** @type {boolean[]} */ ([]), lastAt: -Infinity, done: false };
  return {
    state: st,
    get glow() { return glowAt(st.t); },
    get inBand() { const g = glowAt(st.t); return g >= st.lo && g <= st.hi; },
    tick(dt) { if (!st.done && Number.isFinite(dt) && dt > 0) st.t += dt; },
    strike(lead = 0) {
      const at = st.t + Math.max(0, Math.min(PRESS_LEAD_MAX_S, Number(lead) || 0));
      if (st.done || at - st.lastAt < HEAT_ACT.gapS) return null;
      const g = glowAt(at);
      const hit = !gentle && g >= st.lo && g <= st.hi;
      st.strikes.push(hit);
      st.lastAt = at;
      if (st.strikes.length >= HEAT_ACT.strikes) st.done = true;
      return hit;
    },
    cancel() { st.done = true; },
    report() {
      const hits = st.strikes.filter(Boolean).length;
      return { strikes: st.strikes.length, hits, clean: !gentle && st.strikes.length >= HEAT_ACT.strikes && hits === st.strikes.length };
    },
  };
}
