// @ts-check
import { MOBILE_TYPES } from './mobileTypes.js';

export const MAGEBREAKER_SENTINEL = 3144;
export const SENTINEL_LEVEL = 10;
export const SENTINEL_MAX_HEALTH = 110;
export const SENTINEL_MAGIC_DAMAGE_SHARE = 0.5;
export const SENTINEL_CHARGE_READY_RECORD = 20;
export const SENTINEL_CHARGE_RECORD = 21;
export const SENTINEL_DEFEAT_RECORD = 22;

const SENTINEL_SLOTS = new Set([
  MOBILE_TYPES.SkeletalWarrior, MOBILE_TYPES.OrcSergeant, MOBILE_TYPES.Gargoyle,
  MOBILE_TYPES.IronAtronach, MOBILE_TYPES.Warrior, MOBILE_TYPES.Knight,
]);

export function rollMagebreakerSentinel(type, playerLevel, roll) {
  return playerLevel >= 7 && SENTINEL_SLOTS.has(type) && roll() < 0.1 ? MAGEBREAKER_SENTINEL : type;
}

export function sentinelChargeRecord(tactics, now) {
  if (tactics?.state === 'windup' && tactics.blow?.kind === 'charge') return SENTINEL_CHARGE_READY_RECORD;
  if (tactics?.state === 'dash'
    || (tactics?.puppet && tactics.landed?.kind === 'charge' && now - tactics.landed.at < 0.45)) return SENTINEL_CHARGE_RECORD;
  return null;
}
