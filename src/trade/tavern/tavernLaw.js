// @ts-check
import { assignModBundle } from '../../magic/effects.js';
import { DISH_ICON } from '../../net/recipeLaw.js';
import { t } from '../../ui/textManager.js';
import { POSE_TIP_MAX } from '../../net/wire.js';
import { TIP_AMOUNTS } from '../../net/tipLaw.js';

export const ROUND_NAME = 'A Round on the House';
export const ROUND_LUCK = 5;
export const ROUND_ROUNDS = 180;
export const ROUND_BASE_GOLD = 20;
export const ROUND_EACH_GOLD = 10;
export const ROUND_GOLD_MAX = 150;
export const TAVERN_NEAR_M = 20;
export const BUSK_TOGETHER_SHARE = 0.25;
export const BUSK_TOGETHER_MAX = 3;
export const BUSK_CROWD_SHARE = 0.1;
export const BUSK_CROWD_MAX = 6;
export const TIP_CHOICES = Object.freeze(TIP_AMOUNTS.filter((g) => g <= POSE_TIP_MAX));

export const roundPrice = (/** @type {number} */ others) => Math.min(ROUND_GOLD_MAX, ROUND_BASE_GOLD + ROUND_EACH_GOLD * Math.max(0, others | 0));
export const buskShare = (/** @type {number} */ bards, /** @type {number} */ crowd) =>
  1 + BUSK_TOGETHER_SHARE * Math.min(BUSK_TOGETHER_MAX, Math.max(0, bards | 0)) + BUSK_CROWD_SHARE * Math.min(BUSK_CROWD_MAX, Math.max(0, crowd | 0));

export function drinkRound(/** @type {any} */ entity, rolls = Math.random) {
  if (!entity) return null;
  const ids = new Set((entity.activeEffects ?? []).filter((a) => a.bundleName === ROUND_NAME && a.bundleId != null).map((a) => a.bundleId));
  if (ids.size) entity.activeEffects = entity.activeEffects.filter((a) => !ids.has(a.bundleId));
  const e = assignModBundle(entity, { name: ROUND_NAME, kind: 'fortifyAttribute', rounds: ROUND_ROUNDS, sinks: {}, rolls });
  Object.assign(e, { stat: 'luck', magnitude: ROUND_LUCK, bundleIcon: DISH_ICON });
  const sv = entity.survival;
  Object.defineProperty(e, 'quenched', { value: !!sv && Number(sv.thirst) > 0, enumerable: false });
  if (sv && typeof sv === 'object') sv.thirst = 0;
  return e;
}

export const tavernWords = {
  buy: (/** @type {number} */ gold) => t('tavern.round.buy', 'B - Buy a round for the house ({gold} gold)', { gold }),
  bought: () => t('tavern.round.bought', 'You buy a round for the house. Cups are raised all around.'),
  poor: () => t('tavern.round.poor', 'You cannot afford a round.'),
  heard: (/** @type {string} */ name) => t('tavern.round.heard', '{name} buys a round for the house. You raise your cup.', { name }),
  luck: () => t('tavern.round.luck', 'Luck +{n} for a few hours.', { n: ROUND_LUCK }),
  quenched: () => t('tavern.round.quenched', 'Your thirst is quenched.'),
  tip: (/** @type {string} */ name, /** @type {number} */ gold, /** @type {string} */ key) => t('tavern.tip.offer', '{key} - Tip {name} {gold} gold', { name, gold, key }),
  tipped: (/** @type {string} */ name, /** @type {number} */ gold) => t('tavern.tip.sent', 'You tip {name} {gold} gold.', { name, gold }),
  tipHeard: (/** @type {string} */ name, /** @type {number} */ gold) => t('tavern.tip.heardMail', '{name} tips you {gold} gold for your playing. It waits in your mailbox.', { name, gold }),
  tipNoRealm: () => t('tavern.tip.noRealm', 'Tips are paid from a character in the online realm.'),
  tipFailed: () => t('tavern.tip.failed', 'The tip could not be sent.'),
  tipUnknown: () => t('tavern.tip.unknown', 'No answer came about the tip. Check your purse before tipping again.'),
  together: (/** @type {number} */ n) => t('tavern.busk.together', 'Other bards played with you ({n}), so the house pays more.', { n }),
  crowd: (/** @type {number} */ n) => t('tavern.busk.crowd', 'Players were listening ({n}), so the house pays more.', { n }),
};
