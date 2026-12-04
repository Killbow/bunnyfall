// @ts-check
// BUNNYFALL (2026-12-04, mech companion): THE DESK'S MECH TAB, as rows (src/guilds/societyDesk.js draws them). The law
// is src/net/mine/mineMech.js: eight steps, bought in order with the Stores' own ore and, for the last two, mech parts.
import { MINE_MECH } from '../net/mine/mineMech.js';
import { t } from '../ui/textManager.js';

const oreName = (/** @type {string} */ ore) => { const id = String(ore).split(':')[1] ?? ore; return t('society.ore', '{name} Ore', { name: `${id[0].toUpperCase()}${id.slice(1)}` }); };

export const MINE_MECH_TEXT = Object.freeze({
  name: () => t('mech.name', 'Clockwork Walker'),
  frame: () => t('society.mech.frame', 'Frame'),
  frameFx: () => t('society.mech.frameFx', 'Builds your walker: four legs, one barrel. It follows you and shoots your foes.'),
  plating: () => t('society.mech.plating', 'Iron plating'),
  platingFx: () => t('society.mech.platingFx', 'Iron plates: it takes more punishment.'),
  twin: () => t('society.mech.twin', 'Twin barrels'),
  twinFx: () => t('society.mech.twinFx', 'A second barrel: it shoots more often and harder.'),
  braced: () => t('society.mech.braced', 'Braced frame'),
  bracedFx: () => t('society.mech.bracedFx', 'A bigger, braced frame.'),
  triple: () => t('society.mech.triple', 'Triple barrels'),
  tripleFx: () => t('society.mech.tripleFx', 'A third barrel.'),
  silver: () => t('society.mech.silver', 'Silver plating'),
  silverFx: () => t('society.mech.silverFx', 'Silver plates with ebony trim.'),
  heart: () => t('society.mech.heart', 'Ore heart'),
  heartFx: () => t('society.mech.heartFx', 'A glowing adamantium heart.'),
  masterwork: () => t('society.mech.masterwork', 'Masterwork'),
  masterworkFx: () => t('society.mech.masterworkFx', 'Orichalcum crest and bands: the finest walker the Society has seen.'),
});

/**
 * The eight steps as the desk shows them to a character holding `held`, with its Stores' own ore, its mech parts and
 * its level (a held step above what the level allows is `weak`: it shows, but fights as a lower one).
 * @param {number} held @param {(ore: string) => number} stores @param {number} parts @param {number} level
 */
export function mechRows(held, stores, parts, level) {
  return MINE_MECH.map((s) => {
    const state = s.step <= held ? 'held' : s.step === held + 1 ? 'next' : 'locked';
    const cost = [
      ...s.cost.map((c) => t('society.ladder.cost', '{n} {ore}', { n: c.n, ore: oreName(c.ore) })),
      ...(s.parts ? [s.parts === 1 ? t('society.mech.part', '1 mech part') : t('society.mech.parts', '{n} mech parts', { n: s.parts })] : []),
    ].join(', ');
    return {
      step: s.step, id: s.id,
      name: MINE_MECH_TEXT[/** @type {'frame'} */ (s.id)](), effect: MINE_MECH_TEXT[/** @type {'frameFx'} */ (`${s.id}Fx`)](),
      cost, state, level: s.level,
      buyable: state === 'next' && s.cost.every((c) => (stores(c.ore) | 0) >= c.n) && parts >= s.parts,
      weak: state === 'held' && !(level >= s.level),
    };
  });
}
