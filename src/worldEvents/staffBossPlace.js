// @ts-check
// Where a staff event's boss (or mid boss) stands, and what it stands as when its own kind keeps failing.
// Tries 0-1 stand it 8-45 m from the biggest group of players (or the pillar when no player is placed), tries 2 and 3
// widen the ring, tries 4-5 stand it beside the runner. From STAFF_BOSS_PLACE_TRIES on, the event's first raider kind
// stands in, so a kind that cannot stand outdoors never stalls the event.

import { STAFF_EVENT_BOSS_BARRED } from '../net/staffEvent/staffEventLaw.js';

export const STAFF_BOSS_PLACE_TRIES = 6;
// A failed stand counts as a try at most once a second, so a crowded or steep spot a moment long does not swap the boss.
export const STAFF_BOSS_TRY_GAP_MS = 1000;

/**
 * @param {{ group: number[]|null, foot: number[]|null, self: number[]|null, tries: number }} o
 * @returns {{ near: number[], min: number, max: number, los: false } | null}
 */
export function staffBossSpawnAt({ group, foot, self, tries }) {
  const centre = group ?? foot;
  const t = tries % STAFF_BOSS_PLACE_TRIES;
  if (t >= 4) { const near = self ?? centre; return near ? { near, min: 4, max: 20, los: false } : null; }
  if (!centre) return null;
  if (t === 3) return { near: centre, min: 90, max: 150, los: false };
  if (t === 2) return { near: centre, min: 45, max: 90, los: false };
  return { near: centre, min: 8, max: 45, los: false };
}

/**
 * @param {{ b: number, mt: number[] }} staff
 * @param {number} tries
 */
export function staffBossKind(staff, tries) {
  if (tries < STAFF_BOSS_PLACE_TRIES) return staff.b;
  // The stand-in is the first raider kind that may be a boss (never a water creature); none, and the boss keeps trying.
  return staff.mt.find((k) => !STAFF_EVENT_BOSS_BARRED.includes(k)) ?? staff.b;
}
