// @ts-check
// A leaf: the blow shapes, the ground pass, and the relay bundle read it. Its one import is the castCap leaf.
import { capPerCast } from '../../characters/castCap.js';

// A monster id (trunc(id / 128) is even), past the Enemy Expansion's ids and within STAFF_EVENT_KIND_MAX.
export const SIFRIT_ID = 3072;
export const SIFRIT_NAME = 'Sifrit the Forbidden One';
export const SIFRIT_MUMMY = 19;

export const SIFRIT_FIGHTERS = 1;   // one fighter's five minutes; the elite dungeon's multiplier and her hit cap tune it from there
export const SIFRIT_REF_LEVEL = 30;
// The Tonal Warden's 600-second time to kill at a fighter's reference damage (5 + level), for four fighters.
export const SIFRIT_TTK_S = 300;   // half the Warden's seconds: she is a target, not a sponge
// Measured at the court: one fighter does about 14 damage a second against her, so five minutes alone is about this much health. Her
// health grows with the players in her court (sifritHpFor), so a crowd takes as long as one fighter.
export const SIFRIT_HP_PER_PLAYER = 4300;
export const sifritHpFor = (/** @type {number} */ players) => SIFRIT_HP_PER_PLAYER * Math.max(1, Math.floor(players) || 1);
export const SIFRIT_HP = SIFRIT_HP_PER_PLAYER;
export const SIFRIT_COURT_REACH_M = 60;
// What a spell leaves of its damage on her; a plain staff boss takes a tenth.
export const SIFRIT_SPELL_TAKEN = 0.5;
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

// No single hit takes more than this share of her health, so no burst skips her mechanics. The share is of her SOLO
// health (one fighter's 4300), so the cap stays one size while her health grows with the players (ENM-06): each
// fighter then needs the same number of capped hits whatever the crowd.
export const SIFRIT_HIT_CAP = 0.02;
/** @param {any} entity @param {number} [fallback] */
export const sifritHitCapOf = (entity, fallback = 0) => {
  const max = entity?.maxHealth > 0 ? entity.maxHealth : fallback;
  return Math.max(1, Math.ceil(Math.min(max > 0 ? max : SIFRIT_HP_PER_PLAYER, SIFRIT_HP_PER_PLAYER) * SIFRIT_HIT_CAP));
};
/**
 * Her cap holds per cast (S2.5, ENM-16): the writes of one cast (`cast`, the id applySpell passes) share it.
 * @param {any} entity
 * @param {number} damage
 * @param {string|number|null} [cast]
 */
export const sifritTitanDamage = (entity, damage, cast = null) => entity?.sifrit && entity.maxHealth > 0 ? capPerCast(entity, 'sifrit', cast, sifritHitCapOf(entity), damage) : damage;

/**
 * THE CAP, IN HER HEALTH ITSELF. `sifritTitanDamage` caps a blow where the damage doors subtract it, but any path that writes her health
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
