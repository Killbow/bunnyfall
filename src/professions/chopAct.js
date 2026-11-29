// @ts-check
import { CHOP_ACT, chopsFor, ringBand } from '../net/professionLaw.js';
import { MELEE_HIT_SHARE } from '../characters/weaponStates.js';

const CHOP_REST_S = CHOP_ACT.swingS * (1 - MELEE_HIT_SHARE);

export const ringAt = (t) => CHOP_ACT.ringFrom - ((CHOP_ACT.ringFrom - 1) * t) / CHOP_ACT.ringS;
export const RING_PASS_S = (CHOP_ACT.ringS * (CHOP_ACT.ringFrom - CHOP_ACT.ringTo)) / (CHOP_ACT.ringFrom - 1);

/** @param {{ tier: number, rank?: number, band?: number, lumberjack?: boolean, gentle?: boolean }} o */
export function createChopAct({ tier, rank = 0, band = 1, lumberjack = false, gentle = false }) {
  const need = chopsFor(tier, lumberjack);
  const st = {
    kind: 'chop', need, points: 0, chops: 0, cuts: 0, done: false, cancelled: false, gentle,
    ring: 0, band: gentle ? 0 : ringBand(rank, band),
    swing: 0, last: /** @type {null|'clean'|'plain'} */ (null), landed: 0,
    creaked: false,
  };

  return {
    state: st,
    get progress() { return Math.min(1, st.points / st.need); },
    get ring() { return ringAt(st.ring); },
    get inBand() { return !gentle && Math.abs(ringAt(st.ring) - 1) <= st.band; },
    get swing() { return st.swing > 0 ? st.swing / CHOP_ACT.swingS : 0; },
    get landsIn() { return Math.max(0, st.swing - CHOP_REST_S); },
    /**
     * @param {number} dt
     * @param {{ attack?: boolean }} input
     */
    tick(dt, { attack = false } = {}) {
      const aloft = st.swing > CHOP_REST_S;
      st.swing = Math.max(0, st.swing - dt);
      if (aloft && !(st.swing > CHOP_REST_S)) st.landed++;
      if (st.done || st.cancelled) return;
      if (Number.isFinite(dt) && dt > 0) { st.ring += dt; if (st.ring >= RING_PASS_S) st.ring -= RING_PASS_S; }
      if (!attack || st.swing > 0) return;
      st.swing = CHOP_ACT.swingS;
      const clean = this.inBand;
      st.chops++;
      st.points += clean ? 2 : 1;
      if (clean) st.cuts++;
      st.last = clean ? 'clean' : 'plain';
      st.ring = 0;
      if (!st.creaked && st.points >= st.need * CHOP_ACT.creakAt) st.creaked = true;
      if (st.points >= st.need) st.done = true;
    },
    cancel() { st.cancelled = true; },
    report() {
      if (!st.done) return null;
      return { chops: st.chops, cuts: st.cuts, clean: !gentle && st.cuts === st.chops };
    },
  };
}
