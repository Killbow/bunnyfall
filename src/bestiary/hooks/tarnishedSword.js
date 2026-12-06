// @ts-check
// Aldric's Tarnished Sword: the key that wakes Sir Aldric the Drowned (its file's waking `carries`). A Rattler of the
// Daggerfall wilds sometimes bears it, rolled with its loot when it spawns (items/loot.js's enemy loot extras), and never
// while the player already carries one. Card: tools/codex/cards/bestiary-boss-rewards.md.
import { registerEnemyLootExtra, keepLoot } from '../../items/loot.js';
import { createWeapon, WEAPONS_ENUM } from '../../combat/enemyEquipment.js';
import { WEAPON_MATERIALS } from '../../characters/weapons.js';

export const TARNISHED_KEY = 'aldric-sword';
export const TARNISHED_CHANCE = 0.05;
export const TARNISHED_FROM = 3200;     // the Rattler (bestiary/enemies/rattler.js)
export const TARNISHED_REGION = 17;     // Daggerfall (formats/mapsTables.js REGION_NAMES)
export const TARNISHED_NAME = "Aldric's Tarnished Sword";

/** @typedef {{ wild: boolean, region: number, carries: (key: string) => boolean }} TarnishedWhere */
/** @type {() => TarnishedWhere|null} */
let where = () => null;
/** Where the player is, set by the boss wiring (bestiary/bossWiring.js). @param {(() => TarnishedWhere|null)|null} fn */
export const setTarnishedWhere = (fn) => { where = fn ?? (() => null); };

/** The sword, as the Rattler drops it: an iron longsword, worn, keyed for the waking. */
export function mintTarnishedSword(rolls = Math.random) {
  const s = /** @type {any} */ ({ group: 'Weapons', ...createWeapon(WEAPONS_ENUM.Longsword, WEAPON_MATERIALS.Iron, rolls) });
  s.name = TARNISHED_NAME;
  s.bestiaryKey = TARNISHED_KEY;
  s.isIdentified = true;
  if (Number.isFinite(s.maxCondition)) s.currentCondition = Math.max(1, Math.round(s.maxCondition * 0.3));
  return s;
}

/**
 * The drop: a Rattler spawning in the Daggerfall wilds, on a TARNISHED_CHANCE roll, while the player carries none.
 * @param {{ items: any[], mobileType?: number|null, rolls?: () => number }} ctx @param {TarnishedWhere|null} [here]
 */
export function tarnishedDrop({ items, mobileType, rolls = Math.random }, here = where()) {
  if (mobileType !== TARNISHED_FROM || !here?.wild || here.region !== TARNISHED_REGION || here.carries(TARNISHED_KEY)) return null;
  if (!Array.isArray(items) || items.some((it) => it?.bestiaryKey === TARNISHED_KEY) || !(rolls() < TARNISHED_CHANCE)) return null;
  const s = keepLoot(mintTarnishedSword(rolls));
  items.push(s);
  return s;
}

registerEnemyLootExtra('bestiary.tarnishedSword', (ctx) => { tarnishedDrop(ctx); });
