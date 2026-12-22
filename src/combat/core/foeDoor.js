// @ts-check
// R2 (fix plan R2.1/R2.2, 13 WP-20): THE FOE DAMAGE DOOR - the arithmetic every blow on a foe meets between the
// striker's number and the foe's health, lifted out of the two hosts' `damageFoe` closures (exteriorFoes.js, the
// street/wilds pool; dungeonContext.js, the dungeon pool). The hosts keep the gates before (dead, spared, yielded), the
// divert of a puppet's blow to its owner (`deps.between`) and the events after (bout, death, wind-up, knockback).
// tools/combatAudit/foeDoorCases.mjs holds both modes. R4.4 (13 C6): a boss takes every blow through its per-fighter
// budget (balance/foes.js), in place of the spell shares and per-hit caps; R4.5 (13 C10): an ally's blow its own.
import { partyFoeLoses, noteFighter, noteAllyFighter, foeAllyWeight, takeWholeBlow, PARTY_ME } from '../../party/partyScale.js';
import { sifritImmuneToKill, SIFRIT_IMMUNE_TEXT } from '../../systems/sifrit/sifritLaw.js';
import { bossBudgetTake, allyBudgetTake, isAllyStriker, FOES } from '../balance/foes.js';
import { strikeTraits, attuneBlow } from '../../characters/foeTraitsHost.js';
import { bossStrike, bossStrikeAt, bossTakeAt, bossClockS } from '../../characters/bossTraits.js';
import { combatNotesHeard, tellCombatNote } from './combatNotes.js';
import { takeOpeningTags } from './openingTags.js';
import { damageShieldPool } from '../../characters/playerEntity.js';
import { cromwarkWardSource, cromwarkWardDamage } from '../../world/wild/cromwarkWards.js';
import { cromwarkTitanheart, cromwarkTitanDamage } from '../../world/wild/cromwarkRoster.js';
import { foeTitle } from '../../characters/foeTitle.js';
import { enemyDisplayName } from '../../characters/enemyBasics.js';
import { tellFoeHealthTaken } from './foeTaken.js';

/** What a host's `between` step returns when the blow went to the player who runs the enemy, who answers with what
 *  it landed (net/blowAnswer.js). */
export const BLOW_TO_OWNER = 'owner';
/** The street/wilds pool (exteriorFoes.js): staff bosses' budget, the starfall circle ward, Cromwark's wardkeepers and
 *  titanhearts. */
export const FOE_DOOR_EXTERIOR = 'exterior';
/** The dungeon pool (dungeonContext.js): no party toughness on Sifrit, her budget on every write. */
export const FOE_DOOR_DUNGEON = 'dungeon';
/** The city watch (cityGuards.js, R2.4): the shield pool and the write, no boss, party or ward arm. */
export const FOE_DOOR_GUARD = 'guard';

/** R4.4: the door's write on a budgeted boss. The purse has paid it, so Sifrit's per-write guard (guardSifritHealth,
 *  a backstop for paths past the door) lets it through: a banked burst may land more than 2% at once.
 *  @param {any} e @param {number} loss */
function budgetedWrite(e, loss) {
  const was = e.sifritFree;
  e.sifritFree = true;
  try { e.health -= loss; } finally { e.sifritFree = was; }
}
/**
 * Party toughness on a blow (shared foes as before); R4.5 (D17): the allies that struck the foe add FOES.ALLY.weight a
 * fighter each, on a shared foe and offline alike (a companion party is never fought at solo toughness).
 * @param {any} f @param {number} healthDamage @param {boolean} blow @param {FoeDoorDeps} deps
 */
function toughLoss(f, healthDamage, blow, deps) {
  // A duty boss's health is already set by the players in the run (dutyBossHealth), so toughness does not divide it again.
  if (!blow || f.entity?.team === 'PlayerAlly' || f.entity?.dutyBoss) return healthDamage;
  const allies = foeAllyWeight(f, deps.now?.() ?? 0, FOES.ALLY.weight), shared = deps.tough?.(f);
  if (!shared && !(allies > 0)) return healthDamage;
  return partyFoeLoses(f, healthDamage, (shared ? deps.fightN?.(f) ?? 1 : 1) + allies);
}
/** R4.4: whose purse a blow on a budgeted boss spends: this player, a peer by id, or the striking foe (an ally). */
const budgetKey = (fromPlayer, peer, peerId, striker) => (fromPlayer ? (peer ? `p:${peerId}` : PARTY_ME) : striker ?? null);

/**
 * @typedef {object} FoeDoorOpts  one blow, as the host's `damageFoe` received it (its defaults already applied)
 * @property {boolean} fromPlayer  this player's blow (or a peer's applied here, with `peer`)
 * @property {boolean} bypassShield  a SetHealth-style write: no shield, ward, toughness or cap
 * @property {string} kind  'melee' | 'arrow' | 'spell'
 * @property {boolean} peer  a joiner's blow applied by this owner
 * @property {any} peerId the joiner's id
 * @property {boolean} whole  a kill (Disintegrate, a stat drained to zero)
 * @property {any} weapon  the player's striking item
 * @property {any} element  a spell landing's element
 * @property {any} striker  the foe whose blow it is
 * @property {number|null} cast  the cast id (S2.5 capped per cast; R4.4's budget is per fighter and second, so the door reads none)
 * @typedef {object} FoeDoorDeps  what the host lends the door (built once per pool)
 * @property {string} mode  FOE_DOOR_EXTERIOR | FOE_DOOR_DUNGEON | FOE_DOOR_GUARD
 * @property {((line: string) => void) | null} [say]  the host's notice line
 * @property {(n: number) => void} [thorns]  a boss's thorns back at this player
 * @property {() => number} [now]  the pool's fighter clock (ms)
 * @property {(foe: any) => boolean} [tough]  whether party toughness weighs this foe (exterior `_toughFoe`, dungeon `_sharedFoe`)
 * @property {(foe: any) => number} [fightN]  how many players fight it
 * @property {() => any[]} [foes]  the pool's foes (exterior: Cromwark's wardkeepers)
 * @property {(foe: any, healthDamage: number) => void} [shieldWords]  exterior: "Shielded!" / "Shield broken!"
 * @property {(foe: any, damage: number, whole: boolean, o: any) => boolean | 'owner'} between  the host's step
 *   between the striker's and health sides (mark, puppet divert, hostility); true or BLOW_TO_OWNER if the blow leaves
 */

/**
 * One blow through the door. Returns null when the blow stops before the health write (Sifrit's immunity, a puppet's
 * divert), else what the host's events after it read: the blow after the boss's take (`damage`, its knockback and
 * wind-up weight), what reached health past the shield (`healthDamage`) and whether it was a kill (`whole`).
 * @param {any} f  the foe record (`entity`, `ai`, `puppet`, ...)
 * @param {number} damage @param {FoeDoorOpts & Record<string, any>} o @param {FoeDoorDeps} deps
 * @returns {{ damage: number, healthDamage: number, whole: boolean } | null}
 */
export function applyFoeDamage(f, damage, o, deps) {
  // R5.5 (13 C11, GAP-06): this player's weapon blow tells what it took (./foeTaken.js) once the door has written it
  if (!o.fromPlayer || o.peer || o.kind === 'spell' || !f?.entity) return doorWrite(f, damage, o, deps);
  const before = Number(f.entity.health) || 0;
  _diverted = null;
  const out = doorWrite(f, damage, o, deps);
  const handed = out ? null : _diverted;
  _diverted = null;
  const taken = out ? Math.max(0, Math.min(Math.max(0, before), before - Math.max(0, Number(f.entity.health) || 0))) : Math.max(0, handed ?? 0);
  tellFoeHealthTaken(f.entity, taken, { kind: o.kind, diverted: handed != null });
  return out;
}
/**
 * Shared clock (ms) for the per-ally damage allowance; using one timer prevents
 * crashes on city guards and clock mismatches across street and dungeon fights.
 */
const allyClock = () => performance.now();
/** The blow a `between` step handed to the foe's owner (a puppet's divert), for the taken notice. @type {number | null} */
let _diverted = null;
/** @param {any} f @param {number} damage @param {FoeDoorOpts & Record<string, any>} o @param {FoeDoorDeps} deps */
function doorWrite(f, damage, o, deps) {
  const { fromPlayer, bypassShield, kind, peer, peerId, whole, weapon, element, striker } = o;
  // R4.5 (13 C10, D17): an ally's blow on a foe of the players: its own damage budget (at most FOES.ALLY.most of a
  // reference owner a second), the foe's traits as a player's blow meets them (GAP-03; thorns go back to the ally),
  // and the ally counts FOES.ALLY.weight of a fighter in the foe's toughness and in a boss's budget (GAP-02).
  const ally = !fromPlayer && isAllyStriker(striker) && f.entity?.team !== 'PlayerAlly';
  if (ally && !bypassShield && damage > 0) damage = allyBudgetTake(striker.entity ?? striker, damage, allyClock());
  if (deps.mode === FOE_DOOR_GUARD) {
    if (deps.between(f, damage, false, o)) { _diverted = damage; return null; }
    const healthDamage = bypassShield ? damage : damageShieldPool(f.entity, damage);
    f.entity.health -= healthDamage;
    return { damage, healthDamage, whole: false };
  }
  const street = deps.mode === FOE_DOOR_EXTERIOR;
  // A kill (whole) is not a blow: no fighters' toughness divides it, here or at the owner.
  const _whole = whole || takeWholeBlow(f.entity);
  // A peer's kill does nothing to her either (NET-14): only the striker is told.
  if (fromPlayer && sifritImmuneToKill(f.entity, _whole)) { if (!peer) deps.say?.(SIFRIT_IMMUNE_TEXT); return null; }
  const by = ally ? 'ally' : peer ? peerId : PARTY_ME;
  const via = { by, cast: o.cast ?? null };
  if (fromPlayer && !peer) damage = strikeTraits(f.entity, damage, kind, weapon, element, _whole || bypassShield, deps.thorns, deps.say, via);
  else if (ally) damage = strikeTraits(f.entity, damage, kind, striker.entity?.weapon ?? null, element, _whole || bypassShield, (n) => striker.hurtFromFoe?.(n, null, f), null, via);
  else if (!fromPlayer && kind === 'spell') damage = bossStrikeAt(f.entity, damage, kind, null, element, _whole || bypassShield, null);
  if (street && !f.puppet && f.entity?.staffBoss && !bypassShield && damage > 0) {
    const hitter = fromPlayer ? (peer ? peerId : PARTY_ME) : null;
    if (hitter != null) noteFighter(f, hitter, deps.now());
    damage = bossBudgetTake(f.entity, budgetKey(fromPlayer, peer, peerId, striker), damage, deps.now(), ally ? FOES.ALLY.weight : 1);   // R4.4: per fighter and second
  }
  const nameOf = () => foeTitle(f.entity, enemyDisplayName(f.mobileType)) ?? '';
  const told = (fromPlayer || ally) && !bypassShield && combatNotesHeard();
  // A sneak attack, a backstab or a critical on this player's own blow: the combat log names them on the hit line.
  const opening = fromPlayer && !peer && kind !== 'spell' && !o.round ? takeOpeningTags(f.entity) : null;
  const went = deps.between(f, damage, _whole, o);
  if (went) {
    _diverted = damage;
    if (told && !peer) tellCombatNote({ type: 'sent', ally, kind, element, round: !!o.round, dealt: damage, spell: !!o.spell, answer: went === BLOW_TO_OWNER, foe: f, name: nameOf(), opening });
    return null;
  }
  const share = told && kind === 'spell' && !_whole ? bossStrike(f.entity, 1e6, { kind, element, by, cast: o.cast ?? null }).damage / 1e6 : 1;
  const attune = (fromPlayer || ally) && !_whole && !bypassShield && damage > 0 ? attuneBlow(f.entity, o, by) : null;
  const wardNote = /** @type {any} */ ({});
  damage = bossTakeAt(f.entity, damage, _whole || bypassShield, bossClockS(), deps.say, nameOf, { blow: fromPlayer || striker != null || kind !== 'melee', mine: fromPlayer, kind, element, note: wardNote });
  // The note goes out after the health write, so its amount is what the enemy lost after the split between fighters.
  const tell = (/** @type {number} */ lost) => { if (told) tellCombatNote({ type: 'hit', by, peer: !!peer, ally, kind, element, round: !!o.round, cast: o.cast ?? null, whole: _whole, dealt: Math.max(0, lost),
    resisted: 1 - share, attune, ward: wardNote.ward ? wardNote : null, foe: f, name: nameOf(), opening }); };
  if (!street) {
    const healthDamage = bypassShield ? damage : damageShieldPool(f.entity, damage);
    if (fromPlayer) noteFighter(f, peer ? peerId : PARTY_ME, deps.now());
    // ENM-06: no toughness on Sifrit - her health already grows with the players in her court (sifritHpFor); R4.4: her
    // budget per fighter (the owner's copy: a puppet's blows left at `between`)
    const boss = !bypassShield && !_whole && (f.entity?.sifrit || f.entity?.staffBoss);
    if (ally) noteAllyFighter(f, striker, deps.now());
    const lost = boss ? bossBudgetTake(f.entity, budgetKey(fromPlayer, peer, peerId, striker), healthDamage, deps.now(), ally ? FOES.ALLY.weight : 1) : toughLoss(f, healthDamage, !bypassShield && !_whole, deps);
    if (boss) budgetedWrite(f.entity, lost);
    else f.entity.health -= lost;
    tell(lost);
    return { damage, healthDamage, whole: _whole };
  }
  // AUDIT 58: the shield pool is the base DecreaseHealth's (DaggerfallEntity.cs:313-328), consulted at the subtraction only
  const healthDamage = bypassShield ? damage : damageShieldPool(f.entity, damage);
  if (kind === 'melee' && !_whole && !bypassShield && damage > 0) deps.shieldWords?.(f, healthDamage);
  if (fromPlayer) noteFighter(f, peer ? peerId : PARTY_ME, deps.now());
  if (ally) noteAllyFighter(f, striker, deps.now());
  const loss = toughLoss(f, healthDamage, !bypassShield && !_whole, deps);
  const ward = !_whole && !bypassShield && loss > 0 ? cromwarkWardSource(f, deps.foes()) : null;
  const afterWard = ward ? cromwarkWardDamage(loss) : loss;
  if (ward) f.wardFlashUntil = performance.now() + 360;
  const budgeted = f.entity?.bossBudget && !_whole && !bypassShield;
  const lost = !budgeted && !_whole && !bypassShield && cromwarkTitanheart(f.entity) ? cromwarkTitanDamage(f.entity, afterWard) : afterWard;
  if (budgeted) budgetedWrite(f.entity, lost);
  else f.entity.health -= lost;
  tell(lost);
  return { damage, healthDamage, whole: _whole };
}
