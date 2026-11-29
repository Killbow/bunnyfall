import { t } from './textManager.js';
import { craftXp, firstCraftPays, counterMade, firstCraftXp, workFirstXp, masonXp } from '../net/recipeLaw.js';
import { creditedXp, MASON_RECIPES } from '../net/professionLaw.js';
import { scaleXp } from '../net/firmament/firmamentLaw.js';
import { focusXp, FOCUS_HALF_RANK } from '../net/craft/craftLaw.js';

/** @typedef {{ limit?: { cap: number, room: number }|null, pct?: number, focus?: boolean, rank?: number }} CraftPay */

const onFocus = (/** @type {number} */ xp, /** @type {CraftPay} */ pay) => focusXp(xp, pay?.focus ?? true, pay?.rank ?? 0);

/**
 * @param {number} xp
 * @param {CraftPay} [pay]
 */
export const paidXp = (xp, pay = {}) => creditedXp(onFocus(scaleXp(xp, pay.pct ?? 0), pay), pay.limit?.room ?? Infinity);

export const focusHalfLine = (/** @type {string} */ profession, rank = FOCUS_HALF_RANK) => t('prof.focusHalf', '{profession} is now rank {rank}. It is not your Focus, so from now on it earns half experience, but you can still raise it to the cap.', { profession, rank });

/**
 * @param {string} profession
 * @param {CraftPay|null|undefined} pay
 * @param {number} most
 */
export function capLine(profession, pay, most) {
  const limit = pay?.limit;
  if (!limit || limit.room >= most) return '';
  return t('prof.page.craft.xpTop', '{room, plural, =0 {No {profession} experience: {profession} is at Master} other {At most # {profession} experience: {profession} stops at Master}}.', { room: limit.room, profession });
}

/**
 * @param {any} r
 * @param {number} rank
 * @param {string} profession
 * @param {CraftPay} [pay]
 * @param {number} [silver]
 * @param {boolean|null} [owed]
 */
export function craftXpLine(r, rank, profession, pay = {}, silver = 0, owed = null) {
  const xp = onFocus(scaleXp(craftXp(r.tier, rank), pay.pct ?? 0), pay);
  if (owed === false) return capLine(profession, pay, xp) || t('prof.page.craft.xpMade', '{xp} {profession} experience. You have made this before, so no first-time bonus.', { xp, profession });
  const walled = counterMade(r) && silver > 0;
  const more = walled ? 0 : onFocus(firstCraftXp(r, true), pay);
  if (!counterMade(r)) {
    return capLine(profession, pay, xp + more) || (owed === true
      ? t('prof.page.craft.xpOwed', '{xp} {profession} experience, plus a {more, number} first-time bonus.', { xp, profession, more })
      : t('prof.page.craft.xpFirst', '{xp} {profession} experience, and {more, number} more the first time you make this piece at this grade.', { xp, profession, more }));
  }
  return capLine(profession, pay, xp + more) || (walled
    ? t('prof.page.craft.xpBought', '{xp} {profession} experience. Unused bolts of this cloth bought with Imperial Argents: {silver, number}. No piece of this cloth earns a first-time bonus until you use them up.', { xp, profession, silver })
    : t('prof.page.craft.xpFirstOwn', '{xp} {profession} experience, and {more} more the first time you make this piece at this grade from cloth not bought with Imperial Argents.', { xp, profession, more }));
}

/**
 * @param {any} r
 * @param {string} profession
 * @param {CraftPay} [pay]
 * @param {number} [clean]
 * @param {boolean|null} [owed]
 */
export const dishFirstLine = (r, profession, pay = {}, clean = 0, owed = null) => (owed === false
  ? capLine(profession, pay, clean) || t('prof.page.fire.firstMade', 'You have cooked this before, so no first-time bonus.')
  : capLine(profession, pay, clean + firstCraftXp(r))
    || (firstCraftXp(r) > 0 ? (owed === true
      ? t('prof.page.fire.firstOwed', 'First time cooking this: {more, number} more {profession} experience.', { more: firstCraftXp(r), profession })
      : t('prof.page.fire.first', 'The first time you cook this dish: {more, number} more {profession} experience.', { more: firstCraftXp(r), profession })) : ''));

/**
 * @param {number} rank
 * @param {string} profession
 * @param {CraftPay} [pay]
 * @param {{ cut: boolean|null, mix: boolean|null }|null} [owed]
 */
export const masonWorksFirstLine = (rank, profession, pay = {}, owed = null) => capLine(profession, pay, onFocus(scaleXp(masonXp(1, rank, { clean: true }), pay.pct ?? 0), pay) + (owed && owed.cut === false && owed.mix === false ? 0 : onFocus(workFirstXp(MASON_RECIPES[0]), pay)))
  || (owed && owed.cut !== null && owed.mix !== null
    ? t('prof.page.mason.worksOwed', 'First-time bonus, {more, number} {profession} experience each: first cut {cut, select, owed {still to earn} other {made}}, first mix {mix, select, owed {still to earn} other {made}}.',
      { more: onFocus(workFirstXp(MASON_RECIPES[0]), pay), profession, cut: owed.cut ? 'owed' : 'made', mix: owed.mix ? 'owed' : 'made' })
    : t('prof.page.mason.worksFirst', 'Your first cut and your first mix each earn {more, number} more {profession} experience.',
      { more: onFocus(workFirstXp(MASON_RECIPES[0]), pay), profession }));

/**
 * @param {any} r
 * @param {{ xp?: number, first?: boolean, firstPaid?: boolean }|null|undefined} data
 * @param {string} profession
 * @param {{ room: number }|null} [limit]
 */
export function craftXpText(r, data, profession, limit = null) {
  if (data?.master === true) return t('prof.craft.master', '(a Master\'s work)');
  const xp = Number(data?.xp) || 0;
  if (limit?.room === 0) return t('prof.craft.xpTop', '(+{xp} {profession} experience. {profession} is at Master)', { xp, profession });
  if (!r || data?.first !== true) return t('prof.craft.xp', '(+{xp} {profession} experience)', { xp, profession });
  return (typeof data.firstPaid === 'boolean' ? data.firstPaid : firstCraftPays(r))
    ? t('prof.craft.xpFirst', '(+{xp} {profession} experience, with the first-time bonus)', { xp, profession })
    : t('prof.craft.xpFirstBought', '(+{xp} {profession} experience. Cloth bought with Imperial Argents earns no first-time bonus, so you can still earn the bonus for this piece)', { xp, profession });
}
