// @ts-check
import { t } from '../../ui/textManager.js';
import { isLandGood } from './landGoods.js';

// Trade goods stay in the wagon during instant travel. Unstuck can recover the wagon by destroying the goods.
export const CARGO_TEXT = Object.freeze({
  get leave() { return t('trade.lock.leave', 'Trade goods stay in the wagon until they are sold.'); },
  get summon() { return t('trade.lock.summon', 'Your wagon is loaded with trade goods. It stays where you left it.'); },
  get sendAway() { return t('trade.lock.sendAway', 'Your wagon is loaded with trade goods. It cannot be sent away.'); },
  get journey() { return t('trade.lock.journey', 'Your wagon is loaded with trade goods. It waits here, as it cannot travel in an instant.'); },
  get persistence() { return t('trade.lock.persistence', 'Your wagon is loaded with trade goods. It stays in the world until it is empty.'); },
  get modStaysOn() { return t('trade.lock.modStaysOn', 'Your wagon is loaded with trade goods. Horse Cart and Cargo stays on until it is empty.'); },
  get bringWagon() { return t('trade.lock.bringWagon', 'Bring your wagon closer to load trade goods.'); },
  get unstuckLoss() { return t('trade.lock.unstuckLoss', 'Your wagon is with you. Its trade goods were lost.'); },
});

/** @param {any} entity */
export const wagonHasTradeGoods = (entity) => Array.isArray(entity?.wagonItems) && entity.wagonItems.some(isLandGood);

/**
 * The Horse Cart and Cargo switch as the world reads it: held on while the wagon holds trade goods (the lock lives in
 * that mod), with one notice each time the hold begins.
 * @param {{ enabled: () => boolean, loaded: () => boolean, say?: (text: string) => void }} o
 */
export function createModSwitchHold({ enabled, loaded, say }) {
  let told = false;
  return () => {
    if (enabled()) { told = false; return true; }
    if (!loaded()) { told = false; return false; }
    if (!told) { told = true; try { say?.(CARGO_TEXT.modStaysOn); } catch { /* the notice is a courtesy */ } }
    return true;
  };
}

/** Whether the owner's wagon is within reach to load a crate, set by the trade host (tradeHost.js). @type {() => boolean} */
let reach = () => false;
/** @param {() => boolean} fn */
export const setWagonReach = (fn) => { reach = typeof fn === 'function' ? fn : () => false; };
export const wagonInReach = () => { try { return reach() === true; } catch { return false; } };
