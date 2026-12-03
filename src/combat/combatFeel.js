// @ts-check
// COMBAT FEEL (FEEL1): the weight of an ordinary blow on the Enhanced skin. A blow the player lands holds the fight for
// a beat (combat/hitStop.js) and nods the camera and the hands; a blow the player takes kicks the view away from the
// attacker and lights that edge of the screen (ui/hurtEdge.js). The kicks ride the technique springs
// (technique/techniqueFx.js kickFx), so they peak at once, settle in a quarter second and follow the Technique camera
// motion setting. Off with the 'combat-impact' feature or ?combatfeel=off; the classic skin is untouched.
import { registerAttackResolutionListener, registerPlayerStruckListener } from './formulas.js';
import { kickFx, techniqueMotion } from './technique/techniqueFx.js';
import { holdHitStop } from './hitStop.js';
import { playerDoor } from '../player/playerDoor.js';
import { weaponSkillUsed } from '../characters/weapons.js';
import { SKILLS } from '../characters/skills.js';
import { isEnhanced } from '../ui/uiSkin.js';
import { getPref } from '../ui/uiPrefs.js';
import { pageParam } from '../platform/pageQuery.js';
import { hurtEdgeFlash, setHurtEdgeGate } from '../ui/hurtEdge.js';
import { betterAmbience } from '../audio/betterAmbience.js';

export const COMBAT_FEEL_PREF = 'combatImpact';

export const FEEL = Object.freeze({
  /** Hit-stop seconds: a base, more for the share of the foe's health the blow took, more for a critical or a kill. */
  STOP_S: 0.045, STOP_PER_SHARE: 0.12, STOP_CRIT_S: 0.035, STOP_KILL_S: 0.06, STOP_MAX_S: 0.16,
  /** An arrow's landing holds the fight for this share of a blow's. */
  STOP_ARROW: 0.5,
  /** The nod a landed blow gives the camera (degrees, metres) and the hands. */
  HIT_PITCH: -0.9, HIT_ROLL: 0.7, HIT_EYE: -0.012, HIT_HANDS: 0.035, HIT_HEAVY: 1.8,
  /** A blow taken: the view leans away from the attacker by up to STRUCK_DEG, and the edge toward it flashes. */
  STRUCK_DEG: 2.6, STRUCK_EYE: -0.03, STRUCK_HANDS: 0.06, STRUCK_MIN: 0.35,
  /** Better Ambience's damage shake starts at full strength instead of fading in over its 0.3 s. */
  SHAKE_FADE_IN_S: 0.03,
});

/** @param {string} [search] */
export function combatFeelOn(search = globalThis.location?.search ?? '') {
  if (pageParam('combatfeel', search) === 'off') return false;
  return isEnhanced(search) && getPref(COMBAT_FEEL_PREF) !== false;
}
// The hurt edge asks every frame; the answer is read again at most twice a second.
let _onAt = -Infinity, _on = false;
const combatFeelNow = () => {
  const t = globalThis.performance?.now?.() ?? 0;
  if (t - _onAt > 500) { _onAt = t; _on = combatFeelOn(); }
  return _on;
};
setHurtEdgeGate(combatFeelNow);
betterAmbience.setKickFadeIn(() => (combatFeelNow() ? FEEL.SHAKE_FADE_IN_S : null));

const clamp01 = (x) => Math.min(1, Math.max(0, x));
let _side = 1;

/** Hit-stop seconds for a landed blow. @param {{ damage: number, maxHealth: number, health: number, critical?: boolean, backstab?: boolean, arrow?: boolean }} b */
export function hitStopFor({ damage, maxHealth, health, critical = false, backstab = false, arrow = false }) {
  if (!(damage > 0)) return 0;
  const share = maxHealth > 0 ? clamp01(damage / maxHealth) : 0;
  let s = FEEL.STOP_S + FEEL.STOP_PER_SHARE * share;
  if (critical || backstab) s += FEEL.STOP_CRIT_S;
  if (Number.isFinite(health) && health - damage <= 0) s += FEEL.STOP_KILL_S;
  return Math.min(FEEL.STOP_MAX_S, s) * (arrow ? FEEL.STOP_ARROW : 1);
}

/** The side a blow lands from, in radians: 0 ahead, +PI/2 on the screen's right. Null without a place to measure from. */
export function blowBearing(from, feet, look) {
  if (!from || !feet || !look) return null;
  const dx = from[0] - feet[0], dz = from[2] - feet[2];
  const fl = Math.hypot(look[0], look[2]);
  if (!(fl > 1e-6) || !(Math.hypot(dx, dz) > 1e-6)) return null;
  const fx = look[0] / fl, fz = look[2] / fl;
  // Unity's frame: with the look along +z, +x is the screen's right (every host lens mirrors x back for WebGL).
  return Math.atan2(dx * fz - dz * fx, dx * fx + dz * fz);
}

registerAttackResolutionListener('combat-feel', (r) => {
  const att = r?.attacker, tgt = r?.target;
  if (!att?.isPlayer || att.peer || tgt?.isPlayer || !r.hit || r.ineffective || !(r.damage > 0) || !combatFeelOn()) return;
  const arrow = !!r.weapon && weaponSkillUsed(r.weapon.templateIndex) === SKILLS.Archery;
  holdHitStop(hitStopFor({ damage: r.damage, maxHealth: tgt?.maxHealth, health: tgt?.health, critical: r.critical, backstab: r.backstab, arrow }));
  if (arrow) return;
  const m = techniqueMotion();
  if (!(m > 0)) return;
  const heavy = 1 + (FEEL.HIT_HEAVY - 1) * clamp01((r.damage / Math.max(1, tgt?.maxHealth ?? 1)) * 2 + (r.critical || r.backstab ? 0.5 : 0));
  _side = -_side;
  kickFx({ pitch: FEEL.HIT_PITCH, roll: FEEL.HIT_ROLL * _side, eye: FEEL.HIT_EYE }, { y: FEEL.HIT_HANDS }, m * heavy);
});

registerPlayerStruckListener('combat-feel', (attacker, target, damage) => {
  if (target?.peer || !(damage > 0) || !combatFeelOn()) return;
  const door = playerDoor();
  const foe = door?.foes?.().find((f) => f.entity === attacker);
  const bearing = blowBearing(foe?.ai?.feet ?? null, door?.feet?.() ?? null, door?.lookDirection?.() ?? null);
  const k = FEEL.STRUCK_MIN + (1 - FEEL.STRUCK_MIN) * clamp01((damage / Math.max(1, target?.maxHealth ?? 1)) * 4);
  hurtEdgeFlash(bearing, k);
  const m = techniqueMotion();
  if (!(m > 0)) return;
  const b = bearing ?? 0;
  // Struck from the front the head goes back; from a side it leans away.
  kickFx({ pitch: FEEL.STRUCK_DEG * 0.6 * Math.cos(b), roll: -FEEL.STRUCK_DEG * Math.sin(b), eye: FEEL.STRUCK_EYE }, { y: FEEL.STRUCK_HANDS }, m * k);
});
