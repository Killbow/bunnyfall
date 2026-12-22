// @ts-check
import { removeOne, addItem } from '../items/inventory.js';
import { isIngredient } from '../items/potions.js';
import { isPotionRecipe } from '../items/useItem.js';
import { createPotion } from '../items/loot.js';
import { totalGoldAmount } from '../justice/court.js';
import { mintMaterialItem } from './profItems.js';
import { potionById, brewSpends } from '../net/alchemyLaw.js';
import { INGREDIENT_KEYS, ingredientKeys, PLANT_GROUPS, professionName } from '../net/professionLaw.js';
import { potionMakerDoor } from '../ui/profPages.js';
import { t } from '../ui/textManager.js';

export const POTION_DOOR_WORDS = Object.freeze({
  away: () => t('prof.maker.away', 'Mixing potions here earns no {profession} experience. To earn it, brew at an alchemy station (an Alchemist\'s, a Mages Guild hall, or your home), using your Stores and what you carry.', { profession: professionName('alchemy') }),
  rank: (/** @type {string} */ name, /** @type {number} */ rank) => t('prof.maker.rank', 'Mixed the classic way, so it earns no {profession} experience. Brewing {potion} at this station requires {profession} rank {rank}.', { profession: professionName('alchemy'), potion: name, rank }),
  fee: (/** @type {number} */ fee) => t('prof.maker.fee', 'Mixed the classic way, so it earns no {profession} experience. Brewing it at this station costs {fee} gold, more than you have.', { profession: professionName('alchemy'), fee }),
  stored: (/** @type {string} */ name, /** @type {number} */ rank) => t('prof.maker.storedRank', 'Brewing {potion} requires {profession} rank {rank}. Take the ingredients from your Stores out of the cauldron to mix it from what you carry.', { profession: professionName('alchemy'), potion: name, rank }),
  brewing: () => t('prof.page.alchemy.brewing', 'Brewing...'),
});

/** @param {any} it */
export function cauldronKey(it) {
  if (typeof it?.stores === 'string') return it.stores;
  const keys = ingredientKeys(it?.templateIndex);
  if (keys.length > 1) return keys.find((k) => PLANT_GROUPS[/** @type {'p1'|'p2'} */ (k.slice(0, 2))] === it.group) ?? keys[0];
  return keys[0] ?? null;
}

/** @param {{ player: any, surface?: () => void, icons: any, onClose?: () => void, door?: () => any }} deps */
export function potionMakerHooks({ player, surface = () => {}, icons, onClose, door = potionMakerDoor }) {
  const carried = () => [...(player.items ?? []), ...(player.wagonItems ?? []), ...(player.bagItems ?? [])];
  const station = () => { const d = door(); return d?.station ? d : null; };
  const minted = new Map();
  const itemOf = (/** @type {string} */ key) => {
    if (!minted.has(key)) { const it = mintMaterialItem(key); minted.set(key, it && isIngredient(it) ? it : null); }
    return minted.get(key);
  };
  const storeItems = () => {
    const d = station();
    if (!d) return [];
    return INGREDIENT_KEYS.flatMap((key) => {
      const n = Math.max(0, Math.trunc(Number(d.held(key)) || 0)), it = n > 0 ? itemOf(key) : null;
      return it ? [{ ...it, stackCount: n, stores: key }] : [];
    });
  };
  return {
    packItems: () => (player.items ??= []),
    // The cart's list is followed by the Materials Bag's, because the mixer takes herbs wherever they are carried.
    wagonItems: () => [...(player.wagonItems ??= []), ...(player.bagItems ?? [])],
    storeItems,
    // The gold label counts coins plus letters of credit, as the classic potion maker window does.
    gold: () => totalGoldAmount(player),
    // Recipe key 0 is the classic no-recipe sentinel and is skipped.
    recipeKeys: () => {
      const seen = new Set();
      for (const it of [...(player.items ?? []), ...(player.wagonItems ?? [])]) {
        if (isPotionRecipe(it) && it.potionRecipeKey) seen.add(it.potionRecipeKey);
      }
      return [...seen];
    },
    addPotion: (/** @type {any} */ recipe, /** @type {number} */ key) => {
      // Named from its recipe key as a found potion is (itemInfo.js potionMacroName); recipe.name is the lowercase key.
      const bottle = createPotion(key);
      bottle.value = recipe.price;
      addItem(player.items, bottle);
      surface();
    },
    takeOne: (/** @type {number} */ templateIndex, /** @type {string} */ where, /** @type {string} */ group) => {
      const list = where === 'pack' ? player.items : (player.wagonItems ?? []);
      // removeOne takes a template index, so an enchanted twin of the reagent must not be spent.
      if (removeOne(list, templateIndex, { group, allowEnchantedItem: false })) return true;
      return where !== 'pack' && removeOne(player.bagItems ?? [], templateIndex, { group, allowEnchantedItem: false });
    },
    // A cauldron with Stores units refuses and spends nothing when the brew cannot run;
    // a carried cauldron falls back to the classic mix.
    /**
     * @param {{ kind: string, recipe?: any }} result
     * @param {any[]} cauldron
     */
    brew: (result, cauldron) => {
      const d = door();
      if (!d) return null;
      if (!d.station) return { classic: true, word: POTION_DOOR_WORDS.away() };
      const stored = cauldron.some((it) => typeof it?.stores === 'string');
      if (result.kind !== 'mixed') return stored ? { ok: false, failed: true } : null;
      const potion = potionById(result.recipe?.name);
      const keys = cauldron.map(cauldronKey);
      if (!potion || keys.some((k) => !k) || !brewSpends(potion, /** @type {string[]} */ (keys))) return stored ? { ok: false, failed: true } : null;
      const rank = Number(d.rank()) || 0, fee = Number(d.fee()) || 0;
      if (rank < potion.rank) return stored ? { ok: false, text: POTION_DOOR_WORDS.stored(potion.name, potion.rank) } : { classic: true, word: POTION_DOOR_WORDS.rank(potion.name, potion.rank) };
      if (!stored && fee > totalGoldAmount(player)) return { classic: true, word: POTION_DOOR_WORDS.fee(fee) };
      return { wait: POTION_DOOR_WORDS.brewing(), answer: d.brew(potion.id, keys) };
    },
    stocked: () => carried().some(isIngredient) || storeItems().length > 0,
    icons,
    entity: player,
    onClose,
  };
}
