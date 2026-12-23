// @ts-check
// Player-facing words for street crimes (justice/street/streetCrimeHost.js).
import { t } from '../../ui/textManager.js';

/** @param {string[]} list @param {() => number} rng */
const pick = (list, rng) => list[Math.floor(Math.max(0, Math.min(0.999999, rng())) * list.length)];

export const STREET_TEXT = {
  mugTitle: () => t('street.mug.title', 'Mug them?'),
  mugAsk: (/** @type {string} */ who, /** @type {number} */ pct) => t('street.mug.ask', 'Point your weapon at {who} and demand their purse. Your chance: about {pct}%. If they refuse, they shout for the watch, and the watch calls it assault.', { who, pct }),
  mugGo: () => t('street.mug.go', 'Demand the purse'),
  mugStay: () => t('street.mug.stay', 'Leave them be'),
  mugGot: (/** @type {string} */ who, /** @type {number} */ gold) => t('street.mug.got', '{who} hands over {gold} gold with shaking hands.', { who, gold }),
  mugSugar: () => t('street.mug.sugar', 'There was a twist of moon sugar in the purse too.'),
  mugRefused: (/** @type {string} */ who) => t('street.mug.refused', '{who} screams for the watch!', { who }),
  mugWatch: () => t('street.mug.watch', 'Someone saw that. The watch is coming.'),
  mugGuard: () => t('street.mug.guard', "You'd be mugging the watch itself. Not today."),
  mugAgain: (/** @type {string} */ who) => t('street.mug.again', '{who} is already watching you and keeps a hand on their purse.', { who }),

  racketTitle: () => t('street.racket.title', 'Demand protection money?'),
  racketAsk: (/** @type {string} */ shop, /** @type {number} */ pct, /** @type {number} */ gold) => t('street.racket.ask', 'Lean on the keeper of {shop}: they pay you to keep their shop "safe". Your chance: about {pct}%. If they agree, they owe you {gold} gold a day, and you collect it here. If they refuse, they call the watch.', { shop, pct, gold }),
  racketGo: () => t('street.racket.go', 'Lean on them'),
  racketStay: () => t('street.racket.stay', 'Not now'),
  racketYes: (/** @type {string} */ shop, /** @type {number} */ gold, /** @type {number} */ days) => t('street.racket.yes', '"Fine! Fine. {gold} gold a day." {shop} pays you now. Come back in Steal mode to collect, up to {days} days\' worth at a time.', { shop, gold, days }),
  racketSugar: () => t('street.racket.sugar', 'An alchemist pays part of it in moon sugar.'),
  racketNo: () => t('street.racket.no', '"Get out! Guards! GUARDS!"'),
  racketFull: (/** @type {number} */ most) => t('street.racket.full', 'You already lean on {most} shops. You can\'t watch any more than that.', { most }),
  racketPaid: (/** @type {number} */ days, /** @type {number} */ gold) => t('street.racket.paid', 'The keeper counts out {days} days of protection money without a word: {gold} gold.', { days, gold }),
  racketPaidSugar: () => t('street.racket.paidSugar', 'A twist of moon sugar comes with it.'),
  racketEmpty: () => t('street.racket.empty', '"You were here today. There\'s nothing more until tomorrow."'),
  racketInformed: () => t('street.racket.informed', 'The keeper went to the watch. They were waiting for you. This shop won\'t pay you again.'),
  racketCount: (/** @type {number} */ n) => t('street.racket.count', 'Shops paying you: {n}.', { n }),

  sugarPalmed: () => t('street.sugar.palmed', 'You palm a twist of moon sugar. In Steal mode, click someone to offer it to them.'),
  sugarSold: (/** @type {string} */ who, /** @type {number} */ gold) => t('street.sugar.sold', '{who} pays {gold} gold for the moon sugar.', { who, gold }),
  sugarGuard: () => t('street.sugar.guard', '"Moon sugar? You\'re offering moon sugar to the WATCH?"'),
  sugarSeen: () => t('street.sugar.seen', 'Someone saw the trade. The watch is coming for the smuggler.'),
  sugarRefused: (/** @type {string} */ who) => t('street.sugar.refused', '{who} backs away from you. They want nothing from you.', { who }),
  sugarNotHere: () => t('street.sugar.notHere', 'Nobody here wants it. Take it to a town or a tavern.'),
  sugarSpiked: (/** @type {string} */ place) => t('street.sugar.spiked', 'You stir the moon sugar into the keg at {place}. Soon the whole room is giggling. While it lasts, their purses are yours for the lifting in Steal mode.', { place }),
  sugarSpikedToday: () => t('street.sugar.spikedToday', 'This keg is sweet enough already. Try again tomorrow.'),
  sugarSpikeCaught: () => t('street.sugar.spikeCaught', '"Oi! What are you putting in my keg?" The innkeeper calls the watch.'),
  sugarLifted: (/** @type {string} */ who, /** @type {number} */ gold) => t('street.sugar.lifted', '{who} is too busy giggling to notice you lift {gold} gold.', { who, gold }),
  sugarLiftedAlready: (/** @type {string} */ who) => t('street.sugar.liftedAlready', '{who} has nothing left to lift.', { who }),
  pocketSugar: () => t('street.pocket.sugar', 'You also find a twist of moon sugar.'),
  someone: () => t('street.someone', 'Someone'),
};

/** @param {() => number} rng */
export function buyerLine(rng) {
  return pick([
    t('street.buyer.1', '"Sweet Mara! My teeth are singing."'),
    t('street.buyer.2', '"The moons are talking to me. They say hello."'),
    t('street.buyer.3', '"I can taste colours. Blue is very good."'),
    t('street.buyer.4', '"Don\'t tell my mother. Do tell my mother. I love my mother."'),
    t('street.buyer.5', '"Is the ground supposed to be this friendly?"'),
    t('street.buyer.6', '"I\'m going to go and hug a horse."'),
  ], rng);
}

/** @param {() => number} rng */
export function giggleLine(rng) {
  return pick([
    t('street.giggle.1', 'Someone at the bar is laughing at a spoon.'),
    t('street.giggle.2', 'A patron tries to dance on the table and falls off it, delighted.'),
    t('street.giggle.3', 'Two drinkers swear eternal friendship, then forget each other\'s names.'),
    t('street.giggle.4', 'The bard keeps playing the same three notes. Nobody minds.'),
    t('street.giggle.5', 'A patron is telling the fireplace their life story.'),
  ], rng);
}
