// @ts-check
import { tacticsNow } from './tacticsClock.js';
import { TELL, isElite } from './tells.js';
import { kitFileOf } from '../bestiary/registry.js';

export { BLOW, blowShapesOf, blowFamily, extraShapesOf, inBlow, laneOffsets, bossifyBlow, blowDimOf } from './blowShapes.js';
import { BLOW, blowShapesOf, blowFamily, TELL_NEAR_M, TELL_NEAR_FLOOR, TELL_IRON_EXTRA, TELL_FEINT_FADE as FEINT_FADE } from './blowShapes.js';
export const BLOW_TIER_LEVEL = 10;
// E1 (renaissance FOES-02): the level from which an ordinary foe throws blows, by family, so the first hours teach
// reading a foe: beasts and brutes from level 1 (with longer wind-ups below TELL.YOUNG_LEVEL), blades from level 5.
export const BLOW_TIER_BY_FAMILY = Object.freeze({ beast: 1, brute: 1, blade: 5 });
export const BLOW_COOLDOWN_MIN = TELL.COOLDOWN.ordinary[0];
export const BLOW_COOLDOWN_MAX = TELL.COOLDOWN.ordinary[1];
export const BLOW_CHANCE = 1 / 10;
export const BLOW_NEAR = 20;
export const BLOW_FLASH = 0.3;
export const BLOW_VERDICT_LIFE = 1;
export const BLOW_STALE = 0.3;

export function blowTier(entity) {
  if (!entity) return false;
  const tier = /** @type {any} */ (BLOW_TIER_BY_FAMILY)[blowFamily(entity.mobileType) ?? ''] ?? BLOW_TIER_LEVEL;
  return (entity.level ?? 0) >= tier || isElite(entity) || !!entity.champion || !!entity.revenant;
}
export const throwsBlows = (entity) => (blowTier(entity) || !!kitFileOf(entity)) && blowShapesOf(entity.mobileType, entity).length > 0;

export function makeBlow(kind, origin, yaw, now, color = null, guard = 'poise', windup = null) {
  const P = BLOW[kind];
  const iron = guard === 'iron';
  const w = Number.isFinite(windup) && windup > 0 ? windup : P.windup + (iron ? TELL_IRON_EXTRA : 0);
  return { kind, origin: [origin[0], origin[1], origin[2]], yaw, start: now, land: now + w, mult: P.mult, color, guard: iron ? 'iron' : 'poise' };
}

export function fitBlowToGround(b, collider) {
  if (!b || !collider?.raycast) return b;
  const fx = Math.sin(b.yaw), fz = Math.cos(b.yaw), wx = -fz, wz = fx;
  const at = (x, z) => { const o = [x, b.origin[1] + 2.5, z]; const d = collider.surfaceHit ? collider.surfaceHit(o, DOWN, 5)?.dist : collider.raycast(o, DOWN, 5); return Number.isFinite(d) ? b.origin[1] + 2.5 - d : null; };
  const h0 = at(b.origin[0], b.origin[2]);
  if (h0 == null) return b;
  const far = b.ahead > 2 ? b.ahead : 2;
  const hf = at(b.origin[0] + fx * far, b.origin[2] + fz * far), hw = at(b.origin[0] + wx * 2, b.origin[2] + wz * 2);
  const clamp = (v) => Math.max(-1, Math.min(1, v));
  b.origin[1] = h0;
  b.slope = [hw == null ? 0 : clamp((hw - h0) / 2), hf == null ? 0 : clamp((hf - h0) / far)];
  return b;
}
const DOWN = Object.freeze([0, -1, 0]);


export function blowPhase(b, now) {
  if (!b) return null;
  if (b.cut != null) {
    const after = now - b.cut;
    if (after > FEINT_FADE || after < 0) return null;
    return { t: Math.max(0, Math.min(1, (b.cut - b.start) / (b.land - b.start))), flash: 0, cut: 1 - after / FEINT_FADE };
  }
  if (now < b.land) return { t: Math.max(0, (now - b.start) / (b.land - b.start)), flash: 0 };
  // A peer's wind-up held at its end for the owner's landing (ai/puppetBlows.js heldUntil): fully wound, not landed.
  if (now < (b.heldUntil ?? -Infinity)) return { t: 1, flash: 0 };
  const after = now - b.land;
  if (after > BLOW_FLASH) return null;
  return { t: 1, flash: 1 - after / BLOW_FLASH };
}

const _live = new Map();
export function liveBlows() { return _live; }
export function setLiveBlow(ai, b) { if (b) _live.set(ai, b); else _live.delete(ai); }
export const BLOW_SHATTER = 0.25;
const _shards = [];
export function shatterBlow(ai, now) {
  const b = _live.get(ai);
  _live.delete(ai);
  if (b && b.cut == null && now < b.land) _shards.push({ blow: b, at: now });
}
export function windupNear(feet, now, except = null) {
  for (const [ai, b] of _live) {
    if (ai === except || b.cut != null || gone(ai, now)) continue;
    if (now >= b.land && !(b.chainUntil > now) && !(b.dashUntil > now)) continue;
    if (Math.hypot(b.origin[0] - feet[0], b.origin[2] - feet[2]) <= BLOW_NEAR) return true;
  }
  return false;
}
export const SAND_DRAW_RANGE = 100;
export function drawableBlows(now, near = null, range = 40) {
  const out = [];
  for (const [ai, b] of _live) {
    const phase = blowPhase(b, now);
    if (!phase || (now < b.land && gone(ai, now))) { _live.delete(ai); continue; }
    const d = near ? Math.hypot(b.origin[0] - near[0], b.origin[2] - near[2]) : Infinity;
    if (near && d > (b.sand ? Math.max(range, SAND_DRAW_RANGE) : range)) continue;
    out.push({ blow: b, phase, nearFloor: d <= TELL_NEAR_M ? TELL_NEAR_FLOOR : 0 });
  }
  for (let i = _shards.length - 1; i >= 0; i--) {
    const { blow: b, at } = _shards[i];
    const after = now - at;
    if (!(after >= 0 && after <= BLOW_SHATTER)) { _shards.splice(i, 1); continue; }
    const d = near ? Math.hypot(b.origin[0] - near[0], b.origin[2] - near[2]) : Infinity;
    if (near && d > (b.sand ? Math.max(range, SAND_DRAW_RANGE) : range)) continue;
    const t = Math.max(0, Math.min(1, (at - b.start) / (b.land - b.start)));
    out.push({ blow: b, phase: { t, flash: 0, shatter: 1 - after / BLOW_SHATTER }, nearFloor: d <= TELL_NEAR_M ? TELL_NEAR_FLOOR : 0 });
  }
  return out;
}
const gone = (ai, now) => ai?._tac?.seen != null && now - ai._tac.seen > BLOW_STALE;
export function offsetBlows(offset) {
  for (const b of [..._live.values(), ..._shards.map((x) => x.blow)]) { b.origin[0] += offset[0]; b.origin[1] += offset[1]; b.origin[2] += offset[2]; }
}
export function resetBlows() { _live.clear(); _shards.length = 0; }

export function blowConnects(ai, classic, now = tacticsNow()) {
  const v = ai?._blowVerdict;
  if (v == null) return classic;
  const fresh = now == null || ai._blowAt == null || now - ai._blowAt <= BLOW_VERDICT_LIFE;
  // A verdict belongs to the target its mark was aimed at; an enemy whose target changed since the landing swings
  // classically.
  const turned = ai._blowFor !== undefined && !!_blowTargetOf && _blowTargetOf(ai) !== ai._blowFor;
  ai._blowVerdict = null;
  if (!fresh || turned) { ai._blowMult = undefined; return classic; }
  if (!v) { ai._blowMult = undefined; tellDodged(ai); }
  return v;
}
let _blowTargetOf = null;
export function setBlowTargetOf(fn) { _blowTargetOf = typeof fn === 'function' ? fn : null; }
const _dodged = new Map();
export function registerBlowDodgedListener(name, fn) { if (typeof fn === 'function') _dodged.set(name, fn); else _dodged.delete(name); }
function tellDodged(ai) { for (const fn of _dodged.values()) { try { fn(ai); } catch { } } }
export function blowScaled(ai, dmg) {
  const m = ai?._blowMult;
  if (m == null) return dmg;
  ai._blowMult = undefined;
  return dmg > 0 ? Math.max(1, Math.round(dmg * m)) : dmg;
}

// The colours live with the danger palette (render/dangerPalette.js), which maps them to the player's choice.
export { BLOW_COLOR, IRON_COLOR } from '../render/dangerPalette.js';
