// @ts-check
// The hour's exhibition schedule, shared by the offline game and the relay: the same hour is the same bout on
// every screen.
import { seededRng } from '../weather/wind.js';
import { ARENA_LADDER_SPEC, ARENA_BEAST_TIER, ARENA_TIER_BOUTS } from './arenaLaw.js';

export const EXHIBITION_START_MINUTES = 20;
export const EXHIBITION_HOURS = Object.freeze([8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21]);
export const ARENA_SEED = 0x41524e32;

export function arenaHash(n, salt = 0) {
  let s = (Math.imul((n | 0) ^ ARENA_SEED, 0x9e3779b1) + Math.imul((salt | 0) + 1, 0x85ebca6b)) >>> 0 || 1;
  for (let i = 0; i < 4; i++) { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; }
  return s >>> 0;
}

export const hourIndexOf = (gameMinutes) => Math.floor(Math.max(0, Number(gameMinutes) || 0) / 60);
export function exhibitionFor(gameMinutes) {
  const hour = hourIndexOf(gameMinutes);
  const hod = hour % 24;
  if (!EXHIBITION_HOURS.includes(hod)) return null;
  const seed = arenaHash(hour, 1);
  const rng = seededRng(seed);
  const tier = Math.floor(rng() * 8);
  const pool = ARENA_LADDER_SPEC[tier].slice(0, ARENA_TIER_BOUTS).map((b) => ({ mobile: b[0][0], level: b[0][1] }));
  const i = Math.floor(rng() * pool.length);
  let j = Math.floor(rng() * (pool.length - 1));
  if (j >= i) j++;
  const minute = (Math.max(0, Number(gameMinutes) || 0)) - hour * 60;
  return { hour, seed, tier, opponents: [pool[i], pool[j]], startsAt: hour * 60, open: minute < EXHIBITION_START_MINUTES, beasts: tier === ARENA_BEAST_TIER };
}

// The first eight hex digits are the bout seed (arenaBoutSeed in arenaBrain.js).
export const exhibitionBoutId = (hour) => arenaHash(hour, 1).toString(16).padStart(8, '0') + ((Math.floor(Number(hour) || 0) >>> 0).toString(16).padStart(8, '0'));
export function exhibitionOpening(hour, nowMinutes) {
  if (!Number.isSafeInteger(hour) || hourIndexOf(nowMinutes) !== hour) return null;
  const ex = exhibitionFor(nowMinutes);
  return ex && ex.open ? ex : null;
}
export const EXHIBITION_KEPT_HOURS = 24;
export const exhibitionAdmits = (hour, nowMinutes) => { const now = hourIndexOf(nowMinutes); return Number.isSafeInteger(hour) && hour >= now - EXHIBITION_KEPT_HOURS - 1 && hour <= now + 1; };
