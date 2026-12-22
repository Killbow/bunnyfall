// @ts-check
import { SIFRIT_ID, SIFRIT_BLOWS, SIFRIT_PURPLE, SIFRIT_BLOW_X } from '../systems/sifrit/sifritLaw.js';
import { MOVES } from '../bestiary/moves.js';
import { kitMovesOf } from '../bestiary/kitTactics.js';
import { isClassEnemy } from '../characters/customEnemies.js';
import { SHADOW_BOSS_ID, shadowLaneBlow } from '../systems/breach/shadowLaw.js';

// The shapes live in the move library (bestiary/moves.js); BLOW is that library, classic shapes and kit moves alike.
export const BLOW = MOVES;

export const TELL_NOW = 0.2;
export const TELL_NEAR_M = 6;
export const TELL_NEAR_FLOOR = 0.6;
export const TELL_IRON_EXTRA = 0.2;
export const TELL_FEINT_FADE = 0.15;

const BEAST = Object.freeze(['lunge']);
const BRUTE = Object.freeze(['slam', 'sweep']);
const BLADE = Object.freeze(['sweep', 'lunge']);
export const BLOW_FAMILY = Object.freeze(new Map([
  [4, BEAST], [5, BEAST], [6, BEAST], [9, BEAST], [14, BEAST], [20, BEAST], [34, BEAST], [40, BEAST], [8, BLADE],
  [16, BRUTE], [24, BRUTE], [27, BRUTE], [31, BRUTE], [36, BRUTE], [37, BRUTE], [22, BRUTE], [41, BRUTE],
  [7, BLADE], [12, BLADE], [15, BLADE], [19, BLADE], [28, BLADE], [30, BLADE], [25, BLADE], [26, BLADE], [29, BLADE], [42, BLADE],
  // E1 (renaissance FOES-01): the classic monsters that had none. Casters fight in melee too; their spells' wind-ups are
  // their own (FOES-04). The Horse (39) is never hostile.
  [0, BEAST], [1, BEAST], [3, BEAST], [11, BEAST], [13, BEAST], [10, BLADE], [18, BLADE], [21, BLADE], [23, BLADE],
  [2, BRUTE], [17, BRUTE], [32, BRUTE], [33, BRUTE], [35, BRUTE], [38, BRUTE],
  // and Daggerfall Enemy Expansion's monsters, 256-290 (mods/enemyExpansion/dexNames.js), by body
  [257, BEAST], [260, BEAST], [262, BEAST], [263, BEAST], [264, BEAST], [267, BEAST], [271, BEAST], [277, BEAST],
  [278, BEAST], [280, BEAST], [281, BEAST], [283, BEAST], [287, BEAST], [288, BEAST],
  [256, BLADE], [258, BLADE], [259, BLADE], [261, BLADE], [266, BLADE], [268, BLADE], [273, BLADE], [274, BLADE],
  [275, BLADE], [285, BLADE],
  [265, BRUTE], [269, BRUTE], [270, BRUTE], [272, BRUTE], [276, BRUTE], [279, BRUTE], [282, BRUTE], [284, BRUTE],
  [286, BRUTE], [289, BRUTE], [290, BRUTE],
]));
// The classic monsters that throw no blows, on purpose: the Horse is never hostile.
export const BLOW_EXEMPT = Object.freeze(new Set([39]));
export const BLOW_CASTERS = Object.freeze(new Set([128, 131, 132]));
const NONE = 65535;
function familyShapes(mobileType) {
  if (BLOW_FAMILY.has(mobileType)) return BLOW_FAMILY.get(mobileType);
  // The 128 bit marks a class, as in classic IsClassEnemyId, unless a custom enemy registered its kind
  // (characters/customEnemies.js, which imports nothing, so this leaf may read it).
  if (isClassEnemy(mobileType) && mobileType !== NONE) return BLOW_CASTERS.has(mobileType) ? [] : BLADE;
  return [];
}
export function blowFamily(mobileType) {
  const s = familyShapes(mobileType);
  return s === BEAST ? 'beast' : s === BRUTE ? 'brute' : s === BLADE ? 'blade' : null;
}
export const isElite = (ent) => ent?.eliteFoe === true || ent?.elite === true;
export const wholeSet = (ent) => isElite(ent) || !!ent?.champion || !!ent?.revenant;
const RING_KINDS = Object.freeze(new Set([16, 36, 37, 31, 270, 272, 282, 284, 286]));
const CHARGERS = Object.freeze(new Set([4, 5, 14, 8, 24, 269, 278]));
const LEAPERS = Object.freeze(new Set([6, 9, 5, 28, 262, 263, 264, 280]));
export function extraShapesOf(mobileType) {
  const out = [];
  if (RING_KINDS.has(mobileType)) out.push('ring');
  if (CHARGERS.has(mobileType)) out.push('charge');
  if (LEAPERS.has(mobileType)) out.push('leap');
  return out;
}
export function blowShapesOf(mobileType, entity = null) {
  const kit = kitMovesOf(mobileType);   // a kit file's moves, from its combos
  if (kit) return kit;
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
  if (mobileType === SHADOW_BOSS_ID) return shadowLaneBlow(b);   // BUNNYFALL: the Long Shadow's lunge runs a shadow's length (`ahead`)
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
  if (b.kind === 'sweep' || b.kind === 'cleave') {
    const P = blowDimOf(b), d = Math.hypot(rx, rz);
    if (d > P.r) return false;
    if (d < 0.5) return true;
    return Math.acos(Math.max(-1, Math.min(1, along / d))) <= P.halfArc;
  }
  if (b.kind === 'slam') { const P = blowDimOf(b); return Math.hypot(along - P.ahead, across) <= P.r; }
  if (b.kind === 'ring') { const P = blowDimOf(b), d = Math.hypot(rx, rz); return d >= P.rIn && d <= P.rOut; }
  if (b.kind === 'leap') return Math.hypot(along - (b.ahead ?? 0), across) <= blowDimOf(b).r;
  if (b.kind === 'aimed') return along >= -0.3 && along <= (b.ahead ?? 0) && Math.abs(across) <= BLOW.aimed.halfW;
  if (b.kind === 'pyre') return Math.hypot(along - (b.ahead ?? 0), across) <= BLOW.pyre.r;
  if (b.kind === 'cast') return along >= -0.3 && along <= (b.ahead ?? 0) && Math.abs(across) <= BLOW.cast.halfW;
  return false;
}
