// @ts-check
// Stamina on a journey. While a journey walks the player outdoors, a game minute costs a travel day's share of the
// fatigue bar instead of the stride's exertion: running costs no more than walking (the clock is the speed), and a
// full bar lasts at least JOURNEY_DAY_HOURS; a character whose plain walk lasts longer keeps the walk's cost. A night
// slept at one's own camp makes the next travel day cheaper (road-rested). Swimming and climbing keep their normal
// cost (world/worldTick.js). A heavy load shortens the day instead of draining on top of it: Roleplay Realism's
// encumbrance round skips a journey and registers its overload here (mods/rrInstall.js).

import { maxFatigue, FATIGUE_LOSS, FATIGUE_DRAIN_SCALE } from '../characters/statMods.js';

export const JOURNEY_DAY_HOURS = Object.freeze({ road: 16, open: 12 });
export const ROAD_RESTED_HOURS = 16;
// The share of the journey cost a road-rested traveller pays: 0.75 stretches a road day from 16 to about 21 hours.
export const ROAD_RESTED_SHARE = 0.75;
// Minutes one tick may charge at once, so a long hitch cannot empty the bar in a frame.
export const JOURNEY_MINUTES_MAX = 10;
// What a minute of plain walking costs outside a journey (world/worldTick.js); a journey minute never costs more.
export const WALK_MINUTE_COST = Math.trunc(FATIGUE_LOSS.Default * FATIGUE_DRAIN_SCALE);

export const JOURNEY_STAMINA_TEXT = Object.freeze({
  roadRested: 'You wake rested and ready for the road.',
  worn: 'You are worn out from the road.',
  ask: 'Make camp here for the night?',
  noGear: 'Carry a Campfire or a Bedroll to make camp.',
});

/** @type {null | (() => ({ onRoad: boolean } | null))} */
let reader = null;

/** The world registers who answers whether a journey walks the player outdoors right now, and whether on a road. */
export function setJourneyReader(fn) { reader = typeof fn === 'function' ? fn : null; }

/** @type {null | ((entity: any) => number)} */
let loadReader = null;
/** Who answers how far over the load limit the character is (0 when not), read as a share of extra journey cost. */
export function setJourneyLoadReader(fn) { loadReader = typeof fn === 'function' ? fn : null; }
const loadOf = (entity) => {
  let v = 0;
  try { v = Number(loadReader?.(entity)) || 0; } catch { v = 0; }
  return Math.max(0, v);
};

/** @returns {{ onRoad: boolean } | null} */
export function journeyNow() {
  try { return reader?.() ?? null; } catch { return null; }
}

export const roadRested = (entity, now) => Number.isFinite(entity?._roadRestedUntil) && entity._roadRestedUntil > now;

// Kept off the save on purpose: a reload loses at most one day's discount.
export function noteRoadNight(entity, now) {
  if (!entity || !Number.isFinite(now)) return false;
  entity._roadRestedUntil = now + ROAD_RESTED_HOURS * 60;
  return true;
}

/**
 * Whole fatigue points to drain for `minutes` of journey walking. The fraction carries on the entity between ticks.
 * @param {any} entity
 * @param {{ onRoad?: boolean, minutes?: number, now?: number, multiplier?: number }} o
 */
export function journeyDrain(entity, { onRoad = true, minutes = 1, now = 0, multiplier = 1 } = {}) {
  const span = Math.max(0, Math.min(JOURNEY_MINUTES_MAX, Math.floor(Number(minutes) || 0)));
  if (!entity || span <= 0) return 0;
  const hours = onRoad ? JOURNEY_DAY_HOURS.road : JOURNEY_DAY_HOURS.open;
  let per = Math.min(maxFatigue(entity) / (hours * 60), WALK_MINUTE_COST);
  if (roadRested(entity, now)) per *= ROAD_RESTED_SHARE;
  per *= 1 + loadOf(entity);
  per *= Number.isFinite(multiplier) && multiplier >= 0 ? multiplier : 1;
  const owed = (Number.isFinite(entity._journeyCarry) ? entity._journeyCarry : 0) + per * span;
  const whole = Math.floor(owed);
  entity._journeyCarry = owed - whole;
  return whole;
}
