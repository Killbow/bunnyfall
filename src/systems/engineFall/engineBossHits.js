// @ts-check
// BUNNYFALL (2026-12-02, engine fall): blows on the Orrery Heart, and the Heart's on the player. The Heart is a body the
// relay runs (server/src/world/engineFall.js): a swing, a shaft or a harmful spell that meets it is counted by the game's
// own law against a stand-in (world/gateBoss.js bossStandIn, as the sea serpent's) and its number goes out as a `hit`
// word; the relay decides what lands and its health comes back on the bar. Nothing is taken locally. The combat
// frame (scenes/frame/combatFrame.js) and the exterior magic (scenes/world.js) ask this module through the exports
// below; the host (engineFallHost.js) sets what they meet with `setEngineTarget`, only while this player is enrolled,
// inside the circle and the Heart can be hurt.
import { bossStandIn } from '../../world/gateBoss.js';
import { calculateAttackDamage } from '../../combat/formulas.js';
import { shaftOnRelayBody } from '../../combat/arrowFlight.js';
import { createSerpentSpell } from '../../worldEvents/standInSpell.js';
import { bloodHit } from '../../combat/bloodDecals.js';
import { zeroDamageHitSound, playerPainVoice, playPlayerVoice, backstabChanceOf } from '../../combat/hostCombat.js';
import { addAbilityTargetSource } from '../../combat/abilities/autoaim.js';
import { hitSoundFor, ENEMY_HIT_VOLUME, PLAYER_HIT_VOLUME } from '../../audio/soundClips.js';
import { ENEMY_BASICS } from '../../characters/enemyBasics.js';
import { playerEntity, hurtPlayer, surfacePlayer, playerDamageWithheld } from '../../characters/playerEntity.js';
import { flashPlayerDamage } from '../../ui/damageFlash.js';
import { playerWeaponHitEntity, blowFeedDamage } from '../../world/worldTick.js';
import { takeOwed } from '../../player/playerDoor.js';
import { MOBILE_TYPES } from '../../characters/mobileTypes.js';
import { wordShare } from '../../combat/healthShare.js';
import { EF_SHARD_HIT } from '../../net/engineFall/enginePatterns.js';
import { t } from '../../ui/textManager.js';
import { addAllyTargetSource, isLocalAlly } from '../../combat/allyExtraTargets.js';

export const EF_HIT_MAX = 100_000; // the wire's bound on one blow (net/wire.js validEngineIn)
const MOBILE = MOBILE_TYPES.IronAtronach; // a construct: its sounds and blood (sparks) for the Heart

/**
 * What a blow meets: the Heart's body in the world, how to send a blow's number (`land`, the player's; `landAlly`, the
 * player's companions' and summons') and the relay's health share.
 * @typedef {{ body: () => ({ feet: number[], height: number, radius: number } | null), land: (d: number) => boolean,
 *   landAlly?: (d: number) => boolean, share: () => number | null, collider: () => any, audio: () => any,
 *   hitEffects: () => any, open?: () => boolean }} EngineTarget
 */
/** @type {EngineTarget | null} */ let target = null;
/** @type {any} */ let standIn = null;

/** The host's word of what blows meet now (null: nothing). @param {EngineTarget | null} next */
export function setEngineTarget(next) { target = next; }

/** A blow's number, clamped to what the wire carries. @param {number} d */
export const engineHitWord = (d) => { const n = Math.round(Number(d)); return Number.isFinite(n) && n >= 1 ? Math.min(EF_HIT_MAX, n) : 0; };

function entity() {
  if (!standIn) {
    standIn = bossStandIn({ mobile: MOBILE }, t('engineFall.boss.name', 'The Orrery Heart'), () => target?.share() ?? null);
    standIn.armor = 100; standIn.armorValues = new Array(7).fill(100); standIn.skills = 0; // a machine: it does not dodge
  }
  return standIn;
}
const bodyNow = () => { try { return target?.body() ?? null; } catch { return null; } };
const land = (/** @type {number} */ d) => { const n = engineHitWord(d); return n > 0 && !!target?.land(n); };

/** Whether the Heart lies crashed with its cage open (the host's `open`): its only backstab window. */
const openNow = () => { try { return !!target?.open?.(); } catch { return false; } };

/**
 * The Heart as a foe-shaped record for the weapon's reach test and the abilities' aim, or null. It is a sphere with no
 * face (`faceless`: its fixed yaw is no front, so no side is its back). While it lies crashed (the crash phase, "The
 * cage is open. Strike!") `allBack` makes every side its back: a backstab may roll from anywhere and an ability's bonus
 * from behind applies, so the short blade's flank strikes have the burst window. In the ground phase neither applies.
 */
function foeBody() {
  const b = bodyNow();
  if (!b) return null;
  return { boss: true, engineHeart: true, dead: false, entity: entity(), mobileType: MOBILE, ai: { feet: b.feet, yaw: 0, height: b.height, radius: b.radius, centreOffset: b.height / 2, isHostile: true, faceless: true, allBack: openNow() } };
}
// The abilities aim at the Heart as at any foe (Kidney Step's and Phantom Grip's dash, a locked strike).
addAbilityTargetSource('engineHeart', () => foeBody());

/** By its surface, as the court's boss: a big body is reached at its skin, not its middle. */
function sight(/** @type {number[]} */ eye, /** @type {any} */ inViewFn, /** @type {any} */ f) {
  const { feet, height, radius } = f.ai;
  const y = Math.min(Math.max(eye[1], feet[1] + radius), feet[1] + height - radius);
  const dx = feet[0] - eye[0], dz = feet[2] - eye[2], flat = Math.hypot(dx, dz) || 1;
  const p = [feet[0] - (dx / flat) * radius, y, feet[2] - (dz / flat) * radius];
  const vx = p[0] - eye[0], vy = p[1] - eye[1], vz = p[2] - eye[2], ray = Math.hypot(vx, vy, vz), l = ray || 1;
  const hit = target?.collider()?.raycast?.(eye, [vx / l, vy / l, vz / l], ray);
  return { dist: Math.max(0, Math.hypot(dx, y - eye[1], dz) - radius), inView: !!inViewFn?.(p), losClear: !Number.isFinite(hit) || hit >= ray - 1e-3 };
}

/**
 * A swing at its hit frame: whether it met the Heart. The number goes to the relay; sound and sparks show here.
 * @param {any} playerWeapon @param {number[]} eye @param {number[]} lookDir @param {(p: number[]) => boolean} inViewFn
 */
export function engineBossSwing(playerWeapon, eye, lookDir, inViewFn) {
  const f = foeBody();
  if (!f || !playerWeapon?.resolveHit) return false;
  const audio = target?.audio(), fx = target?.hitEffects(), chest = [f.ai.feet[0], f.ai.feet[1] + f.ai.centreOffset, f.ai.feet[2]];
  let met = false;
  for (const { foe, damage } of playerWeapon.resolveHit([f], playerEntity, (q) => sight(eye, inViewFn, q), Math.random, (q) => backstabChanceOf(playerEntity, !!q.ai.allBack, q), null, null)) {
    if (foe !== f) continue;
    met = true;
    if (damage > 0) {
      audio?.play3d?.(hitSoundFor(playerWeapon.strikingWeapon), chest, ENEMY_HIT_VOLUME, { maxDistance: 24 });
      fx?.showBloodSplash?.(ENEMY_BASICS[MOBILE]?.bloodIndex ?? 0, chest, null, bloodHit(damage, f.entity, { fromPlayer: true, weapon: playerWeapon.strikingWeapon, swing: playerWeapon.machine?.state, forward: lookDir }));
      land(damage + takeOwed(f.entity));
    } else {
      const snd = zeroDamageHitSound({ weapon: playerWeapon.strikingWeapon, arrowHit: false, parrySounds: !!ENEMY_BASICS[MOBILE]?.parrySounds, roll: Math.random() });
      if (snd?.at === 'enemy') audio?.play3d?.(snd.sound, chest, 1.1, { maxDistance: 24 });
      else if (snd) audio?.playOneShot?.(snd.sound, 1.1);
    }
    playerWeaponHitEntity(playerEntity, f.entity, /** @type {any} */ ({ mobileType: MOBILE, damage: blowFeedDamage(f, damage) }));
  }
  return met;
}

// The Heart as the page's own allies meet it (combat/allyExtraTargets.js): one record while the fall lasts, alive only
// while this player's blows may reach it. Their blows (a swing, a shaft) go through its damage door as `ah` words, on
// the relay's smaller purse for allies; nothing is taken locally. Its stand-in is its own, so its health can read 0
// (a target machine lets go of it) without touching the player's.
/** @type {any} */ let allyIn = null;
function allyEntity() {
  if (!allyIn) {
    const e = bossStandIn({ mobile: MOBILE }, t('engineFall.boss.name', 'The Orrery Heart'), () => target?.share() ?? null);
    e.armor = 100; e.armorValues = new Array(7).fill(100); e.skills = 0; e.items = null;
    const whole = e.maxHealth;
    Object.defineProperty(e, 'health', { get: () => (bodyNow() ? whole : 0), set() {}, configurable: true });
    allyIn = e;
  }
  return allyIn;
}
// Allies close to a foe by its middle, not its skin (enemyMotor.js CLASSIC_MELEE_DISTANCE_VS_AI): a middle at a
// standing body's height keeps a swing's reach at the Heart's skin instead of inside it, and shafts are aimed there.
const HEART_MIDDLE_M = 0.9;
let heartFeet = [0, 0, 0];
const heartAi = {
  isHostile: true, yaw: 0, target: /** @type {any} */ (null), height: 3.4, radius: 1.4, centreOffset: HEART_MIDDLE_M,
  get feet() {
    const b = bodyNow();
    if (b) { heartFeet = b.feet; heartAi.height = b.height; heartAi.radius = b.radius; }
    return heartFeet;
  },
  set feet(_v) {},
};
const landAlly = (/** @type {number} */ d) => { const n = engineHitWord(d); return n > 0 && !!target?.landAlly?.(n); };
export const engineHeartFoe = {
  engineHeart: true, mobileType: MOBILE, bloodIndex: ENEMY_BASICS[MOBILE]?.bloodIndex ?? 0, ai: heartAi,
  get dead() { return !bodyNow(); },
  set dead(_v) {},
  get entity() { return allyEntity(); },
  set entity(_v) {},
  /** A blow from one of this page's allies; anything else (a hostile foe, a peer's puppet) is ignored. */
  hurtFromFoe(/** @type {number} */ d, /** @type {any} */ _dir, /** @type {any} */ striker) { return isLocalAlly(striker) ? landAlly(d) : false; },
};
addAllyTargetSource(() => (bodyNow() ? engineHeartFoe : null));

/** The arrows' box targets, the Heart's added (scenes/frame/combatFrame.js). @param {any[] | null} others */
export function engineBossBoxes(others) {
  const b = bodyNow();
  if (!b) return others;
  const h = b.height / 2, box = { engine: true, box: { c: [b.feet[0], b.feet[1] + h, b.feet[2]], ax: [1, 0, 0], ay: [0, 1, 0], az: [0, 0, 1], h: [b.radius, h, b.radius] } };
  return others?.length ? [...others, box] : [box];
}
/** A player's shaft that met the Heart's box. @param {any} m */
export function engineBossArrow(m) {
  if (!bodyNow()) return;
  const e = entity(), dmg = shaftOnRelayBody(m, e, calculateAttackDamage(playerEntity, e, { weapon: m.weapon ?? null, rolls: Math.random }));
  if (dmg > 0) land(dmg);
}

const HEART = Object.freeze({ engine: true }); // the spell's `box`: lasting rounds keep landing on it
const spell = createSerpentSpell({ player: playerEntity, standIn: entity, land: (_box, d) => { land(d); } });
/** The exterior magic's boss mark (magic/hostMagic.js bossMark): the Heart's body, or null. */
export function engineBossMark() {
  const b = bodyNow();
  return b ? { name: entity().name, feet: b.feet, height: b.height, radius: b.radius } : null;
}
/** A harmful spell that met the Heart (hostMagic castAtBoss): counted on the stand-in, its number to the relay. @param {any} sp @param {any} [caster] */
export function engineBossSpell(sp, caster = null) { return !!bodyNow() && spell.cast(sp, HEART, caster); }
/** A spell's lasting rounds tick on the shared round clock while the Heart can be hurt. @param {boolean} alive */
export function engineSpellRounds(alive) { spell.frame(alive && !!bodyNow()); }

/** A shard or a slam struck the local player: EF_SHARD_HIT of maximum health. @param {any} audio */
export function engineShardHurts(audio) {
  if (playerDamageWithheld()) return 0;
  const dmg = Math.max(1, Math.ceil(EF_SHARD_HIT * Math.max(1, Number(playerEntity.maxHealth) || 1)));
  const was = playerEntity.health;
  // A share of the whole, uncapped: the same at every level. A boss blow, so a short blade afterimage takes it.
  hurtPlayer(playerEntity, dmg, { kind: 'env', bossBlow: true });
  const lost = Math.max(0, was - playerEntity.health);
  // BUNNYFALL (2026-12-02, the owner: a shield soaked the shards and nothing showed a hit): a shard that lands always
  // shows, as a foe's blow does (exteriorFoes flashes on the blow, not on the health lost); the voice is for a wound.
  audio?.playOneShot?.(hitSoundFor(null), PLAYER_HIT_VOLUME);
  flashPlayerDamage(dmg);
  if (lost > 0) playPlayerVoice(audio, playerPainVoice(playerEntity, lost));
  surfacePlayer();
  return lost;
}

/** The relay's health share, for the stand-in's hit numbers. @param {any} st */
export const engineShareOf = (st) => wordShare(st?.hp, st?.mx);
