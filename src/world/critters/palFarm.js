// @ts-check
// Critter friends at a Company farm's door (guilds/farmDoor.js adds the row): trade a heap of one crop from the Company
// Stores for a critter's treat, or bring a friend a basket of her crop for experience. The account service takes the
// crop (/v1/farms/pal, server-account/src/farmPals.js); the treat and the experience land in the save (pals.js).
import { ChoiceWindow } from '../../ui/talkWindow.js';
import { t } from '../../ui/textManager.js';
import { farmWordText } from '../../net/farmLaw.js';
import { pantryOf } from '../../net/professionLaw.js';
import { PAL_TREATS, PAL_BASKET, PAL_KINDS, PAL_LEVEL_MAX, TREATS_MAX } from './palLaw.js';
import { palsOn, palIsFriend, palTreats, palGiveTreat, palFeedXp, palLevel } from './pals.js';
import { CRITTER_TEXT } from './critterHost.js';

export const FARM_PAL_VERB = 'farm-pals';
const KEYS = ['Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'Digit6', 'Digit7', 'Digit8'];

const crop = (/** @type {string} */ m) => pantryOf(m)?.name ?? m.replace(/^[a-z]+:/, '');

export const PAL_FARM_TEXT = Object.freeze({
  row: () => t('pal.farm.row', 'Critter treats'),
  ask: () => t('pal.farm.ask', 'The farmhand can bake a critter\'s favourite treat from the Company Stores, or pack a basket for a critter friend.'),
  treat: (/** @type {string} */ kind, /** @type {number} */ units, /** @type {string} */ cropName) => t('pal.farm.treat', '{treat} for {name}: {units} {crop}', { treat: CRITTER_TEXT.treat(kind), name: CRITTER_TEXT.name(kind), units, crop: cropName }),
  basket: (/** @type {string} */ kind, /** @type {number} */ units, /** @type {string} */ cropName) => t('pal.farm.basket', 'A basket for {name}: {units} {crop}', { name: CRITTER_TEXT.name(kind), units, crop: cropName }),
  never: () => t('pal.farm.never', 'N: never mind'),
  baked: (/** @type {string} */ kind) => t('pal.farm.baked', 'You pack the {treat}. Find a wild {name} and offer it to her.', { treat: CRITTER_TEXT.treat(kind), name: CRITTER_TEXT.name(kind) }),
  basketed: (/** @type {string} */ kind) => t('pal.farm.basketed', '{name} digs into her basket.', { name: CRITTER_TEXT.name(kind) }),
  grew: (/** @type {string} */ kind, /** @type {number} */ n) => t('pal.farm.grew', '{name} digs into her basket, and is now level {n}!', { name: CRITTER_TEXT.name(kind), n }),
  noStock: (/** @type {number} */ units, /** @type {string} */ cropName) => t('pal.farm.noStock', 'The Company Stores need {units} {crop} for that.', { units, crop: cropName }),
  full: () => t('pal.farm.full', 'You cannot carry more of that treat.'),
  off: () => t('pal.farm.off', 'Critter friends are switched off.'),
});

/** @param {{ farms: () => any, say: (s: string) => void, show: (w: any) => void }} deps */
export function createPalFarm({ farms, say, show }) {
  let busy = false;
  const carrying = (/** @type {string} */ k) => palTreats().find((x) => x.kind === k)?.n ?? 0;

  /** The choices this character has: a treat for each kind not yet a friend, a basket for each friend. */
  function choices() {
    return PAL_KINDS.map((kind) => {
      const tr = PAL_TREATS[/** @type {keyof typeof PAL_TREATS} */ (kind)];
      if (palIsFriend(kind)) return { kind, op: 'basket', units: PAL_BASKET.units, material: tr.material };
      return { kind, op: 'treat', units: tr.units, material: tr.material };
    });
  }

  /** @param {any} f @param {{ kind: string, op: string, units: number, material: string }} c */
  function run(f, c) {
    const F = farms();
    if (busy || !F?.pal) return;
    if (c.op === 'treat' && carrying(c.kind) >= TREATS_MAX) { say(PAL_FARM_TEXT.full()); return; }
    busy = true;
    Promise.resolve(F.pal(f.mapId, c.op, c.kind)).then((r) => {
      if (!r?.ok) { say(r?.error === 'farm-pal-nostock' ? PAL_FARM_TEXT.noStock(c.units, crop(c.material)) : r?.error === 'pal-off' ? PAL_FARM_TEXT.off() : farmWordText(r?.error)); return; }
      if (c.op === 'treat') { palGiveTreat(c.kind); say(PAL_FARM_TEXT.baked(c.kind)); return; }
      const g = palFeedXp(c.kind, PAL_BASKET.xp);
      say(g && g.after > g.before ? PAL_FARM_TEXT.grew(c.kind, Math.min(PAL_LEVEL_MAX, g.after)) : PAL_FARM_TEXT.basketed(c.kind));
    }, () => say(farmWordText('offline'))).finally(() => { busy = false; });
  }

  return {
    verb: FARM_PAL_VERB,
    shown: () => palsOn(),
    label: () => PAL_FARM_TEXT.row(),
    /** Opens the choices at the farm `f` (one of the player's Company's). @param {any} f */
    open(f) {
      const list = choices();
      show(new ChoiceWindow({
        lines: [PAL_FARM_TEXT.ask()],
        options: [
          ...list.map((c, i) => ({
            code: KEYS[i],
            label: `${i + 1}: ${c.op === 'treat' ? PAL_FARM_TEXT.treat(c.kind, c.units, crop(c.material)) : `${PAL_FARM_TEXT.basket(c.kind, c.units, crop(c.material))} (${palLevel(c.kind)})`}`,
            action: () => run(f, c),
          })),
          { code: 'KeyN', label: PAL_FARM_TEXT.never(), action: () => {} },
        ],
      }));
    },
  };
}
