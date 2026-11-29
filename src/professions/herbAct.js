// @ts-check
import { HERB_ACT, BASKET_ACT } from '../net/professionLaw.js';
import { firmActMult } from '../characters/firmamentLive.js';

export const BASKET_SPOTS = Object.freeze([
  Object.freeze([0.18, 0.32]), Object.freeze([0.5, 0.2]), Object.freeze([0.82, 0.36]), Object.freeze([0.3, 0.72]), Object.freeze([0.7, 0.7]),
]);
const turnDeg = (a, b) => { let d = (a - b) % 360; if (d > 180) d -= 360; if (d < -180) d += 360; return Math.abs(d); };

/** @param {{ kind: 'hand'|'steady'|'basket', band?: number, botanist?: boolean, master?: boolean, gentle?: boolean, wet?: boolean, rng?: () => number }} o */
export function createHerbAct({ kind, band = 1, botanist = false, master = false, gentle = false, wet = false, rng = Math.random }) {
  const sky = firmActMult('herbalism');
  const window = HERB_ACT.steadyDeg * band * (botanist ? HERB_ACT.botanist : 1) * sky * (wet ? HERB_ACT.wet : 1);
  const glint = (master ? BASKET_ACT.masterGlintS : BASKET_ACT.glintS) * band * sky;
  const length = kind === 'hand' ? HERB_ACT.commonS : kind === 'steady' ? HERB_ACT.steadyS : BASKET_ACT.finds * (glint + BASKET_ACT.gapS) + BASKET_ACT.gapS;
  const st = {
    kind, t: 0, length, done: false, cancelled: false, bruised: false, window, gentle,
    find: 0, spot: -1, showing: 0, finds: 0, gap: BASKET_ACT.gapS, glint, early: false, hits: /** @type {boolean[]} */ ([]),
    from: /** @type {{ yaw: number, pitch: number, x: number, z: number }|null} */ (null),
  };
  const pickSpot = () => { let s; do s = Math.floor(rng() * BASKET_SPOTS.length); while (s === st.spot && BASKET_SPOTS.length > 1); return s; };

  return {
    state: st,
    get progress() { return Math.min(1, st.t / st.length); },
    /**
     * @param {number} dt
     * @param {{ held?: boolean, attack?: boolean, view?: { yaw: number, pitch: number }, pos?: { x: number, z: number } }} input
     */
    tick(dt, { held = true, attack = false, view = { yaw: 0, pitch: 0 }, pos = { x: 0, z: 0 } } = {}) {
      if (st.done || st.cancelled) return st;
      const step = Math.max(0, Math.min(0.25, Number(dt) || 0));
      if (kind === 'steady') {
        if (!held) { st.cancelled = true; return st; }
        st.from ??= { yaw: view.yaw, pitch: view.pitch, x: pos.x, z: pos.z };
        const turned = Math.max(turnDeg(view.yaw, st.from.yaw), Math.abs(view.pitch - st.from.pitch));
        const moved = Math.hypot(pos.x - st.from.x, pos.z - st.from.z);
        if (!gentle && (turned > st.window || moved > HERB_ACT.moveM)) st.bruised = true;
      }
      if (kind === 'basket') {
        if (st.spot < 0) {
          if (!gentle && attack && st.find < BASKET_ACT.finds) st.early = true;
          st.gap -= step;
          if (st.gap <= 0 && st.find < BASKET_ACT.finds) { st.spot = pickSpot(); st.showing = 0; }
        } else {
          st.showing += step;
          const hit = !gentle && attack && !st.early;
          if (hit || st.early || st.showing >= st.glint) {
            st.hits.push(hit);
            if (hit) st.finds++;
            st.find++;
            st.spot = -1;
            st.gap = BASKET_ACT.gapS;
            st.early = false;
          }
        }
        st.t += step;
        if (st.find >= BASKET_ACT.finds && st.spot < 0) st.done = true;
        return st;
      }
      st.t += step;
      if (st.t >= st.length) st.done = true;
      return st;
    },
    cancel() { if (!st.done) st.cancelled = true; return st; },
    report() {
      if (!st.done || st.cancelled) return null;
      if (kind === 'basket') return { finds: gentle ? 0 : st.finds };
      if (kind === 'steady') return { clean: !gentle && !st.bruised, bruised: !gentle && st.bruised };
      return { clean: false, bruised: false };
    },
  };
}
