// @ts-check
import { sharedClassicMinutes, wallMsForClassicMinutes } from '../wire.js';
import { dateFromClassicMinutes, dateToClassicMinutes, seasonValue, SEASONS, MINUTES_PER_DAY, DAYS_PER_MONTH } from '../../world/gameDate.js';

const C = Object.freeze({ Desert: 224, Desert2: 225, Mountain: 226, Rainforest: 227, Swamp: 228, Subtropical: 229, MountainWoods: 230, Woodlands: 231, HauntedWoodlands: 232 });
const { Fall, Spring, Summer } = SEASONS;

/** @typedef {{ id: string, seconds: number, material: string|null, yield: number, climates?: readonly number[], seasons?: readonly number[] }} FarmSeed */
/** @type {ReadonlyArray<FarmSeed>} */
export const FARM_SEEDS = Object.freeze([
  Object.freeze({ id: 'grain', seconds: 6 * 3600, material: 'food:grain', yield: 2 }),
  Object.freeze({ id: 'mushroom', seconds: 12 * 3600, material: 'food:mushroom', yield: 3 }),
  Object.freeze({ id: 'herbs', seconds: 18 * 3600, material: null, yield: 2 }),
  Object.freeze({ id: 'corn', seconds: 8 * 3600, material: 'food:corn', yield: 2, climates: [C.Mountain, C.MountainWoods, C.Woodlands], seasons: [Summer, Fall] }),
  Object.freeze({ id: 'cabbage', seconds: 10 * 3600, material: 'food:cabbage', yield: 2, climates: [C.Woodlands, C.Mountain, C.MountainWoods, C.HauntedWoodlands], seasons: [Spring, Fall] }),
  Object.freeze({ id: 'tomato', seconds: 12 * 3600, material: 'food:tomato', yield: 3, climates: [C.Subtropical, C.Woodlands, C.Rainforest], seasons: [Summer] }),
  Object.freeze({ id: 'sunflower', seconds: 14 * 3600, material: 'food:sunseed', yield: 3, climates: [C.Subtropical, C.Woodlands, C.Desert2], seasons: [Summer] }),
  Object.freeze({ id: 'berries', seconds: 16 * 3600, material: 'food:berries', yield: 3, climates: [C.Woodlands, C.Mountain, C.MountainWoods, C.HauntedWoodlands, C.Swamp], seasons: [Summer, Fall] }),
  Object.freeze({ id: 'root', seconds: 16 * 3600, material: 'food:root', yield: 2, climates: [C.Desert, C.Desert2, C.Mountain], seasons: [Spring, Summer, Fall] }),
  Object.freeze({ id: 'flax', seconds: 20 * 3600, material: 'food:flax', yield: 2, climates: [C.Woodlands, C.Swamp, C.HauntedWoodlands, C.Rainforest], seasons: [Spring, Summer] }),
  Object.freeze({ id: 'gourd', seconds: 24 * 3600, material: 'food:gourd', yield: 2, climates: [C.Woodlands, C.Subtropical, C.Swamp], seasons: [Fall] }),
  Object.freeze({ id: 'grapes', seconds: 30 * 3600, material: 'food:grapes', yield: 4, climates: [C.Rainforest, C.Swamp, C.Subtropical], seasons: [Summer, Fall] }),
]);
/** @type {readonly string[]} */
export const FARM_SEED_IDS = Object.freeze(FARM_SEEDS.map((s) => s.id));
export const farmSeed = (id) => FARM_SEEDS.find((s) => s.id === id) ?? null;

export function seedGrowsIn(seed, climate) {
  if (!seed) return false;
  if (!seed.climates) return true;
  return Number.isFinite(climate) && seed.climates.includes(climate);
}
export const seedsFor = (climate) => FARM_SEEDS.filter((s) => seedGrowsIn(s, climate));

export const SEASON_OFF = .7, SEASON_WINTER = .4;
const SEASON_CLASSIC_MIN = 3 * DAYS_PER_MONTH * MINUTES_PER_DAY;
const SEASON_REAL_S = SEASON_CLASSIC_MIN / 12;

export const farmSeason = (nowS) => seasonValue(dateFromClassicMinutes(Math.floor(sharedClassicMinutes(nowS * 1000))));
export function seasonPace(seed, season) {
  if (!seed?.seasons) return 1;
  if (seed.seasons.includes(season)) return 1;
  return season === SEASONS.Winter ? SEASON_WINTER : SEASON_OFF;
}

export function seasonGrowth(seed, a, b, hardy = false) {
  if (!(b > a)) return 0;
  if (!seed?.seasons) return b - a;
  let t = a, grown = 0;
  for (let guard = 0; t < b && guard < 400; guard++) {
    const d = dateFromClassicMinutes(Math.floor(sharedClassicMinutes(t * 1000)));
    const nextMonth = d.month >= 11 ? { year: d.year + 1, month: 0 } : { year: d.year, month: d.month + 1 };
    const end = Math.min(b, Math.max(t + 1, wallMsForClassicMinutes(dateToClassicMinutes({ ...nextMonth, day: 0, hour: 0, minute: 0 })) / 1000));
    const pace = seasonPace(seed, seasonValue(d));
    grown += (end - t) * (hardy ? 1 - (1 - pace) / 2 : pace);
    t = end;
  }
  return grown;
}
export { SEASON_REAL_S, SEASONS };
