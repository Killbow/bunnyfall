// @ts-check
// R2 (fix plan R2.1/R2.2, 13 WP-20): THE FOE DAMAGE DOOR - the arithmetic every blow on a foe meets between the
// striker's number and the foe's health, lifted verbatim out of the two hosts' `damageFoe` closures
// (src/characters/exteriorFoes.js, the street/wilds pool; src/scenes/dungeonContext.js, the dungeon pool).
// The hosts keep what is theirs: the gates before (dead, spared, yielded), the divert of a puppet's blow to its owner
// (`deps.between`), and the events after (bout, death, wind-up, knockback). Nothing here changes a number: the two
// modes are the two doors as they stood after R1 (S2.1 peer bound, S2.4 Sifrit court, S2.5 caps per cast), and
// tools/combatAudit/foeDoorCases.mjs holds both to the baseline it recorded before the move.
import { partyFoeLoses, noteFighter, foeFightersUpTo, takeWholeBlow, PARTY_ME } from '../../party/partyScale.js';
import { sifritTitanDamage, sifritImmuneToKill, SIFRIT_IMMUNE_TEXT, SIFRIT_SPELL_TAKEN } from '../../systems/sifrit/sifritLaw.js';
import { strikeTraits } from '../../characters/foeTraitsHost.js';
import { bossStrikeAt, bossTakeAt, bossClockS } from '../../characters/bossTraits.js';
import { MAGEBREAKER_SENTINEL } from '../../characters/magebreakerSentinel.js';
import { STAFF_BOSS_SPELL_TAKEN, STAFF_BOSS_FIGHTERS_MAX, staffBossCastHit } from '../../characters/eliteFoes.js';
import { damageShieldPool } from '../../characters/playerEntity.js';
import { STAR_CIRCLE_SHARE } from '../../net/starfall/starfallLaw.js';
import { cromwarkWardSource, cromwarkWardDamage } from '../../world/wild/cromwarkWards.js';
import { cromwarkTitanheart, cromwarkTitanDamage } from '../../world/wild/cromwarkRoster.js';
import { foeTitle } from '../../characters/foeTitle.js';
import { enemyDisplayName } from '../../characters/enemyBasics.js';

/** The street/wilds pool (exteriorFoes.js): staff bosses' spell share and per-cast cap, the starfall circle ward,
 *  Cromwark's wardkeepers and titanhearts; Sifrit's cap skipped by a kill or a SetHealth. */
export const FOE_DOOR_EXTERIOR = 'exterior';
/** The dungeon pool (dungeonContext.js): Sifrit's court spell share after the divert, no party toughness on her,
 *  her cap on every write. */
export const FOE_DOOR_DUNGEON = 'dungeon';
/** The city watch (cityGuards.js, R2.4): the shield pool and the write, no boss, party or ward arm. */
export const FOE_DOOR_GUARD = 'guard';

/**
 * @typedef {object} FoeDoorOpts  one blow, as the host's `damageFoe` received it (its defaults already applied)
 * @property {boolean} fromPlayer  this player's blow (or a peer's applied here, with `peer`)
 * @property {boolean} bypassShield  a SetHealth-style write: no shield, ward, toughness or cap
 * @property {string} kind  'melee' | 'arrow' | 'spell'
 * @property {boolean} peer  a joiner's blow applied by this owner
 * @property {any} peerId
 * @property {boolean} whole  a kill (Disintegrate, a stat drained to zero)
 * @property {any} weapon  the player's striking item
 * @property {any} element  a spell landing's element
 * @property {any} striker  the foe whose blow it is
 * @property {number|null} cast  the cast id (ENM-16: caps per cast)
 */
/**
 * @typedef {object} FoeDoorDeps  what the host lends the door (built once per pool)
 * @property {string} mode  FOE_DOOR_EXTERIOR | FOE_DOOR_DUNGEON | FOE_DOOR_GUARD
 * @property {((line: string) => void) | null} [say]  the host's notice line
 * @property {(n: number) => void} [thorns]  a boss's thorns back at this player
 * @property {() => number} [now]  the pool's fighter clock (ms)
 * @property {(foe: any) => boolean} [tough]  whether party toughness weighs this foe (exterior `_toughFoe`, dungeon `_sharedFoe`)
 * @property {(foe: any) => number} [fightN]  how many players fight it
 * @property {() => any[]} [foes]  the pool's foes (exterior: Cromwark's wardkeepers)
 * @property {(foe: any, healthDamage: number) => void} [shieldWords]  exterior: "Shielded!" / "Shield broken!"
 * @property {(foe: any, damage: number, whole: boolean, o: any) => boolean} between  the host's step between the
 *   striker's side and the health side (mark, puppet divert, hostility); true when the blow leaves this door
 */

/**
 * One blow through the door. Returns null when the blow stops before the health write (Sifrit's immunity, a puppet's
 * divert), else what the host's events after it read: the blow after the boss's take (`damage`, its knockback and
 * wind-up weight), what reached health past the shield (`healthDamage`) and whether it was a kill (`whole`).
 * @param {any} f  the foe record (`entity`, `ai`, `puppet`, ...)
 * @param {number} damage
 * @param {FoeDoorOpts & Record<string, any>} o
 * @param {FoeDoorDeps} deps
 * @returns {{ damage: number, healthDamage: number, whole: boolean } | null}
 */
export function applyFoeDamage(f, damage, o, deps) {
  const { fromPlayer, bypassShield, kind, peer, peerId, whole, weapon, element, striker, cast } = o;
  if (deps.mode === FOE_DOOR_GUARD) {
    if (deps.between(f, damage, false, o)) return null;
    const healthDamage = bypassShield ? damage : damageShieldPool(f.entity, damage);
    f.entity.health -= healthDamage;
    return { damage, healthDamage, whole: false };
  }
  const street = deps.mode === FOE_DOOR_EXTERIOR;
  const _bossSpell = street && kind === 'spell' && !f.puppet && !!f.entity?.staffBoss;
  // A kill (whole) is not a blow: no fighters' toughness divides it, here or at the owner.
  const _whole = whole || takeWholeBlow(f.entity);
  // A peer's kill does nothing to her either (NET-14): only the striker is told.
  if (fromPlayer && sifritImmuneToKill(f.entity, _whole)) { if (!peer) deps.say?.(SIFRIT_IMMUNE_TEXT); return null; }
  if (fromPlayer && !peer) damage = strikeTraits(f.entity, damage, kind, weapon, element, _whole || bypassShield, deps.thorns, deps.say);
  else if (!fromPlayer && kind === 'spell' && f.entity.mobileType === MAGEBREAKER_SENTINEL) damage = bossStrikeAt(f.entity, damage, kind, null, element, _whole || bypassShield, null);
  if (street) {
    if (_bossSpell && damage > 0) damage = Math.max(1, Math.round(damage * (f.entity.sifrit ? SIFRIT_SPELL_TAKEN : STAFF_BOSS_SPELL_TAKEN)));
    if (!f.puppet && f.entity?.staffBoss && !bypassShield && damage > 0) {
      const hitter = fromPlayer ? (peer ? peerId : PARTY_ME) : null;
      if (hitter != null) noteFighter(f, hitter, deps.now());
      damage = staffBossCastHit(f.entity, damage, foeFightersUpTo(f, deps.now(), STAFF_BOSS_FIGHTERS_MAX), cast);   // ENM-16: per cast, not per write
    }
  }
  if (deps.between(f, damage, _whole, o)) return null;
  // ENM-06: her court takes a spell's share as the open world does (the street's _bossSpell above)
  if (!street && kind === 'spell' && f.entity?.sifrit && damage > 0) damage = Math.max(1, Math.round(damage * SIFRIT_SPELL_TAKEN));
  damage = bossTakeAt(f.entity, damage, _whole || bypassShield, bossClockS(), deps.say, () => foeTitle(f.entity, enemyDisplayName(f.mobileType)) ?? '', { blow: fromPlayer || striker != null || kind !== 'melee', mine: fromPlayer });
  if (!street) {
    const healthDamage = bypassShield ? damage : damageShieldPool(f.entity, damage);
    if (fromPlayer) noteFighter(f, peer ? peerId : PARTY_ME, deps.now());
    // ENM-06: no toughness on Sifrit - her health already grows with the players in her court (sifritHpFor)
    f.entity.health -= sifritTitanDamage(f.entity, !bypassShield && !_whole && deps.tough(f) && !f.entity?.sifrit ? partyFoeLoses(f, healthDamage, deps.fightN(f)) : healthDamage, cast);
    return { damage, healthDamage, whole: _whole };
  }
  const warded = !_whole && damage > 0 && f.circleWard?.() ? Math.max(1, Math.round(damage * STAR_CIRCLE_SHARE)) : damage;
  // AUDIT 58: the shield pool is the base DecreaseHealth's (DaggerfallEntity.cs:313-328), consulted at the subtraction only
  const healthDamage = bypassShield ? warded : damageShieldPool(f.entity, warded);
  if (kind === 'melee' && !_whole && !bypassShield && warded > 0) deps.shieldWords?.(f, healthDamage);
  if (fromPlayer) noteFighter(f, peer ? peerId : PARTY_ME, deps.now());
  const loss = !bypassShield && !_whole && deps.tough(f) ? partyFoeLoses(f, healthDamage, deps.fightN(f)) : healthDamage;
  const ward = !_whole && !bypassShield && loss > 0 ? cromwarkWardSource(f, deps.foes()) : null;
  const afterWard = ward ? cromwarkWardDamage(loss) : loss;
  if (ward) f.wardFlashUntil = performance.now() + 360;
  f.entity.health -= !_whole && !bypassShield && cromwarkTitanheart(f.entity) ? cromwarkTitanDamage(f.entity, afterWard) : (!_whole && !bypassShield ? sifritTitanDamage(f.entity, afterWard, cast) : afterWard);
  return { damage, healthDamage, whole: _whole };
}
