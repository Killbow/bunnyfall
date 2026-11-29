// @ts-check
import { HERB_TABLES } from './nodeLaw.js';
import { herbKey } from './professionLaw.js';

export const FARMS_MAX = 3;
export const FARM_PRICE = 6000;
export const CHORE_BONUS = 0.5;
export const FARM_DAYS_MAX = 7;

export const CROPS = Object.freeze([
  Object.freeze({ key: 'food', name: 'Food', base: 6, note: 'Apples, eggs, meat, mushrooms, grain and milk' }),
  Object.freeze({ key: 'herbs', name: 'Herbs', base: 3, note: 'The common herbs of its land' }),
  Object.freeze({ key: 'hides', name: 'Hides and wool', base: 2, note: 'Wool bolts and cured leather' }),
  Object.freeze({ key: 'timber', name: 'Timber', base: 4, note: 'Pine and oak logs' }),
]);
export const CROP_KEYS = Object.freeze(CROPS.map((c) => c.key));
export const cropOf = (k) => CROPS.find((c) => c.key === k) ?? null;

const FOODS = Object.freeze(['food:apple', 'food:egg', 'food:meat', 'food:mushroom', 'food:grain', 'food:milk']);
const HIDES = Object.freeze(['cloth:wool', 'leather:cured']);
const WOODS = Object.freeze(['log:pine', 'log:oak']);

export function cropMaterial(crop, day, climate, region) {
  const pick = (list) => list[((day % list.length) + list.length) % list.length];
  if (crop === 'food') return pick(FOODS);
  if (crop === 'hides') return pick(HIDES);
  if (crop === 'timber') return pick(WOODS);
  if (crop === 'herbs') {
    const common = HERB_TABLES[climate]?.[0] ?? HERB_TABLES[Object.keys(HERB_TABLES)[0]][0];
    return herbKey(pick(common), region) ?? null;
  }
  return null;
}

export const dayYield = (crop, chores) => Math.round((cropOf(crop)?.base ?? 0) * (1 + CHORE_BONUS * Math.max(0, Math.min(6, chores | 0))));

export const FARM_WORDS = Object.freeze({
  'farm-rank': 'Only the Captain and the Officers buy farms and choose their crops.',
  'farm-full': `A Company holds at most ${FARMS_MAX} farms.`,
  'farm-taken': 'Another Company already holds that farm.',
  'farm-gold': 'Your Company\'s treasury does not hold enough gold.',
  'farm-not-ours': 'That farm is not your Company\'s.',
  'farm-chore-done': 'You already did today\'s chore at this farm.',
  'farm-bad': 'That farm request was not understood.',
});
export const farmWordText = (error) => FARM_WORDS[error] ?? 'The farm could not be changed just now.';
