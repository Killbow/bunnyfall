// @ts-check
import { applyEnemyMove, enemyMoveProfile } from './enemyMoves.js';
import { BLOW, TELL_IRON_EXTRA } from './blowShapes.js';
import { MOVE_WIRE, classicOf, isCastMove } from '../bestiary/moves.js';
import { kitBlowPattern } from '../bestiary/kitWire.js';
import { bossifyBlow } from './blowShapes.js';
import { makeBlow, setLiveBlow, shatterBlow, liveBlows, inBlow, fitBlowToGround, BLOW_COLOR, IRON_COLOR, BLOW_VERDICT_LIFE } from './foeBlows.js';
import { TELL, blowK, behind } from './tells.js';
import { tacticsNow, tacticsRate } from './tacticsClock.js';
import { LOCAL_TARGET, PUPPET_HELD_UNTIL, releaseTactics } from './tactics.js';

// `wk` carries the shape index in its low three bits plus flag bits, and `wl` is wall milliseconds left to the
// landing, not a time: the owner turns its foe seconds into wall time at its own foe-clock rate and the peer back at
// its own (ai/tacticsClock.js tacticsRate), so below 20 frames a second the drawing still ends when the blow lands. A kit move (bestiary/moves.js MOVE_WIRE) also sends `wm`, its index there, with `wk` naming the classic
// shape it stands for, so an older peer draws that; a blow that fires a bullet pattern sends its seed as `wz`.
export const WIRE_KINDS = Object.freeze(['lunge', 'sweep', 'slam', 'ring', 'charge', 'leap', 'aimed']);
export const WIRE_IRON = 8;
export const WIRE_FEINT = 16;
export const WIRE_LANDED = 32;
export const WIRE_SIG = 64;
export const WIRE_LANDED_S = 0.5;
export const WIRE_LAND_MS = 3000;

export { PUPPET_HELD_UNTIL };

const q2 = (v) => Math.round(v * 100) / 100;
const q3 = (v) => Math.round(v * 1000) / 1000;

export function blowWire(ai, now = tacticsNow(), toWire = (p) => p, rate = tacticsRate()) {
  const s = ai?._tac;
  /** @type {{ wk?: number, wy?: number, wl?: number, wo?: number[], wn?: number, wp?: number, ws?: number, wm?: number, wz?: number }} */
  const out = {};
  if (!s || s.puppet) return out;
  const live = s.state === 'windup' && s.blow && s.blow.cut == null && now < s.blow.land ? s.blow : null;
  const landed = !live && s.landed && now - s.landed.at <= WIRE_LANDED_S && s.landed.blow?.cut == null ? s.landed.blow : null;
  const b = live ?? landed;
  const k = b ? WIRE_KINDS.indexOf(classicOf(b.kind)) : -1;
  if (b && k >= 0) {
    const w = toWire(b.origin);
    if (w && w.length === 3 && w.every(Number.isFinite)) {
      out.wk = k | (b.guard === 'iron' ? WIRE_IRON : 0) | (b.feint ? WIRE_FEINT : 0) | (landed ? WIRE_LANDED : 0) | (b.sig ? WIRE_SIG : 0);
      out.wy = q3(b.yaw);
      out.wl = landed ? 0 : Math.max(0, Math.min(WIRE_LAND_MS, Math.round(((b.land - now) / rate) * 1000)));
      out.wo = [q2(w[0]), q2(w[1]), q2(w[2])];
      out.wn = (b.n ?? 0) & 255;
      if (Number.isFinite(b.ahead)) out.wp = q2(b.ahead);
      const m = MOVE_WIRE.indexOf(b.kind);
      if (m >= 0) out.wm = m;
      if (Number.isInteger(b.seed)) out.wz = b.seed >>> 0;
    }
  }
  // A hold (kitCore holdFoe, a parry) is a stagger to the peers too.
  if ((s.state === 'staggered' && now < (s.until ?? 0)) || now < (ai.staggerUntil ?? -Infinity)) out.ws = 1;
  else if (s.state === 'overreach' && now < (s.until ?? 0)) out.ws = 2;
  return out;
}
export const blowWireKey = (r) => `${r.wk ?? ''}/${r.wn ?? ''}/${r.wy ?? ''}/${r.wo ? r.wo.join(':') : ''}/${r.wp ?? ''}/${r.ws ?? 0}/${r.wm ?? ''}/${r.wz ?? ''}`;

export function applyBlowRecord(ai, r, { origin = null, me = false, entity = null, collider = null, now = tacticsNow(), sig = null, rate = tacticsRate() } = {}) {
  if (!ai || !r) return null;
  if (ai._tac && !ai._tac.puppet) releaseTactics(ai);
  const s = ai._tac?.puppet ? ai._tac : (ai._tac = { puppet: true, state: 'engage', blow: null, key: null, seen: now, cancel: false, landed: null, wn: null, feet: null });
  s.seen = now;
  const kind = Number.isInteger(r.wk) ? (Number.isInteger(r.wm) && MOVE_WIRE[r.wm]) || WIRE_KINDS[r.wk & 7] : null;
  const live = s.state === 'windup' ? s.blow : null;
  if (kind && origin && Number.isFinite(r.wy) && Number.isFinite(r.wl)) {
    const landedThere = (r.wk & WIRE_LANDED) !== 0, n = Number.isInteger(r.wn) ? r.wn : null;
    if (live && live.n === n) {
      if (landedThere) landPuppetBlow(ai, s, live, now);
      else if (live.yaw !== r.wy) { live.yaw = r.wy; fitBlowToGround(live, collider); }
    } else {
      if (live) landPuppetBlow(ai, s, live, now);
      if (!landedThere && n !== s.wn) {
        const iron = (r.wk & WIRE_IRON) !== 0, feint = (r.wk & WIRE_FEINT) !== 0, signature = (r.wk & WIRE_SIG) !== 0 && !!sig;
        const left = Math.max(0.001, (r.wl / 1000) * rate);
        const profile = (r.wk & WIRE_SIG) === 0 ? enemyMoveProfile(entity?.mobileType, kind) : null;
        const total = Math.max((profile?.windup ?? BLOW[kind].windup) + (iron ? TELL_IRON_EXTRA : 0), left);
        const b = makeBlow(kind, origin, r.wy, now + left - total, signature ? sig.COLOR : iron ? IRON_COLOR : BLOW_COLOR, iron ? 'iron' : 'poise', total);
        b.n = n;
        if (Number.isFinite(r.wp)) b.ahead = r.wp;   // before bossifyBlow: a lane boss's lane is as long as its `ahead`
        bossifyBlow(b, entity?.mobileType ?? -1, true);
        if (profile) applyEnemyMove(b, entity?.mobileType);
        if (signature) { b.sig = true; b.mult = sig.MULT; b.windPitch = sig.WIND_PITCH; }
        if (feint) b.feint = true;
        if (Number.isFinite(r.wp)) b.ahead = r.wp;
        // `wl` at the wire's cap says only "at least that long" (a very slow owner): hold at the end for the owner's
        // landing, and land on this clock only after as long again.
        if (r.wl >= WIRE_LAND_MS) b.heldUntil = b.land + left;
        kitBlowPattern(b, entity, r.wz);
        fitBlowToGround(b, collider);
        setLiveBlow(ai, b);
        s.blow = b; s.state = 'windup'; s.cancel = false; s.wn = n;
        s.key = me ? LOCAL_TARGET : null;
        ai._blowLandedAt = null; ai._perfectAt = null;
      }
    }
  } else if (live && now < live.land - 0.05) {
    if (r.ws === 2) landPuppetBlow(ai, s, live, now);
    else {
      if (live.feint) live.cut = now;
      else { if (r.ws === 1) shatterBlow(ai, now); else setLiveBlow(ai, null); s.cancel = true; }
      s.blow = null; s.state = 'engage'; s.key = null;
    }
  }
  if (r.ws === 1) { if (s.state !== 'windup') s.state = 'staggered'; if (entity) { entity.staggerUntil = PUPPET_HELD_UNTIL; entity.overreachUntil = 0; } }
  else if (r.ws === 2) { if (s.state !== 'windup') s.state = 'overreach'; if (entity) { entity.overreachUntil = PUPPET_HELD_UNTIL; entity.staggerUntil = 0; } }
  else {
    if (s.state === 'staggered' || s.state === 'overreach') s.state = 'engage';
    if (entity) { if (entity.staggerUntil === PUPPET_HELD_UNTIL) entity.staggerUntil = 0; if (entity.overreachUntil === PUPPET_HELD_UNTIL) entity.overreachUntil = 0; }
  }
  return s;
}

// A wind-up by a puppet at me is judged on my own feet at the landing (a kit move that strikes every target judges a
// bystander's in bestiary/kitShots.js, from `landed.blow`).
function landPuppetBlow(ai, s, b, now, feet = s.feet) {
  ai._blowLandedAt = now;
  const mine = s.key === LOCAL_TARGET && !!feet && b.kind !== 'aimed' && !isCastMove(b.kind);
  if (mine) {
    const v = inBlow(b, feet[0], feet[2]);
    ai._blowVerdict = v; ai._blowMult = b.mult; ai._blowAt = now; ai._blowSwing = true;
    ai._blowFx = v ? { kind: b.kind, iron: b.guard === 'iron', at: now } : null;
    if (!v && b.lateIn === true) ai._perfectAt = now;
  }
  if (b.land > now || b.heldUntil != null) b.land = now;   // a held wind-up lands, and flashes, now
  b.heldUntil = null;
  s.landed = { kind: b.kind, at: now, mine, used: false, blow: b };
  s.blow = null; s.state = 'engage';
}

export function puppetBlowTurn(ai, feet = null, now = tacticsNow()) {
  const s = ai?._tac;
  if (!s?.puppet) return { hold: false, staggered: false };
  s.seen = now;
  if (feet) s.feet = feet;
  /** @type {boolean | 'cancel' | 'spent'} */
  let hold = false;
  const b = s.state === 'windup' ? s.blow : null;
  if (b) {
    if (now < b.land || now < (b.heldUntil ?? -Infinity)) {
      hold = b.kind !== 'aimed' && !isCastMove(b.kind);
      if (s.key === LOCAL_TARGET && feet && b.kind !== 'aimed' && b.lateIn == null && now >= b.land - TELL.TELL_LATE) b.lateIn = inBlow(b, feet[0], feet[2]);
    } else landPuppetBlow(ai, s, b, now, feet);
  } else if (s.cancel) { s.cancel = false; hold = 'cancel'; }
  else if (s.state === 'overreach') hold = 'spent';
  ai._blowHold = hold === 'cancel' ? false : hold;
  return { hold, staggered: s.state === 'staggered' };
}

export function puppetGapLanded(ai, now = tacticsNow()) {
  const l = ai?._tac?.puppet ? ai._tac.landed : null;
  if (!l || !l.mine || l.used || (l.kind !== 'charge' && l.kind !== 'leap') || now - l.at > BLOW_VERDICT_LIFE) return false;
  l.used = true;
  return true;
}

export function blowClassOf(ai, { kind = 'melee', weapon = null, claws = false, round = false } = {}, from = null, weak = false) {
  const s = ai?._tac, b = s?.state === 'windup' ? s.blow : null;
  if (!b) return weak ? { k: blowK({ kind, weapon, claws, round }), back: false, weak: true } : null;
  return { k: blowK({ kind, weapon, claws, round }), back: behind(b.origin, b.yaw, from), weak: !!weak };
}

export const puppetBlow = (ai) => (ai?._tac?.puppet ? liveBlows().get(ai) ?? null : null);
