// @ts-check
// BUNNYFALL (2026-12-03, cavern boss): MINING VASKARRA (docs/archive/superpowers/specs/2026-12-03-cavern-boss-design.md, "Mining
// her"). A pick pressed at one of her whole parts while she is stuck starts the ordinary hand-mining act
// (src/professions/mineAct.js) at tier 5, with no rank gate; its end sends one `bp` word (the part, the act's points) to
// the relay, which judges it (src/net/mine/mineWidowOps.js). She tearing free drops the act unsent.
// BUNNYFALL (2026-12-09, accessible boss mining): with `timing` on (the `bossTimingPress` setting), the act is one timed
// press instead (src/professions/beatAct.js): a hit sends the same `bp` a finished strike run sends (strikesFor(5)
// points), and the ring starts again on the same part while she stays stuck and the part stays whole.
import { createMineAct } from '../../professions/mineAct.js';
import { createBeatAct } from '../../professions/beatAct.js';
import { strikesFor } from '../../net/professionLaw.js';
import { t } from '../../ui/textManager.js';

export const WIDOW_MINING_TIER = 5;
export const WIDOW_MINING_TEXT = Object.freeze({
  needPick: () => t('mine.widow.needPick', 'Only a pick will bite her. Take one in hand.'),
  meter: () => t('mine.widow.meter', 'Vaskarra'),
});
// what a finished strike run at her tier scores without a glint: the one-press act's points
export const WIDOW_BEAT_POINTS = strikesFor(WIDOW_MINING_TIER);

/**
 * @param {{ host: { part: (eye: number[], dir: number[]) => number|null, parts?: () => Array<{ id: number }>, pose: () => ({ ph: string }|null) },
 *   send: (k: string, f: any) => boolean, say: (s: string) => void, hud: { setMeter: (act: any, label?: string) => void },
 *   pickHeld: () => boolean, band?: number | (() => number), rng?: () => number, timing?: () => boolean, keyWord?: () => string }} o
 *   `timing`: one timed press instead of a strike run; `keyWord`: the press's key, for the ring's line
 */
export function createWidowMining({ host, send, say, hud, pickHeld, band = 1, rng = Math.random, timing = () => false, keyWord = () => '' }) {
  /** @type {ReturnType<typeof createMineAct> | ReturnType<typeof createBeatAct> | null} */ let act = null;
  let part = -1, label = '';
  const stop = () => { act = null; part = -1; hud.setMeter(null); };
  const begin = (/** @type {number} */ p) => {
    const beat = timing() === true;
    act = beat ? createBeatAct({ outcome: WIDOW_BEAT_POINTS }) : createMineAct({ tier: WIDOW_MINING_TIER, band: typeof band === 'function' ? band() : band, rng });
    label = beat ? keyWord() : WIDOW_MINING_TEXT.meter();
    part = p;
    hud.setMeter(act, label);
  };
  const start = (/** @type {number} */ p) => {
    if (!pickHeld()) { say(WIDOW_MINING_TEXT.needPick()); return false; }
    begin(p);
    return true;
  };
  const whole = (/** @type {number} */ p) => host.parts?.().some((q) => q.id === p) ?? true;
  return {
    /** A press at her (eye, dir): true when it starts (or is) an act. */
    press(/** @type {number[]} */ eye, /** @type {number[]} */ dir) {
      if (act) return true;
      const p = host.part(eye, dir);
      return p == null ? false : start(p);
    },
    /** A press at part `p` (an activation target's): true when it starts (or is) an act. */
    pressPart(/** @type {number} */ p) {
      if (act) return true;
      return host.parts?.().some((q) => q.id === p) ? start(p) : false;
    },
    /** @param {number} dt @param {{ attack?: boolean, aim?: { yaw: number, pitch: number } | null }} input */
    frame(dt, input) {
      if (!act) return;
      if (host.pose()?.ph !== 'stuck') { stop(); return; }
      const beat = act.state.kind === 'beat';
      // a part broken under the ring (by anyone) is let go
      if (beat && !whole(part)) { stop(); return; }
      act.tick(dt, input);
      const r = act.report();
      if (!r) { hud.setMeter(act, label); return; }
      const p = part;
      stop();
      send('bp', { p, n: r.strikes + r.glints });
      if (beat && pickHeld() && whole(p)) begin(p);
    },
    active: () => !!act,
    cancel() { if (act) { act.cancel(); stop(); } },
  };
}
