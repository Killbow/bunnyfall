// @ts-check
// BUNNYFALL: what the work games outside the temples say (net/hallWorkLaw.js): the rows, each place's game words and
// the result lines.
import { t } from '../../ui/textManager.js';
import { SKILL_NAMES } from '../../characters/skills.js';
import { HALL_WORK_A_DAY } from '../../net/hallWorkLaw.js';

/** @param {string} kind */
export function hallWorkRowLabel(kind) {
  if (kind === 'fighters') return t('hallWork.row.fighters', 'Sword drill');
  if (kind === 'mages') return t('hallWork.row.mages', 'Watch the wards');
  return t('hallWork.row.shop', 'Help at the counter');
}

/** The game's words at each place (ui/templeWorkWindow.js WorkWords). @param {string} kind */
export function hallWorkWords(kind) {
  if (kind === 'fighters') {
    return {
      title: t('hallWork.fighters.title', 'Sword drill'),
      how: t('hallWork.fighters.how', 'The drill master calls a chain of guards. Watch them light up, then answer in the same order (or press their numbers). Each round adds one more.'),
      signs: [t('hallWork.fighters.high', 'High guard'), t('hallWork.fighters.low', 'Low guard'), t('hallWork.fighters.left', 'Left parry'), t('hallWork.fighters.right', 'Right parry')],
    };
  }
  if (kind === 'mages') {
    return {
      title: t('hallWork.mages.title', 'Watch the wards'),
      how: t('hallWork.mages.how', 'Six wards guard the vault, and stray magic keeps draining them. Press a fading ward (or its number) to renew it before it fails. Renewing a ward that is still strong wastes your magic.'),
      lit: t('hallWork.mages.lit', 'Holding'), gutters: t('hallWork.mages.gutters', 'Fading'), out: t('hallWork.mages.out', 'Failed'),
    };
  }
  return {
    title: t('hallWork.shop.title', 'Help at the counter'),
    how: t('hallWork.shop.how', 'Customers call out what they want. Watch the order light up, then fetch the goods in the same order (or press their numbers). Each customer wants one more thing.'),
    signs: [t('hallWork.shop.bread', 'Bread'), t('hallWork.shop.cloth', 'Cloth'), t('hallWork.shop.rope', 'Rope'), t('hallWork.shop.oil', 'Lamp oil')],
  };
}

export const hallWorkTitle = () => t('hallWork.rowTitle', 'Work that trains a skill. Your first {n} good games a day at each kind of place count.', { n: HALL_WORK_A_DAY });
/** @param {number} score @param {number} uses @param {number} skill */
export const hallWorkGained = (score, uses, skill) => t('hallWork.gained', 'Score {score}. You practised {skill} ({uses} uses).', { score, uses, skill: SKILL_NAMES[skill] });
/** @param {number} score */
export const hallWorkLow = (score) => t('hallWork.low', 'Score {score}. Reach 50 to learn anything.', { score });
/** @param {number} score */
export const hallWorkDayFull = (score) => t('hallWork.dayFull', 'Score {score}. You have done all the work that counts here today.', { score });
