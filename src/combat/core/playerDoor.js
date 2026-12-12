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
import { guardComposite, DEFENCE } from '../balance/defence.js';

// R5.5 (13 C11, GAP-04): every hurt carries a kind (DEFENCE.KINDS: blow, spell, env). A caller names it
// (`hurtPlayer(..., { kind })`) or a source wraps its sink in withPlayerDamageKind; else a marked foe blow is `blow` and
// anything else `spell`, as before. The guard registries read playerDamageKind() while the hurt is in the door.

/** @typedef {'blow' | 'spell' | 'env'} PlayerDamageKind */
/** @type {PlayerDamageKind | null} */
let _scopedKind = null;
/** @type {PlayerDamageKind | null} */
let _doorKind = null;
const knownKind = (/** @type {unknown} */ k) => typeof k === 'string' && Object.hasOwn(DEFENCE.KINDS, k);
/**
 * Runs `fn` with every player hurt inside it booked as `kind` (a source whose sink the host lends: traps, poison,
 * survival, sun). An unknown kind leaves the booking as it was.
 * @template T @param {PlayerDamageKind} kind @param {() => T} fn @returns {T}
 */
export function withPlayerDamageKind(kind, fn) {
  const was = _scopedKind;
  if (knownKind(kind)) _scopedKind = kind;
  try { return fn(); } finally { _scopedKind = was; }
}
/**
 * The kind of a hurt: the caller's, else the source's scope, else `blow` for a marked foe blow and `spell` otherwise.
 * @param {unknown} kind @param {boolean} foeBlow @returns {PlayerDamageKind}
 */
export function resolvePlayerDamageKind(kind, foeBlow) {
  if (knownKind(kind)) return /** @type {PlayerDamageKind} */ (kind);
  return _scopedKind ?? (foeBlow ? 'blow' : 'spell');
}
/** The kind of the hurt in the door now (null outside one): the guard registries and death saves read it. */
export const playerDamageKind = () => _doorKind;
/** hurtPlayer opens a hurt's kind for its whole run and puts the previous one back (a hurt inside a hurt). */
export function enterPlayerDamageKind(/** @type {PlayerDamageKind | null} */ kind) { const was = _doorKind; _doorKind = kind; return was; }
const kindRule = (/** @type {unknown} */ kind) => DEFENCE.KINDS[knownKind(kind) ? /** @type {PlayerDamageKind} */ (kind) : 'spell'];
/** Whether a hurt of this kind meets the full-health one-shot guard. */
export const kindMeetsOneShot = (/** @type {unknown} */ kind) => kindRule(kind).oneShot;

/** @typedef {object} PlayerDoorDeps
 * @property {() => boolean} foeBlow  whether the blow in flight is an enemy's (setFoeBlowProbe).
 * @property {(entity: any) => boolean} [gateVetoed]  system invuln gates that zero damage before Shield.
 * @property {(entity: any) => boolean} evaded  registerPlayerBlowEvasion's registrants.
 * @property {(entity: any) => number} [evadeChance]  the chance any of them evades (0..1), for the floor.
 * @property {(entity: any, dmg: number) => number} mods  playerDamageMods.
 * @property {(entity: any, dmg: number) => number} [cap]  the hit caps after the floor (registerPlayerBlowCap).
 * @property {(entity: any, dmg: number) => number} [spellShield]  spell Shield, charged spellShieldCost after the guards.
 * @property {(entity: any) => boolean} [afterimage]  true when a short blade afterimage took the marked enemy blow.
 * @property {(entity: any, dmg: number) => number} [abilityShield]  post-mitigation martial ability Shield.
 * @property {(entity: any, dmg: number) => number} [shield]  legacy combined Shield fallback. */

let _tail = /** @type {{ entity: any, keep: number } | null} */ (null);
let _preShield = /** @type {{ entity: any, keep: number } | null} */ (null);
/**
 * The formula tail's guard keep on a foe blow at a player (shield-block share x racial guard), already applied to the
 * number the door receives. The next foe blow through the door takes it; a later tail replaces it.
 * @param {any} entity @param {number} keep
 */
export function noteTailGuard(entity, keep) { _tail = entity && keep > 0 && keep < 1 ? { entity, keep } : null; }
/** Records Armor x racial keep from the attack tail, so the door knows the unguarded blow for a spell Shield. */
export function notePreShieldKeep(entity, keep) { _preShield = entity && keep > 0 && keep < 1 ? { entity, keep } : null; }
/** Drops both notes when a hurt never reaches the door (withheld, or no damage), so no later blow inherits them. */
export function forgetDoorNotes() { _tail = null; _preShield = null; }
function takeTailGuard(entity) {
  const t = _tail;
  _tail = null;
  return t && t.entity === entity ? t.keep : 1;
}
function takePreShieldKeep(entity) {
  const s = _preShield;
  _preShield = null;
  return s && s.entity === entity ? s.keep : 1;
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
 * What a blow costs a Shield spell: the blow after armor and guards (`guarded`). It is never under the defence table's
 * least share of the unguarded blow (`raw`), nor above it.
 * @param {number} raw @param {number} guarded
 */
export function spellShieldCost(raw, guarded) {
  const least = Math.ceil(raw * DEFENCE.SPELL_SHIELD_LEAST_SHARE);
  return Math.min(raw, Math.max(guarded, least));
}

/**
 * One blow at the player through the door. Returns null when nothing reaches health (evaded, guarded or soaked to
 * nothing), else the damage left and whether this is a blow the port speaks of (`portSays`: neither a bypass nor a
 * spared fall, so the death saves and the hurt listeners hear it).
 * @param {any} entity
 * @param {number} dmg  above 0 (hurtPlayer has already refused anything else)
 * @param {{ bypassShield?: boolean, spare?: any, kind?: PlayerDamageKind | null }} o  `kind`: R5.5 (absent: blow or spell)
 * @param {PlayerDoorDeps} deps
 * @returns {{ dmg: number, portSays: boolean } | null}
 */
export function applyPlayerDamage(entity, dmg, { bypassShield = false, spare = null, kind = null }, deps) {
  const portSays = !bypassShield && !spare;
  const k = knownKind(kind) ? kind : resolvePlayerDamageKind(null, deps.foeBlow());
  const foe = portSays && k === 'blow' && deps.foeBlow();
  const tail = takeTailGuard(entity);
  // Only the marked enemy blow takes the armor keep. A spell, hazard, or fall landing first is not armored.
  const preShield = foe ? takePreShieldKeep(entity) : 1;
  if (portSays) {
    // Only a marked foe blow is evaded or carries the formula tail's guard (a champion's thorns are `blow` unmarked).
    if (foe && deps.evaded(entity)) return null;
    // A short blade afterimage takes a whole enemy blow (afterimages.js).
    if (foe && deps.afterimage?.(entity)) return null;
    if (deps.gateVetoed?.(entity)) return null;
    const raw = preShield > 0 && preShield < 1 ? Math.max(dmg, Math.round(dmg / preShield)) : dmg;
    const guarded = deps.mods(entity, dmg);
    if (!(guarded > 0)) return null;
    dmg = guardFloor(dmg, guarded, foe ? tail : 1, foe ? (deps.evadeChance?.(entity) ?? 0) : 0);
    if (deps.cap && kindRule(k).cap) dmg = deps.cap(entity, dmg);
    if (!(dmg > 0)) return null;
    if (!bypassShield) {
      if (deps.spellShield) {
        const cost = spellShieldCost(raw, dmg);
        const left = deps.spellShield(entity, cost);
        if (!(left > 0)) return null;
        if (left < cost) dmg = Math.max(1, Math.round((dmg * left) / cost));
      }
      if (deps.abilityShield) dmg = deps.abilityShield(entity, dmg);
      else if (!deps.spellShield && deps.shield) dmg = deps.shield(entity, dmg);
      if (!(dmg > 0)) return null;
    }
    return { dmg, portSays };
  }
  if (!bypassShield) {
    if (deps.spellShield) {
      const left = deps.spellShield(entity, dmg);
      if (!(left > 0)) return null;
      dmg = Math.min(dmg, left);
    }
    if (dmg > 0 && deps.abilityShield) dmg = deps.abilityShield(entity, dmg);
    if (!deps.spellShield && !deps.abilityShield && deps.shield) dmg = deps.shield(entity, dmg);
    if (!(dmg > 0)) return null;
  }
  return { dmg, portSays };
}
