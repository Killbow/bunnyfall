// @ts-check
// E2 (renaissance FOES-04): an enemy's spell is shown before it is cast. With the tactics brain on, a cast decision
// begins a wind-up instead of casting: a lane to the target, along which the missile or touch spell will come. The
// spell is released when the wind-up lands; a stagger, knockback or lost target breaks it and the spell is never
// cast, so no magicka is spent. A spell on the caster alone (rangeType 0) has no wind-up.
// Card: tools/codex/cards/enemy-spell-wind-ups.md.
import { BLOW } from './blowShapes.js';
import { windupSeconds } from './tells.js';
import { beginCastTell } from './tactics.js';

/** Whether a spell winds up first: anything but a spell on the caster itself (castEnemySpell's rangeType 0). */
export const castTells = (spell) => !!spell && spell.rangeType !== 0;

/** The wind-up's length: a touch spell is quicker; young and elite foes scale as their blows do. */
export const castWindup = (touch, ent) => windupSeconds(touch ? BLOW.cast.touch : BLOW.cast.windup, ent, { roll: null });

/**
 * Begins the wind-up for a cast decision, or returns null when the spell is cast at once (classic AI, a puppet, a
 * foe already winding up or reeling, or a spell on the caster).
 * @param {any} ai @param {{ spell: any, touch: boolean }} decision @param {number[]} targetFeet
 */
export function startCastTell(ai, decision, targetFeet) {
  if (!castTells(decision?.spell) || !ai?.feet || !targetFeet) return null;
  return beginCastTell(ai, 'cast', targetFeet[0] - ai.feet[0], targetFeet[2] - ai.feet[2], castWindup(decision.touch, ai.vitals?.()));
}

/**
 * The held decision's fate this frame: 'cast' once its wind-up landed, 'drop' when it broke (or a touch target
 * stepped out of reach), 'hold' while it winds up.
 * @param {any} ai @param {{ blow: any, touch: boolean }} held @param {number} reach
 */
export function castTellState(ai, held, reach) {
  if (held.blow.castAt != null) return !held.touch || ai._dist <= reach ? 'cast' : 'drop';
  return ai._tac?.blow === held.blow ? 'hold' : 'drop';
}
