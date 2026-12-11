// @ts-check
// Whether a struck foe has yet to notice the player (the unaware opening: sneak attack, the short blade's Opportunist,
// Veil Cut). A foe this game runs answers with its own senses (`ai.detected`, enemyMotor.js). A foe another player's
// game runs online (a puppet: an exterior pool foe, or a dungeon room foe on a joiner's screen) has no senses here:
// its owner's awareness is never sent, and the copy's own `_senses` call ignores stealth and concealment. Before this
// module a puppet was never unaware, so a party member who was not the host lost every unaware bonus.
// A puppet now counts as unaware when its streamed target (`_pupTarget`) is not this player and either the player is
// magically concealed from it or stands outside its sight cone. That is the test its owner's game makes for a foe
// fighting someone else; a foe fighting this player stays aware unless concealment hides the player from it.
import { FIELD_OF_VIEW, SIGHT_RADIUS, withinYaw } from '../characters/enemyMotor.js';
import { concealmentFlags } from '../magic/effects.js';
import { vanishedFrom } from './shortBlades/vanish.js';

/** @type {() => string | null} */
let _selfId = () => null;
/** The online id of this player (online sessions register it). @param {(() => string | null) | null} fn */
export function setAwarenessSelfId(fn) { _selfId = typeof fn === 'function' ? fn : () => null; }

const watchful = (foe) => foe?.entity?.revenant?.edge?.watchful === true;

/**
 * A puppet's awareness of the player, judged locally (see the header).
 * @param {any} foe @param {any} player @param {number[] | null | undefined} playerFeet
 */
export function puppetUnaware(foe, player, playerFeet) {
  if (!foe?.ai || watchful(foe)) return false;
  const flags = player ? concealmentFlags(player) : null;
  const concealed = !!flags && (flags.invisible || flags.blending || flags.shade) && !foe.ai.seesThroughInvisibility;
  if (concealed) return true;
  const me = _selfId();
  const target = foe._pupTarget ?? null;
  if (target != null && (me == null || target === me)) return false;
  const feet = foe.ai.feet;
  if (!Array.isArray(playerFeet) || !Array.isArray(feet) || !Number.isFinite(foe.ai.yaw)) return false;
  const dx = playerFeet[0] - feet[0], dz = playerFeet[2] - feet[2];
  const radius = Number.isFinite(foe.ai.sightRadius) && foe.ai.sightRadius > 0 ? foe.ai.sightRadius : SIGHT_RADIUS;
  if (Math.hypot(dx, dz) >= radius) return true;
  return !withinYaw(foe.ai.yaw, dx, dz, FIELD_OF_VIEW / 2);
}

/**
 * The unaware test for a player's blow or shaft. `puppet` says whether another game runs this foe.
 * @param {any} foe @param {{ puppet?: boolean, player?: any, feet?: number[] | null }} [o]
 */
export function foeUnawareOf(foe, { puppet = false, player = null, feet = null } = {}) {
  if (!foe?.ai || watchful(foe)) return false;
  if (vanishedFrom(foe.ai)) return true;   // a short blade's Vanish: this foe has lost the player
  if (puppet || foe.puppet) return puppetUnaware(foe, player, feet);
  return foe.ai.detected === false;
}
