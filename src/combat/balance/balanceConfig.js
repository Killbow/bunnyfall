// @ts-check
// R2 (fix plan R2.3, 13 A8): THE BALANCE TABLE - the combat caps and shares in one frozen place, read from the
// modules that hold them, so the table cannot drift from the code.
// R3 (fix plan R3.1-R3.4, 13 WP-21, owner decisions D1-D4, D11): `enforce.offence` is on. The offence numbers (the
// sustained composite x2.0, the opening pool x3.0, the critical channel, the low-skill to-hit floor, beast form by
// level, Hand-to-Hand past 100, the skill curve, Dodging past 100, the pacify bound) are `OFFENCE` below; they are
// written in the leaf ./offence.js, because pcaao.js, skills.js, openingPool.js and powerCeiling.js read them and sit
// under modules this table imports (an import here would be a cycle).
// R4 (fix plan R4.1-R4.2, D2): `enforce.defence` is on. The player's guard floor (src/combat/core/playerDoor.js), the
// armour curve (pcaao.js) and the glance (src/combat/glance.js) read `DEFENCE` from the leaf ./defence.js and always
// apply; like `enforce.offence`, the flag records that the side is a rule, not a switch the code reads.
import { BLOW_TOPS, GUARD_TOPS, BLOW_MOST, BLOW_TOPS_PRODUCT, GUARD_LEAST } from '../../characters/powerCeiling.js';
import { OFFENCE, SUSTAINED_MOST, OPENING_MOST } from './offence.js';
import { SPELL_ECONOMY } from './spells.js';
import { ITEMS } from './items.js';
import { LEECH_CAP } from '../../items/lootPowers.js';
import { RESIST_CAP } from '../../items/lootRarity.js';
import { FOLD_RESIST_CAP } from '../../magic/spellcast.js';
import { MARTIAL_BLOW_MOST } from '../../characters/martialPowers.js';
import { BLOW_TOTAL_CAP } from '../../net/firmament/firmamentLaw.js';
import { OPENING } from '../openingPool.js';
import { STAFF_BOSS_SPELL_TAKEN, STAFF_BOSS_HIT_SHARE, STAFF_BOSS_FIGHTERS_MAX } from '../../characters/eliteFoes.js';
import { SIFRIT_HIT_CAP, SIFRIT_SPELL_TAKEN } from '../../systems/sifrit/sifritLaw.js';
import { STAR_CIRCLE_SHARE } from '../../net/starfall/starfallLaw.js';

export const BALANCE = Object.freeze({
  /** R3 / R4: both sides are rules (OFFENCE and DEFENCE, read by the code from their leaves). */
  enforce: Object.freeze({ offence: true, defence: true }),
  /** The R3 offence numbers and curves (./offence.js), with the two asymptotes. */
  OFFENCE,
  SUSTAINED_MOST,
  OPENING_MOST,
  /** The R3.5-R3.7 spell numbers (./spells.js): cast floor and cost cut, level pricing, duplicate weight, sustain, pierce. */
  SPELLS: SPELL_ECONOMY,
  /** Per-registry blow tops (percent), their product (no longer reachable) and the composite's asymptote (powerCeiling.js blowRoom). */
  BLOW_TOPS,
  BLOW_TOPS_PRODUCT,
  BLOW_MOST,
  /** Per-registry guard tops (percent less) and their product (powerCeiling.js guardRoom). */
  GUARD_TOPS,
  GUARD_LEAST,
  /** R5.3 (13 C7): one weapon's roll stage at most x2.0, the worn-together line caps, an artifact's reflection (./items.js). */
  ITEMS,
  /** Loot affix leech, percent of a landed blow (lootPowers.js lootStrike). */
  LEECH_CAP,
  /** Folded item resist per element, percent (lootRarity.js) and the spell fold (spellcast.js). */
  RESIST_CAP,
  FOLD_RESIST_CAP,
  /** Martial path and Firmament blow caps (percent), each inside its own registry top. */
  MARTIAL_BLOW_MOST,
  FIRMAMENT_BLOW_TOTAL: BLOW_TOTAL_CAP,
  /** Opening pool (openingPool.js): backstab and sneak bonuses and the curve's asymptote, as multipliers above one. */
  OPENING,
  /** Foe door shares and caps (src/combat/core/foeDoor.js). */
  STAFF_BOSS_SPELL_TAKEN,
  STAFF_BOSS_HIT_SHARE,
  STAFF_BOSS_FIGHTERS_MAX,
  SIFRIT_HIT_CAP,
  SIFRIT_SPELL_TAKEN,
  STAR_CIRCLE_SHARE,
  CROMWARK_WARD_SHARE: 0.1,
  CROMWARK_TITAN_HIT_SHARE: 0.25,
});
/** R4 (fix plan R4.1-R4.2, D2): the defence numbers and curves (./defence.js: guard floor, armour curve, glance). */
export { DEFENCE, GUARD_FLOOR, guardComposite } from './defence.js';
export { FOES } from './foes.js';
/** R5.5 (fix plan R5.5, 13 C11): the restoring draughts' wait per kind (./consumables.js). */
export { CONSUMABLES } from './consumables.js';
/** R5.4 (13 C8, D22): the ranged numbers (./ranged.js: the draw cost, the bow recovery, the crossbow reload). */
export { RANGED } from './ranged.js';
