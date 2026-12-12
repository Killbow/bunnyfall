// @ts-check
// Making camp where a journey stops for fatigue: which carried item pitches the camp. The question itself is asked by
// the camps pool (systems/survival/camps.js offerRoadCamp), which can place the item and open the rest at it.

import { isCampfireKit, isCampingEquipment } from '../systems/survival/items.js';
import { isBedroll, isEmberJar } from '../systems/survival/restItems.js';

const charges = (it) => it?.currentCondition ?? 1;

/** The item a road camp is made with: a fueled Campfire first, then a tent, an Ember Jar, and last a Bedroll. */
export function campGearOf(items) {
  const list = Array.isArray(items) ? items : [];
  const best = (is) => list.filter((it) => is(it) && charges(it) > 0).sort((a, b) => charges(b) - charges(a))[0] ?? null;
  return best(isCampfireKit) ?? best(isCampingEquipment) ?? best(isEmberJar) ?? best(isBedroll);
}
