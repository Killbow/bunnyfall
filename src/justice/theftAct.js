// @ts-check
import { MINE_ACT } from '../net/professionLaw.js';
import { MINE_POINTS } from '../professions/mineAct.js';

export const THEFT_GLINTS_MIN = 3;
export const THEFT_GLINTS_MAX = 20;
export const PICKPOCKET_MASTERY = 100;

export function glintsForPickpocketSkill(skill) {
  const value = Math.max(0, Math.min(PICKPOCKET_MASTERY, Number(skill) || 0));
  const span = THEFT_GLINTS_MAX - THEFT_GLINTS_MIN;
  return Math.round(THEFT_GLINTS_MAX - (value / PICKPOCKET_MASTERY) * span);
}

/** @param {{ skill: number, rng?: () => number }} o */
export function createTheftAct({ skill, rng = Math.random }) {
  const need = glintsForPickpocketSkill(skill);
  const st = {
    kind: 'theft', need, points: 0, strikes: 0, glints: 0, done: false, detected: false,
    glint: -1, glintLeft: 0, glintS: MINE_ACT.glintS, last: /** @type {null|'glint'|'plain'} */ (null),
    aim: { yaw: 0, pitch: 0 },
  };
  const moveGlint = () => {
    const rolled = Math.floor(Math.max(0, Math.min(0.999999, Number(rng()) || 0)) * MINE_POINTS.length);
    const next = rolled === st.glint && MINE_POINTS.length > 1 ? (rolled + 1) % MINE_POINTS.length : rolled;
    st.glint = next;
    st.glintLeft = st.glintS;
  };
  const miss = () => {
    st.strikes += 1;
    st.last = 'plain';
    st.detected = true;
    st.done = true;
    st.glint = -1;
  };
  moveGlint();

  return {
    state: st,
    get progress() { return st.points / st.need; },
    get swing() { return 0; },
    tick(dt, { attack = false, hit = false } = {}) {
      if (st.done) return;
      st.glintLeft -= Math.max(0, Number(dt) || 0);
      if (st.glintLeft <= 0) { miss(); return; }
      if (!attack) return;
      st.strikes += 1;
      if (!hit) { st.last = 'plain'; st.detected = true; st.done = true; st.glint = -1; return; }
      st.last = 'glint';
      st.glints += 1;
      st.points += 1;
      if (st.points >= st.need) { st.done = true; st.glint = -1; return; }
      moveGlint();
    },
    report() {
      if (!st.done) return null;
      return { glints: st.glints, missed: st.detected, detected: st.detected, clean: !st.detected };
    },
  };
}
