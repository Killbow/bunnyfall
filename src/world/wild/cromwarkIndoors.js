// @ts-check
// Cromwark creatures in a dungeon (Sifrit's summons in an elite dungeon and in her court). The street's pool has its
// own Cromwark arms (characters/exteriorFoes.js); a dungeon builds its foes elsewhere (scenes/dungeonContext.js), and
// these are the pieces it reads: the creature's name, health and pace at the build, its drawn size, and its hits.
import { cromwarkProfile, makeCromwarkEntity } from './cromwarkRoster.js';
import { createCromwarkCombat } from './cromwarkCombat.js';

export const isCromwark = (/** @type {number} */ mobileType) => !!cromwarkProfile(mobileType);
export const cromwarkBodyScale = (/** @type {number} */ mobileType) => cromwarkProfile(mobileType)?.scale ?? 1;
// Its pace is its kind's, as on the street (exteriorFoes.js liveSpeed).
export const cromwarkPace = (/** @type {number} */ mobileType, /** @type {number} */ base) => cromwarkProfile(mobileType)?.speed ?? base;

/**
 * The build's word: name, health and pace from the roster, over the Orc row the creature borrows. It sets health and
 * damage afresh (an elite's health from the roster), so it runs after the elite and level scaling, as the street's
 * pool does, and before an elite dungeon's own (edFoeStood), which multiplies what it set.
 * @param {any} entity @param {number} mobileType @param {{ puppet?: boolean }} [o]
 */
export function standCromwark(entity, mobileType, { puppet = false } = {}) {
  if (!entity || !isCromwark(mobileType)) return false;
  makeCromwarkEntity(entity, mobileType, !puppet, null);
  return true;
}

/**
 * The share of the player's maximum health a hit takes, as damage: the street's rule (1 to 32), times the foe's own
 * damage scale, so an elite dungeon's or a summon's scale (net/eliteDungeonLaw.js) holds for its patterns too.
 * @param {number} share @param {number} maxHealth @param {any} [f]
 */
export function cromwarkHitDamage(share, maxHealth, f = null) {
  const k = isCromwark(f?.mobileType) && Number.isFinite(f?.entity?.damageScale) && f.entity.damageScale > 0 ? f.entity.damageScale : 1;
  return Math.max(1, Math.min(32, Math.ceil((maxHealth || 100) * share * k)));
}

// Where the foe aims: its selected target's feet, else the player's (exteriorFoes.js _targetFeet, one spelling).
/** @param {any} f @param {number[] | null} playerFeet @param {((t: any) => boolean) | null} isPlayerTarget */
export function cromwarkAim(f, playerFeet, isPlayerTarget) {
  const t = f?.ai?.target;
  if (t == null) return f?.ai?._armedTargeting ? null : playerFeet;
  return isPlayerTarget?.(t) ? (t.feet ?? playerFeet) : (t.ai?.feet ?? null);
}

/**
 * The dungeon's foe-shot runtime: the Cromwark patterns over the bestiary kit (createCromwarkCombat holds both), so
 * the dungeon keeps one runtime where it kept the kit alone.
 * @param {{ collider: any, renderer: any, getTexture: any, uploadRecordFrame: any, player: any, hurtPlayer: (n: number) => void, flash?: (n: number) => void, impact?: ((hazard: any, dir: number[]) => void) | null }} d
 */
export function createDungeonFoeShots(d) {
  return createCromwarkCombat({
    collider: d.collider, renderer: d.renderer, getTexture: d.getTexture, uploadRecordFrame: d.uploadRecordFrame,
    clock: () => performance.now() / 1000,
    impact: (hazard, dir) => d.impact?.(hazard, dir),
    hurt: (share, f) => {
      const hp = d.player.health;
      const n = cromwarkHitDamage(share, d.player.maxHealth, f);
      d.hurtPlayer(n); d.flash?.(n);
      return d.player.health < hp;
    },
  });
}
