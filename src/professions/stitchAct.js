// @ts-check
import { STITCH_ACT, beatAt, onBeat } from '../net/recipeLaw.js';

// The most a press is judged past the act's last frame, in seconds.
export const PRESS_LEAD_MAX_S = 0.1;

/** @param {{ band?: number, gentle?: boolean }} [opts] */
export function createStitchAct({ band = 1, gentle = false } = {}) {
  const st = { kind: 'stitch', t: 0, w: STITCH_ACT.bandW * band, stitches: /** @type {boolean[]} */ ([]), lastAt: -Infinity, done: false };
  return {
    state: st,
    get beat() { return beatAt(st.t); },
    get onBeat() { return onBeat(beatAt(st.t), st.w); },
    tick(dt) { if (!st.done && Number.isFinite(dt) && dt > 0) st.t += dt; },
    stitch(lead = 0) {
      const at = st.t + Math.max(0, Math.min(PRESS_LEAD_MAX_S, Number(lead) || 0));
      if (st.done || at - st.lastAt < STITCH_ACT.gapS) return null;
      const hit = !gentle && onBeat(beatAt(at), st.w);
      st.stitches.push(hit);
      st.lastAt = at;
      if (st.stitches.length >= STITCH_ACT.stitches) st.done = true;
      return hit;
    },
    cancel() { st.done = true; },
    report() {
      const hits = st.stitches.filter(Boolean).length;
      return { stitches: st.stitches.length, hits, clean: !gentle && st.stitches.length >= STITCH_ACT.stitches && hits === st.stitches.length };
    },
  };
}
