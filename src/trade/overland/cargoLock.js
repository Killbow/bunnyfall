// @ts-check
import { t } from '../../ui/textManager.js';
import { isLandGood } from './landGoods.js';

// Trade goods ride in the wagon and leave it only by sale, hold-up or the owner destroying them. While it holds any,
// the wagon cannot be stabled, summoned or sent along on instant travel, and it stays a physical wagon.
export const CARGO_TEXT = Object.freeze({
  get leave() { return t('trade.lock.leave', 'Trade goods stay in the wagon until they are sold.'); },
  get summon() { return t('trade.lock.summon', 'Your wagon is loaded with trade goods. It stays where you left it.'); },
  get sendAway() { return t('trade.lock.sendAway', 'Your wagon is loaded with trade goods. It cannot be sent away.'); },
  get journey() { return t('trade.lock.journey', 'Your wagon is loaded with trade goods. It waits here, as it cannot travel in an instant.'); },
  get persistence() { return t('trade.lock.persistence', 'Your wagon is loaded with trade goods. It stays in the world until it is empty.'); },
});

/** @param {any} entity */
export const wagonHasTradeGoods = (entity) => Array.isArray(entity?.wagonItems) && entity.wagonItems.some(isLandGood);
