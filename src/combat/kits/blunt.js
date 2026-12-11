// @ts-check
// BLUNT, THE JUGGERNAUT. Every blunt hit fills a Daze bar on the foe (by weapon weight; double in a wind-up). Full,
// the foe is held for a moment through the stagger timer every enemy motor obeys, and its armor is Shattered: the
// player's blows pierce more of it for a while. A heavy hit on a dazed foe sends an Aftershock through the ground to
// the foes around. Killing a dazed foe is an Earthshaker: a quake that dazes everything near, which can chain.
// While a two-handed blunt swing or ability is under way the player is Unstoppable: blows taken shrink.
import { KITS } from './kitTuning.js';
import { kitNow, bossLike, foesNear, fx, hurt, holdFoe, later, say, throwFoe, groundDir } from './kitCore.js';
import { playerDoor } from '../../player/playerDoor.js';
import { windupHolds } from '../../ai/tactics.js';

const D = KITS.daze, S = KITS.shatter, A = KITS.aftershock;
const MACE = 124, STAFF = 115;
const TWO_HANDED = new Set([115, 125, 126]);

/** @type {WeakMap<object, { fill: number, at: number, dazedUntil: number, immuneUntil: number, crackUntil: number }>} foe entity -> Daze */
const bars = new WeakMap();
/** @type {WeakMap<object, { swingUntil: number, chains: number }>} */
const held = new WeakMap();

function barOf(/** @type {object} */ entity) {
  let b = bars.get(entity);
  if (!b) { b = { fill: 0, at: 0, dazedUntil: 0, immuneUntil: 0, crackUntil: 0 }; bars.set(entity, b); }
  if (b.fill > 0 && kitNow() - b.at > D.fadeS) b.fill = 0;
  return b;
}

/** Whether a foe entity is dazed now. @param {object | null | undefined} entity */
export const dazed = (entity) => !!entity && (bars.get(entity)?.dazedUntil ?? 0) > kitNow();
/** Whether a foe entity's armor is Shattered now. @param {object | null | undefined} entity */
export const shattered = (entity) => !!entity && (bars.get(entity)?.crackUntil ?? 0) > kitNow();
/** The Daze bar of a foe entity, 0..1 (1 while dazed). @param {object | null | undefined} entity */
export function dazeFill(entity) {
  if (!entity || !bars.has(entity)) return 0;
  return dazed(entity) ? 1 : barOf(entity).fill;
}
/** The extra armor pierce a player's blow gets on this target (Shatter). @param {object | null | undefined} target */
export const shatterPierce = (target) => (shattered(target) ? S.pierce : 0);

/**
 * Fill a foe's Daze bar by `amount`; a full bar dazes and Shatters it. Returns whether it was dazed now.
 * @param {any} foe @param {number} amount @param {number} crackS
 */
export function addDaze(foe, amount, crackS = S.seconds) {
  const entity = foe?.entity;
  if (!entity || !(amount > 0)) return false;
  const b = barOf(entity), t = kitNow();
  if (t < b.dazedUntil || t < b.immuneUntil) return false;
  b.fill += amount; b.at = t;
  if (b.fill < 1) return false;
  b.fill = 0;
  b.dazedUntil = t + D.seconds;
  b.immuneUntil = b.dazedUntil + D.immuneS;
  b.crackUntil = Math.max(b.crackUntil, t + crackS);
  holdFoe(foe, D.seconds);
  const at = foe.ai?.feet;
  if (at) fx('daze-stars', [at[0], at[1] + (foe.ai.height ?? 1.6) + .2, at[2]], { material: 'stone' });
  return true;
}

/**
 * A blunt blow landed (plain or ability).
 * @param {{ actor: object, weapon: any, foe: any, damage: number, ability: boolean, before: number, max: number }} h
 */
export function bluntHit(h) {
  const t = h.weapon?.templateIndex, entity = h.foe.entity;
  const wasDazed = dazed(entity);
  const fill = (D.fill[/** @type {keyof typeof D.fill} */ (t)] ?? D.other) * (windupHolds(h.foe.ai) ? D.windup : 1);
  if (addDaze(h.foe, fill, t === MACE ? S.maceSeconds : S.seconds)) say('Dazed · armor shattered');
  // Aftershock: a hit on a foe already dazed cracks the ground around it.
  if (wasDazed && h.damage > 0 && h.foe.ai?.feet) {
    const at = h.foe.ai.feet;
    fx('ground-crack', at, { r: A.radiusM, material: 'stone' });
    for (const f of foesNear(at, A.radiusM, h.foe)) { hurt(f, h.damage * A.share); addDaze(f, A.dazeShare); }
  }
  // Staff: an ability sweep knocks a dazed foe flat.
  if (t === STAFF && h.ability && wasDazed && h.foe.ai?.feet) {
    const from = playerDoor()?.feet?.();
    if (from) { const d = groundDir(from, h.foe.ai.feet); throwFoe(h.foe, [d[0], .35, d[2]], KITS.trick.earth.knock); }
  }
  if (TWO_HANDED.has(t)) swinging(h.actor, .4);
}

/** A two-handed blunt swing or ability is under way for `seconds`. @param {object} actor @param {number} seconds */
export function swinging(actor, seconds) {
  let s = held.get(actor);
  if (!s) { s = { swingUntil: 0, chains: 0 }; held.set(actor, s); }
  s.swingUntil = Math.max(s.swingUntil, kitNow() + seconds);
}
/** Whether a blunt weapon is two-handed (Unstoppable). @param {any} weapon */
export const twoHandedBlunt = (weapon) => TWO_HANDED.has(weapon?.templateIndex);

/** The share of an enemy blow the player keeps while Unstoppable (1 otherwise). @param {object} actor */
export const unstoppableKeep = (actor) => ((held.get(actor)?.swingUntil ?? 0) > kitNow() ? KITS.unstoppable.keep : 1);

/**
 * A dazed foe died to the player: Earthshaker, a quake that dazes every foe near. A foe it fully dazes and the
 * player then kills chains another, up to chainMost in a row.
 * @param {object} actor @param {any} foe
 */
export function bluntKill(actor, foe) {
  const entity = foe?.entity, at = foe?.ai?.feet;
  if (!entity || !at || !dazed(entity) || bossLike(entity)) return;
  let s = held.get(actor);
  if (!s) { s = { swingUntil: 0, chains: 0 }; held.set(actor, s); }
  s.chains = Math.min(KITS.earthshaker.chainMost, s.chains + 1);
  const chains = s.chains;
  later(.15, () => {
    fx('ground-crack', at, { r: KITS.earthshaker.radiusM, material: 'stone' });
    fx('shock', at, { r: KITS.earthshaker.radiusM });
    let n = 0;
    for (const f of foesNear(at, KITS.earthshaker.radiusM)) if (addDaze(f, 1)) n++;
    say(chains > 1 ? `Earthshaker x${chains}` : 'Earthshaker' + (n ? ` · ${n} dazed` : ''));
  });
  later(3, () => { const now = held.get(actor); if (now && now.chains === chains) now.chains = 0; });
}

/** @param {object} actor */
export const bluntView = (actor) => {
  const s = held.get(actor);
  return s && s.chains > 1 ? { key: 'quake', label: 'Earthshaker', n: s.chains, of: KITS.earthshaker.chainMost, shape: 'num' } : null;
};

/** @param {object} actor */
export const clearBlunt = (actor) => held.delete(actor);
