// @ts-check
// R2 (fix plan R2.4, 13 WP-20): THE PLAYER DAMAGE DOOR - the arithmetic between a blow's number and the player's
// health, lifted verbatim out of playerEntity.js hurtPlayer: a foe blow's evasion, the player's guard registries
// (playerDamageMods, inside the guard ceiling) and the Shield pool. hurtPlayer keeps the gates before (the door-open
// listeners, a withheld frame) and the events after (spare, the one-shot guard, death saves, the write, death).
// Not to be confused with src/player/playerDoor.js, which is the pool door riders strike foes through.
// The host lends the registries (`deps`), so this leaf imports only the defence numbers.
// R4.1 (13 WP-21, owner decision D2, STA-03): the guards compose into one keep that passes the smooth guard floor
// (src/combat/balance/defence.js guardComposite: never under 15% of the mitigated blow). The keep counts the formula
// tail's guards (shield-block share and racial guard, noted by formulas.js through noteTailGuard), the guard
// registries and Bulwark (what playerDamageMods let through) and the evasions as expected value (their chance, so a
// blow that is not evaded carries the floor's share for the ones that are). The hit cap (Unyielding) and the Shield
// pool apply after the floor.
import { guardComposite } from '../balance/defence.js';

/**
 * @typedef {object} PlayerDoorDeps
 * @property {() => boolean} foeBlow  whether the blow in flight is a foe's (setFoeBlowProbe)
 * @property {(entity: any) => boolean} evaded  registerPlayerBlowEvasion's registrants
 * @property {(entity: any) => number} [evadeChance]  the chance any of them evades (0..1), for the floor
 * @property {(entity: any, dmg: number) => number} mods  playerDamageMods
 * @property {(entity: any, dmg: number) => number} [cap]  the hit caps after the floor (registerPlayerBlowCap)
 * @property {(entity: any, dmg: number) => number} shield  damageShieldPool
 */

/** @type {{ entity: any, keep: number } | null} */
let _tail = null;
/**
 * The formula tail's guard keep on a foe blow at a player (shield-block share x racial guard), already applied to the
 * number the door receives. The next foe blow through the door takes it; a later tail replaces it.
 * @param {any} entity @param {number} keep
 */
export function noteTailGuard(entity, keep) { _tail = entity && keep > 0 && keep < 1 ? { entity, keep } : null; }
function takeTailGuard(entity) {
  const t = _tail;
  _tail = null;
  return t && t.entity === entity ? t.keep : 1;
}

/**
 * The guard floor on one blow: `guarded` is what the guards let through of `dmg` (which already carries `tail`), and
 * `evade` the chance the blow would have been evaded. Returns `guarded`, raised so the expected keep of the whole guard
 * composite is guardComposite(tail x guarded / dmg x (1 - evade)). Never lowers a blow.
 * @param {number} dmg @param {number} guarded @param {number} [tail] @param {number} [evade]
 */
export function guardFloor(dmg, guarded, tail = 1, evade = 0) {
  if (!(dmg > 0) || !(guarded > 0)) return guarded;
  const live = 1 - Math.min(1, Math.max(0, Number(evade) || 0));
  const t = tail > 0 ? Math.min(1, tail) : 1;
  if (!(live > 0)) return guarded;
  const raw = t * (guarded / dmg) * live;
  const kept = guardComposite(raw);
  if (!(kept > raw + 1e-12)) return guarded;
  return Math.max(guarded, Math.round((dmg * kept) / (t * live)));
}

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
    const foe = deps.foeBlow();
    const tail = foe ? takeTailGuard(entity) : 1;
    if (foe && deps.evaded(entity)) return null;
    const guarded = deps.mods(entity, dmg);
    if (!(guarded > 0)) return null;
    dmg = guardFloor(dmg, guarded, tail, foe ? (deps.evadeChance?.(entity) ?? 0) : 0);
    if (deps.cap) dmg = deps.cap(entity, dmg);
    if (!(dmg > 0)) return null;
  }
  if (!bypassShield) {
    dmg = deps.shield(entity, dmg);
    if (!(dmg > 0)) return null;
  }
  return { dmg, portSays };
}
