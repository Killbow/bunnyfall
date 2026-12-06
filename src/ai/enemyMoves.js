import { MOBILE_TYPES } from '../characters/mobileTypes.js';

const { Spider, OrcSergeant, Werewolf, Harpy, Giant } = MOBILE_TYPES;
const profiles = {
  [Spider]: { leap: { from: 2.8, range: 5.2, r: 0.95, arc: 0.28, windup: 0.8, mult: 1.1, recovery: 0.85 } },
  [Werewolf]: {
    leap: { from: 2.8, range: 5.8, r: 1.15, arc: 0.32, windup: 0.85, mult: 1.05, follow: 'sweep' },
    sweep: { r: 2.65, windup: 0.65, mult: 1, recovery: 0.9 },
  },
  [OrcSergeant]: { lunge: { len: 2.5, halfW: 0.65, windup: 0.8, mult: 1, recovery: 0.9, fixed: true } },
  [Harpy]: { leap: { from: 3, range: 8, r: 1.25, arc: 0.55, windup: 1.15, mult: 1.1, recovery: 1.1, dive: true } },
  [Giant]: {
    slam: { r: 2.4, ahead: 0, windup: 1.1, mult: 1.2, recovery: 1 },
    sweep: { r: 3.8, windup: 0.9, mult: 1.1, recovery: 1.05 },
  },
};

export function enemyMoveProfile(mobileType, kind) {
  return profiles[mobileType]?.[kind] ?? null;
}

export function chooseEnemyMove(mobileType, { distance, reach, pressured, last, canLeap }) {
  if (profiles[mobileType]?.leap && canLeap) return 'leap';
  if (mobileType === OrcSergeant && pressured && distance <= reach + 0.3) return 'lunge';
  if (mobileType === Giant && distance <= 3.6) {
    return distance <= 2.1 && last !== 'slam' ? 'slam' : 'sweep';
  }
  return null;
}

export function applyEnemyMove(blow, mobileType) {
  const profile = enemyMoveProfile(mobileType, blow.kind);
  if (!profile || blow.sig) return blow;
  blow.dim = profile;
  blow.mult = profile.mult;
  return blow;
}
