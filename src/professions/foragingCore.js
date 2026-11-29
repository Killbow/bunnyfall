// @ts-check
import { CLIMATES } from '../formats/mapsTables.js';

// Random.Range on ints: the max is exclusive.
export const pickOneOf = (list, rng) => list[Math.min(list.length - 1, Math.floor(rng() * list.length))];
// C# integer division.
export const attributeAverage = (a, b) => Math.trunc((a + b) / 2);
// Bands: 39 or less is 0, 40 to 59 is 1, 60 to 79 is 2, 80 or more is 3.
export const attributeBand = (v) => (v <= 39 ? 0 : v <= 59 ? 1 : v <= 79 ? 2 : 3);

// Refused when the hour is 6 or less, or 18 or more.
export const isForagingDaylight = (hour) => !(hour <= 6 || hour >= 18);

export const isDesertClimate = (climate) => climate === CLIMATES.Desert || climate === CLIMATES.Desert2;
export const isWinterMonth = (monthValue) => monthValue >= 8 || monthValue <= 1;

// Blocks: A desert, B subtropical, C swamp or rainforest, D mountain or winter months, E the rest.
export function basketBlock(climate, monthValue) {
  if (isDesertClimate(climate)) return 'A';
  if (climate === CLIMATES.Subtropical) return 'B';
  if (climate === CLIMATES.Swamp || climate === CLIMATES.Rainforest) return 'C';
  if (climate === CLIMATES.Mountain || isWinterMonth(monthValue)) return 'D';
  return 'E';
}
const T6 = (...rows) => Object.freeze(rows.map((r) => Object.freeze(r)));
const COUNT_BD = T6([0, 0, 0, 1, 1, 2], [0, 0, 1, 1, 2, 2], [0, 1, 1, 2, 2, 3], [1, 1, 2, 2, 3, 3]);
const COUNT_CE = T6([0, 0, 1, 2, 2, 3], [0, 1, 2, 2, 3, 3], [1, 2, 2, 3, 3, 4], [2, 2, 3, 3, 4, 4]);
// Count lists are indexed by INT's band; foods 2, 3, and 4 are fruit, Mushroom, and Egg.
export const BASKET_BLOCKS = Object.freeze({
  A: Object.freeze({ counts: T6([0, 0, 0, 0, 0, 1], [0, 0, 0, 0, 1, 1], [0, 0, 0, 1, 1, 1], [0, 0, 1, 1, 1, 1]), foods: Object.freeze([2, 3, 4]), fruit: 'Orange' }),
  B: Object.freeze({ counts: COUNT_BD, foods: Object.freeze([2, 2, 3, 4]), fruit: 'Orange' }),
  C: Object.freeze({ counts: COUNT_CE, foods: Object.freeze([2, 2, 3, 4]), fruit: 'Orange' }),
  D: Object.freeze({ counts: COUNT_BD, foods: Object.freeze([2, 3, 3, 4, 4]), fruit: 'Apple' }),
  E: Object.freeze({ counts: COUNT_CE, foods: Object.freeze([2, 3, 4]), fruit: 'Apple' }),
});
