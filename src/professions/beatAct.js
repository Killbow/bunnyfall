// @ts-check
// BUNNYFALL (2026-12-09, accessible boss mining): THE ONE-PRESS ACT - an alternative to a run of quick strikes for players
// who cannot press fast or often. A ring closes from `ringFrom` to `ringTo` over `sweepS`; one press while it is within
// `band` of the notch (ring 1) finishes the act with `outcome` points, the same as a finished strike run. A press anywhere
// else, or no press before the ring closes, starts the ring again, so pressing over and over never lands. Drawn by the
// chop act's ring (src/ui/profReticle.js, `beat`); used by mining Vaskarra (src/systems/mine/widowMining.js).
import { CHOP_ACT } from '../net/professionLaw.js';

// The sweep runs 4 s and its notch comes at 3.2 s; the band is +-0.4 s. The earliest hit (2.8 s) is no sooner than the
// fastest finished strike run at tier 5 (seven swings, about 2.7 s), so the one-press act never mines faster than a
// strike run, only more forgivingly; it also stands well past the relay's least gap between claims (1 s, WIDOW.gapMs).
export const BEAT_ACT = Object.freeze({ sweepS: 4, band: 0.25 });

/** @param {{ outcome: number, sweepS?: number, band?: number }} o */
export function createBeatAct({ outcome, sweepS = BEAT_ACT.sweepS, band = BEAT_ACT.band }) {
  const span = CHOP_ACT.ringFrom - CHOP_ACT.ringTo;
  const st = {
    kind: 'beat', need: 1, points: 0, chops: 0, misses: 0, done: false, cancelled: false, gentle: false, creaked: false,
    s: 0, sweepS, band, armed: false, on: false,
    last: /** @type {null|'clean'|'early'|'late'} */ (null),
  };
  const ringOf = (/** @type {number} */ s) => CHOP_ACT.ringFrom - (span * Math.min(1, s / sweepS));
  const inBand = () => Math.abs(ringOf(st.s) - 1) <= st.band;
  return {
    state: st,
    get progress() { return st.done ? 1 : 0; },
    get ring() { return ringOf(st.s); },
    get inBand() { return inBand(); },
    get swing() { return 0; },
    get landsIn() { return 0; },
    /**
     * @param {number} dt
     * @param {{ attack?: boolean }} input
     */
    tick(dt, { attack = false } = {}) {
      if (st.done || st.cancelled) return;
      // The press that started the act is not a press at the ring.
      if (!st.armed) { st.armed = true; return; }
      if (Number.isFinite(dt) && dt > 0) st.s += dt;
      if (st.s >= sweepS) { st.s = 0; st.misses++; st.last = 'late'; }
      st.on = inBand();
      if (!attack) return;
      st.chops++;
      if (inBand()) { st.points = 1; st.done = true; st.last = 'clean'; return; }
      st.last = ringOf(st.s) < 1 ? 'late' : 'early';
      st.s = 0; st.misses++; st.on = false;
    },
    cancel() { st.cancelled = true; },
    report() {
      if (!st.done) return null;
      return { strikes: outcome, glints: 0, clean: false };
    },
  };
}
