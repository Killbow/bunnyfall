// @ts-check
import { MOBILE_TYPES } from './mobileTypes.js';

export const SPELLKNIFE = 3145;
export const SPELLKNIFE_LEVEL = 12;
export const SPELLKNIFE_MAX_HEALTH = 86;
export const SPELLKNIFE_SPELL_SHARE = 0.6;
export const BLINK_RADIUS = 1.8;
export const BLINK_WINDUP = 0.62;
export const BLINK_READY_RECORD = 20;
export const BLINK_ARRIVAL_RECORD = 21;
export const SPELLKNIFE_DEFEAT_RECORD = 22;

const SLOTS = new Set([
  MOBILE_TYPES.Assassin, MOBILE_TYPES.Burglar, MOBILE_TYPES.Nightblade,
  MOBILE_TYPES.Battlemage, MOBILE_TYPES.Mage, MOBILE_TYPES.Sorcerer,
]);

export function rollSpellknife(type, playerLevel, roll) {
  return playerLevel >= 10 && SLOTS.has(type) && roll() < 0.12 ? SPELLKNIFE : type;
}

export function spellknifeBlinkRecord(tactics, now) {
  if (tactics?.state === 'windup' && tactics.blow?.blink) return BLINK_READY_RECORD;
  if (tactics?.landed?.blow?.blink && now - tactics.landed.at < 0.36) return BLINK_ARRIVAL_RECORD;
  return null;
}
