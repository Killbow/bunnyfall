// @ts-check
// A leaf: the blow shapes, the ground pass, and the relay bundle read it. Its one import is the foe numbers' leaf.
import { bossSoloHealth, bossPartyFactor, bossDpsRef } from '../../combat/balance/foes.js';

// A monster id (trunc(id / 128) is even), past the Enemy Expansion's ids and within STAFF_EVENT_KIND_MAX.
export const SIFRIT_ID = 3072;
export const SIFRIT_NAME = 'Sifrit the Forbidden One';
export const SIFRIT_MUMMY = 19;

export const SIFRIT_FIGHTERS = 1;   // one fighter's five minutes; the elite dungeon's multiplier and her hit cap tune it from there
export const SIFRIT_REF_LEVEL = 30;
// The Tonal Warden's 600-second time to kill at a fighter's reference damage (5 + level), for four fighters.
export const SIFRIT_TTK_S = 300;   // half the Warden's seconds: she is a target, not a sponge
// R4.4 (13 C6, D13, ENM-08): her solo health is FOES.BOSS.ttkS seconds of a fighter's budget at her reference level
// on this page's lane (balance/foes.js bossSoloHealth: the weakest endgame build's sustained damage, benchmarks.mjs),
// no longer 4300 from "14 damage a second". With the players in her court it grows x(1 + 0.75 (n - 1)) (D13); each
// fighter takes at most the budget a second from her (bossBudgetTake), so a crowd is faster than one, never slower.
/** @param {number} [players] @param {boolean} [online] */
export const sifritHpFor = (players = 1, online = undefined) => Math.round(bossSoloHealth(SIFRIT_REF_LEVEL, online) * bossPartyFactor(Math.max(1, Math.floor(players) || 1)));
/** Her per-fighter budget and the players her health is sized for. @param {number} [players] @param {boolean} [online] */
export const sifritBudget = (players = 1, online = undefined) => ({ dps: bossDpsRef(SIFRIT_REF_LEVEL, online), n: Math.max(1, Math.floor(players) || 1) });
export const SIFRIT_COURT_REACH_M = 60;
// What a spell left of its damage on her before R4.4 (0.5); the budget does that job now, so a spell lands whole. Kept
// as a record for the balance table.
export const SIFRIT_SPELL_TAKEN = 1;
export const SIFRIT_SPEED_X = 1.6;
// Her blows: the roll per tick in reach (a foe's is 1/10), the share of an elite's cooldown she waits, and how far off she may begin one in sight.
export const SIFRIT_BLOW_CHANCE = 0.4;
export const SIFRIT_COOLDOWN_X = 0.4;
export const SIFRIT_BLOW_RANGE = 16;
// Added to a player's weight among her targets (seen +10, nearness up to +30).
export const SIFRIT_PLAYER_PRIORITY = 60;
// Her capsule is her drawn size's, not the 5.35 m picture's.
export const sifritBodyScale = (/** @type {number} */ mobileType) => (mobileType === SIFRIT_ID ? SIFRIT_SIZE_PCT / 100 : 1);
/** @param {any} entity @param {number} base */
export const sifritSpeed = (entity, base) => (entity?.sifrit ? (entity.sifritStill ? 0 : Math.round(base * SIFRIT_SPEED_X)) : base);
// Her picture is 214 px tall, 5.35 m drawn whole, so 56% stands her 3 m tall.
export const SIFRIT_SIZE_PCT = 56;   // 3 m tall: her court has the room

// No single write to her health takes more than this share of her health (guardSifritHealth), a backstop for any path
// that writes it past the door (NET-04): 50 writes at the least, whatever their size. R4.4: the budget, not this cap,
// sets how fast a fighter may hurt her; the door's own write has paid the purse and passes the guard (foeDoor.js
// budgetedWrite), so the guard only meets writes the door never made. The share is of her health as sized for her
// court.
export const SIFRIT_HIT_CAP = 0.02;
/** @param {any} entity @param {number} [fallback] */
export const sifritHitCapOf = (entity, fallback = 0) => {
  const max = entity?.maxHealth > 0 ? entity.maxHealth : fallback;
  return Math.max(1, Math.ceil((max > 0 ? max : sifritHpFor(1)) * SIFRIT_HIT_CAP));
};
/** The guard's rule for one write (what guardSifritHealth lets through), for the probes. @param {any} entity @param {number} damage */
export const sifritTitanDamage = (entity, damage) => (entity?.sifrit && entity.maxHealth > 0 ? Math.min(damage, sifritHitCapOf(entity)) : damage);

/**
 * THE CAP, IN HER HEALTH ITSELF. The door budgets a blow where it subtracts it, but any path that writes her health
 * some other way would skip that. So her own copy's `health` is a property whose every write may lower it by at most the cap: whatever
 * the door, a blow takes no more than SIFRIT_HIT_CAP of her health. A rise, and a change of her maximum (`entity.sifritFree`), pass.
 * @param {any} entity
 */
export function guardSifritHealth(entity) {
  if (!entity || entity._sifritGuard) return;
  let hp = Number(entity.health) || 0;
  Object.defineProperty(entity, 'health', {
    configurable: true, enumerable: true,
    get: () => hp,
    set: (/** @type {number} */ v) => {
      const next = Number(v);
      if (!Number.isFinite(next)) return;
      if (next < hp && !entity.sifritFree) {
        const cap = sifritHitCapOf(entity, hp);
        hp = Math.max(next, hp - cap);
      } else hp = next;
    },
  });
  Object.defineProperty(entity, '_sifritGuard', { value: true, enumerable: false });
}

// A kill that is no blow, such as Disintegrate or a drained stat, does nothing to her.
export const SIFRIT_IMMUNE_TEXT = "That won't work.";
/** @param {any} entity @param {boolean} whole */
export const sifritImmuneToKill = (entity, whole) => !!whole && !!entity?.sifrit;

export const SIFRIT_PURPLE = Object.freeze([0.66, 0.22, 0.98]);
export const SIFRIT_BLOW_X = 4;   // thin blows, so each one that lands hurts

// Thin and many: Death's Lanes is a fan of narrow lines to read and slip between, the Soul Lash a short tight cone, the Grave Ring a
// thin band to stand inside or outside of.
export const SIFRIT_LANES = Object.freeze({ n: 5, step: (11 * Math.PI) / 180 });
export const SIFRIT_BLOWS = Object.freeze({
  lunge: Object.freeze({ name: "Death's Lanes", dim: Object.freeze({ len: 26, halfW: 0.7, fan: SIFRIT_LANES }), windup: 1.2 }),
  sweep: Object.freeze({ name: 'Soul Lash', dim: Object.freeze({ r: 9, halfArc: (55 * Math.PI) / 180 }), windup: 1.0 }),
  ring: Object.freeze({ name: 'Grave Ring', dim: Object.freeze({ rIn: 6.5, rOut: 8.5 }), windup: 1.5 }),
});

export const SIFRIT_SUMMON_EVERY_S = 22;   // the fight is her mechanics, not her crowd: one helper at a time, a few at most
export const SIFRIT_SUMMON_N = 1;
export const SIFRIT_SUMMONS_MAX = 3;
export const SIFRIT_SUMMON_RING = [4, 9];

// A stand-in archive no TEXTURE file carries; records 0 to 24 cover every pose the tables ask of a mobile.
export const SIFRIT_ARCHIVE = 1700;
export const SIFRIT_RECORDS = 25;
