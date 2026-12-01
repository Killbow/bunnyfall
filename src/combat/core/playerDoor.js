// @ts-check
// R2 (fix plan R2.4, 13 WP-20): THE PLAYER DAMAGE DOOR - the arithmetic between a blow's number and the player's
// health, lifted verbatim out of playerEntity.js hurtPlayer: a foe blow's evasion, the player's guard registries
// (playerDamageMods, inside the guard ceiling) and the Shield pool. hurtPlayer keeps the gates before (the door-open
// listeners, a withheld frame) and the events after (spare, the one-shot guard, death saves, the write, death).
// Not to be confused with src/player/playerDoor.js, which is the pool door riders strike foes through.
// The host lends the registries (`deps`), so this leaf imports nothing and nothing changes a number.

/**
 * @typedef {object} PlayerDoorDeps
 * @property {() => boolean} foeBlow  whether the blow in flight is a foe's (setFoeBlowProbe)
 * @property {(entity: any) => boolean} evaded  registerPlayerBlowEvasion's registrants
 * @property {(entity: any, dmg: number) => number} mods  playerDamageMods
 * @property {(entity: any, dmg: number) => number} shield  damageShieldPool
 */

/**
 * One blow at the player through the door. Returns null when nothing reaches health (evaded, guarded or soaked to
 * nothing), else the damage left and whether this is a blow the port speaks of (`portSays`: neither a bypass nor a
 * spared fall, so the death saves and the hurt listeners hear it).
 * @param {any} entity
 * @param {number} dmg  above 0 (hurtPlayer has already refused anything else)
 * @param {{ bypassShield?: boolean, spare?: any }} o
 * @param {PlayerDoorDeps} deps
 * @returns {{ dmg: number, portSays: boolean } | null}
 */
export function applyPlayerDamage(entity, dmg, { bypassShield = false, spare = null }, deps) {
  const portSays = !bypassShield && !spare;
  if (portSays) {
    if (deps.foeBlow() && deps.evaded(entity)) return null;
    dmg = deps.mods(entity, dmg);
    if (!(dmg > 0)) return null;
  }
  if (!bypassShield) {
    dmg = deps.shield(entity, dmg);
    if (!(dmg > 0)) return null;
  }
  return { dmg, portSays };
}
