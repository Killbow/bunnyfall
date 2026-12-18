// The shared player entity. Initial values are the pre-chargen state; chargen mutates it in place.
import { SKILL_COUNT, SKILLS_RECENTLY_RAISED_WORDS } from './skills.js';
import { SOCIAL_GROUP_COUNT } from '../formats/factionFile.js';
import { pageHas } from '../platform/pageQuery.js';
import { openGuardCeiling, closeGuardCeiling } from './powerCeiling.js';
import { applyPlayerDamage, resolvePlayerDamageKind, enterPlayerDamageKind, kindMeetsOneShot, forgetDoorNotes } from '../combat/core/playerDoor.js';
import { registerSavedCooldowns } from '../saves/savedCooldowns.js';
import { shieldGateTakes, shieldGateLeft } from '../combat/shieldGate.js';
import { afterimageTakes } from '../combat/abilities/afterimages.js';

export const playerEntity = {
  isPlayer: true,
  race: 'Breton',
  raceId: 1,
  faceIndex: 0,
  gender: 'male',
  level: 1,
  reflexes: 2,
  maxHealth: 50,
  health: 50,
  armor: 0,
  // The 7-part armor table: 100 each means no armor, and equipping subtracts the item's armor value times 5.
  armorValues: [100, 100, 100, 100, 100, 100, 100],
  skills: 30,
  stats: { strength: 50, agility: 50, luck: 50 },
  fatigue: 3200,
  items: [],
  // A pre-chargen entity needs skillUses: skill tallies return early without it.
  skillUses: new Array(SKILL_COUNT).fill(0),
  skillsRecentlyRaised: new Array(SKILLS_RECENTLY_RAISED_WORDS).fill(0),
  reactionMods: new Array(SOCIAL_GROUP_COUNT).fill(0),

};

export function surfacePlayer() {
  if (typeof window === 'undefined') return;
  if (pageHas('shot')) window.__playerEntity = playerEntity;
  else if ('__playerEntity' in window) delete window.__playerEntity;
}

let _deathPresenter = null;

export function setDeathPresenter(fn) {
  const prev = _deathPresenter;
  _deathPresenter = fn ?? null;
  return prev;
}

export function presentPlayerDeath(entity = playerEntity) {
  if (!(entity.health <= 0)) return false;
  hearDeath(entity);
  _deathPresenter?.(entity);
  return true;
}

const _deathListeners = new Map();

export function setDeathListener(key, fn) {
  if (fn) _deathListeners.set(key, fn);
  else _deathListeners.delete(key);
}
function hearDeath(entity) {
  for (const [key, fn] of _deathListeners) {
    try { fn(entity); } catch (e) { console.error(`[death] the ${key} listener failed:`, e?.message ?? e); }
  }
}

let _avoidDeathHook = null;

export function setAvoidDeathHook(fn) {
  const prev = _avoidDeathHook;
  _avoidDeathHook = fn ?? null;
  return prev;
}

const _shieldSoaks = new Map();
function shieldSoakOf(entity, a) {
  let k = 1;
  for (const fn of _shieldSoaks.values()) { try { const v = fn(entity, a); if (Number.isFinite(v) && v > 1) k *= v; } catch { } }
  return k;
}
/** The damage a live shield entry still takes before it breaks: its points times any soak mod on it (Shieldweaver). */
export function shieldAbsorbsLeft(entity, a) {
  const left = Number(a?.shieldRemaining);
  if (!(left > 0)) return 0;
  return _shieldSoaks.size ? left * shieldSoakOf(entity, a) : left;
}
const liveSpellShield = (a) => a.kind === 'shield' && !a.ended && a.abilityPool == null && a.shieldRemaining > 0;
function drainShieldList(entity, dmg, wantAbility) {
  if (!(dmg > 0)) return dmg;
  let maxBrokenCap = 0;
  for (const a of entity?.activeEffects ?? []) {
    if (a.kind !== 'shield' || a.ended) continue;
    if (!(a.shieldRemaining > 0)) continue;
    if (wantAbility != null && (a.abilityPool != null) !== wantAbility) continue;
    const k = _shieldSoaks.size ? shieldSoakOf(entity, a) : 1;
    a.shieldRemaining -= k === 1 ? dmg : dmg / k;
    if (a.shieldRemaining <= 0) {
      const overflow = Math.abs(a.shieldRemaining);
      a.shieldRemaining = 0;
      const nextDmg = k === 1 ? overflow : Math.round(overflow * k);
      // A spent ability shield waits out its rounds empty, so recasting cannot refill it before then (ABL-05).
      if (a.abilityPool != null) {
        if (!(nextDmg > 0)) return 0;
        dmg = nextDmg;
        continue;
      }
      a.ended = true;
      a.roundsRemaining = 0;
      const start = Number(a.startingShield);
      if (Number.isFinite(start) && start > 0) maxBrokenCap = Math.max(maxBrokenCap, start * k);
      if (!(nextDmg > 0)) return 0;
      if (maxBrokenCap > 0 && !entity.activeEffects.some(liveSpellShield) && shieldGateTakes(entity, nextDmg, a.bundleIcon)) return shieldGateLeft(nextDmg, maxBrokenCap);
      dmg = nextDmg;
      continue;
    }
    return 0;
  }
  return dmg;
}
/** Drains spell Shield pools only (the player door charges them spellShieldCost). */
export function damageSpellShieldPool(entity, dmg) { return drainShieldList(entity, dmg, false); }
/** Drains martial ability Shield pools after Armor and guard DR. */
export function damageAbilityShieldPool(entity, dmg) { return drainShieldList(entity, dmg, true); }
export function damageShieldPool(entity, dmg) {
  if (!(dmg > 0)) return dmg;
  const left = drainShieldList(entity, dmg, false);
  return left > 0 ? drainShieldList(entity, left, true) : 0;
}

let _damageVeto = null;
const _staff = { god: false, fly: false };
let _frozenUntil = 0;
export function setStaffFrozen(/** @type {unknown} */ until) { _frozenUntil = Number.isSafeInteger(until) && /** @type {number} */ (until) > 0 ? /** @type {number} */ (until) : 0; }
export const staffFrozen = (nowS = Date.now() / 1000) => _frozenUntil > nowS;
export function registerPlayerDamageVeto(fn) { _damageVeto = typeof fn === 'function' ? fn : null; }
export const playerDamageWithheld = () => { if (_staff.god || staffFrozen()) return true; try { return !!_damageVeto?.(); } catch { return false; } };

export function setStaffPowers({ god, fly } = {}) { if (typeof god === 'boolean') _staff.god = god; if (typeof fly === 'boolean') _staff.fly = fly; }
export const staffPowers = () => ({ ..._staff });
export const staffFly = () => _staff.fly;
let _levitateWard = null;
export function registerLevitateWard(fn) { _levitateWard = typeof fn === 'function' ? fn : null; }
export const levitateWarded = () => { try { return !!_levitateWard?.(); } catch { return false; } };
let _freeFlight = null;
export function registerFreeFlight(fn) { _freeFlight = typeof fn === 'function' ? fn : null; }
export const freeFlight = () => { try { return !!_freeFlight?.(); } catch { return false; } };

let _duelFell = null;
export function registerDuelFell(fn) { _duelFell = typeof fn === 'function' ? fn : null; }
export const duelSpare = (entity) => { _duelFell?.(entity); };

const _damageMods = new Map();
const _deathSaves = new Map();
const _hurtListeners = new Map();
const namedRegistry = (map) => (name, fn) => { if (typeof fn === 'function') map.set(name, fn); else map.delete(name); };
export const registerPlayerDamageMod = namedRegistry(_damageMods);
export const registerPlayerDeathSave = namedRegistry(_deathSaves);
export const registerPlayerHurtListener = namedRegistry(_hurtListeners);
const _holds = new Map();
export const registerPlayerHold = namedRegistry(_holds);
export const playerHeld = () => { for (const fn of _holds.values()) { try { if (fn()) return true; } catch { } } return false; };
export const registerShieldSoakMod = namedRegistry(_shieldSoaks);
const _doorOpen = new Map();
export const registerPlayerDoorOpen = namedRegistry(_doorOpen);
function tellDoorOpen(entity) {
  for (const fn of _doorOpen.values()) { try { fn(entity); } catch { } }
}
export function playerBlowCameToNothing(entity) { tellDoorOpen(entity); }
// A lethal foe blow at full health leaves 1 HP once a minute; the last time it held is saved with the character.
export const ONE_SHOT_GUARD_S = 60;
let _guardNow = () => performance.now() / 1000;
export function setOneShotGuardClock(fn) { _guardNow = typeof fn === 'function' ? fn : () => performance.now() / 1000; }
export const oneShotGuardReady = (entity) => !Number.isFinite(entity?._oneShotAt) || _guardNow() - entity._oneShotAt >= ONE_SHOT_GUARD_S;
export const oneShotGuardLeft = (entity) => (oneShotGuardReady(entity) ? 0 : Math.max(0, ONE_SHOT_GUARD_S - (_guardNow() - entity._oneShotAt)));
// A restored wait only lengthens the live one, so loading a save never readies the guard.
export function restoreOneShotGuard(entity, left) {
  if (!entity || !(left > 0)) return;
  const at = _guardNow() - ONE_SHOT_GUARD_S + Math.min(left, ONE_SHOT_GUARD_S);
  if (!Number.isFinite(entity._oneShotAt) || at > entity._oneShotAt) entity._oneShotAt = at;
}
registerSavedCooldowns('guard', { take: (e) => ({ oneShot: oneShotGuardLeft(e) }), give: (e, left) => restoreOneShotGuard(e, left.oneShot) });
let _foeBlow = () => false;
export function setFoeBlowProbe(fn) { _foeBlow = typeof fn === 'function' ? fn : () => false; }
const _evasions = new Map();
const _evadeChances = new Map();
// R4.1: an evasion may also tell its chance (0..1), so the guard floor counts it as expected value.
export function registerPlayerBlowEvasion(name, fn, chanceOf = null) {
  namedRegistry(_evasions)(name, fn);
  namedRegistry(_evadeChances)(name, typeof fn === 'function' ? chanceOf : null);
}
function playerBlowEvaded(entity) {
  for (const fn of _evasions.values()) { try { if (fn(entity) === true) return true; } catch { } }
  return false;
}
/** The chance any registered evasion turns the blow in flight aside (independent rolls). */
export function playerEvadeChance(entity) {
  let through = 1;
  for (const fn of _evadeChances.values()) {
    try { const c = fn(entity); if (Number.isFinite(c) && c > 0) through *= 1 - Math.min(1, c); } catch { }
  }
  return 1 - through;
}
// R4.1: hit caps (Unyielding) apply after the guard floor and before the Shield pool.
const _blowCaps = new Map();
export const registerPlayerBlowCap = namedRegistry(_blowCaps);
function playerBlowCaps(entity, dmg) {
  let d = dmg;
  for (const fn of _blowCaps.values()) { try { const n = fn(entity, d); if (Number.isFinite(n)) d = Math.max(0, Math.min(d, n)); } catch { } }
  return d;
}
export function playerDamageMods(entity, dmg) {
  let d = dmg;
  const was = openGuardCeiling();
  try {
    for (const fn of _damageMods.values()) {
      try { const n = fn(entity, d); if (Number.isFinite(n)) d = Math.max(0, n); } catch { }
    }
  } finally { closeGuardCeiling(was); }
  return d;
}
function playerDeathSaved(entity, dmg) {
  for (const fn of _deathSaves.values()) { try { if (fn(entity, dmg) === true) return true; } catch { } }
  return false;
}
function tellHurt(entity, dmg, before, after, saved = false) {
  const hurt = saved ? { dmg, before, after, saved: true } : { dmg, before, after };
  for (const fn of _hurtListeners.values()) { try { fn(entity, hurt); } catch { } }
}

/** @param {any} entity */
export function forcePlayerDeath(entity) {
  if (!((entity?.health ?? 0) > 0)) return false;
  entity.health = 0;
  surfacePlayer();
  hearDeath(entity);
  _deathPresenter?.(entity);
  return true;
}

/** @param {any} entity */
export function presentHeardDeath(entity) {
  if (!((entity?.health ?? 0) > 0)) return false;
  entity.health = 0;
  surfacePlayer();
  _deathPresenter?.(entity);
  return true;
}

const INVULN_MOD_KEYS = ['poi-editor', 'eg-witness', 'kt-down'];
function playerDamageGateVetoed(entity) {
  for (const key of INVULN_MOD_KEYS) {
    const fn = _damageMods.get(key);
    try { if (fn && !(fn(entity, 1) > 0)) return true; } catch { }
  }
  return false;
}
// R2.4 (13 WP-20): the evasion, guard registries and Shield pool are the player door's (src/combat/core/playerDoor.js);
// R4.1: the door floors the guard composite (evasion chances count) and applies the hit caps after the floor
const _playerDoorDeps = {
  foeBlow: () => _foeBlow(), gateVetoed: playerDamageGateVetoed, evaded: playerBlowEvaded,
  evadeChance: playerEvadeChance, mods: playerDamageMods, cap: playerBlowCaps,
  spellShield: damageSpellShieldPool, abilityShield: damageAbilityShieldPool, afterimage: afterimageTakes,
};
// R5.5 (13 C11, GAP-04): `kind` ('blow' | 'spell' | 'env', DEFENCE.KINDS) books the hurt; absent, the source's
// withPlayerDamageKind scope or the blow mark decides. The kind stays open for the guard registries, the death saves
// and the hurt listeners, and decides the hit caps and the one-shot guard.
// `bossBlow`: a boss mechanic's landed hit (Sifrit's zones, the Orrery Heart's shards), which an afterimage takes.
export function hurtPlayer(entity, dmg, { bypassShield = false, spare = null, kind = null, bossBlow = false } = {}) {
  tellDoorOpen(entity);
  if (playerDamageWithheld() || !(dmg > 0)) { forgetDoorNotes(); return false; }
  const k = resolvePlayerDamageKind(kind, _foeBlow());
  const was = enterPlayerDamageKind(k);
  try { return hurtThroughDoor(entity, dmg, bypassShield, spare, k, bossBlow); } finally { enterPlayerDamageKind(was); }
}
function hurtThroughDoor(entity, dmg, bypassShield, spare, kind, bossBlow = false) {
  const door = applyPlayerDamage(entity, dmg, { bypassShield, spare, kind, bossBlow }, _playerDoorDeps);
  if (!door) return false;
  dmg = door.dmg;
  const portSays = door.portSays;
  const wasAlive = (entity.health ?? 0) > 0;
  if (spare && wasAlive && entity.health - dmg < 1) {
    entity.health = 1;
    surfacePlayer();
    try { spare(entity); } catch { }
    return false;
  }
  if (portSays && wasAlive && entity.health - dmg < 1 && entity.health >= (entity.maxHealth ?? Infinity) && kindMeetsOneShot(kind) && oneShotGuardReady(entity)) {
    const was = entity.health;
    entity._oneShotAt = _guardNow();
    entity.health = 1;
    surfacePlayer();
    tellHurt(entity, was - 1, was, 1);
    return false;
  }
  if (portSays && wasAlive && entity.health - dmg < 1 && playerDeathSaved(entity, dmg)) {
    const was = entity.health;
    entity.health = 1;
    surfacePlayer();
    tellHurt(entity, was - 1, was, 1, true);
    return false;
  }
  const before = entity.health;
  entity.health = Math.max(0, entity.health - dmg);
  surfacePlayer();
  if (portSays) tellHurt(entity, dmg, before, entity.health);
  if (wasAlive && entity.health === 0) {
    if (_avoidDeathHook?.(entity)) {
      entity.health = Math.trunc((entity.maxHealth ?? 0) * 0.1);
      surfacePlayer();
      return false;
    }
    hearDeath(entity);
    _deathPresenter?.(entity);
    return true;
  }
  return false;
}
