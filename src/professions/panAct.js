// @ts-check
import { PAN_ACT } from '../net/recipeLaw.js';
import { PRESS_LEAD_MAX_S } from './stitchAct.js';

/** @param {{ pans?: number, done?: readonly number[], gentle?: boolean, rng?: () => number }} [opts] */
export function createPanAct({ pans = PAN_ACT.pans, done = [PAN_ACT.lo, PAN_ACT.lo + PAN_ACT.w], gentle = false, rng = Math.random } = {}) {
  const lo = Number(done[0]), hi = Number(done[1]);
  const pace = () => PAN_ACT.paceLo + (PAN_ACT.paceHi - PAN_ACT.paceLo) * Math.max(0, Math.min(1, Number(rng()) || 0));
  const st = {
    kind: 'pan', t: 0, need: Math.max(1, pans | 0), lo, hi,
    heat: 0, rate: pace() / PAN_ACT.burnS,
    takes: /** @type {boolean[]} */ ([]), burnt: 0, lastAt: -Infinity, done: false,
  };
  const inWindow = (h) => !gentle && h >= st.lo && h <= st.hi;
  const off = (ok, at) => {
    st.takes.push(ok);
    st.lastAt = at;
    if (st.takes.length >= st.need) { st.done = true; return; }
    st.heat = 0;
    st.rate = pace() / PAN_ACT.burnS;
  };
  return {
    state: st,
    get inWindow() { return !st.done && inWindow(st.heat); },
    tick(dt) {
      if (st.done || !Number.isFinite(dt) || dt <= 0) return;
      st.t += dt;
      st.heat += st.rate * dt;
      if (st.heat >= 1) { st.burnt++; st.heat = 1; off(false, st.t); }
    },
    // `lead` is the press's moment past the last frame, so the heat is judged as it will be then.
    take(lead = 0) {
      const l = Math.max(0, Math.min(PRESS_LEAD_MAX_S, Number(lead) || 0));
      const at = st.t + l;
      if (st.done || at - st.lastAt < PAN_ACT.gapS) return null;
      const ok = inWindow(Math.min(1, st.heat + st.rate * l));
      off(ok, at);
      return ok;
    },
    cancel() { st.done = true; },
    report() {
      const hits = st.takes.filter(Boolean).length;
      return { pans: st.takes.length, hits, burnt: st.burnt, clean: st.takes.length >= st.need && hits === st.takes.length };
    },
  };
}
