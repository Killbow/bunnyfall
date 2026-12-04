// @ts-check
// BUNNYFALL (2026-12-03, cavern boss): MINING VASKARRA (docs/superpowers/specs/2026-12-03-cavern-boss-design.md, "Mining
// her"). A pick pressed at one of her whole parts while she is stuck starts the ordinary hand-mining act
// (src/professions/mineAct.js) at tier 5, with no rank gate; its end sends one `bp` word (the part, the act's points) to
// the relay, which judges it (src/net/mine/mineWidowOps.js). She tearing free drops the act unsent.
import { createMineAct } from '../../professions/mineAct.js';
import { t } from '../../ui/textManager.js';

export const WIDOW_MINING_TIER = 5;
export const WIDOW_MINING_TEXT = Object.freeze({
  needPick: () => t('mine.widow.needPick', 'Only a pick will bite her. Take one in hand.'),
  meter: () => t('mine.widow.meter', 'Vaskarra'),
});

/**
 * @param {{ host: { part: (eye: number[], dir: number[]) => number|null, parts?: () => Array<{ id: number }>, pose: () => ({ ph: string }|null) },
 *   send: (k: string, f: any) => boolean, say: (s: string) => void, hud: { setMeter: (act: any, label?: string) => void },
 *   pickHeld: () => boolean, band?: number | (() => number), rng?: () => number }} o
 */
export function createWidowMining({ host, send, say, hud, pickHeld, band = 1, rng = Math.random }) {
  /** @type {ReturnType<typeof createMineAct> | null} */ let act = null;
  let part = -1;
  const stop = () => { act = null; part = -1; hud.setMeter(null); };
  const start = (/** @type {number} */ p) => {
    if (!pickHeld()) { say(WIDOW_MINING_TEXT.needPick()); return false; }
    act = createMineAct({ tier: WIDOW_MINING_TIER, band: typeof band === 'function' ? band() : band, rng });
    part = p;
    hud.setMeter(act, WIDOW_MINING_TEXT.meter());
    return true;
  };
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
      act.tick(dt, input);
      const r = act.report();
      if (!r) { hud.setMeter(act, WIDOW_MINING_TEXT.meter()); return; }
      const p = part;
      stop();
      send('bp', { p, n: r.strikes + r.glints });
    },
    active: () => !!act,
    cancel() { if (act) { act.cancel(); stop(); } },
  };
}
