// @ts-check
// A gust bomb on a foe another client runs: the thrower sends the push to the foe's owner on the hit path a parry's
// hold takes (combat/parryRelay.js), and the owner throws its own foe. Only directions and a speed travel, never
// positions, so the two clients' scene origins need not agree. Card: tools/codex/cards/gadgets.md.
import { throwFoe, holdFoe } from '../../combat/kits/kitCore.js';
import { tacticsNow } from '../../ai/tacticsClock.js';
import { GUST } from './gadgetIds.js';

// The farthest a thrower may stand from the foe: a full throw plus the gust's reach, with slack for the stream delay.
export const GUST_OWNER_REACH_M = 34;
// One push per foe in this window, however many records arrive.
export const GUST_OWNER_GAP_S = 0.5;

/** The fields the thrower sends for a puppet foe. @param {number[]} away unit ground direction @param {number} speed */
export function gustFields(away, speed) {
  return { gu: 1, dx: Math.round(away[0] * 1000) / 1000, dz: Math.round(away[2] * 1000) / 1000, sp: Math.round(speed * 100) / 100 };
}

/**
 * The owner's side: push its foe `f` for the gust record `data` from a peer standing at `peerFeet`.
 * @param {any} f @param {any} data @param {{ peerFeet?: number[] | null, now?: number }} [o]
 */
export function ownerGust(f, data, { peerFeet = null, now = tacticsNow() } = {}) {
  if (!f?.ai || f.dead || f.puppet || data?.gu !== 1) return false;
  const dx = Number(data.dx), dz = Number(data.dz), sp = Number(data.sp), l = Math.hypot(dx, dz);
  if (!Number.isFinite(l) || l < 0.9 || l > 1.1 || !Number.isFinite(sp) || sp <= 0) return false;
  const feet = f.ai.feet;
  if (!Array.isArray(peerFeet) || !Array.isArray(feet) || Math.hypot(peerFeet[0] - feet[0], peerFeet[1] - feet[1], peerFeet[2] - feet[2]) > GUST_OWNER_REACH_M) return false;
  if (Number.isFinite(f._gustAt) && now - f._gustAt < GUST_OWNER_GAP_S) return false;
  f._gustAt = now;
  throwFoe(f, [dx / l, 0.55, dz / l], Math.min(sp, GUST.foeSpeed));
  holdFoe(f, GUST.daze);
  return true;
}
