// @ts-check
// F2 (fix plan section 15, owner decisions M16 and M20): offline in-fight magicka regeneration. Online, a caster's
// magicka comes back each magic round through the Firmament's `mpRegen` (firmamentPowers.js firmamentRound), at most
// 1% of max magicka a round. Offline there is no Firmament, refund stacking or kill restores worth counting, so the
// local player regains `SPELL_ECONOMY.OFFLINE_REGEN_PCT` (6%, balance/spells.js) of max magicka every round, enough
// for a pure caster to finish a staff boss or Sifrit; the R3.6 25% income budget is relaxed offline (M20). Online
// nothing changes. Inability To Regen Spell Points still holds offline, where it is worth class points (MAG-15).
import { SPELL_ECONOMY } from '../combat/balance/spells.js';
import { isOnlinePage } from '../platform/onlineLane.js';
import { hasSpecialAbility, SPECIAL_ABILITY } from '../player/rest.js';
import { manaMine } from '../player/playerHeal.js';
import { registerMagicRoundHook } from '../world/worldTick.js';

/** One magic round of offline regeneration for the local player; returns the magicka owed this round (before rounding). @param {any} entity */
export function offlineManaRound(entity) {
  if (isOnlinePage() || !entity?.isPlayer || entity.peer) return 0;
  if (!(entity.health > 0) || !(entity.maxMagicka > 0) || !Number.isFinite(entity.magicka) || entity.magicka >= entity.maxMagicka) return 0;
  if (hasSpecialAbility(entity.career, SPECIAL_ABILITY.NoRegenSpellPoints)) return 0;
  const owed = (entity.maxMagicka * SPELL_ECONOMY.OFFLINE_REGEN_PCT) / 100;
  manaMine(entity, owed);
  return owed;
}

export const OFFLINE_MANA_REGEN = 'offline-mana-regen';
registerMagicRoundHook(OFFLINE_MANA_REGEN, offlineManaRound);
