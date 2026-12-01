// @ts-check
// R2 (fix plan R2.3, 13 A8): THE BALANCE TABLE - today's combat caps and shares in one frozen place, read from the
// modules that hold them, so the table cannot drift from the code. `enforce` is false: nothing reads this table to
// change a number yet. R3 (13 WP-21) moves the caps here as the source and switches `enforce` on, at which point
// damagePacket.js resolveDamage applies the category caps (13 A6) instead of only recording the categories.
import { BLOW_TOPS, GUARD_TOPS, BLOW_MOST, GUARD_LEAST } from '../../characters/powerCeiling.js';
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
  /** false through R2: the table is a record, not a rule. */
  enforce: false,
  /** Per-registry blow tops (percent) and their product (powerCeiling.js blowRoom). */
  BLOW_TOPS,
  BLOW_MOST,
  /** Per-registry guard tops (percent less) and their product (powerCeiling.js guardRoom). */
  GUARD_TOPS,
  GUARD_LEAST,
  /** Loot affix leech, percent of a landed blow (lootPowers.js lootStrike). */
  LEECH_CAP,
  /** Folded item resist per element, percent (lootRarity.js) and the spell fold (spellcast.js). */
  RESIST_CAP,
  FOLD_RESIST_CAP,
  /** Martial path and Firmament blow caps (percent), each inside its own registry top. */
  MARTIAL_BLOW_MOST,
  FIRMAMENT_BLOW_TOTAL: BLOW_TOTAL_CAP,
  /** Opening pool (openingPool.js): backstab, sneak and their combined most, as multipliers above one. */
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
