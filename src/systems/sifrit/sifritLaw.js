// @ts-check
// SIFRIT (2026-11-13, the owner: "a custom enemy that we can spawn in with the spawn command or the events called Sifrit
// the Forbidden One ... same hp and behave like the first phase of the ketch final boss ... themed after necromancy, with
// purple effects and constantly summoning mummies, boss bar on top of her", then "match her to about 4 players in that
// fight, she should be a tough opponent, the aoes should damage a lot more"): SIFRIT'S NUMBERS - a LEAF (imports nothing:
// ai/blowShapes.js, the ground's pass and the relay's bundle read it).
//
// WHAT SHE IS: a custom enemy (id SIFRIT_ID, a monster id past the Enemy Expansion's - systems/sifrit/sifritInstall.js puts
// her row, her sprite and her name in the tables), an elite mini boss of staff's own kind underneath (promoteStaffBoss:
// unshakeable, hard, her name her own), her outline PURPLE. She throws the Tonal Warden's first phase's three blows - the
// Keel-Strike's lane, the Steam Lash's cone, the Tonal Ring - as the overworld's own telegraphed blows (ai/foeBlows.js, each
// seen by every peer and judged on their own feet) in a necromancer's purple, far larger and far harder than a foe's, and
// calls mummies about her without end (systems/sifrit/sifritFight.js).
// Design: bible/12-Enhanced-AI/Sifrit.md.

/** Her MobileTypes number: a monster's (trunc(id / 128) even - characters/enemy/enemyBasics.js isMonsterId), past the
 *  Enemy Expansion's 256-290 and 384-398, inside the event law's STAFF_EVENT_KIND_MAX. */
export const SIFRIT_ID = 3072;
export const SIFRIT_NAME = 'Sifrit the Forbidden One';
/** The classic Mummy (MobileTypes 19): her career and corpse are its, and her summons. */
export const SIFRIT_MUMMY = 19;

/**
 * HER HEALTH: the Tonal Warden's whole - net/ketch/ketchWarden.js KW_TTK_S (600) seconds of a fighter's reference damage
 * (net/gate/gateBrain.js dpsRef: 5 + level) for each fighter - for FOUR fighters of level 30. A staff event's own `hp` or
 * `bh` never lowers it (she is made first).
 */
export const SIFRIT_FIGHTERS = 4;
export const SIFRIT_REF_LEVEL = 30;
/** BUNNYFALL BOOST (2026-11-29, the owner: "less hp, less of a damage sponge and more of a target"): half the Warden's seconds. */
export const SIFRIT_TTK_S = 300;
export const SIFRIT_HP = SIFRIT_FIGHTERS * SIFRIT_TTK_S * (5 + SIFRIT_REF_LEVEL);
/** What a spell leaves of its damage on her (the owner: "DR to spells of 50%"; a plain staff boss takes a tenth - eliteFoes.js STAFF_BOSS_SPELL_TAKEN). */
export const SIFRIT_SPELL_TAKEN = 0.5;
/** Her walk and run, over the Mummy's live Speed. */
export const SIFRIT_SPEED_X = 1.6;
/** Her blows: the roll a tick in reach (a foe's is 1/10), the share of an elite's cooldown she waits, and how far off she begins one in sight. */
export const SIFRIT_BLOW_CHANCE = 0.4;
export const SIFRIT_COOLDOWN_X = 0.4;
export const SIFRIT_BLOW_RANGE = 16;
/** Added to a player's weight among her targets (targetPriority: seen +10, nearness up to +30), so she turns on a player before a mummy, a companion or a passer-by. */
export const SIFRIT_PLAYER_PRIORITY = 60;
/** Her body's capsule is her drawn size's, not the 5.35 m picture's: the scale on its sprite height (the hitbox). */
export const sifritBodyScale = (/** @type {number} */ mobileType) => (mobileType === SIFRIT_ID ? SIFRIT_SIZE_PCT / 100 : 1);
/** Her live Speed: the base, boosted. @param {any} entity @param {number} base */
export const sifritSpeed = (entity, base) => (entity?.sifrit ? Math.round(base * SIFRIT_SPEED_X) : base);
/** Her size, percent of her sprite's: her picture is 214 px tall, 5.35 m drawn whole (214 x GLOBAL_SCALE 0.025), so 34% stands
 *  her at a player's 1.8 m. makeSifrit sets it past promoteStaffBoss's 150-300 clamp. */
export const SIFRIT_SIZE_PCT = 34;

/** TITANHEART (the Cromwark titan's rule, cromwarkRoster.js): no one hit takes more than a quarter of her maximum health,
 *  so she is never one-shot. @param {any} entity @param {number} damage */
export const sifritTitanDamage = (entity, damage) => entity?.sifrit && entity.maxHealth > 0 ? Math.min(damage, Math.max(1, Math.ceil(entity.maxHealth / 4))) : damage;

/** A kill that is no blow (a Disintegrate, a drained stat: the doors' `whole`) does nothing to her; this is what is said. */
export const SIFRIT_IMMUNE_TEXT = "That won't work.";
/** Does a player's whole-health kill on `entity` fail? @param {any} entity @param {boolean} whole */
export const sifritImmuneToKill = (entity, whole) => !!whole && !!entity?.sifrit;

/** The purple of her blows, her outline and her mummies' rising (RGB 0-1). */
export const SIFRIT_PURPLE = Object.freeze([0.66, 0.22, 0.98]);
/** Her blows' weight over a foe's own shape's (ai/blowShapes.js BLOW's mult): the owner's "aoes damage a lot more". */
export const SIFRIT_BLOW_X = 3;

/**
 * HER THREE BLOWS, by the shape they ride (ai/blowShapes.js): its new geometry (metres; `halfArc` radians), at least this
 * long a wind-up (seconds - a lane 26 m long wants room to be left), and its name. The Warden's phase one, rung for rung:
 *   lunge - the lane, 26 m down her facing (the Keel-Strike) - here DEATH'S LANE;
 *   sweep - a cone 150 degrees across (the Steam Lash) - here the SOUL LASH, 15 m;
 *   ring  - the disc about her and the wave rolling out of it to 20 m (the Tonal Ring) - here the GRAVE RING: safe at her
 *           feet inside 5 m and outside 20 m.
 */
export const SIFRIT_BLOWS = Object.freeze({
  lunge: Object.freeze({ name: "Death's Lane", dim: Object.freeze({ len: 28, halfW: 3.2 }), windup: 1.3 }),
  sweep: Object.freeze({ name: 'Soul Lash', dim: Object.freeze({ r: 17, halfArc: (90 * Math.PI) / 180 }), windup: 1.2 }),
  ring: Object.freeze({ name: 'Grave Ring', dim: Object.freeze({ rIn: 4, rOut: 22 }), windup: 1.8 }),
});

/** HER MUMMIES: every SIFRIT_SUMMON_EVERY_S seconds of a fight she calls SIFRIT_SUMMON_N of them about her, never more than
 *  SIFRIT_SUMMONS_MAX standing of hers at once (a quarter faster under half her health). They stand SIFRIT_SUMMON_RING m off. */
export const SIFRIT_SUMMON_EVERY_S = 5;
export const SIFRIT_SUMMON_N = 3;
export const SIFRIT_SUMMONS_MAX = 12;
export const SIFRIT_SUMMON_RING = [4, 9];

/** Where she is the sprite: its archive (a stand-in no TEXTURE file carries), records 0-24 (every pose the table asks of a
 *  mobile) of one frame each - the picture is the one she has. */
export const SIFRIT_ARCHIVE = 1700;
export const SIFRIT_RECORDS = 25;
