// @ts-check
import { MAGEBREAKER_SENTINEL } from '../characters/magebreakerSentinel.js';
import { SIFRIT_ID, SIFRIT_BLOWS, SIFRIT_PURPLE, SIFRIT_BLOW_X } from '../systems/sifrit/sifritLaw.js';

export const BLOW = Object.freeze({
  lunge: Object.freeze({ windup: 0.7, len: 4.5, halfW: 0.6, mult: 1.5 }),
  sweep: Object.freeze({ windup: 0.8, r: 3.2, halfArc: (65 * Math.PI) / 180, mult: 1.25 }),
  slam: Object.freeze({ windup: 0.9, r: 2.0, ahead: 1.0, mult: 1.75 }),
  ring: Object.freeze({ windup: 1.0, rIn: 1.6, rOut: 4.0, mult: 1.5 }),
  charge: Object.freeze({ windup: 0.9, len: 9.0, halfW: 0.8, mult: 1.5, cross: 0.45, from: 5, to: 12 }),
  leap: Object.freeze({ windup: 1.0, r: 1.8, mult: 1.6, from: 3, range: 9, arc: 0.35 }),
  aimed: Object.freeze({ windup: 0.6, halfW: 0.25, mult: 1.4, speed: 1.3 }),
  pyre: Object.freeze({ windup: 1.2, r: 2.2, mult: 1, range: 12 }),
});

export const TELL_NOW = 0.2;
export const TELL_NEAR_M = 6;
export const TELL_NEAR_FLOOR = 0.6;
export const TELL_IRON_EXTRA = 0.2;
export const TELL_FEINT_FADE = 0.15;

const BEAST = Object.freeze(['lunge']);
const BRUTE = Object.freeze(['slam', 'sweep']);
const BLADE = Object.freeze(['sweep', 'lunge']);
const SENTINEL_BLOWS = Object.freeze(['sweep', 'slam', 'ring', 'charge']);
export const BLOW_FAMILY = Object.freeze(new Map([
  [4, BEAST], [5, BEAST], [6, BEAST], [9, BEAST], [14, BEAST], [20, BEAST], [34, BEAST], [40, BEAST], [8, BLADE],
  [16, BRUTE], [24, BRUTE], [27, BRUTE], [31, BRUTE], [36, BRUTE], [37, BRUTE], [22, BRUTE], [41, BRUTE],
  [7, BLADE], [12, BLADE], [15, BLADE], [19, BLADE], [28, BLADE], [30, BLADE], [25, BLADE], [26, BLADE], [29, BLADE], [42, BLADE],
]));
export const BLOW_CASTERS = Object.freeze(new Set([128, 131, 132]));
const NONE = 65535;
function familyShapes(mobileType) {
  if (BLOW_FAMILY.has(mobileType)) return BLOW_FAMILY.get(mobileType);
  // The 128 bit marks a class, as in classic IsClassEnemyId; it is inline because this leaf does not import
  // characters/enemyBasics.js.
  if ((mobileType & 128) !== 0 && mobileType !== NONE) return BLOW_CASTERS.has(mobileType) ? [] : BLADE;
  return [];
}
export function blowFamily(mobileType) {
  const s = familyShapes(mobileType);
  return s === BEAST ? 'beast' : s === BRUTE ? 'brute' : s === BLADE ? 'blade' : null;
}
export const isElite = (ent) => ent?.eliteFoe === true || ent?.elite === true;
export const wholeSet = (ent) => isElite(ent) || !!ent?.champion || !!ent?.revenant;
const RING_KINDS = Object.freeze(new Set([16, 36, 37, 31]));
const CHARGERS = Object.freeze(new Set([4, 5, 14, 8, 24]));
const LEAPERS = Object.freeze(new Set([6, 9, 5, 28]));
export function extraShapesOf(mobileType) {
  const out = [];
  if (RING_KINDS.has(mobileType)) out.push('ring');
  if (CHARGERS.has(mobileType)) out.push('charge');
  if (LEAPERS.has(mobileType)) out.push('leap');
  return out;
}
export function blowShapesOf(mobileType, entity = null) {
  if (mobileType === MAGEBREAKER_SENTINEL) return SENTINEL_BLOWS;
  const base = familyShapes(mobileType);
  if (!base.length || !wholeSet(entity)) return base;
  const add = extraShapesOf(mobileType).filter((k) => k in BLOW && !base.includes(k));
  return add.length ? [...base, ...add] : base;
}
/**
 * @param {any} b
 * @param {number} mobileType
 * @param {boolean} [keepLand]
 */
export function bossifyBlow(b, mobileType, keepLand = false) {
  if (mobileType !== SIFRIT_ID || !b) return b;
  const B = /** @type {any} */ (SIFRIT_BLOWS)[b.kind];
  if (!B) return b;
  b.dim = B.dim;
  b.mult = BLOW[b.kind].mult * SIFRIT_BLOW_X;
  b.color = SIFRIT_PURPLE;
  b.sifrit = true;   // her effects (systems/sifrit/sifritFx.js) follow the blows tagged so
  if (!keepLand) b.land = Math.max(b.land, b.start + B.windup);
  return b;
}
/** @param {any} b */
export const blowDimOf = (b) => (b?.dim ? { ...BLOW[b.kind], ...b.dim } : BLOW[b?.kind]);

/** The yaw offsets of a blow's lanes: a fan (Sifrit's Death's Lanes) is several thin lines about the aim, any other lunge one. @param {any} b */
export function laneOffsets(b) {
  const fan = b?.dim?.fan;
  if (!fan || !(fan.n > 1)) return [0];
  return Array.from({ length: fan.n }, (_, i) => (i - (fan.n - 1) / 2) * fan.step);
}

export function inBlow(b, px, pz) {
  const fx = Math.sin(b.yaw), fz = Math.cos(b.yaw);
  const rx = px - b.origin[0], rz = pz - b.origin[2];
  const along = rx * fx + rz * fz, across = -rx * fz + rz * fx;
  if (b.kind === 'lunge' || b.kind === 'charge') {
    const P = blowDimOf(b);
    for (const off of laneOffsets(b)) {
      const c = Math.cos(off), s = Math.sin(off), a = along * c + across * s, x = -along * s + across * c;
      if (a >= -0.3 && a <= P.len && Math.abs(x) <= P.halfW) return true;
    }
    return false;
  }
  if (b.kind === 'sweep') {
    const P = blowDimOf(b), d = Math.hypot(rx, rz);
    if (d > P.r) return false;
    if (d < 0.5) return true;
    return Math.acos(Math.max(-1, Math.min(1, along / d))) <= P.halfArc;
  }
  if (b.kind === 'slam') { const P = BLOW.slam; return Math.hypot(along - P.ahead, across) <= P.r; }
  if (b.kind === 'ring') { const P = blowDimOf(b), d = Math.hypot(rx, rz); return d >= P.rIn && d <= P.rOut; }
  if (b.kind === 'leap') return Math.hypot(along - (b.ahead ?? 0), across) <= BLOW.leap.r;
  if (b.kind === 'aimed') return along >= -0.3 && along <= (b.ahead ?? 0) && Math.abs(across) <= BLOW.aimed.halfW;
  if (b.kind === 'pyre') return Math.hypot(along - (b.ahead ?? 0), across) <= BLOW.pyre.r;
  return false;
}
