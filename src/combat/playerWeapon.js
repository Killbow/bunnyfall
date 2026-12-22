// Player melee, ported from DFU WeaponManager.cs and FormulaHelper.cs: reach, the hit rule, swing modifiers,
// the two hands, and the drag gesture.
import { playBasicImpact } from '../audio/abilitySfx.js';
import { abilityMayStrike, applyEdgeRitual, edgeRitualStand, edgeRitualUnseen, holdAbilitySeq, localAbilityActor, previewDamage } from './abilities/previewHits.js';
import { createWeaponMachine, machineAttack, machineStep, gestureDirection, strikeTicks, getMeleeWeaponAnimTime, MAX_GESTURE_SECONDS, BOW_DRAWN_HOLD_FRAME, machineCancelBowDraw, CLASSIC_UPDATE_INTERVAL, blowSchedule, owedRecoverySeconds } from '../characters/weaponStates.js';
import { DIRECTION_TO_STRIKE, ATTACKS_FP, sampleClip } from '../characters/anims.js';
import { combinePose } from '../characters/animate.js';
import { weaponTypeForItem, WEAPON_TYPES } from './fpsWeapon.js';
import { BALLISTA_TEMPLATE, BALLISTA_COOLDOWN_MULT } from '../characters/heavyGearIds.js';
import { CROSSBOW_TEMPLATE, CROSSBOW_COOLDOWN_MULT } from '../characters/crossbowIds.js';
import { WEAPONS, weaponSkillUsed } from '../characters/weapons.js';
import { SKILLS } from '../characters/skills.js';
import { POSES } from '../characters/poses.js';
import { calculateAttackDamage } from './formulas.js';
import { makePacket, addTerm, resolveDamage } from './core/damagePacket.js';
import { registerModifier } from './core/modifiers.js';
import { newOpening, plainOfOpening, techniqueOpening, withLanding } from './openingPool.js';
import { noteOpeningTags } from './core/openingTags.js';
import { shortBladeStruck } from './shortBlades/shortBlades.js';
import { kitStruck } from './kits/kits.js';
// R2.4: a swing's terms after calculateAttackDamage (arrowFlight.js registers the same technique term for a shaft)
const STRIKE = Object.freeze({
  technique: registerModifier('strike.ability-or-technique', 'ability', 'resolveHit / arrow hit: previewDamage (an ability) or scaleBlowDamage (a technique)'),
  edgeRitual: registerModifier('strike.edge-ritual', 'situational', 'resolveHit: applyEdgeRitual'),
  heavy: registerModifier('strike.heavy', 'situational', 'resolveHit: a charged heavy swing (heavySwing.js heavyMult)'),
});
import { retellHit } from '../ui/hitNumbers.js';
import { isShieldTemplate } from '../items/armorMaterials.js';
import { equipDelayFor } from '../characters/equip.js';
import { getBool, getFloat, getInt } from '../platform/settings.js';
import { blowReaches, blowMult, scaleBlowDamage, playerBody, tellTechniqueLanded } from './technique/techniqueBlow.js';
import { HANDS_MODE, handsModeOf, strikeHandOf, twoHanded, offHandToHit, OFF_HAND_BLOW, offHandBurden, offHandHold, DUAL } from './twoHands/handsLaw.js';
import { getItemHands } from '../characters/equip.js';
import { readSwing } from './swingLaw.js';
import { hitStopScale } from './hitStop.js';   // FEEL1: the swing holds with the foes on a landed blow
import { liveStat } from '../characters/statMods.js';
import { bowRecovery, drawPriced, noteRelease, restedDrawFull, restedDrawMs } from './bowDraw.js';

export const DEFAULT_WEAPON_REACH = 2.25;
// FEEL-03: how long a refused melee press waits for the machine (seconds of weapon time).
export const MELEE_PRESS_BUFFER_S = 0.2;
export const SPHERE_CAST_RADIUS = 0.25;
export const WEAPON_REACH = DEFAULT_WEAPON_REACH + SPHERE_CAST_RADIUS;

/** Phase 2: holding the attack button in Click mode (1) charges a heavy swing. Click or Hold (2) always repeats
 * while held, as in classic: that mode is the hold-to-attack players picked, and charging took it away. */
export const HEAVY_SWINGS_PREF = 'heavySwings';
export const heavySwingsOn = () => getPref(HEAVY_SWINGS_PREF) !== false;

// An ability's strike swings with neutral mods (ABL-09): its multiplier, not the swing direction, sets its damage.
export const ABILITY_SWING = 'Ability';
export const SWING_MODS = Object.freeze({
  StrikeUp: { damage: -4, toHit: 10 },
  StrikeDownRight: { damage: -2, toHit: 5 },
  StrikeDownLeft: { damage: 2, toHit: -5 },
  StrikeDown: { damage: 4, toHit: -10 },
  StrikeLeft: { damage: 0, toHit: 0 },
  StrikeRight: { damage: 0, toHit: 0 },
});

export const INTERIM_WEAPON = Object.freeze({
  name: 'Dagger',
  templateIndex: WEAPONS.Dagger,
  material: 0,
});

import { CLICK_ATTACK_DIRECTIONS } from '../characters/weaponStates.js';
import { intentStrike, heavyStrike } from './swingIntent.js';
import { HEAVY, chargeLevel, heavyMult, heavyHoldS } from './heavySwing.js';
import { battleFxHeavy } from './battleFx.js';
import { holdFoe, bossLike } from './kits/kitCore.js';
import { getPref } from '../ui/uiPrefs.js';
export { CLICK_ATTACK_DIRECTIONS };

export function playerMeleeCanHit(dist, inView, losClear) {
  return dist <= WEAPON_REACH && inView && losClear;
}

import { BOW_SWITCH_DIVISOR, getBowCooldownTime } from '../characters/weaponStates.js';
import { noteFirstUse } from '../ui/tutorials.js';
import { playerDoor } from '../player/playerDoor.js';
import { foeUnawareOf } from './foeAwareness.js';
export { BOW_SWITCH_DIVISOR };

export const USING_RIGHT_HAND_TEXT = 'Using weapon in right hand.';
export const USING_LEFT_HAND_TEXT = 'Using weapon in left hand.';

export const usingRightHandFromSaveVars = (saveVars) => !saveVars?.usingLeftHandWeapon;

/** @typedef {{ weaponDrawn: boolean, usingRightHand: boolean }} WeaponPose */

export const weaponPoseOf = (w) => (w ? { weaponDrawn: !w.sheathed, usingRightHand: w.usingRightHand } : null);

let _poseProbe = null;
export function setWeaponPoseProbe(fn) { _poseProbe = typeof fn === 'function' ? fn : null; }
export const currentWeaponPose = () => _poseProbe?.() ?? null;

// Sets flags only, as DFU does: the rig's next syncWorn reapplies the weapon and the shield rule.
// A missing field leaves the live value alone, so an older save does not read as sheathed and right-handed.
export function applyWeaponPose(w, pose) {
  if (!w || !pose) return false;
  if (pose.weaponDrawn != null) w.sheathed = !pose.weaponDrawn;
  if (pose.usingRightHand != null) w.usingRightHand = !!pose.usingRightHand;
  return true;
}

// The rig the player holds wins over the host rig, field by field, so a save taken in a shop records the shop rig.
export const mergeWeaponPose = (live, own) => ({
  weaponDrawn: live?.weaponDrawn ?? own?.weaponDrawn,
  usingRightHand: live?.usingRightHand ?? own?.usingRightHand,
});

// MeleeAttackFriendlyProtection: the box pass skips allies and pacified enemies; resolveHit strikes the nearest
// protected one only when nothing else was struck.
export function friendlyProtected(foe, { protection = getBool('MeleeAttacks', 'MeleeAttackFriendlyProtection') } = {}) {
  if (!protection) return false;
  if (foe?.entity?.team === 'PlayerAlly') return true;
  if (foe?.ai && foe.ai.isHostile === false) return true;
  return false;
}

export function handDesc(item) {
  if (!item) return null;
  return { item, type: weaponTypeForItem(item), hands: getItemHands(item), shield: false };
}
const SHIELD_HAND = Object.freeze({ item: true, shield: true });

export class PlayerWeapon {
  toggleSheath() {
    this.sheathed = !this.sheathed;
    if (this.sheathed) return false;
    noteFirstUse('combat');
    const t = weaponTypeForItem(this.weapon);
    return t !== WEAPON_TYPES.Melee && t !== WEAPON_TYPES.None;
  }

  get liveSpeed() { return this._liveSpeed(); }
  set liveSpeed(v) { this._liveSpeed = typeof v === 'function' ? v : () => v; }

  constructor({ liveSpeed = 50, weapon = INTERIM_WEAPON } = {}) {
    this.machine = createWeaponMachine(false);
    this.liveSpeed = liveSpeed;
    this.weapon = weapon;
    this.usingRightHand = true;
    this.holdingShield = false;
    this.currentRightHandWeapon = null;
    this.currentLeftHandWeapon = null;
    this.handsMode = HANDS_MODE.Single;
    this.leftBusy = false;
    this.strike = null;
    this._lastHand = null;
    this._lastEnd = -Infinity;
    this._burdenCarry = 0;
    this.techniqueBlow = null;
    this.animCtx = null;
    this._gpoints = [];
    this._gx = 0; this._gy = 0; this._gtravel = 0; this._gnow = 0; this._tracking = false; this._meleeBuffer = null; this._bowPressPending = false;
    /** Phase 2: the charge held for a heavy swing ({ held } seconds), the heavy swing in flight (its level), the last click cut. */
    this.charge = null; this.heavy = null; this._pendingHeavy = null; this._lastClick = null;
  }

  // A shield in the left hand forces the right hand and blanks the left cache, which also blocks toggleHand.
  updateHands(rightHandItem, leftHandItem) {
    this.holdingShield = false;
    let left = leftHandItem ?? null;
    if (left && isShieldTemplate(left.templateIndex)) {
      this.usingRightHand = true;
      this.holdingShield = true;
      left = null;
    }
    this.currentRightHandWeapon = rightHandItem ?? null;
    this.currentLeftHandWeapon = left;
  }

  followHeldHand() {
    if (this.usingRightHand && !this.currentRightHandWeapon && this.currentLeftHandWeapon) { this.usingRightHand = false; return true; }
    if (!this.usingRightHand && !this.currentLeftHandWeapon && this.currentRightHandWeapon) { this.usingRightHand = true; return true; }
    return false;
  }

  applyWeapon(racialWeapon = null) {
    this.handsMode = racialWeapon ? HANDS_MODE.Single : handsModeOf({
      right: handDesc(this.currentRightHandWeapon),
      left: this.holdingShield ? SHIELD_HAND : handDesc(this.currentLeftHandWeapon),
      leftBusy: this.leftBusy,
    });
    if (racialWeapon) { this.weapon = racialWeapon; return this.weapon; }
    // During a two-hand strike this is the striking hand's item, so skill, sound, and art follow that weapon.
    this.weapon = this.handItem(this.activeHand);
    return this.weapon;
  }

  get leadHand() { return this.usingRightHand ? 'R' : 'L'; }
  get activeHand() {
    return twoHanded(this.handsMode) && this.strike && this.machine.state !== 'Idle' ? this.strike.hand : this.leadHand;
  }
  handItem(hand) { return (hand === 'L' ? this.currentLeftHandWeapon : this.currentRightHandWeapon) ?? null; }
  get offStrike() { return !!(this.handsMode === HANDS_MODE.Dual && this.strike && this.machine.state !== 'Idle' && this.strike.off); }
  get restingWeapon() { return twoHanded(this.handsMode) && !this.weapon?.werecreatureClaws ? this.handItem(this.leadHand) : this.weapon; }
  get blowWeight() { return this.offStrike ? OFF_HAND_BLOW.blowWeight : 1; }
  // A shot lands after its strike ends, so the item that fired it says whose shot it was.
  isOffHandItem(item) { return !!item && this.handsMode === HANDS_MODE.Dual && item === this.handItem(this.leadHand === 'L' ? 'R' : 'L'); }
  get pairedShortBlade() {
    if (this.handsMode !== HANDS_MODE.Dual) return null;
    const item = this.handItem(this.leadHand === 'L' ? 'R' : 'L');
    return item && weaponSkillUsed(item.templateIndex) === SKILLS.ShortBlade ? item : null;
  }
  get strikeInFlight() { return this.machine.state !== 'Idle' ? this.strike : null; }

  _nextStrike() {
    return strikeHandOf({ mode: this.handsMode, lead: this.leadHand, last: this._lastHand, sinceLast: this.machine.now - this._lastEnd });
  }

  basicSwing(state, { lead = false } = {}) {
    return this._swing(state, lead ? { hand: this.leadHand, flurry: false, off: false } : this._nextStrike());
  }

  _swing(state, s) {
    const heavy = this._pendingHeavy;
    this._pendingHeavy = null;
    // Set before the machine starts, so the heavy tempo times the swing from its first frame.
    this.heavy = heavy;
    if (!machineAttack(this.machine, state)) { this.heavy = null; return false; }
    this.strike = s;
    if (twoHanded(this.handsMode) && !this.weapon?.werecreatureClaws) this.weapon = this.handItem(s.hand);
    if (s.flurry) this.machine.frame = DUAL.FLURRY_FROM_FRAME;
    if (this.offStrike) {
      const ctx = this.animCtx?.() ?? null;
      const w = ctx ? readSwing(ctx) : null;
      if (w) {
        const tick = this.machine.tick ?? getMeleeWeaponAnimTime(this.liveSpeed, ctx);
        const owed = offHandHold({ burden: offHandBurden(w.weight, w.strength), ticks: strikeTicks(this.machine), tick, carry: this._burdenCarry });
        this.machine.hold = owed.hold; this._burdenCarry = owed.carry;
      }
    }
    return true;
  }

  swingCtx(entity) {
    return { entity, weaponType: weaponTypeForItem(this.weapon), usingRightHand: this.activeHand === 'R' };
  }

  get strikingWeapon() {
    if (!this.weapon?.werecreatureClaws) return this.weapon;
    return this.handItem(this.activeHand);
  }

  toggleHand({
    bowSwitching = getBool('Enhancements', 'BowLeftHandWithSwitching'),
    entity = null,
    apply = true,
  } = {}) {
    if (this.usingRightHand && this.holdingShield) return null;
    this.usingRightHand = !this.usingRightHand;
    const message = this.usingRightHand ? USING_RIGHT_HAND_TEXT : USING_LEFT_HAND_TEXT;
    // With both hands up, H picks the lead and ends the exchange, so the next blow opens a new one.
    if (twoHanded(this.handsMode)) { this._lastHand = null; this._lastEnd = -Infinity; }
    if (bowSwitching && !twoHanded(this.handsMode)) {
      let switchDelay = 0;
      if (this.currentRightHandWeapon) switchDelay += equipDelayFor(this.currentRightHandWeapon) - 500;
      if (this.currentLeftHandWeapon) switchDelay += equipDelayFor(this.currentLeftHandWeapon) - 500;
      if (switchDelay > 0 && entity) entity.equipCountdown = (entity.equipCountdown ?? 0) + switchDelay / BOW_SWITCH_DIVISOR;
    }
    if (apply) this.applyWeapon(this.weapon?.werecreatureClaws ? this.weapon : null);
    return message;
  }

  gesture(dx, dy, held, dt, longestDim, {
    attackThreshold = getFloat('Controls', 'WeaponAttackThreshold', 0.001, 1.0),
    swingMode = getInt('Controls', 'WeaponSwingMode', 0, 2),
    bowDrawback = getBool('Controls', 'BowDrawback'),
    startMelee = strike => this.basicSwing(strike),
    cancelHeld = false,
    rolls = Math.random,
    pressed = false,
    moveKeys = null,
    chargeOn = heavySwingsOn(),
  } = {}) {
    if (this.machine.isBow) {
      const rise = held && !this._bowHeld;
      this._bowHeld = held;
      const m = this.machine;
      if (bowDrawback) {
        this._bowQueued = false;
        // FEEL-02: a press the recovering bow refuses is kept while the button stays down, and draws when it can.
        if (!held) this._bowPressPending = false;
        if (m.state === 'StrikeUp' && m.frame === BOW_DRAWN_HOLD_FRAME) {
          if (cancelHeld) { machineCancelBowDraw(m, this.liveSpeed); return null; }
          if (!held && machineAttack(m, 'StrikeDown')) {
            this._release(this._bowAnimTimeMs());
            return 'StrikeDown';
          }
          return null;
        }
        if ((rise || this._bowPressPending) && m.state !== 'StrikeUp') {
          if (machineAttack(m, 'StrikeUp')) { this._bowPressPending = false; return 'StrikeUp'; }
          if (rise) this._bowPressPending = true;
        }
        return null;
      }
      // A departure from DFU: with BowDrawback off, a held button repeats the shot at the machine's rate. R5.4 (RNG-05):
      // a draw-priced bow rests drawn after its recovery and that rest is its draw (bowDraw.js), so the shot waits for a
      // full draw, and a press made while the bow recovers is kept until then.
      const priced = drawPriced(this.weapon);
      if (rise && priced) this._bowQueued = true;
      if (!(held || this._bowQueued) || (priced && !restedDrawFull(m))) return null;
      const drawn = priced ? restedDrawMs(m) : this._bowAnimTimeMs();
      if (!machineAttack(m, 'StrikeDown')) return null;
      this._bowQueued = false;
      this._release(drawn);
      return 'StrikeDown';
    }
    this._bowHeld = false;
    this._bowQueued = false;
    this._bowPressPending = false;
    if (swingMode === 0) this.charge = null;
    const fresh = swingMode !== 0 ? this._clickPress(held, pressed, swingMode, { moveKeys, chargeOn, dt }) : this._dragPress(dx, dy, held, dt, longestDim, attackThreshold);
    return this._meleeEvent(fresh, startMelee);
  }

  // A click or a press-and-release shorter than a frame (`pressed`) is a press, cut by the movement keys held
  // (swingIntent.js). In Click mode with heavy swings on, holding after the swing charges the next and a release past
  // HEAVY.minS swings it heavy (heavySwing.js). Click or Hold (mode 2) repeats while held, heavy swings on or off.
  _clickPress(held, pressed, swingMode, { moveKeys = null, chargeOn = true, dt = 0 } = {}) {
    chargeOn = chargeOn && swingMode === 1;
    const rise = (held && !this._clickHeld) || pressed;
    const released = !held && this._clickHeld;
    this._clickHeld = held;
    this._tracking = false;
    this._gestureClear();
    if (rise) {
      this.charge = null;
      const i = intentStrike(moveKeys, this._lastClick);
      this._lastClick = i.strike;
      return { strike: i.strike, event: true, chosen: i.chosen };
    }
    if (!chargeOn) {
      this.charge = null;
      if (!(held && swingMode === 2)) return null;
      const i = intentStrike(moveKeys, this._lastClick);
      this._lastClick = i.strike;
      return { strike: i.strike, event: false, chosen: i.chosen };
    }
    if (held) {
      // The charge fills only once the press's own swing is over, so a tap never charges.
      if (this.machine.state === 'Idle' && !this._meleeBuffer && dt > 0) (this.charge ??= { held: 0 }).held += dt;
      return null;
    }
    const charged = released ? this.charge : null;
    this.charge = null;
    if (!charged || !(charged.held >= HEAVY.minS)) return null;
    const strike = heavyStrike(moveKeys);
    this._lastClick = strike;
    return { strike, event: true, chosen: true, heavy: chargeLevel(charged.held) };
  }

  _dragPress(dx, dy, held, dt, longestDim, attackThreshold) {
    this._clickHeld = false;
    if (!held) { this._tracking = false; this._gestureClear(); return null; }
    if (!this._tracking) { this._tracking = true; this._gestureClear(); }
    const sum = this._gestureAdd(dx, dy, dt);
    // The threshold uses the travel along the trail, not the summed vector's length, because the trail may bend.
    if (this._gtravel / longestDim < attackThreshold) return null;
    const angle = Math.atan2(-sum[1], sum[0]) * 180 / Math.PI;
    const strike = DIRECTION_TO_STRIKE[gestureDirection(angle)];
    this._gestureClear();
    return strike ? { strike, event: true, chosen: true } : null;
  }

  // FEEL-03: a press the busy machine refuses waits up to MELEE_PRESS_BUFFER_S for the first free frame. One deep: more
  // presses only renew it, so mashing gives one swing. startMelee answers true (started here), another truthy value
  // (taken elsewhere, e.g. queued behind an ability) or false (refused).
  _meleeEvent(fresh, startMelee) {
    const now = this.machine.now;
    if (this._meleeBuffer && now - this._meleeBuffer.at > MELEE_PRESS_BUFFER_S) this._meleeBuffer = null;
    const strike = fresh?.strike ?? this._meleeBuffer?.strike;
    if (!strike) return null;
    const chosen = fresh?.strike ? fresh.chosen !== false : this._meleeBuffer?.chosen !== false;
    const heavy = fresh?.strike ? fresh.heavy ?? null : this._meleeBuffer?.heavy ?? null;
    this._pendingHeavy = heavy;
    const took = startMelee(strike);
    this._pendingHeavy = null;
    // The rig answers 'started' or 'queued' rather than true, and either way this press is the swing (FEEL-10).
    if (took) { this._meleeBuffer = null; this.swingChosen = chosen; return took === true ? strike : null; }
    if (fresh?.event) this._meleeBuffer = { strike: fresh.strike, at: now, chosen: fresh.chosen !== false, heavy };
    return null;
  }

  // Game time: ticks count only while the machine steps, so a pause mid-draw adds nothing.
  _bowAnimTimeMs() {
    const m = this.machine;
    return Math.trunc(m.ticks * (m.tick ?? CLASSIC_UPDATE_INTERVAL) * 1000);
  }

  // R5.4 (RNG-04): the release's draw rides the shaft it looses (bowDraw.js), so the shot is priced at release.
  _release(drawMs) {
    this.lastDrawMs = drawMs;
    noteRelease(this.weapon, drawMs);
  }

  cancelHold() {
    this._bowHeld = false;
    this._bowQueued = false;
    this._meleeBuffer = null;
    this._clickHeld = false;
    this._tracking = false;
    this._gestureClear();
    machineCancelBowDraw(this.machine, this.liveSpeed);
  }

  _gestureClear() {
    this._gpoints.length = 0;
    this._gx = 0; this._gy = 0; this._gtravel = 0;
  }

  // MaxGestureSeconds is a sliding window: TrimOld drops only the points older than it.
  _gestureAdd(dx, dy, dt) {
    this._gnow += dt;
    let old = 0;
    for (const p of this._gpoints) {
      if (this._gnow - p.t <= MAX_GESTURE_SECONDS) continue;
      old++;
      this._gx -= p.dx; this._gy -= p.dy;
      this._gtravel -= p.mag;
    }
    if (old) this._gpoints.splice(0, old);
    const mag = Math.hypot(dx, dy);
    this._gpoints.push({ t: this._gnow, dx, dy, mag });
    this._gx += dx; this._gy += dy; this._gtravel += mag;
    return [this._gx, this._gy];
  }

  techniqueStrike(strike, offhand = false) {
    const started = offhand ? this.pairedShortBlade && this._swing(strike, {
      hand: this.leadHand === 'L' ? 'R' : 'L', flurry: false, off: true,
    }) : this.basicSwing(strike, { lead: true });
    if (!started) return false;
    if (this.machine.isBow) this.lastDrawMs = this._bowAnimTimeMs();
    return true;
  }

  clickAttack() {
    if (this.machine.isBow) {
      const drawn = drawPriced(this.weapon) ? restedDrawMs(this.machine) : this._bowAnimTimeMs();
      if (!machineAttack(this.machine, 'StrikeDown')) return null;
      this._release(drawn);
      return 'StrikeDown';
    }
    const strike = intentStrike(null, this._lastClick).strike;
    if (!this.basicSwing(strike)) return null;
    this._lastClick = strike;
    this.swingChosen = false;
    return strike;
  }

  // Read every step because syncWorn swaps the weapon whenever the player sheathes.
  endLoadoutAttack() {
    this.cancelHold();
    const { now } = this.machine;
    // A landed blow's recovery survives the reset, or a dodge would cancel it for free (weaponStates.js owedRecoverySeconds).
    const owed = owedRecoverySeconds(this.machine, this.liveSpeed, this.animCtx?.() ?? null, this.swingTempo);
    const cooldownUntil = Math.max(this.machine.cooldownUntil, now + owed);
    Object.assign(this.machine, createWeaponMachine(false), { now, cooldownUntil });
    this.techniqueBlow = null;
    this.strike = null;
    this.heavy = null;
    this.charge = null;
    this._lastHand = null;
    this._lastEnd = -Infinity;
  }

  selectSkillHand(hand) {
    this.usingRightHand = hand === 'R';
    this.applyWeapon();
    this.syncWeaponMachine();
  }

  syncWeaponMachine() {
    const t = weaponTypeForItem(this.weapon);
    this.machine.isUnarmed = t === WEAPON_TYPES.Melee || t === WEAPON_TYPES.Werecreature;
    this.machine.isBow = t === WEAPON_TYPES.Bow;
    this.machine.bowIdleDrawn = this.machine.isBow && !getBool('Controls', 'BowDrawback');
    this._tuneClassic(t, this.weapon);
  }

  update(dt) {
    this.syncWeaponMachine();
    const evs = machineStep(this.machine, dt * hitStopScale(), this.liveSpeed, this.animCtx?.() ?? null, this.swingTempo);
    if (evs.includes('done')) { this._lastHand = this.strike?.hand ?? this.leadHand; this._lastEnd = this.machine.now; this.strike = null; this.heavy = null; }
    return evs;
  }

  _tuneClassic(t, held = null) {
    this.machine.ranged = t === WEAPON_TYPES.Bow;
    // R5.4: a draw-priced bow keeps RANGED.DRAW.recovery of the classic recovery (bowDraw.js bowRecovery).
    this.machine.cooldown = t !== WEAPON_TYPES.Bow ? null
      : held?.templateIndex === BALLISTA_TEMPLATE ? getBowCooldownTime(this.liveSpeed) * BALLISTA_COOLDOWN_MULT
      : held?.templateIndex === CROSSBOW_TEMPLATE ? getBowCooldownTime(this.liveSpeed) * CROSSBOW_COOLDOWN_MULT
      : bowRecovery(this.liveSpeed, held);
  }

  get swingTempo() {
    if (this.techniqueBlow) return this.techniqueBlow.tempo;
    if (this.heavy != null) return HEAVY.tempo;
    const pairedFlurry = this.strike?.flurry && this.pairedShortBlade
      && weaponSkillUsed(this.restingWeapon?.templateIndex) === SKILLS.ShortBlade;
    return pairedFlurry ? 1.30 : 1;
  }

  strikeSchedule(dt = 0) {
    return blowSchedule(this.machine, this.liveSpeed, this.animCtx?.() ?? null, dt, this.swingTempo);
  }

  pose() {
    const base = POSES.fpMelee1H;
    const m = this.machine;
    if (m.state === 'Idle') return base;
    const clip = ATTACKS_FP[m.state];
    if (!clip) return base;
    const frames = 5;
    // sampleClip takes seconds, so the frame phase maps through clip.dur.
    return combinePose(base, sampleClip(clip, Math.min(0.9999, m.frame / (frames - 1)) * clip.dur));
  }

  // As in DFU, every entity in the attack box that passes the view and line-of-sight checks is struck.
  resolveHit(foes, playerCombat, canSee, rolls = Math.random, backstabOf = () => 0, say = null, onPoison = null, { protection } = {}) {
    const results = [];
    const protectedInReach = [];
    const tb = this.techniqueBlow;
    if (tb?.ability && (tb.cancelled || tb.didHit || tb.weapon !== this.strikingWeapon || playerCombat !== tb.actor
      || !localAbilityActor(playerCombat, tb.load))) return results;
    const techOn = (foe) => !!tb && !playerBody(foe);
    const ordered = [];
    const off = this.offStrike;
    // One swing token for every foe this hit strikes: Cast When Strikes takes one turn per swing (enchantments.js).
    const swing = {};
    const offToHit = off ? offHandToHit(playerCombat ? liveStat(playerCombat, 'agility') : 50) : 0;
    const strike = (foe, distance) => {
      const secondary = (tb?.struck?.size ?? 0) > 0;
      if (tb?.ability) {
        holdAbilitySeq(tb); // R6.4: the host's frames for this beat carry the use's one sequence
        if (tb.struck) tb.struck.add(foe.entity);
        else {
          tb.didHit = true;
          if (!tb.redirect) tb.chain.target = foe.entity;
        }
      }
      // FEEL-10: a direction drawn at random (the click modes) swings with neutral mods, as an ability does.
      const opts = playerAttackOptions(this.strikingWeapon, tb?.ability || this.swingChosen === false ? ABILITY_SWING : this.machine.state, backstabOf(foe), rolls);
      if (off) { opts.toHitMod += offToHit; Object.assign(opts, OFF_HAND_BLOW); }
      if (techOn(foe) && Number.isFinite(tb.toHit)) opts.toHitMod += tb.toHit;
      if (tb?.ability && tb.damageMod) opts.damageMod += tb.damageMod;
      const unaware = foeUnaware(foe) || edgeRitualUnseen(playerCombat, this.strikingWeapon, foe);
      // The sneak double, the backstab and the unaware lines land inside the core as one opening pool (S3a.8).
      const opening = newOpening(unaware);
      // ABL-19: an ability's on-strike procs (Strikes payloads, blow-counting listeners) fire once per use per foe: its
      // first beat on a foe is the whole blow, a later beat on the same foe weighs 0 (formulas.js blowWeight).
      const procked = tb?.ability ? (tb.chain.procked ??= new Set()) : null;
      const repeatBeat = !!procked?.has(foe.entity);
      procked?.add(foe.entity);
      const rolled = calculateAttackDamage(playerCombat, foe.entity, {
        ...opts, say, ...(repeatBeat ? { blowWeight: 0 } : {}),
        armorPierce: tb?.ability ? tb.armorPierce : undefined,
        unaware, opening, swing,
        // The formulas clear the weapon's poison either way, so without this hook the dose would be lost.
        onInflictPoison: onPoison ? (att, tgt, pt) => onPoison(foe, pt) : null,
      });
      // R2.4 (13 WP-20): the swing after the core is a packet of the rolled blow - its ability or technique, then
      // (after the technique's landing is told) the edge ritual - each a registered term, in today's order
      // An ability blow takes a standing Edge Ritual inside its weight (ABL-12); a plain swing takes it after, as x1.25.
      const ritual = tb?.ability ? edgeRitualStand(playerCombat, this.strikingWeapon, foe) : 0;
      let dmg = resolveDamage(addTerm(makePacket(rolled), { id: STRIKE.technique, op: 'fn', fn: (d) => (tb?.ability ? previewDamage(tb, d, foe, { distance, secondary, unaware, extra: ritual, opening })
        : techOn(foe) ? scaleBlowDamage(d, techniqueOpening(blowMult(tb, foe), opening)) : d) }));
      // A rider that repeats the blow (Cutthroat, Bloodletter) repeats the plain landed number, not the opening.
      if (!tb?.ability && techOn(foe)) withLanding(opening, () => tellTechniqueLanded(tb, foe, plainOfOpening(dmg, opening)));
      let damage = resolveDamage(addTerm(makePacket(dmg), { id: STRIKE.edgeRitual, op: 'fn', fn: (d) => applyEdgeRitual(playerCombat, this.strikingWeapon, foe, d, { folded: ritual > 0 }) }));
      // Phase 2: a charged heavy swing (heavySwing.js) hits harder and holds a foe that is not boss-sized.
      const heavy = !tb && this.heavy != null ? this.heavy : null;
      if (heavy != null && damage > 0) {
        damage = resolveDamage(addTerm(makePacket(damage), { id: STRIKE.heavy, op: 'fn', fn: (d) => Math.round(d * heavyMult(heavy)) }));
        if (!bossLike(foe.entity)) holdFoe(foe, heavyHoldS(heavy));
        const feet = foe.ai?.feet;
        if (feet) battleFxHeavy([feet[0], feet[1] + 1, feet[2]], heavy);
      }
      // The hit number shows what lands, after the technique and the ritual (MEL-10).
      if (damage > 0 && damage !== rolled) retellHit(foe.entity, damage);
      if (damage > 0 && !tb && !playerBody(foe)) playBasicImpact(this.strikingWeapon);
      if (damage > 0) tb?.noteDamage?.(foe, damage);
      if (damage > 0) noteOpeningTags(foe.entity, opening);   // the combat log's sneak attack / backstab / critical tags
      // Short blades: seals and the vanish after a killing backstab (shortBlades/shortBlades.js).
      shortBladeStruck(playerCombat, this.strikingWeapon, foe, damage, opening, { off, paired: !!this.pairedShortBlade, before: foe.entity.health, ability: !!tb?.ability });
      // The other families' kits: Edge, Rend and Fury, Daze, Momentum (kits/kits.js).
      kitStruck(playerCombat, this.strikingWeapon, foe, damage, { ability: !!tb?.ability, abilityId: tb?.ability ? tb.id ?? null : null, strike: tb?.ability ? null : this.machine.state });
      results.push({ foe, damage });
      this.onAttackResult?.({ foe, damage });
    };
    for (const foe of foes) {
      if (foe.dead || !foe.entity) continue;
      if (tb?.ability && (!abilityMayStrike(foe) || tb.struck?.has(foe.entity)
        || (!tb.redirect && tb.chain.target && foe.entity !== tb.chain.target))) continue;
      const sight = canSee(foe);
      const { dist, inView, losClear } = sight;
      if (!(techOn(foe) ? blowReaches(tb, foe, sight) : playerMeleeCanHit(dist, inView, losClear))) continue;
      // The fallback stands in for DFU's look ray, so a technique's all-round reach never widens it.
      if (friendlyProtected(foe, protection === undefined ? {} : { protection })) { if (!techOn(foe) || playerMeleeCanHit(dist, inView, losClear)) protectedInReach.push({ foe, dist }); continue; }
      if ((tb?.single || tb?.targetCap) && techOn(foe)) {
        const along = tb.targetCap && tb.lane && foe.ai?.feet
          ? (foe.ai.feet[0] - tb.lane.from[0]) * tb.lane.dir[0] + (foe.ai.feet[2] - tb.lane.from[1]) * tb.lane.dir[1]
          : dist;
        ordered.push({ foe, dist, along });
        continue;
      }
      strike(foe);
    }
    if (ordered.length) {
      let slots = tb.targetCap ? tb.targetCap - tb.struck.size : 1;
      ordered.sort((a, b) => a.along - b.along);
      for (const { foe, dist } of ordered) {
        if (slots <= 0) break;
        if (tb.struck?.has(foe.entity)) continue;
        strike(foe, dist);
        slots--;
      }
    }
    if (!tb?.ability && results.length === 0 && protectedInReach.length) {
      protectedInReach.sort((a, b) => a.dist - b.dist);
      strike(protectedInReach[0].foe);
    }
    for (const fn of _swingListeners.values()) { try { fn(results.length); } catch { } }
    return results;
  }
}

const _swingListeners = new Map();
export function registerPlayerSwingListener(name, fn) { if (typeof fn === 'function') _swingListeners.set(name, fn); else _swingListeners.delete(name); }

// A foe another player's game runs (a puppet) is judged locally (foeAwareness.js): it used to be never unaware.
export const foeUnaware = (foe) => {
  const door = playerDoor();
  return foeUnawareOf(foe, { puppet: !!door?.isPuppet?.(foe), player: door?.player?.() ?? null, feet: door?.feet?.() ?? null });
};

// CalculateAttackDamage takes the same player entry for a swing and a loosed arrow, so swing mods and backstab
// apply to bow shots too; a bow release resolves as StrikeDown.
export function playerAttackOptions(weapon, machineState, backstabChance = 0, rolls = Math.random) {
  const swing = SWING_MODS[machineState] ?? { damage: 0, toHit: 0 };
  return { weapon, damageMod: swing.damage, toHitMod: swing.toHit, backstabChance, rolls };
}
