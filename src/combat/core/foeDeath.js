// @ts-check
// L3 (LOOP-09): ONE FOE DEATH ARM for the street pool (characters/exteriorFoes.js) and the dungeon pool
// (scenes/dungeonContext.js), run by each pool's `damageFoe` once the damage door (core/foeDoor.js) leaves a foe at 0
// health. The order: a bout's floor, a companion's knock-out, a revenant's last stand, tear-away or yield, a subdue,
// the soul trap and Azura's Star, the kill's marks, the kill report and renown, the alert, the death notice, a
// revenant's band and slain line, and the body. What differs between the pools comes in as deps (`FoeDeathDeps`).
// Card: tools/codex/cards/combat-foe-death-arm.md.
import { attemptSoulTrap, peerSoulTrapOf, fillEmptyTrap, SOUL_TRAP_TEXT } from '../../magic/mysticism.js';
import { isAzurasStarEquipped } from '../../items/artifactEffects.js';
import { isClassEnemyId } from '../../characters/enemyBasics.js';
import { reportPlayerKill } from '../../player/playerKills.js';
import { renownFoeDied } from '../../net/renownTracker.js';
import { setEnemyAlert } from '../../characters/encounters.js';
import { sayEnemyDied } from '../../characters/corpseMarker.js';
import { revenantSlain, revenantSay, revenantSlainEvent } from '../../revenants/revenant.js';
import { revenantLastStandDue, revenantMayYield, revenantWillHolds, ownersWholeKill } from '../../revenants/revenantFate.js';

/**
 * @typedef {object} FoeDeathDeps  what a pool lends the arm
 * @property {any} player  the local player entity
 * @property {(line: string) => void} say
 * @property {boolean} fates  revenant fates are on for this pool
 * @property {(f: any) => boolean} fateMine  a revenant's stand and yield are this client's to decide (the dungeon: not a
 *   room's shared foe online; the street: always, its puppets never reach the arm)
 * @property {(f: any, o: any) => boolean} subdue  Steal mode takes the foe alive (thrallCapture.js subdueFoe, with the pool's args)
 * @property {(f: any) => void} lastStand  @property {(f: any) => void} tearAway  @property {(f: any) => void} yieldFoe
 * @property {(f: any, o: any) => void} markDead  the pool's own kill marks, read by its foe stream, before `dead` is set
 * @property {(f: any) => boolean} targetedMe  the foe was fighting the local player (its death clears the alert)
 * @property {(f: any) => void} scatterBand  a revenant's band breaks
 * @property {(f: any) => any} archive  the revenant's look for its slain line
 * @property {(f: any, o: any) => void} corpse  the body: its fall, its kit, its corpse and loot (the pools differ here: rooms)
 * @property {() => number} [rolls]
 * @property {typeof REVENANT_RULES} [rules]  the revenant rules (revenantFate.js); a test may stand in for them
 */

export const REVENANT_RULES = Object.freeze({ lastStandDue: revenantLastStandDue, mayYield: revenantMayYield, willHolds: revenantWillHolds });

/**
 * A foe of the pool at 0 health. Returns what became of it: 'bout' (held at 1 on the sand), 'knocked-out' (a
 * companion), 'last-stand', 'tore-away', 'yielded', 'subdued', 'tethered' (a soul trap held it at 1) or 'dead'.
 * @param {any} f the foe record (`entity`, `ai`, `mobileType`, ...)
 * @param {{ fromPlayer: boolean, peer: boolean, striker?: any, whole?: boolean, kind?: string, peerId?: string | null, playerFeet?: number[] | null }} o
 *   the killing blow (handed on to the deps that need it)
 * @param {FoeDeathDeps} d
 */
export function foeDeathArm(f, o, d) {
  const { fromPlayer, peer, striker = null, whole = false, kind = 'melee' } = o;
  const bout = f.entity?.bout ?? null;
  if (bout) {
    f.entity.health = 1;
    if (!bout.out) { bout.out = true; bout.hooks?.floor?.(f, { fromPlayer: fromPlayer && !peer, striker }); }
    return 'bout';
  }
  if (f.companion != null) { f.entity.health = 1; if (!f._knockedOut) f._knockedBy = striker; f._knockedOut = true; return 'knocked-out'; }
  // A whole kill (a Disintegrate) by the owner passes a revenant's stand and its will.
  const passes = ownersWholeKill(whole, { fromPlayer, peer }), rules = d.rules ?? REVENANT_RULES;
  if (f.entity?.revenant?.id && !passes && d.fateMine(f) && rules.lastStandDue(f)) { d.lastStand(f); return 'last-stand'; }
  if (d.fates && d.fateMine(f) && rules.mayYield(f)) {
    if (!passes && rules.willHolds(f)) { d.tearAway(f); return 'tore-away'; }
    d.yieldFoe(f); return 'yielded';
  }
  if (d.subdue(f, o)) return 'subdued';
  // The soul trap intercepts the kill where DFU's EnemyEntity.SetHealth does: a peer's trap names its caster, mine
  // reads my pack whoever struck, and only my own blow is tethered at 1 when no gem is empty.
  const peerTrap = peerSoulTrapOf(f.entity);
  const trap = peerTrap ? { allowDeath: true, alert: null } : attemptSoulTrap(f.entity, f.mobileType, d.player.items, (d.rolls ?? Math.random)());
  if (trap.alert) d.say(SOUL_TRAP_TEXT[trap.alert]);
  if (!trap.allowDeath && !peer) { f.entity.health = 1; return 'tethered'; }
  f._trapBy = peerTrap ? peerTrap.by : null;
  f._trapQ = peerTrap ? Math.max(0, Math.min(100, Math.trunc(Number(peerTrap.chance) || 0))) : 0;
  // Azura's Star takes a slain monster's soul while it is empty (class enemies have none).
  if (!peer && !isClassEnemyId(f.mobileType) && isAzurasStarEquipped(d.player) && fillEmptyTrap(d.player.items, f.mobileType, { azurasStarOnly: true })) d.say(SOUL_TRAP_TEXT.trapSuccess);
  d.markDead(f, o);
  f.dead = true;
  if (fromPlayer && !peer) reportPlayerKill(f.entity, { kind });
  renownFoeDied(f);
  if (d.targetedMe(f) && f.ai?.detected) setEnemyAlert(d.player, false);
  if (!peer) sayEnemyDied(d.say, f.mobileType, f.entity);
  if (f.entity?.revenant) {
    d.scatterBand(f);
    const nr = revenantSlain(d.player, f.entity);
    if (nr && !peer) revenantSay(revenantSlainEvent(nr, d.player?.name, { archive: d.archive(f) }), d.say);
  }
  d.corpse(f, o);
  return 'dead';
}
