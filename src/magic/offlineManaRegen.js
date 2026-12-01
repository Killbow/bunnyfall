// @ts-check
// F2 (fix plan section 15, owner decision M16): offline gets the in-fight magicka regeneration online has. Online, a
// caster's magicka comes back each magic round through the Firmament's `mpRegen` (firmamentPowers.js firmamentRound),
// at most `STAT_DEFS.mpRegen.max` per mille of max magicka (10: 1% a round, what benchmarks.mjs and magicSustain.mjs
// give the online kit). Offline there is no Firmament, so the player regains that same ceiling every round; online
// nothing changes. Inability To Regen Spell Points still holds offline, where it is worth class points (MAG-15).
import { statDef } from '../net/firmament/firmamentLaw.js';
import { isOnlinePage } from '../platform/onlineLane.js';
import { hasSpecialAbility, SPECIAL_ABILITY } from '../player/rest.js';
import { manaMine } from '../player/playerHeal.js';
import { registerMagicRoundHook } from '../world/worldTick.js';

/** Per mille of max magicka a round: the Firmament's `mpRegen` ceiling, so both lanes top out at one rule. */
export const OFFLINE_MANA_REGEN_PER_MILLE = statDef('mpRegen')?.max ?? 10;

/** One magic round of offline regeneration for the local player; returns the magicka owed this round (before rounding). @param {any} entity */
export function offlineManaRound(entity) {
  if (isOnlinePage() || !entity?.isPlayer || entity.peer) return 0;
  if (!(entity.health > 0) || !(entity.maxMagicka > 0) || !Number.isFinite(entity.magicka) || entity.magicka >= entity.maxMagicka) return 0;
  if (hasSpecialAbility(entity.career, SPECIAL_ABILITY.NoRegenSpellPoints)) return 0;
  const owed = (entity.maxMagicka * OFFLINE_MANA_REGEN_PER_MILLE) / 1000;
  manaMine(entity, owed);
  return owed;
}

export const OFFLINE_MANA_REGEN = 'offline-mana-regen';
registerMagicRoundHook(OFFLINE_MANA_REGEN, offlineManaRound);
