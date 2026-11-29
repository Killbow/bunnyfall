// @ts-check
import { MINE_ACT, strikesFor } from '../net/professionLaw.js';
import { MELEE_HIT_SHARE } from '../characters/weaponStates.js';

const MINE_REST_S = MINE_ACT.swingS * (1 - MELEE_HIT_SHARE);

export const MINE_POINTS = Object.freeze([
  Object.freeze([0, 0]), Object.freeze([-5, 2.5]), Object.freeze([5, 2.5]), Object.freeze([-4, -2.5]), Object.freeze([4, -2.5]),
]);
/**
 * @param {{ yaw: number, pitch: number }|null} aim
 * @param {readonly number[]} point
 */
export const aimOff = (aim, point) => Math.hypot((aim?.yaw ?? 99) - point[0], (aim?.pitch ?? 99) - point[1]);

/** @param {{ tier: number, band?: number, master?: boolean, gentle?: boolean, rng?: () => number }} o */
export function createMineAct({ tier, band = 1, master = false, gentle = false, rng = Math.random }) {
  const glintS = (master ? MINE_ACT.masterGlintS : MINE_ACT.glintS) * band;
  const need = strikesFor(tier);
  const st = {
    kind: 'mine', need, points: 0, strikes: 0, glints: 0, done: false, cancelled: false, gentle,
    glint: -1, glintLeft: 0, glintS, swing: 0, landed: 0,
    last: /** @type {null|'glint'|'plain'} */ (null),
    aim: /** @type {{ yaw: number, pitch: number }|null} */ (null),
  };
  const moveGlint = () => {
    if (gentle) { st.glint = -1; return; }
    let g;
    do g = Math.floor(rng() * MINE_POINTS.length); while (g === st.glint && MINE_POINTS.length > 1);
    st.glint = g;
    st.glintLeft = glintS;
  };
  moveGlint();

  return {
    state: st,
    get progress() { return Math.min(1, st.points / st.need); },
    get swing() { return st.swing > 0 ? st.swing / MINE_ACT.swingS : 0; },
    get landsIn() { return Math.max(0, st.swing - MINE_REST_S); },
    /**
     * @param {number} dt
     * @param {{ attack?: boolean, aim?: { yaw: number, pitch: number }|null }} input
     */
    tick(dt, { attack = false, aim = null } = {}) {
      const aloft = st.swing > MINE_REST_S;
      st.swing = Math.max(0, st.swing - dt);
      // The landing is counted before a press can begin the next swing.
      if (aloft && !(st.swing > MINE_REST_S)) st.landed++;
      if (st.done || st.cancelled) return;
      st.aim = aim;
      if (!gentle) { st.glintLeft -= dt; if (st.glintLeft <= 0) moveGlint(); }
      if (!attack || st.swing > 0) return;
      st.swing = MINE_ACT.swingS;
      const onGlint = !gentle && st.glint >= 0 && aimOff(aim, MINE_POINTS[st.glint]) <= MINE_ACT.radiusDeg;
      st.strikes++;
      st.points += onGlint ? 2 : 1;
      if (onGlint) st.glints++;
      st.last = onGlint ? 'glint' : 'plain';
      if (st.points >= st.need) { st.done = true; return; }
      moveGlint();
    },
    cancel() { st.cancelled = true; },
    report() {
      if (!st.done) return null;
      return { strikes: st.strikes, glints: st.glints, clean: !gentle && st.glints === st.strikes };
    },
  };
}
