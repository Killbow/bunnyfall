// @ts-check

import { kitFileOf } from '../bestiary/registry.js';
import { profileCadence } from './profileTactics.js';   // E6: an archetype's blow cadence
import { SIFRIT_COOLDOWN_X } from '../systems/sifrit/sifritLaw.js';
import { weaponSkillUsed } from '../characters/weapons.js';
import { SKILLS } from '../characters/skills.js';
import { getItemHands, ITEM_HANDS } from '../characters/equipTable.js';
import { TELL_NOW, TELL_NEAR_M, TELL_NEAR_FLOOR, TELL_IRON_EXTRA, TELL_FEINT_FADE, isElite, wholeSet } from './blowShapes.js';

export const TELL = Object.freeze({
  POISE_W: Object.freeze({ light: 0.2, medium: 0.3, heavy: 0.4, massive: 0.5 }),
  WEIGHT_MEDIUM: 200,
  WEIGHT_HEAVY: 700,
  WEIGHT_MASSIVE: 1500,
  // Base poise for a massive enemy is at least POISE_FLOOR_MASSIVE, whatever its health rolled; special multipliers
  // apply after.
  POISE_FLOOR_MASSIVE: 60,
  // D-18 (FOES-12): against a massive foe a blow's weight multiplier (skill x two-handed) is capped here, so no single
  // front blow breaks its poise floor: the strongest daedric Dai-Katana rolls 62.16, over the floor unstacked, so the
  // cap sits under 1 (tools/tellDuel.mjs --tell MASSIVE). Every other size keeps the full stack.
  K_MASSIVE_CAP: 0.95,
  POISE_ELITE: 1.5,
  POISE_ELITE_DUNGEON: 1.25,
  POISE_CHAMPION: 1.25,
  POISE_STALWART: 1.5,
  POISE_REVENANT_RANK: 0.1,
  K_BLUNT: 1.5,
  K_AXE: 1.25,
  K_LONG_BLADE: 1.0,
  K_SHORT_BLADE: 0.7,
  K_HANDS: 0.6,
  K_CLAWS: 1.0,
  K_TWO_HANDED: 1.15,
  K_ARROW: 0.5,
  K_SPELL: 0.75,
  K_PEER: 1,
  POISE_BACK: 1.5,
  BACK_DEG: 110,
  POISE_WEAK: 2,
  STAGGER_S: Object.freeze({ light: 1.4, medium: 1.2, heavy: 1.0, massive: 0.8 }),
  STAGGER_KNOCK: 1.5,
  STAGGER_TAKEN: 1.25,
  STAGGER_IMMUNE: 3,
  GLINT_PULSE: 0.9,
  GLINT_PULSE_S: 0.15,
  GLINT_STEADY: 0.2,
  TELL_NOW,
  GLINT_REDUCED: 0.45,
  RELEASE_LEAD: 0.25,
  WIND_PITCH: 0.85,
  WIND_CLASS_PITCH: 0.6,
  WIND_CLASS_VOLUME: 0.6,
  RELEASE_PITCH: 0.45,
  NEAR_M: TELL_NEAR_M,
  NEAR_FLOOR: TELL_NEAR_FLOOR,
  IRON_SHAPES: Object.freeze(['slam', 'ring']),
  IRON_ELITE: 1 / 3,
  IRON_EXTRA: TELL_IRON_EXTRA,
  PUNISH_S: Object.freeze({ lunge: 1.0, sweep: 0.8, slam: 1.2, ring: 1.0, charge: 1.4, leap: 1.2, cleave: 1.0 }),
  PUNISH_IRON: 0.3,
  PUNISH_TAKEN: 1.3,
  TELL_LATE: 0.25,
  PERFECT_WINDOW: 1.5,
  PERFECT_PITCH: 1.25,
  WINDUP_VARY: Object.freeze([0.9, 1.25]),
  // E1: below this level a foe's wind-ups are WINDUP_YOUNG longer, while players learn to read them
  YOUNG_LEVEL: 5,
  WINDUP_YOUNG: 1.2,
  WINDUP_ELITE: 0.9,
  WINDUP_RANK: 0.03,
  TELL_MIN_WINDUP: 0.55,
  TRACKERS: Object.freeze(['lunge', 'charge']),
  TRACK_RATE: 120,
  TRACK_SHARE: 0.5,
  FEINT_CHANCE: 1 / 5,
  FEINT_AT: 0.55,
  FEINT_GAP: 3,
  FEINT_FADE: TELL_FEINT_FADE,
  CHAIN_CHANCE: 0.35,
  CHAIN_WINDUP: 0.5,
  CHAIN_FLOOR: 0.45,
  CHAIN_GAP: 0.15,
  CHAIN_NEXT: Object.freeze({ sweep: 'lunge', lunge: 'sweep', slam: 'sweep', ring: 'slam' }),
  COOLDOWN: Object.freeze({ ordinary: Object.freeze([8, 15]), champion: Object.freeze([7, 13]), elite: Object.freeze([6, 11]) }),
  COOLDOWN_RANK: 0.08,
  AIMED_SHARE: 1 / 3,
});

export function weightClass(weight) {
  const w = Number.isFinite(weight) ? weight : 0;
  if (w >= TELL.WEIGHT_MASSIVE) return 'massive';
  if (w >= TELL.WEIGHT_HEAVY) return 'heavy';
  if (w >= TELL.WEIGHT_MEDIUM) return 'medium';
  return 'light';
}

export function kindHealth(entity) {
  const m = Number.isFinite(entity?.healthMult) && entity.healthMult > 0 ? entity.healthMult : 1;
  return Math.max(1, (entity?.maxHealth || 1) / m);
}

export function poiseSpecial(entity) {
  if (!entity) return 1;
  let s = 1;
  if (entity.eliteFoe === true) s *= TELL.POISE_ELITE;
  else if (entity.elite === true) s *= TELL.POISE_ELITE_DUNGEON;
  if (entity.champion) s *= entity.champion === 'stalwart' ? TELL.POISE_STALWART : TELL.POISE_CHAMPION;
  const rank = entity.revenant?.rank | 0;
  if (rank > 0) s *= 1 + TELL.POISE_REVENANT_RANK * rank;
  const edge = entity.revenant?.edge?.poise;
  if (edge > 0) s *= edge;
  return s;
}

export function poiseOf(entity, weight) {
  const c = weightClass(weight);
  const base = kindHealth(entity) * TELL.POISE_W[c];
  return (c === 'massive' ? Math.max(base, TELL.POISE_FLOOR_MASSIVE) : base) * poiseSpecial(entity);
}

export const staggerSeconds = (weight) => TELL.STAGGER_S[weightClass(weight)];

/** D-18: a blow's multiplier against a foe of weight class `target`: capped at K_MASSIVE_CAP for a massive one. */
export const massiveCapped = (k, target) => (target === 'massive' ? Math.min(k, TELL.K_MASSIVE_CAP) : k);

/**
 * A blow's weight multiplier; `target` the struck foe's weight class (weightClass), which caps it for a massive foe.
 * @param {{ kind?: string, weapon?: any, claws?: boolean, round?: boolean, peer?: boolean, target?: string | null }} [o]
 */
export function blowK({ target = null, ...o } = {}) {
  return massiveCapped(blowKOf(o), target);
}

function blowKOf({ kind = 'melee', weapon = null, claws = false, round = false, peer = false } = {}) {
  if (kind === 'spell') return round ? 0 : TELL.K_SPELL;
  if (peer) return TELL.K_PEER;
  if (kind === 'arrow') return TELL.K_ARROW;
  if (kind !== 'melee') return 0;
  if (!weapon) return claws ? TELL.K_CLAWS : TELL.K_HANDS;
  const skill = Number.isInteger(weapon.templateIndex) ? weaponSkillUsed(weapon.templateIndex) : null;
  let k;
  switch (skill) {
    case SKILLS.BluntWeapon: k = TELL.K_BLUNT; break;
    case SKILLS.Axe: k = TELL.K_AXE; break;
    case SKILLS.LongBlade: k = TELL.K_LONG_BLADE; break;
    case SKILLS.ShortBlade: k = TELL.K_SHORT_BLADE; break;
    case SKILLS.Archery: return TELL.K_ARROW;
    default: k = TELL.K_LONG_BLADE;
  }
  let both = false;
  try { both = getItemHands(weapon) === ITEM_HANDS.Both; } catch { both = false; }
  return both ? k * TELL.K_TWO_HANDED : k;
}

export function behind(origin, yaw, from) {
  if (!origin || !from || !Number.isFinite(yaw)) return false;
  const vx = from[0] - origin[0], vz = from[2] - origin[2];
  const l = Math.hypot(vx, vz);
  if (l < 1e-6) return false;
  const dot = (vx / l) * Math.sin(yaw) + (vz / l) * Math.cos(yaw);
  return dot < Math.cos(TELL.BACK_DEG * Math.PI / 180);
}

export function blowWeight(damage, k, { back = false, weak = false } = {}) {
  if (!(damage > 0) || !(k > 0)) return 0;
  return damage * k * (back ? TELL.POISE_BACK : 1) * (weak ? TELL.POISE_WEAK : 1);
}

export function glintStrength(sinceStart, toLand, reduced = false) {
  if (!(sinceStart >= 0) || !(toLand >= 0)) return 0;
  if (reduced) return TELL.GLINT_REDUCED;
  /** @type {number} */
  let k = TELL.GLINT_STEADY;
  if (sinceStart < TELL.GLINT_PULSE_S) k = Math.max(k, TELL.GLINT_PULSE - (TELL.GLINT_PULSE - TELL.GLINT_STEADY) * (sinceStart / TELL.GLINT_PULSE_S));
  if (toLand < TELL.TELL_NOW) k = Math.max(k, TELL.GLINT_STEADY + (1 - TELL.GLINT_STEADY) * (1 - toLand / TELL.TELL_NOW));
  return k;
}

export function blowGuard(kind, weight, ent = null, roll = null) {
  const cls = weightClass(weight);
  if (TELL.IRON_SHAPES.includes(kind) && (cls === 'heavy' || cls === 'massive')) return 'iron';
  const share = Math.max(isElite(ent) ? TELL.IRON_ELITE : 0, ent?.revenant?.edge?.iron > 0 ? ent.revenant.edge.iron : 0, ent?.revenant?.p2?.iron > 0 ? ent.revenant.p2.iron : 0);
  if (share > 0 && (roll ?? Math.random()) < share) return 'iron';
  return 'poise';
}

export function punishSeconds(kind, guard = 'poise', perfect = false) {
  const base = TELL.PUNISH_S[kind] ?? TELL.PUNISH_S.lunge;
  return (base + (guard === 'iron' ? TELL.PUNISH_IRON : 0)) * (perfect ? TELL.PERFECT_WINDOW : 1);
}

export { isElite };
export const revenantRank = (ent) => (Number.isFinite(ent?.revenant?.rank) ? ent.revenant.rank : 0);
export const higherTier = (ent) => isElite(ent) || !!ent?.champion || revenantRank(ent) >= 2;

/**
 * @param {number} base
 * @param {any} [ent]
 * @param {{ guard?: string, roll?: number|null, floor?: number }} [opts]
 */
export function windupSeconds(base, ent = null, { guard = 'poise', roll = Math.random(), floor = TELL.TELL_MIN_WINDUP } = {}) {
  const [lo, hi] = ent?.revenant?.edge?.wind ?? TELL.WINDUP_VARY;
  let w = base * (roll == null ? 1 : lo + (hi - lo) * roll);
  if (isElite(ent)) w *= TELL.WINDUP_ELITE;
  else if (Number.isFinite(ent?.level) && ent.level < TELL.YOUNG_LEVEL) w *= TELL.WINDUP_YOUNG;
  const rank = revenantRank(ent);
  if (rank > 0) w *= 1 - TELL.WINDUP_RANK * rank;
  if (ent?.revenant?.p2?.windup > 0) w *= ent.revenant.p2.windup;
  if (guard === 'iron') w += TELL.IRON_EXTRA;
  return Math.max(floor, w);
}
export function feints(family, ent, sinceFeint = Infinity) {
  return family === 'blade' && higherTier(ent) && sinceFeint >= TELL.FEINT_GAP;
}
export const feintChance = (ent) => ent?.revenant?.edge?.feint ?? TELL.FEINT_CHANCE;
export const trackShare = (ent) => ent?.revenant?.edge?.track ?? TELL.TRACK_SHARE;
export const chainMax = (ent) => (ent?.revenant?.p2?.chainMax > 0 ? ent.revenant.p2.chainMax : 1);
export function chains(family, ent, shapes) {
  if (!Array.isArray(shapes) || shapes.length < 2) return false;
  return (family === 'brute' && higherTier(ent)) || isElite(ent) || revenantRank(ent) >= 3;
}
export function chainShape(prev, shapes) {
  const want = TELL.CHAIN_NEXT[prev];
  if (want && shapes.includes(want)) return want;
  return shapes.find((k) => k !== prev) ?? null;
}
export function trackYaw(yaw, want, dt) {
  let d = want - yaw;
  d = Math.atan2(Math.sin(d), Math.cos(d));
  const max = (TELL.TRACK_RATE * Math.PI / 180) * Math.max(0, dt);
  return yaw + Math.max(-max, Math.min(max, d));
}

export { wholeSet };
export function blowCooldown(ent = null, roll = Math.random()) {
  const kit = kitFileOf(ent)?.fight.cooldown;   // a kit file's own cooldown
  if (kit) return kit[0] + (kit[1] - kit[0]) * roll;
  const C = TELL.COOLDOWN;
  const [lo, hi] = isElite(ent) ? C.elite : ent?.champion ? C.champion : C.ordinary;
  const rank = revenantRank(ent);
  return profileCadence(ent) * (ent?.sifrit ? SIFRIT_COOLDOWN_X : 1) * (lo + (hi - lo) * roll) * (rank > 0 ? 1 - TELL.COOLDOWN_RANK * rank : 1) * (ent?.revenant?.p2?.cooldown > 0 ? ent.revenant.p2.cooldown : 1);
}
