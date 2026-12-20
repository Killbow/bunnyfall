// @ts-check
// Phase 2: procedural weight on the held weapon sprite when no ability poses it. A plain swing gets a light wind-up and
// follow-through, a charged heavy swing the full one; while charging the weapon is drawn back and shivers when full.
// Poses use the ability strike shapes
// (abilities/strikeMotion.js), so every lane that takes a technique pose (widget, classic sprite, arms, two hands)
// takes these too. Strength follows the Technique camera motion setting.
import { strikePose } from './abilities/strikeMotion.js';
import { chargeDraw, HEAVY } from './heavySwing.js';

/** How much of the strike shape a plain swing shows, against a heavy swing's 1. */
export const PLAIN_SWING_SHARE = 0.4;
const LOAD = { x: 0.08, y: -0.17, scale: 1.12 };

/** @param {string | null} strike */
const kindOf = (strike) => (strike === 'StrikeUp' ? 'thrust' : strike === 'StrikeDown' ? 'chop' : 'sweep');

/** @type {{ key: any, motion: any } | null} */
let _swing = null;

/**
 * The pose for this frame, or null for none.
 * @param {any} pw the PlayerWeapon
 * @param {{ strength: number, now?: number }} o
 */
export function basicPose(pw, { strength, now = pw?.machine?.now ?? 0 }) {
  if (!pw || !(strength > 0)) return null;
  const m = pw.machine;
  if (m.state !== 'Idle' && !m.isBow && !m.ranged) {
    // One motion per swing, keyed by the machine's strike object so a new swing in the same state starts fresh.
    const key = pw.strike ?? m.state;
    if (!_swing || _swing.key !== key) {
      const timing = pw.strikeSchedule?.();
      _swing = { key, motion: { kind: kindOf(m.state), side: m.state.includes('Left') ? -1 : 1, start: now,
        hit: timing?.hitAt ?? 0.2, duration: timing?.seconds ?? 0.5 } };
    }
    return strikePose(_swing.motion, now, strength * (pw.heavy != null ? 1 : PLAIN_SWING_SHARE));
  }
  _swing = null;
  const held = pw.charge?.held ?? 0;
  if (held > 0) {
    const d = chargeDraw(held) * strength;
    const shiver = held >= HEAVY.fullS ? Math.sin(now * 70) * 0.006 * strength : 0;
    return { x: LOAD.x * d + shiver, y: LOAD.y * d, scale: 1 + (LOAD.scale - 1) * d };
  }
  return null;
}
