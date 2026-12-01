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
export const SUPPLY_TARGET = 25000;
// BUNNYFALL (2026-11-29, the owner: "a lungaris phase 2 which takes 500k units to complete"): PHASE TWO opens when phase one's
// target is met, and asks 500,000 more supply points from the same realm-wide total (no new table: it is the total past
// SUPPLY_TARGET). Donations still count toward the one total; only the meter changes.
export const SUPPLY_TARGET_2 = 500000;
/** Where the settlement stands for a realm-wide `total` of supply points: phase 1 or 2, the meter's `value` and `target`, and `done` once phase 2 is full. */
export function holdPhase(total) {
  const n = Math.max(0, Math.trunc(Number(total)) || 0);
  if (n < SUPPLY_TARGET) return { phase: 1, value: n, target: SUPPLY_TARGET, done: false };
  const past = n - SUPPLY_TARGET;
  return { phase: 2, value: Math.min(past, SUPPLY_TARGET_2), target: SUPPLY_TARGET_2, done: past >= SUPPLY_TARGET_2 };
}
