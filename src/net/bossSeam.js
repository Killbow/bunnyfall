// @ts-check
import { newFight, joinFight, applyHit, stepBrain, stateOf, earned } from './gateBrain.js';
import { newRemnantFight, joinRemnant, applyRemnantHit, stepRemnant, remnantStateOf } from './sdRemnant.js';
import { newSerpentFight, joinSerpentFight, applySerpentHit, stepSerpentBrain, serpentStateOf, serpentEarned } from './serpentBrain.js';
import { judgeGate, judgeRemnant, judgeSerpent } from './bossRef.js';

export const BOSS_SEAM_KEYS = Object.freeze(['new', 'join', 'hit', 'step', 'stateOf', 'judge', 'earned']);

/**
 * @param {string} name
 * @param {Record<string, Function>} members
 * @returns {Readonly<Record<string, any>>}
 */
export function bossSeam(name, members) {
  /** @type {Record<string, any>} */
  const out = { name };
  for (const k of BOSS_SEAM_KEYS) {
    if (typeof members?.[k] !== 'function') throw new TypeError(`the ${name} boss keeps no ${k}`);
    out[k] = members[k];
  }
  return Object.freeze(out);
}

export const GATE_SEAM = bossSeam('gate', {
  new: ({ day, now, wrathAt, boss, md = null, pt = null, ti = null }) => newFight(day, now, wrathAt, boss, md, pt, ti),
  join: (f, sub, name, lv, now, present = null, o = {}) => joinFight(f, sub, name, lv, now, o.admits, present),
  hit: applyHit, step: stepBrain, stateOf, judge: judgeGate, earned,
});
export const SD_SEAM = bossSeam('sd', {
  new: ({ s, fi, now, mk = null }) => newRemnantFight(s, fi, now, mk),
  join: joinRemnant, hit: applyRemnantHit, step: stepRemnant, stateOf: remnantStateOf, judge: judgeRemnant, earned,
});
export const SERPENT_SEAM = bossSeam('serpent', {
  new: ({ day, now, soundAt, boss, sx, sz, yaw = 0 }) => newSerpentFight(day, now, soundAt, boss, sx, sz, yaw),
  join: (f, sub, name, lv, now, present = null, o = {}) => joinSerpentFight(f, sub, name, lv, o.hl, now, o.admits, present, o.near ?? true),
  hit: (f, sub, d, r, pose, now, _seq = null, o = {}) => applySerpentHit(f, sub, d, o.z, pose, now, r === 1),
  step: stepSerpentBrain, stateOf: serpentStateOf, judge: judgeSerpent, earned: serpentEarned,
});
