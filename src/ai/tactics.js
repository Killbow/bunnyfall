// @ts-check

import { contentOn } from '../mods/contentOff.js';
import { getPref } from '../ui/uiPrefs.js';
import { ENEMY_BASICS, isClassEnemyId } from '../characters/enemyBasics.js';
import { MOBILE_TYPES } from '../characters/mobileTypes.js';
import { SIFRIT_BLOW_CHANCE, SIFRIT_BLOW_RANGE } from '../systems/sifrit/sifritLaw.js';
import { throwsBlows, blowShapesOf, blowFamily, makeBlow, fitBlowToGround, inBlow, setLiveBlow, shatterBlow, windupNear, offsetBlows, BLOW, BLOW_CHANCE, BLOW_COLOR, IRON_COLOR, BLOW_VERDICT_LIFE, BLOW_STALE, setBlowTargetOf, bossifyBlow } from './foeBlows.js';
import { coverDistance } from './cover.js';
import { GRAVITY } from '../player/motor.js';
import { tacticsNow, setTacticsClock, tickTactics } from './tacticsClock.js';
import { TELL, poiseOf, staggerSeconds, glintStrength, blowGuard, punishSeconds, windupSeconds, feints, chains, chainShape, trackYaw, blowCooldown, wholeSet, feintChance, trackShare, chainMax } from './tells.js';
import { registerBlowTakenMod } from '../combat/blowTaken.js';
import { applyEnemyMove, chooseEnemyMove, enemyMoveProfile } from './enemyMoves.js';
import { attackSlots, encounterSize } from './encounterPressure.js';
import { noteFeud } from '../revenants/feudLedger.js';
import { kitAlways, kitPick, kitLanded, kitBroken, kitHold, kitStampBlow, kitKeeps, kitReaches, isRangedMove } from '../bestiary/kitTactics.js';
import { isCastMove } from '../bestiary/moves.js';   // the bestiary kit's door
import { dangerOf, blowColorOf } from '../render/dangerPalette.js';
import { profileTokens, profileCoward, backsOffHurt, kiteBand, feintsAlways, afterBlow, holdsBlow, offFacing, profileHold, profileBreaks, profileWindup } from './profileTactics.js';   // E6: fight profiles

export const tacticsSwitchOn = () => getPref('enhancedAI') === true;
const tacticsOnFor = (ai) => tacticsSwitchOn() || kitAlways(ai?.vitals?.());   // a kit file may fight with tactics always

export const TACT = Object.freeze({
  MELEE_TOKENS: 2,
  RANGED_TOKENS: 2,
  ENGAGE_RANGE: 14,
  SHOOT_RANGE: 51.2,
  RING_GAP: 1.5,
  RING_SLACK: 0.6,
  CIRCLE_SPEED: 0.4,
  STEP_SPEED: 0.7,
  SLOT_TURN: 0.15,
  SWING: 0.7,
  RECOVER_MIN: 0.8,
  RECOVER_MAX: 1.6,
  PATIENCE: 6,
  HURT_SHARE: 0.25,
  HURT_WINDOW: 3,
  BACKOFF: 2,
  FLEE_SHARE: 0.1,
  FLEE_SECONDS: 3,
  BREAK_SECONDS: 6,
  KITE_IN: 6,
  KITE_OUT: 7,
  KITE_CORNERED: 3,
  KITE_MAX: 2,
  KITE_COOLDOWN: 8,
  RECOVER_HOP: 0.4,
  BACKOFF_COOLDOWN: 10,
  WALK_FACE_DEG: 45,
  FACE_BACK: 1,
  RANGED_LEASE: 5,
  BACKOFF_GAP: 2,
  BACK_TURNED_DEG: 110,
  STALE: 1.5,
});

export const COWARD_CLASSES = Object.freeze(new Set(['Mage', 'Sorcerer', 'Healer', 'Bard', 'Burglar', 'Acrobat', 'Thief'].map((n) => MOBILE_TYPES[n])));
export function isCoward(mobileId) {
  if (COWARD_CLASSES.has(mobileId)) return true;
  return ENEMY_BASICS[mobileId]?.affinity === 'Animal';
}

const clock = tacticsNow;
export { tacticsNow, setTacticsClock, tickTactics };

/** @type {Map<any, { melee: Map<any, number>, ranged: Map<any, number>, waiting: Map<any, number>, engaged: Map<any, number> }>} */
const _boards = new Map();
let _me = null;
export function noteLocalPlayer(feet, fwd) {
  if (!feet || !fwd) { _me = null; return; }
  const l = Math.hypot(fwd[0], fwd[2]) || 1;
  _me = { feet: [feet[0], feet[1], feet[2]], fx: fwd[0] / l, fz: fwd[2] / l };
}
export function resetTactics() { _boards.clear(); _me = null; }
export function offsetTactics(offset) {
  if (!offset) return;
  if (_me) { _me.feet[0] += offset[0]; _me.feet[1] += offset[1]; _me.feet[2] += offset[2]; }
  offsetBlows(offset);
}
export const boardsHeld = () => _boards.size;

const LOCAL = Object.freeze({ local: true });
export const PUPPET_HELD_UNTIL = 1e9;
function targetFeet(ai, key) {
  if (key === LOCAL) return _me?.feet ?? null;
  const t = ai?.target;
  if (t?.isPeer) return Array.isArray(t.feet) && t.feet.length === 3 ? t.feet : null;
  const sb = ai?.vitals?.()?.bout, tb = t?.entity?.bout;
  if (!sb || !tb || t.dead || !t.ai?.feet) return null;
  if (String(sb.id) !== String(tb.id) || sb.out || tb.out || sb.hold || tb.hold || (sb.side | 0) === (tb.side | 0)) return null;
  return t.ai.feet;
}
const judgedHere = (ai, key) => (key === LOCAL ? !!_me : !ai?.target?.isPeer);
export function targetKey(ai) {
  const t = ai._armedTargeting ? ai.target : null;
  if (!t || (t.isPlayer && !t.isPeer)) return LOCAL;
  return t.owner ?? t.peerId ?? t;
}
setBlowTargetOf(targetKey);
function board(key) {
  let b = _boards.get(key);
  if (!b) _boards.set(key, b = { melee: new Map(), ranged: new Map(), waiting: new Map(), engaged: new Map() });
  return b;
}
export function releaseTactics(ai) {
  for (const [k, b] of _boards) {
    b.melee.delete(ai); b.ranged.delete(ai); b.waiting.delete(ai); b.engaged.delete(ai);
    if (k !== LOCAL && !b.melee.size && !b.ranged.size && !b.waiting.size) _boards.delete(k);
  }
  if (ai._tac) { ai._tac.key = null; ai._tac.supported = false; if (ai._tac.state === 'windup') { ai._tac.state = 'wait'; dropSwing(ai); } ai._tac.blow = null; }
  if (ai._tac?.state === 'overreach') { ai._tac.state = 'wait'; endOverreach(ai); }
  if (ai._tac?.state === 'chain') ai._tac.state = 'wait';
  if (ai._tac?.state === 'dash') { ai._tac.state = 'wait'; ai._tac.dash = null; dropSwing(ai); }
  setLiveBlow(ai, null);
  clearBlowState(ai);
  ai._tacDir = null; ai._tacStrike = undefined; ai._tacShoot = undefined;
  ai._aimReady = false; ai._wantAimed = false; ai._blowShot = null;
}
export function breakWindup(ai) {
  const s = ai?._tac;
  if (!s || s.puppet || (s.state !== 'windup' && s.state !== 'dash' && s.state !== 'chain')) return false;
  const cooled = clock() + blowCooldown(ai.vitals?.());
  setLiveBlow(ai, null);
  s.blow = null; s.dash = null; s.state = 'engage'; s.blowReady = kitBroken(s, ai.vitals?.(), clock(), cooled);
  clearBlowState(ai); dropSwing(ai);
  ai._tacDir = null;
  return true;
}
const unseen = (s, now) => s?.seen != null && now - s.seen > BLOW_STALE;
function clearBlowState(ai) { ai._blowVerdict = null; ai._blowMult = undefined; ai._blowSwing = false; ai._blowFor = undefined; }
function dropSwing(ai) { ai._blowHold = 'cancel'; ai._blowWind = false; }

export function windupHolds(ai) {
  const s = ai?._tac;
  return !!s && s.state === 'windup' && !!s.blow && ai.canAct !== false && !unseen(s, clock()) && tacticsOnFor(ai);
}
export function windupStruck(ai, ent, weight, v) {
  if (ent?.staffBoss) return overreachOpen(ai) || windupHolds(ai) ? 'hold' : null;
  if (overreachOpen(ai)) return punishStruck(ai, ent, weight);
  if (!windupHolds(ai)) return null;
  const s = ai._tac, b = s.blow, now = clock();
  if (b.guard === 'iron') return 'hold';
  if (!Number.isFinite(b.poise)) b.poise = poiseOf(ent, weight);
  b.taken = (b.taken ?? 0) + (v > 0 ? v : 0);
  if (b.taken < b.poise) return 'hold';
  shatterBlow(ai, now); s.blow = null;
  s.blowReady = kitBroken(s, ent, now, now + blowCooldown(ent));
  clearBlowState(ai);
  dropSwing(ai);
  handOn(ai, s, now);
  ai._tacStrike = false; ai._tacShoot = false; ai.moving = false;
  if (now < (s.staggerReady ?? -Infinity)) { s.state = 'wait'; return 'break'; }
  return stagger(ai, s, ent, weight, now);
}
function handOn(ai, s, now) {
  const bd = s.key != null ? _boards.get(s.key) : null;
  if (bd) { bd.melee.delete(ai); bd.waiting.set(ai, now); }
}
function stagger(ai, s, ent, weight, now) {
  s.state = 'staggered'; s.until = now + staggerSeconds(weight); s.staggerReady = s.until + TELL.STAGGER_IMMUNE;
  ai.staggerUntil = s.until;
  if (ent) ent.staggerUntil = s.until;
  return 'stagger';
}
// R2: the glint takes the Danger colors palette, as the floor mark under it does (render/dangerPalette.js).
export function foeGlint(ai, now = clock(), reduced = false, blows = null) {
  const s = ai?._tac, b = s?.state === 'windup' ? s.blow : null;
  if (!b || b.feint || unseen(s, now)) return null;
  const k = glintStrength(now - b.start, b.land - now, reduced);
  if (!(k > 0)) return null;
  const c = blowColorOf(b, blows ?? dangerOf(getPref).blows);
  _glint[0] = c[0]; _glint[1] = c[1]; _glint[2] = c[2]; _glint[3] = k;
  return _glint;
}
const _glint = [0, 0, 0, 0];
export function poiseTrack(ai) {
  const s = ai?._tac;
  if (!s || !tacticsOnFor(ai)) return null;
  if (unseen(s, clock())) return { state: 'empty', fill: 0, word: '' };
  if (s.state === 'staggered') return { state: 'staggered', fill: 1, word: 'Staggered' };
  if (s.state === 'overreach') return { state: 'open', fill: 0, word: 'Open' };
  const b = s.state === 'windup' ? s.blow : null;
  if (!b) return { state: 'empty', fill: 0, word: '' };
  if (b.guard === 'iron') return { state: 'iron', fill: 1, word: 'Iron' };
  return { state: 'windup', fill: b.poise > 0 ? Math.min(1, (b.taken ?? 0) / b.poise) : 0, word: '' };
}
export const staggeredNow = (ent, now = clock()) => Number.isFinite(ent?.staggerUntil) && now < ent.staggerUntil;
registerBlowTakenMod('tell-stagger', (attacker, target) => (staggeredNow(target) ? TELL.STAGGER_TAKEN : 1));

export function overreachOpen(ai) {
  const s = ai?._tac;
  return !!s && s.state === 'overreach' && clock() < s.until && tacticsOnFor(ai);
}
export const overreachedNow = (ent, now = clock()) => Number.isFinite(ent?.overreachUntil) && now < ent.overreachUntil;
registerBlowTakenMod('tell-overreach', (attacker, target) => (overreachedNow(target) ? TELL.PUNISH_TAKEN : 1));
function beginOverreach(ai, s, b, now, perfect, atMe = true) {
  s.state = 'overreach'; s.until = now + punishSeconds(b.kind, b.guard, perfect);
  ai.overreachUntil = s.until;
  const ent = ai.vitals?.();
  if (ent) ent.overreachUntil = s.until;
  ai._blowHold = 'spent';
  if (perfect && atMe) ai._perfectAt = now;
  if (atMe && ent) { noteFeud(ent, 'dodged'); if (perfect) noteFeud(ent, 'perfect'); }
  ai._tacStrike = false; ai._tacShoot = false; ai.moving = false;
}
function endOverreach(ai) {
  ai.overreachUntil = 0;
  const ent = ai.vitals?.();
  if (ent) ent.overreachUntil = 0;
  if (ai._blowHold === 'spent') dropSwing(ai);
}
function punishStruck(ai, ent, weight) {
  const s = ai._tac, now = clock();
  if (now < (s.staggerReady ?? -Infinity)) return null;
  endOverreach(ai);
  handOn(ai, s, now);
  ai._tacStrike = false; ai._tacShoot = false; ai.moving = false;
  return stagger(ai, s, ent, weight, now);
}
export function tokensOut(key, kind) { return _boards.get(key)?.[kind]?.size ?? 0; }
export const LOCAL_TARGET = LOCAL;

const shooter = (ai) => !!ai.hasBowAttack || !!ai.canCastRangedSpell?.();

function prune(b, now) {
  for (const m of [b.melee, b.ranged, b.waiting, b.engaged]) for (const [a] of m) if (now - (a._tac?.seen ?? -Infinity) > TACT.STALE || a._tac?.seen == null) m.delete(a);
}

function take(b, kind, ai, now, cap, group = false) {
  const m = b[kind];
  if (m.has(ai)) return true;
  const waited = now - (b.waiting.get(ai) ?? now);
  if (m.size < cap) {
    // The longest waiter goes first: a free token is not taken over the head of one who has waited longer.
    let longest = ai, best = waited;
    for (const [other, since] of b.waiting) {
      if (other === ai || m.has(other) || other._tac?.kind !== kind || (other._tac.state !== 'wait' && other._tac.state !== 'engage')) continue;
      if (group && kind === 'melee' && other._dist > (other.stopDistance ?? 2.25) + 4) continue;
      if (now - since > best + 1e-9) { best = now - since; longest = other; }
    }
    if (longest !== ai) return false;
  } else if (group || waited < TACT.PATIENCE) return false;
  m.set(ai, now);
  b.waiting.delete(ai);
  return true;
}

// The brain only sets the _tac fields the classic motor reads; with the Enhanced AI switch off they stay unset.
export function tacticsStep(ai, dx, dz) {
  ai._tacDir = null;
  ai._tacSpeed = 1;
  if (!tacticsOnFor(ai)) { if (ai._tac) releaseTactics(ai); ai._tac = null; ai._tacStrike = undefined; ai._tacShoot = undefined; ai._aimReady = false; ai._wantAimed = false; ai._blowShot = null; return false; }
  const now = clock();
  if (ai._tac?.puppet) {
    setLiveBlow(ai, null); ai._tac = null;
    clearBlowState(ai); ai._blowHold = false; ai._blowWind = false; ai._blowFx = null; ai._perfectAt = null; ai._blowLandedAt = null;
    const pe = ai.vitals?.();
    if (pe) { if (pe.staggerUntil === PUPPET_HELD_UNTIL) pe.staggerUntil = 0; if (pe.overreachUntil === PUPPET_HELD_UNTIL) pe.overreachUntil = 0; }
  }
  const s = ai._tac ?? (ai._tac = { key: null, kind: 'melee', state: 'wait', until: 0, slot: Math.random() * Math.PI * 2, hp: [], fled: false, seen: now, swung: 0, shot: 0, kiting: false, meleeUntil: 0, leased: 0, kiteUntil: 0, kiteReady: 0, backUntil: 0, backoffReady: 0, faceUntil: 0 });
  // A step the brain did not decide (knocked back, paralyzed, held) is the motor's word via `_tacSkipped`, never a
  // gap on any clock.
  const skipped = !!ai._tacSkipped || unseen(s, now);
  ai._tacSkipped = false;
  s.seen = now;
  const dist = ai._dist;
  // An enemy walking away has turned its back on its target, out of its own sight.
  // The brain holds that walk to its end, since the classic motor would turn the enemy around.
  const away = s.key != null && (s.kiting || s.state === 'backoff' || now < (s.faceUntil ?? 0));
  const fighting = (ai.inSight || away) && ai.detected && Number.isFinite(dist) && dist <= (shooter(ai) ? TACT.SHOOT_RANGE : TACT.ENGAGE_RANGE) && !ai.follow;
  const key = fighting ? targetKey(ai) : null;
  if (key != null && s.key === key) _boards.get(key)?.engaged.set(ai, now);
  ai._tacStrike = undefined; ai._tacShoot = undefined;
  ai._aimReady = false;
  if (ai._blowShot && now - ai._blowShot.at > BLOW_VERDICT_LIFE) ai._blowShot = null;
  if (s.state === 'staggered') {
    if (now < s.until) { ai._tacStrike = false; ai._tacShoot = false; ai.moving = false; return true; }
    s.state = 'recover'; s.until = now + TACT.RECOVER_MIN + Math.random() * (TACT.RECOVER_MAX - TACT.RECOVER_MIN);
    s.backUntil = now + TACT.RECOVER_HOP;
  }
  if (s.state === 'overreach') {
    if (now < s.until) { ai._tacStrike = false; ai._tacShoot = false; ai.moving = false; return true; }
    endOverreach(ai);
    s.state = 'recover'; s.until = now + TACT.RECOVER_MIN + Math.random() * (TACT.RECOVER_MAX - TACT.RECOVER_MIN);
    s.backUntil = now + TACT.RECOVER_HOP;
    afterBlow(s, ai.vitals?.(), now, TACT);
    handOn(ai, s, now);
  }
  if (s.state === 'chain') {
    if (now < s.chainAt || (ai._blowVerdict != null && now < s.chainAt + CHAIN_SPEND_MAX)) { ai._tacStrike = false; ai._tacShoot = false; ai.moving = false; return true; }
    const ck = targetKey(ai), ent = ai.vitals?.(), tf = ck === s.chainKey ? targetFeet(ai, ck) : null;
    if (ent && tf && ai.canAct !== false && !skipped) beginWindup(ai, s, ent, s.chainShape, tf[0] - ai.feet[0], tf[2] - ai.feet[2], now, s.chainN);
    else { s.state = 'engage'; clearBlowState(ai); }
  }
  if (s.state === 'dash') return dashTurn(ai, s, now, skipped);
  // A wind-up, once begun, is committed: it lands where it was aimed whether or not the target stays in sight.
  if (s.state === 'windup' && s.blow) return windupTurn(ai, s, now, skipped);
  if (s.key !== key) { releaseTactics(ai); s.key = key; s.state = 'wait'; }
  if (!fighting) return false;
  const b = board(key);
  prune(b, now);
  b.engaged.set(ai, now);
  const size = key === LOCAL || ai.target?.isPeer ? encounterSize(b, ai, now) : 1;
  const group = size >= 4;
  const v = ai.vitals?.();
  const meleeCap = attackSlots(size, TACT.MELEE_TOKENS) + profileTokens(v);
  s.supported = size > 1;
  const [kiteIn, kiteOut] = kiteBand(v, TACT.KITE_IN, TACT.KITE_OUT);
  const dive = enemyMoveProfile(v?.mobileType, 'leap')?.dive ? targetFeet(ai, key) : null;
  const diving = !!dive && now >= (s.speciesReady ?? 0)
    && gapCloses(ai, 'leap', dist, dive[0] - ai.feet[0], dive[2] - ai.feet[2], v);
  // a body that never swings (`ai.rangedOnly`, characters/enemyAttack.js) stays a shooter even when cornered
  s.kind = !diving && !(dive && s.state === 'recover') && shooter(ai) && (ai.rangedOnly === true || (now >= s.meleeUntil && (dist >= kiteIn || s.kiting || now >= (s.kiteReady ?? 0)))) ? 'ranged' : 'melee';
  if (s.kind === 'ranged') b.melee.delete(ai); else b.ranged.delete(ai);
  if (!b.waiting.has(ai) && !b.melee.has(ai) && !b.ranged.has(ai)) b.waiting.set(ai, now);

  if (v && v.maxHealth > 0) {
    s.hp.push([now, v.health]);
    while (s.hp.length && now - s.hp[0][0] > TACT.HURT_WINDOW) s.hp.shift();
    const share = v.health / v.maxHealth;
    const mayFlee = !s.fled && !ai.neverFlees && contentOn('enemiesFlee');   // mods/contentOff.js: off, nobody runs
    const broke = mayFlee && profileBreaks(ai, b, v, now);   // E6: a broken pack or a swarm's last
    if (ai.predictedTargetPos && (broke || (!s.supported && mayFlee && share < TACT.FLEE_SHARE && profileCoward(v, isCoward(v.mobileType))))) {
      s.fled = true;
      const from = ai.predictedTargetPos;
      releaseTactics(ai);
      ai._tac = s; s.key = null;
      ai.flee(from, broke ? TACT.BREAK_SECONDS : TACT.FLEE_SECONDS);
      return true;
    }
    if (!s.supported && backsOffHurt(v) && v.mobileType !== MOBILE_TYPES.OrcSergeant && s.hp.length > 1 && (s.hp[0][1] - v.health) / v.maxHealth >= TACT.HURT_SHARE && s.state !== 'backoff' && now >= (s.backoffReady ?? 0)) {
      s.state = 'backoff'; s.until = now + TACT.BACKOFF; s.hp.length = 0;
      s.backUntil = s.until; s.backoffReady = now + TACT.BACKOFF_COOLDOWN;
      b.melee.delete(ai); b.ranged.delete(ai); b.waiting.set(ai, now);
    }
  }

  const swung = ai._tacSwung ?? 0;
  if (swung !== s.swung) {
    s.swung = swung;
    if (s.state === 'engage') { s.state = 'swing'; s.until = now + TACT.SWING; }
  }
  if (s.state === 'swing' && now >= s.until) {
    s.state = 'recover'; s.until = now + TACT.RECOVER_MIN + Math.random() * (TACT.RECOVER_MAX - TACT.RECOVER_MIN);
    s.backUntil = now + TACT.RECOVER_HOP;
    afterBlow(s, v, now, TACT);
    b.melee.delete(ai); b.waiting.set(ai, now);
  }
  if ((s.state === 'recover' || s.state === 'backoff') && now >= s.until) {
    if (s.state === 'backoff') s.faceUntil = now + TACT.FACE_BACK;
    s.state = 'wait';
  }

  const reach = ai.stopDistance ?? 2.25;
  const ring = reach + (group ? 0.9 : TACT.RING_GAP);
  const l = Math.hypot(dx, dz) || 1;
  const ux = dx / l, uz = dz / l;
  const face = () => { ai.yaw = turnToward(ai.yaw, dx, dz); };

  if (s.kind === 'ranged') {
    const shot = ai._tacShot ?? 0;
    if (shot !== s.shot) { s.shot = shot; if (b.ranged.delete(ai)) b.waiting.set(ai, now); }
    if (b.ranged.has(ai) && now - s.leased > TACT.RANGED_LEASE) { b.ranged.delete(ai); b.waiting.set(ai, now); }
    const had = b.ranged.has(ai);
    const has = take(b, 'ranged', ai, now, TACT.RANGED_TOKENS + (group ? 1 : 0), group);
    if (has && !had) s.leased = now;
    ai._tacShoot = has;
    // a cornered shooter that never swings stands and shoots until its kite cools, then steps back again
    if ((s.kiting ? dist < kiteOut : dist < kiteIn) && !(ai.rangedOnly === true && !s.kiting && now < (s.kiteReady ?? 0))) {
      if (!s.kiting) { s.kiting = true; s.kiteUntil = now + TACT.KITE_MAX; }
      if (ai._tacBlocked || now >= s.kiteUntil) {
        ai._tacBlocked = false; s.kiting = false; s.meleeUntil = now + TACT.KITE_CORNERED; s.kiteReady = now + TACT.KITE_COOLDOWN; s.faceUntil = now + TACT.FACE_BACK;
        b.ranged.delete(ai); b.waiting.set(ai, now);
        return false;
      }
      return walkAway(ai, -ux, -uz, TACT.STEP_SPEED);
    }
    if (s.kiting) { s.kiting = false; s.kiteReady = now + TACT.KITE_COOLDOWN; s.faceUntil = now + TACT.FACE_BACK; }
    ai._tacBlocked = false;
    if (!ai.inSight && now < s.faceUntil) { face(); ai.moving = false; return true; }
    const ent = ai.vitals?.();
    const sig = ent?.revenant?.sigBlow;
    if (has && sig?.kind === 'pyre' && _me && ai.canAct !== false && now >= (s.blowReady ?? 0) && now >= (s.sigReady ?? 0) && !windupNear(_me.feet, now, ai) && signatureReaches(ai, ent, 'pyre', dist, false, 0, 0) && Math.random() < BLOW_CHANCE) {
      beginWindup(ai, s, ent, 'pyre', _me.feet[0] - ai.feet[0], _me.feet[2] - ai.feet[2], now, 0, sig);
      return windupTurn(ai, s, now, skipped);
    }
    ai._aimReady = has && key === LOCAL && !!_me && ai.canAct !== false && now >= (s.blowReady ?? 0) && aimsShots(ai, ent) && !windupNear(_me.feet, now, ai);
    if (ai._wantAimed) {
      ai._wantAimed = false;
      if (ai._aimReady) { beginWindup(ai, s, ent, 'aimed', dx, dz, now); return windupTurn(ai, s, now, skipped); }
    }
    return false;
  }
  ai._tacBlocked = false;

  const backTurned = key === LOCAL && _me && backTurnedOn(ai);
  // Small encounters can answer a player inside the ring without waiting for a token.
  const open = !group && ((backTurned && dist <= ring + TACT.RING_SLACK) || dist < ring - TACT.RING_SLACK);
  if (group && dist > reach + 4) b.melee.delete(ai);
  const canTakeMelee = !group || dist <= reach + 4;
  if (s.state === 'wait' && ((canTakeMelee && take(b, 'melee', ai, now, meleeCap, group)) || open)) {
    s.state = 'engage';
  }
  if (s.state === 'engage' && !b.melee.has(ai) && !open) s.state = 'wait';
  const tf = s.state === 'engage' ? targetFeet(ai, key) : null;
  const stalking = s.state === 'engage' && holdsBlow(s, v, now, key === LOCAL && _me ? offFacing(ai.feet, _me.feet, [_me.fx, 0, _me.fz]) : null, s.supported);   // E6: a stalker waits for a back, a pack hunter for a side
  if (s.state === 'engage' && tf && !stalking && ai.canAct !== false && now >= (s.blowReady ?? 0)
    && (b.melee.has(ai) || (kitAlways(v) && take(b, 'melee', ai, now, meleeCap, group)))) {
    const ent = ai.vitals?.();
    const tdx = tf[0] - ai.feet[0], tdz = tf[2] - ai.feet[2];
    const near = dist <= reach + 0.5 || (!!ent?.sifrit && !!ai.inSight && dist <= SIFRIT_BLOW_RANGE);   // SIFRIT: her big shapes are thrown from afar
    const sig = ent?.revenant?.sigBlow;
    if (sig && now >= (s.sigReady ?? 0) && !windupNear(tf, now, ai) && signatureReaches(ai, ent, sig.kind, dist, near, tdx, tdz) && Math.random() < BLOW_CHANCE) {
      beginWindup(ai, s, ent, sig.kind, tdx, tdz, now, 0, sig);
      return windupTurn(ai, s, now, skipped);
    }
    if (!kitAlways(ent) && !ent?.bout && !ent?.staffBoss && now >= (s.speciesReady ?? 0) && !windupNear(tf, now, ai)) {
      const ahead = tdx * Math.sin(ai.yaw) + tdz * Math.cos(ai.yaw);
      const pressured = ent?.mobileType === MOBILE_TYPES.OrcSergeant && ahead > 0 && s.hp.length > 1 && (s.hp[0][1] - ent.health) / ent.maxHealth >= 0.12;
      const move = chooseEnemyMove(ent?.mobileType, { distance: dist, reach, pressured,
        last: s.speciesLast, canLeap: !!enemyMoveProfile(ent?.mobileType, 'leap') && gapCloses(ai, 'leap', dist, tdx, tdz, ent) });
      if (move) {
        beginWindup(ai, s, ent, move, tdx, tdz, now);
        s.speciesLast = move; s.speciesReady = now + 5;
        if (ent.mobileType === MOBILE_TYPES.OrcSergeant) s.hp.length = 0;
        return windupTurn(ai, s, now, skipped);
      }
    }
    const shapes = blowPool(ai, ent, dist, near, tdx, tdz), open = shapes.length && !windupNear(tf, now, ai), kit = open ? kitPick(s, ent, { dist, near, canThrow: (k) => shapes.includes(k) }) : undefined;   // a kit file's combo
    if (kit || (kit === undefined && open && ((!near && ent?.revenant?.edge?.closes === true) || Math.random() < (ent?.sifrit ? SIFRIT_BLOW_CHANCE : BLOW_CHANCE)))) beginWindup(ai, s, ent, kit || shapes[Math.floor(Math.random() * shapes.length)], tdx, tdz, now);
  }
  if (s.state === 'windup') return windupTurn(ai, s, now, skipped);
  if (s.state === 'engage' && !kitKeeps(v) && !stalking) { ai._tacStrike = true; if (diving) ai._tacShoot = false; return false; }   // a kit enemy that keeps its distance holds its stance instead
  if (s.state === 'swing') { ai._tacStrike = false; ai.moving = false; face(); return true; }
  ai._tacStrike = false;
  const hold = s.state === 'backoff' ? ring + TACT.BACKOFF_GAP : ring;
  const fwd = key === LOCAL && _me ? [_me.fx, 0, _me.fz] : null;
  return ((s.state === 'wait' || s.state === 'engage' || kitKeeps(v)) && (kitHold(ai, v, targetFeet(ai, key), fwd, now) || profileHold(ai, v, targetFeet(ai, key), fwd, now))) || holdRing(ai, s, ux, uz, dist, hold, now, face, group);
}

// An enemy walks the way it faces: it turns toward the point in place first, then steps.
function walkAway(ai, wx, wz, speed) {
  ai.yaw = turnToward(ai.yaw, wx, wz);
  let d = Math.atan2(wx, wz) - ai.yaw;
  d = Math.atan2(Math.sin(d), Math.cos(d));
  if (Math.abs(d) > TACT.WALK_FACE_DEG * Math.PI / 180) { ai.moving = false; return true; }
  ai._tacDir = [wx, wz]; ai._tacSpeed = speed; ai.moving = true;
  return true;
}

function beginWindup(ai, s, ent, shape, dx, dz, now, chain = 0, sig = null) {
  const guard = sig?.iron ? 'iron' : blowGuard(shape, ENEMY_BASICS[ent.mobileType]?.weight ?? 0, ent);
  const profile = sig ? null : enemyMoveProfile(ent.mobileType, shape);
  const windup = chain > 0
    ? windupSeconds(TELL.CHAIN_WINDUP, ent, { guard, roll: null, floor: TELL.CHAIN_FLOOR })
    : windupSeconds(profile?.windup ?? BLOW[shape].windup, ent, { guard }) * (sig ? 1 : profileWindup(ent));
  const b = fitBlowToGround(makeBlow(shape, ai.feet, Math.atan2(dx, dz), now, sig ? sig.color : guard === 'iron' ? IRON_COLOR : BLOW_COLOR, guard, windup), ai.collider);
  kitStampBlow(bossifyBlow(b, ent.mobileType), ent);
  if (profile) applyEnemyMove(b, ent.mobileType);
  b.chain = chain; b.trackedAt = now;
  b.n = ai._blowN = ((ai._blowN ?? 0) + 1) & 255;
  b.key = targetKey(ai);
  if (b.key !== LOCAL && !ai.target?.isPeer) b.sand = true;
  if (shape === 'leap') { b.ahead = Math.min(profile?.range ?? BLOW.leap.range, Math.hypot(dx, dz)); b.jumpAt = b.land - (profile?.arc ?? BLOW.leap.arc); fitBlowToGround(b, ai.collider); }
  if (shape === 'aimed' || isRangedMove(shape)) b.ahead = Math.hypot(dx, dz);
  if (shape === 'pyre') b.ahead = Math.min(BLOW.pyre.range, Math.hypot(dx, dz));
  if (sig) {
    b.sig = true; b.mult = sig.mult; b.windPitch = sig.windPitch;
    const [lo, hi] = sig.cooldown;
    s.sigReady = now + lo + (hi - lo) * Math.random();
    ai._sigCall = now;
  }
  const n = (s.windups ?? 0) + 1;
  s.windups = n;
  if (chain === 0 && !sig && !profile && shape !== 'aimed' && shape !== 'pyre' && !GAP_CLOSERS.includes(shape) && (feints(blowFamily(ent.mobileType), ent, n - (s.lastFeint ?? -Infinity)) || feintsAlways(ent, n - (s.lastFeint ?? -Infinity), TELL.FEINT_GAP)) && Math.random() < feintChance(ent)) {
    b.feint = true; b.cutAt = b.start + TELL.FEINT_AT * (b.land - b.start); s.lastFeint = n;
  }
  s.blow = b; s.stalkFrom = null;
  setLiveBlow(ai, b);
  s.state = 'windup';
  const swings = shape !== 'aimed' && shape !== 'pyre';
  ai._blowHold = swings; ai._blowWind = swings;
}
export function beginRoar(ai, ent, seconds, now = clock()) {
  const s = ai?._tac;
  if (!s || s.puppet || !ent || !tacticsSwitchOn()) return false;
  if (s.blow) { setLiveBlow(ai, null); s.blow = null; }
  s.dash = null;
  const b = fitBlowToGround(makeBlow('ring', ai.feet, ai.yaw, now, IRON_COLOR, 'iron', seconds), ai.collider);
  b.chain = 0; b.trackedAt = now; b.roar = true;
  b.n = ai._blowN = ((ai._blowN ?? 0) + 1) & 255;
  b.key = targetKey(ai);
  s.blow = b;
  setLiveBlow(ai, b);
  s.state = 'windup';
  ai._blowHold = true; ai._blowWind = true;
  return true;
}
// E2 (FOES-04): a spell's wind-up, begun by the caster (ai/castTell.js), which holds its spell until `castAt` is set.
export function beginCastTell(ai, kind, dx, dz, windup, now = clock()) {
  const s = ai?._tac;
  if (!s || s.puppet || !isCastMove(kind) || !tacticsOnFor(ai) || !['wait', 'engage', 'recover'].includes(s.state)) return null;
  const b = makeBlow(kind, ai.feet, Math.atan2(dx, dz), now, BLOW_COLOR, 'poise', windup);
  b.chain = 0; b.trackedAt = now; b.ahead = Math.hypot(dx, dz);
  b.n = ai._blowN = ((ai._blowN ?? 0) + 1) & 255;
  b.key = targetKey(ai);
  if (b.key !== LOCAL && !ai.target?.isPeer) b.sand = true;
  fitBlowToGround(b, ai.collider);
  s.blow = b; s.state = 'windup';
  setLiveBlow(ai, b);
  ai._blowHold = false; ai._blowWind = false;
  return b;
}
function castTurn(ai, s, b, tf, now, cooled) {
  if (tf) {
    const y = Math.atan2(tf[0] - b.origin[0], tf[2] - b.origin[2]);
    b.ahead = Math.hypot(tf[0] - b.origin[0], tf[2] - b.origin[2]);
    if (Math.abs(y - b.yaw) > 0.02) { b.yaw = ai.yaw = y; fitBlowToGround(b, ai.collider); }
  }
  ai._tacStrike = false; ai._tacShoot = false; ai.moving = false;
  if (now < b.land) return true;
  ai._blowLandedAt = now; s.landed = { blow: b, at: now };
  b.castAt = now;
  s.blowReady = cooled; s.state = 'engage'; s.blow = null;
  return false;
}
function windupTurn(ai, s, now, skipped) {
  const cooled = now + blowCooldown(ai.vitals?.());
  if (skipped || ai.canAct === false || ai.hurtKnock || ai.knockbackSpeed > 0) {
    setLiveBlow(ai, null); s.blow = null; s.state = 'engage'; s.blowReady = cooled;
    clearBlowState(ai);
    dropSwing(ai);
    return false;
  }
  const key = targetKey(ai);
  const b0 = s.blow;
  // A wind-up is judged only at the target it was aimed at; an enemy that turned on another breaks it.
  if (b0.key !== undefined && key !== b0.key) { breakWindup(ai); return false; }
  const atMe = !!_me && key === LOCAL;
  const tf = targetFeet(ai, key);
  if (b0.feint && now >= b0.cutAt) {
    b0.cut = now;
    s.blow = null; s.state = 'engage'; s.blowReady = cooled;
    clearBlowState(ai);
    ai._blowSwing = true; ai._blowAt = now; ai._blowHold = false;
    ai._tacStrike = true;
    return false;
  }
  if (tf && !b0.dim?.fixed && TELL.TRACKERS.includes(b0.kind) && now < b0.start + trackShare(ai.vitals?.()) * (b0.land - b0.start)) {
    const y = trackYaw(b0.yaw, Math.atan2(tf[0] - b0.origin[0], tf[2] - b0.origin[2]), now - (b0.trackedAt ?? b0.start));
    b0.trackedAt = now;
    if (y !== b0.yaw) { b0.yaw = y; ai.yaw = y; fitBlowToGround(b0, ai.collider); }
  }
  if (tf && s.blow.lateIn == null && now >= s.blow.land - TELL.TELL_LATE && now < s.blow.land) s.blow.lateIn = inBlow(s.blow, tf[0], tf[2]);
  if (isCastMove(b0.kind)) return castTurn(ai, s, b0, tf, now, cooled);
  if (b0.kind === 'leap' && now >= b0.jumpAt && now < b0.land) return leapStep(ai, b0);
  if (now >= s.blow.land && b0.kind === 'aimed') {
    ai._blowLandedAt = now; s.landed = { blow: b0, at: now };
    if (atMe) ai._blowShot = { yaw: b0.yaw, at: now, fired: false };
    s.blowReady = cooled; s.state = 'wait'; s.blow = null;
    return false;
  }
  if (now >= s.blow.land && b0.kind === 'pyre') {
    ai._blowLandedAt = now; s.landed = { blow: b0, at: now };
    const hit = !!tf && inBlow(b0, tf[0], tf[2]);
    s.blow = null; s.blowReady = cooled;
    if (atMe && hit) ai._blowPyre = { at: now, mult: b0.mult };
    if (tf && !hit) { beginOverreach(ai, s, b0, now, b0.lateIn === true, atMe); return true; }
    s.state = 'wait';
    return false;
  }
  if (now >= s.blow.land) {
    if (b0.kind === 'leap') { ai._tacDir = null; ai.moving = false; }
    if (tf && s.blow.kind === 'charge') { beginDash(ai, s, s.blow, now, cooled); return true; }
    ai._blowLandedAt = now;
    const landingX = b0.origin[0] + Math.sin(b0.yaw) * b0.ahead;
    const landingZ = b0.origin[2] + Math.cos(b0.yaw) * b0.ahead;
    const arrived = b0.kind !== 'leap' || (
      Math.hypot(ai.feet[0] - landingX, ai.feet[2] - landingZ) <= (b0.dim?.r ?? BLOW.leap.r)
      && (!b0.dim?.dive || Math.abs(ai.feet[1] - (tf?.[1] ?? Infinity)) <= 1.5)
    );
    if (tf) return resolveLanding(ai, s, s.blow, arrived && inBlow(s.blow, tf[0], tf[2]), now, cooled, atMe, judgedHere(ai, key));
    clearBlowState(ai); dropSwing(ai);
    s.blowReady = cooled; s.state = 'engage'; s.blow = null;
    ai._tacStrike = true;
    return false;
  }
  ai._tacStrike = false; ai._tacShoot = false; ai.moving = false;
  return true;
}

function resolveLanding(ai, s, b, verdict, now, cooled, atMe = true, judged = atMe) {
  ai._blowLandedAt = now;
  s.landed = { blow: b, at: now };
  ai._blowVerdict = judged ? verdict : null;
  ai._blowMult = judged ? b.mult : undefined; ai._blowAt = now; ai._blowSwing = true;
  ai._blowFor = judged ? (b.key ?? targetKey(ai)) : undefined;
  ai._blowFx = atMe && verdict ? { kind: b.kind, iron: b.guard === 'iron', at: now } : null;
  ai._blowHold = false;
  s.blowReady = cooled; s.blow = null;
  const ent = ai.vitals?.();
  const follow = b.dim?.follow;
  const shapes = ent ? blowShapesOf(ent.mobileType, ent).filter((k) => !GAP_CLOSERS.includes(k)) : [];
  const kit = kitLanded(s, ent, now);
  if (follow || kit || (!b.dim?.recovery && !GAP_CLOSERS.includes(b.kind) && (b.chain ?? 0) < chainMax(ent) && chains(blowFamily(ent?.mobileType), ent, shapes) && Math.random() < TELL.CHAIN_CHANCE)) {
    const next = follow ?? (kit ? kit.move : chainShape(b.kind, shapes));
    if (next) {
      s.state = 'chain'; s.chainAt = now + Math.max(TELL.CHAIN_GAP, kit?.gap ?? 0); s.chainShape = next; s.chainN = (b.chain ?? 0) + 1; s.chainKey = b.key ?? targetKey(ai);
      b.chainUntil = s.chainAt + 0.2;
      ai._tacStrike = false; ai._tacShoot = false; ai.moving = false;
      return true;
    }
  }
  if (!verdict && !isRangedMove(b.kind)) { const tfo = targetFeet(ai, b.key !== undefined ? b.key : targetKey(ai)); beginOverreach(ai, s, b, now, b.lateIn === true && !(tfo && inBlow(b, tfo[0], tfo[2])), atMe); return true; }
  if (b.dim?.recovery) {
    s.state = 'recover'; s.until = now + b.dim.recovery;
    handOn(ai, s, now);
    ai._tacStrike = false; ai._tacShoot = false; ai.moving = false;
    return true;
  }
  if (afterBlow(s, ent, now, TACT)) { handOn(ai, s, now); ai._tacStrike = false; ai._tacShoot = false; ai.moving = false; return true; }
  s.state = 'engage';
  ai._tacStrike = true;
  return false;
}

export function blowPool(ai, ent, dist, near, dx, dz) {
  const all = throwsBlows(ent) ? blowShapesOf(ent.mobileType, ent) : [];
  const shapes = all.filter(kind => !enemyMoveProfile(ent.mobileType, kind));
  return near ? shapes.filter((k) => !GAP_CLOSERS.includes(k)) : shapes.filter((k) => gapCloses(ai, k, dist, dx, dz, ent));
}
export function aimsShots(ai, ent) {
  return !!ent && wholeSet(ent) && !!ai?.hasBowAttack && isClassEnemyId(ent.mobileType);
}
registerBlowTakenMod('tell-aimed', (attacker, target, weapon, info) => (info?.aimed ? BLOW.aimed.mult : 1));
export const GAP_CLOSERS = Object.freeze(['charge', 'leap']);
export function signatureReaches(ai, ent, kind, dist, near, dx, dz) {
  if (GAP_CLOSERS.includes(kind)) return !near && gapCloses(ai, kind, dist, dx, dz, ent);
  if (kind === 'pyre') return dist <= BLOW.pyre.range && !!ai.inSight && targetKey(ai) === LOCAL;
  return near;
}
export function gapCloses(ai, kind, dist, dx, dz, ent = null) {
  if (kind !== 'charge' && kind !== 'leap') return kitReaches(ai, kind, dist, dx, dz);   // a kit file's ranged move
  const profile = enemyMoveProfile(ent?.mobileType, kind);
  const P = { ...BLOW[kind], ...profile };
  if (!(dist >= P.from && dist <= (kind === 'charge' ? P.to : P.range))) return false;
  if (kind === 'leap' && ENEMY_BASICS[ent?.mobileType]?.behaviour === 'Flying' && !profile?.dive) return false;
  const l = Math.hypot(dx, dz) || 1, dir = [dx / l, 0, dz / l];
  const from = [ai.feet[0], ai.feet[1] + 0.9, ai.feet[2]], len = kind === 'charge' ? Math.min(P.len, dist + 1) : dist;
  const wall = ai.collider?.raycast?.(from, dir, len);
  if (Number.isFinite(wall) && wall < len) return false;
  if (coverDistance(ai.collider, from, dir, len) < len) return false;
  if (kind === 'leap' && ai.collider) {
    const o = [ai.feet[0] + dx, ai.feet[1] + 2.5, ai.feet[2] + dz];
    const g = ai.collider.surfaceHit ? ai.collider.surfaceHit(o, DOWN, 5)?.dist : ai.collider.raycast?.(o, DOWN, 5);
    if (!Number.isFinite(g)) return false;
  }
  return true;
}
const DOWN = Object.freeze([0, -1, 0]);
const CHAIN_SPEND_MAX = 0.6;
function leapStep(ai, b) {
  const tx = b.origin[0] + Math.sin(b.yaw) * b.ahead, tz = b.origin[2] + Math.cos(b.yaw) * b.ahead;
  const dx = tx - ai.feet[0], dz = tz - ai.feet[2], d = Math.hypot(dx, dz), left = Math.max(1 / 16, b.land - clock());
  if (!b.jumping) { b.jumping = true; if (!b.dim?.dive) ai.velY = (GRAVITY * (b.dim?.arc ?? BLOW.leap.arc)) / 2; }
  if (b.dim?.dive) {
    const ground = ai.collider?.surfaceHit?.([tx, b.origin[1] + 2.5, tz], DOWN, 5)?.dist
      ?? ai.collider?.raycast?.([tx, b.origin[1] + 2.5, tz], DOWN, 5);
    const y = Number.isFinite(ground) ? b.origin[1] + 2.5 - ground + 0.45 : b.origin[1] + 0.45;
    ai.destination = [tx, y, tz];
    ai._tacDir = [Math.sin(b.yaw), Math.cos(b.yaw)];
    ai._tacSpeed = Math.min(Math.hypot(d, y - ai.feet[1]) / left, 24) / Math.max(0.1, ai.speed ?? 1);
    ai.moving = true; ai._tacStrike = false; ai._tacShoot = false;
    return true;
  }
  if (d < 0.05) { ai._tacDir = null; ai.moving = false; return true; }
  ai._tacDir = [dx / d, dz / d];
  ai._tacSpeed = Math.min(d / left, 40) / Math.max(0.1, ai.speed ?? 1);
  ai.moving = true; ai._tacStrike = false; ai._tacShoot = false;
  return true;
}
function beginDash(ai, s, b, now, cooled) {
  s.state = 'dash';
  s.landed = { blow: b, at: now };
  s.dash = { blow: b, until: now + BLOW.charge.cross, head: [ai.feet[0], ai.feet[2]], cooled };
  b.dashUntil = s.dash.until + 0.1;
  return dashStep(ai, b);
}
function dashStep(ai, b) {
  ai._tacDir = [Math.sin(b.yaw), Math.cos(b.yaw)];
  ai._tacSpeed = (BLOW.charge.len / BLOW.charge.cross) / Math.max(0.1, ai.speed ?? 1);
  ai.moving = true; ai._tacStrike = false; ai._tacShoot = false;
  return true;
}
function dashTurn(ai, s, now, skipped = false) {
  const d = s.dash, b = d?.blow;
  if (!b) { s.state = 'engage'; return false; }
  if (skipped || ai.canAct === false || ai.hurtKnock || ai.knockbackSpeed > 0 || (b.key !== undefined && targetKey(ai) !== b.key)) { breakWindup(ai); return false; }
  const h = [ai.feet[0], ai.feet[2]];
  const key = targetKey(ai), tf = targetFeet(ai, key);
  const hit = !!tf && segDist(tf[0], tf[2], d.head[0], d.head[1], h[0], h[1]) <= BLOW.charge.halfW;
  d.head = h;
  if (hit || now >= d.until || ai._tacBlocked) {
    ai._tacBlocked = false; ai._tacDir = null; ai.moving = false; s.dash = null;
    if (!tf) { clearBlowState(ai); dropSwing(ai); s.blowReady = d.cooled; s.state = 'engage'; ai._blowLandedAt = now; return false; }
    return resolveLanding(ai, s, b, hit, now, d.cooled, !!_me && key === LOCAL, judgedHere(ai, key));
  }
  return dashStep(ai, b);
}
function segDist(px, pz, ax, az, bx, bz) {
  const vx = bx - ax, vz = bz - az, l2 = vx * vx + vz * vz;
  const t = l2 > 0 ? Math.max(0, Math.min(1, ((px - ax) * vx + (pz - az) * vz) / l2)) : 0;
  return Math.hypot(px - (ax + vx * t), pz - (az + vz * t));
}

function holdRing(ai, s, ux, uz, dist, ring, now, face, group) {
  if (dist < ring - TACT.RING_SLACK && now < (s.backUntil ?? 0)) {
    if (s.state === 'backoff') return walkAway(ai, -ux, -uz, TACT.STEP_SPEED);
    face(); ai._tacDir = [-ux, -uz]; ai._tacSpeed = TACT.STEP_SPEED; ai.moving = true; return true;
  }
  face();
  if (dist > ring + TACT.RING_SLACK) return false;
  if (dist < ring - TACT.RING_SLACK && (!group || s.state !== 'wait')) { ai.moving = false; return true; }
  s.slot += TACT.SLOT_TURN * 0.0625;
  const here = Math.atan2(-ux, -uz);
  let d = s.slot - here;
  d = Math.atan2(Math.sin(d), Math.cos(d));
  if (Math.abs(d) < 0.2) { ai.moving = false; return true; }
  const side = d > 0 ? 1 : -1;
  ai._tacDir = [side * -uz, side * ux];
  ai._tacSpeed = TACT.CIRCLE_SPEED;
  ai.moving = true;
  return true;
}

function backTurnedOn(ai) {
  const vx = ai.feet[0] - _me.feet[0], vz = ai.feet[2] - _me.feet[2];
  const l = Math.hypot(vx, vz) || 1;
  const dot = (vx / l) * _me.fx + (vz / l) * _me.fz;
  return dot < Math.cos(TACT.BACK_TURNED_DEG * Math.PI / 180);
}

function turnToward(yaw, dx, dz) {
  const want = Math.atan2(dx, dz);
  let d = want - yaw;
  d = Math.atan2(Math.sin(d), Math.cos(d));
  const step = 0.35;
  return yaw + Math.max(-step, Math.min(step, d));
}
