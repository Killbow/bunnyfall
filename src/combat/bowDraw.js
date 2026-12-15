// @ts-check
// R5.4 (fix plan R5.4, 13 C8, owner decision D22; RNG-04, RNG-05): the draw is the archer's price, in both draw modes,
// and a shaft is priced when it is loosed, not when it lands. The numbers are RANGED.DRAW (./balance/ranged.js).
// - BowDrawback on: the player draws (StrikeUp) and releases; the draw is the ticks held, as before.
// - BowDrawback off: the bow rests drawn once its recovery ends, and that rest is the draw. A held button (or a press
//   made while the bow recovers) looses the shot once the draw is full; it never fires an undrawn snap shot.
// A draw-priced bow keeps RANGED.DRAW.recovery of the classic recovery, since the draw now takes the time.
import { rrModule, rrIsBow } from '../mods/rrRealism.js';
import { RANGED } from './balance/ranged.js';
import { CLASSIC_UPDATE_INTERVAL, getBowCooldownTime } from '../characters/weaponStates.js';

/** The ticks (62.5 ms) of draw a shot needs for full damage: 8 at 500 ms. */
export const BOW_FULL_DRAW_TICKS = Math.ceil(RANGED.DRAW.fullDrawMs / (CLASSIC_UPDATE_INTERVAL * 1000));

/** The draw prices this weapon's shot: a Short or Long Bow while RR advanced archery is on (online it always is). */
export const drawPriced = (weapon) => !!weapon && rrIsBow(weapon) && rrModule('advancedArchery');

/** Seconds of recovery after a shot from this weapon, for the plain bows (the crossbow and ballista have their own). */
export const bowRecovery = (liveSpeed, weapon) => getBowCooldownTime(liveSpeed) * (drawPriced(weapon) ? RANGED.DRAW.recovery : 1);

/**
 * BowDrawback off: the time the bow has rested drawn since its recovery ended, in game ms (the machine's clock stops
 * while the game is paused), up to RANGED.DRAW.restedMaxMs. 0 while it still recovers or is not idle.
 * @param {{ state: string, now: number, cooldownUntil: number }} m
 */
export function restedDrawMs(m) {
  if (!m || m.state !== 'Idle' || !(m.now >= m.cooldownUntil)) return 0;
  return Math.min(RANGED.DRAW.restedMaxMs, Math.trunc((m.now - m.cooldownUntil) * 1000));
}

/** @param {{ state: string, now: number, cooldownUntil: number }} m */
export const restedDrawFull = (m) => restedDrawMs(m) >= RANGED.DRAW.fullDrawMs;

/**
 * The draw the bow holds now, in game ms: the held draw (StrikeUp, BowDrawback on) or the rest (BowDrawback off).
 * @param {{ state: string, now: number, cooldownUntil: number, ticks?: number, tick?: number }} m
 */
export function heldDrawMs(m) {
  if (m?.state === 'StrikeUp') return Math.trunc((m.ticks ?? 0) * (m.tick ?? CLASSIC_UPDATE_INTERVAL) * 1000);
  return restedDrawMs(m);
}

/** F4 (renaissance FEEL-04): true once, on the frame a draw reaches full damage, so the game can mark it with a sound
 *  and the crosshair. A draw that starts already full (the first frame seen) is not marked. */
export function createFullDrawCue(full = RANGED.DRAW.fullDrawMs) {
  let was = Infinity;
  return (/** @type {number} */ ms) => { const due = was < full && ms >= full; was = ms; return due; };
}

// The last release, taken by the shaft it looses (the 'hit' frame fires it two ticks later, and the recovery keeps a
// second release from landing in between). A release whose shot never flies (no ammunition) is overwritten by the next.
/** @type {{ weapon: any, drawMs: number } | null} */
let _release = null;

/** The player loosed `weapon` after a draw of `drawMs`. */
export function noteRelease(weapon, drawMs) {
  _release = weapon ? { weapon, drawMs: Math.max(0, Math.trunc(drawMs) || 0) } : null;
}

/**
 * The shaft `weapon` is firing takes its release: `{ drawMs }`, or null when the release was not this weapon's.
 * @returns {{ drawMs: number } | null}
 */
export function takeRelease(weapon) {
  const r = _release;
  if (!r || !weapon || r.weapon !== weapon) return null;
  _release = null;
  return { drawMs: r.drawMs };
}
