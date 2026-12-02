export const HOLD_NAME = "Hoper's Hold";
export const HOLD_X = 21328616 / 32768;
export const HOLD_Y = 500 - 10028556 / 32768;
// The ferry captain who sails players back to the mainland (world/wild/hopersFerry.js).
export const FERRY_NAME = 'Ilvaso';
export const FERRY_TITLE = 'Lungaris Ferry Captain';
export const FERRY_X = 21328859 / 32768;
export const FERRY_Y = 500 - 10029054 / 32768;
// The Hold's star on the world map and the overworld, drawn like Cromwark's court posts (not a saved waypoint).
export const HOLD_MARK_KEY = 'hold:hopers';
export const HOLD_MARK_CSS = '#7cc444';
export const holdMapPost = () => ({ court: { css: HOLD_MARK_CSS, name: HOLD_NAME }, x: HOLD_X, y: HOLD_Y });
export const REWARDS = [
  { id: 'dreamwalker', name: 'Dreamwalker', kind: 'title', price: 500 },
  { id: 'hoppingfantastic', name: 'Hopping Fantastic', kind: 'title', price: 1200 },
  { id: 'trailstep', name: 'Trailstep', kind: 'imprint', price: 800, power: { kind: 'echo', chance: 12, name: 'Trailstep', brief: '12% chance to strike twice', text: 'Each hit has a 12% chance to strike twice.' } },
  { id: 'streamsong', name: 'Streamsong', kind: 'imprint', price: 1000, power: { kind: 'conduit', less: 12, mana: 2, name: 'Streamsong', brief: '12% lower spell cost and 2 magicka per hit', text: 'Spells cost 12% less magicka. Each hit restores 2 magicka.' } },
  { id: 'islandhero', name: 'Island Hero', kind: 'aura', price: 2000 },
];

// BUNNYFALL (2026-11-29, the owner): THE CAMP WARDEN - a second Lungaris, Nareli, who leads the camp's development and asks the
// players what to raise next. One vote an account, three choices, never changed once cast.
export const CAMP_NAME = 'Nareli';
export const CAMP_TITLE = 'Lungaris Camp Warden';
export const CAMP_X = 21328292 / 32768;
export const CAMP_Y = 500 - 10028135 / 32768;
export const CAMP_CHOICES = Object.freeze([
  Object.freeze({ id: 'fishing', name: 'Fishing', brief: 'Nets, rods and drying racks along the stream.' }),
  Object.freeze({ id: 'weapons', name: 'Weapons', brief: 'A forge and a rack for the hunters.' }),
  Object.freeze({ id: 'transport', name: 'Transport', brief: 'Carts, a landing and a road out of the camp.' }),
]);
export const campChoiceOf = (/** @type {unknown} */ id) => CAMP_CHOICES.find((c) => c.id === id)?.id ?? null;
// Phases one and two, done (kept for the record): phase one filled at 25,000, phase two asked 500,000 more past it.
export const SUPPLY_TARGET = 25000;
export const SUPPLY_TARGET_2 = 500000;
// BUNNYFALL (2026-12-01, the owner: "phase 3 of the lungaris project ... a stricter pool of donation resources accepted and make
// the same person contribute a little less, reset the score and make the new score start from 0 with still the objective being
// 500k"): PHASE THREE. Someone carried phase two most of the way with Arcane Essence, so phase three counts only its own
// donations (hold_donations.phase, migration 0231) from 0 to SUPPLY_TARGET_3, and takes only what a settlement is built from,
// gathered or made by the donating character: ores and metals, wood, stone, hides, leather and cloth, and food. No essences,
// reagents, gems, herbs, creature parts or siege works, and nothing bought (origin 'own' only). One account gives at most
// HOLD_DAILY_CAP points a UTC day.
export const HOLD_PHASE = 3;
export const SUPPLY_TARGET_3 = 500000;
export const HOLD_DAILY_CAP = 10000;
export const HOLD_ORIGINS = Object.freeze(['own']);
const HOLD_KEYS = /^(metal|ore|ingot|log|plank|wood|stone|hide|leather|cloth|food):[a-z0-9-]+$/;
export const HOLD_POOL_TEXT = 'ores and metals, wood, stone, hides, leather and cloth, and food';
/** True when phase three takes this Stores row: a building material from the pool, gathered or made by the character. */
export const holdAccepts = (/** @type {unknown} */ key, /** @type {unknown} */ origin) =>
  typeof key === 'string' && HOLD_KEYS.test(key) && HOLD_ORIGINS.includes(/** @type {string} */ (origin));
/** The UTC day's first second for a time in milliseconds. */
export const holdDayStart = (/** @type {number} */ ms) => Math.floor(ms / 86400000) * 86400;
/** Where phase three stands for its realm-wide `total` of supply points: the meter's `value` and `target`, and `done` once full. */
export function holdPhase(total) {
  const n = Math.max(0, Math.trunc(Number(total)) || 0);
  return { phase: HOLD_PHASE, value: Math.min(n, SUPPLY_TARGET_3), target: SUPPLY_TARGET_3, done: n >= SUPPLY_TARGET_3 };
}
