// @ts-check
// A zero-import leaf for the weapon kits (kits.js): the readers that low-level combat files (meleeRework.js, glance.js,
// weaponRig.js) call without importing the kits, which would pull the ability rig into the damage formulas.
// kits.js installs the real functions when it loads; until then every reader answers "nothing".

/** @typedef {{ pierce: (attacker: any, target: any) => number, pace: (entity: any) => number, glance: (entity: any) => number, glanced: (entity: any) => void, shot: (weapon: any) => void, foeBar: (foe: any) => any }} KitReaders */

/** @type {KitReaders} */
const none = { pierce: () => 0, pace: () => 1, glance: () => 0, glanced: () => {}, shot: () => {}, foeBar: () => null };
/** @type {KitReaders} */
let readers = none;

/** @param {Partial<KitReaders> | null} r */
export function setKitReaders(r) { readers = r ? { ...none, ...r } : none; }

/** Armor pierce share a kit adds to a player's blow on this target (Shatter). */
export const kitArmorPierce = (/** @type {any} */ attacker, /** @type {any} */ target) => readers.pierce(attacker, target);
/** Swing time multiplier for the player (below 1 swings faster: Momentum). */
export const kitSwingPace = (/** @type {any} */ entity) => readers.pace(entity);
/** Glance chance a kit adds for the player (Iron Body). */
export const kitGlanceBonus = (/** @type {any} */ entity) => readers.glance(entity);
/** A foe's blow glanced off the player. */
export const kitGlanced = (/** @type {any} */ entity) => readers.glanced(entity);
/** The player loosed a plain arrow or bolt. */
export const kitShotFired = (/** @type {any} */ weapon) => readers.shot(weapon);
/** The foe bar's Daze reading for a foe (null when none). */
export const kitFoeBarOf = (/** @type {any} */ foe) => readers.foeBar(foe);
