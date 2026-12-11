// @ts-check
// LONG BLADE, THE SWORD SAINT. Edge pips build from varied swordplay and are spent by the next long blade ability:
// more power, then a Sword Light that hangs along the swing and bursts a moment later on everything it crosses. After
// an ability, Riposte Guard turns the next blow taken (any blow, warned or not) into a parry that staggers the
// attacker. A capstone fired at full Edge is a Thousand-Blade Draw: one Sword Light for every foe it struck.
// Ways in: landed swings that change direction (longsword thrusts count twice), a kill, a hit in a wind-up (bonus),
// katana and dai-katana's first cut on an unhurt foe, three saber hits in a row on one foe. Numbers: kitTuning.js.
import { KITS } from './kitTuning.js';
import { kitNow, foesNear, fx, hurt, holdFoe, later, say, groundDir } from './kitCore.js';
import { windupHolds } from '../../ai/tactics.js';

const E = KITS.edge;
const KATANA = new Set([121, 123]), SABER = 119, LONGSWORD = 120;

/** @type {WeakMap<object, { n: number, at: number, flow: number, lastStrike: string | null, run: { foe: any, n: number } | null, guardUntil: number }>} */
const held = new WeakMap();

function stateOf(/** @type {object} */ actor) {
  let s = held.get(actor);
  if (!s) { s = { n: 0, at: 0, flow: 0, lastStrike: null, run: null, guardUntil: 0 }; held.set(actor, s); }
  if (s.n > 0 && kitNow() - s.at > E.fadeS) { s.n = 0; s.flow = 0; }
  return s;
}

/** Edge pips held. @param {object} actor */
export const edgeHeld = (actor) => (held.has(actor) ? stateOf(actor).n : 0);

function gain(/** @type {ReturnType<typeof stateOf>} */ s, /** @type {number} */ n, /** @type {number[] | null} */ at = null) {
  const was = s.n;
  s.n = Math.min(E.max, s.n + n);
  s.at = kitNow();
  if (s.n === E.max && was < E.max && at) fx('flare', [at[0], at[1] + 1.2, at[2]], { material: 'gold' });
}

/**
 * A long blade blow landed (plain or ability). `strike` is the swing direction (the weapon machine's state).
 * @param {{ actor: object, weapon: any, foe: any, damage: number, ability: boolean, strike: string | null, before: number, max: number }} h
 */
export function longHit(h) {
  const s = stateOf(h.actor), at = h.foe.ai?.feet ?? null;
  s.at = kitNow();
  if (KATANA.has(h.weapon?.templateIndex) && h.before >= h.max) gain(s, 1, at);
  if (windupHolds(h.foe.ai)) gain(s, 1, at);
  if (h.weapon?.templateIndex === SABER) {
    s.run = s.run?.foe === h.foe ? { foe: h.foe, n: s.run.n + 1 } : { foe: h.foe, n: 1 };
    if (s.run.n >= E.saberRun) { s.run = null; gain(s, 1, at); }
  }
  if (h.ability || !h.strike) return;
  const changed = s.lastStrike !== null && h.strike !== s.lastStrike;
  s.lastStrike = h.strike;
  if (!changed) return;
  s.flow += h.weapon?.templateIndex === LONGSWORD && h.strike === 'StrikeUp' ? 2 : 1;
  while (s.flow >= E.flowPerPip) { s.flow -= E.flowPerPip; gain(s, 1, at); }
}

/** A long blade kill gives a pip. @param {object} actor */
export function longKill(actor) { gain(stateOf(actor), 1); }

/**
 * A long blade ability is released: spend every pip. Returns the power multiplier, a note, and what each landing does.
 * @param {{ actor: object, capstone: boolean, endsInS: number, feet: number[] | null, yaw: number }} r
 */
export function longRelease(r) {
  const s = stateOf(r.actor);
  s.guardUntil = kitNow() + r.endsInS + E.riposte.windowS;
  const n = s.n;
  if (!n) return { power: 1, note: null, land: null, undo: null };
  s.n = 0; s.flow = 0;
  const draw = r.capstone && n >= E.max;
  /** @type {Set<any>} */
  const lit = new Set();
  /** @param {any} foe @param {number} damage */
  const land = (foe, damage) => {
    if (!(damage > 0) || !foe?.ai?.feet || !r.feet) return;
    if (lit.size && !draw) return;
    if (lit.has(foe)) return;
    lit.add(foe);
    swordLight(r.feet, foe, damage * E.light.share * n);
  };
  return { power: 1 + n * E.perPip, note: draw ? 'Thousand-Blade Draw' : `Edge ${n}`, land, undo: () => { s.n = Math.max(s.n, n); s.at = kitNow(); } };
}

/**
 * A gold cut line from the player through the foe that bursts after a beat on every foe it crosses.
 * @param {number[]} from @param {any} foe @param {number} damage
 */
function swordLight(from, foe, damage) {
  const at = foe.ai.feet, dir = groundDir(from, at);
  const start = [at[0] - dir[0] * E.light.lengthM * .5, at[1] + 1.1, at[2] - dir[2] * E.light.lengthM * .5];
  fx('edge-line', start, { dir, len: E.light.lengthM, material: 'gold', ground: at[1] });
  later(E.light.delayS, () => {
    const mid = [at[0], at[1], at[2]];
    for (const f of foesNear(mid, E.light.lengthM * .5 + .5)) {
      const p = f.ai.feet, rx = p[0] - start[0], rz = p[2] - start[2];
      const along = rx * dir[0] + rz * dir[2], across = Math.abs(rx * dir[2] - rz * dir[0]);
      if (along < 0 || along > E.light.lengthM || across > E.light.halfWidthM + (f.ai.radius ?? .4)) continue;
      hurt(f, damage);
    }
    fx('seal-burst', mid, { r: 1.6, material: 'gold' });
  });
}

/** Whether Riposte Guard is up for the player. @param {object} actor */
export const riposteUp = (actor) => (held.has(actor) ? kitNow() < stateOf(actor).guardUntil : false);

/**
 * An enemy blow landed while the guard was up: the attacker staggers and the guard is spent for a pip.
 * @param {object} actor @param {any} attackerFoe @param {number[] | null} feet
 */
export function riposte(actor, attackerFoe, feet) {
  const s = stateOf(actor);
  if (!(kitNow() < s.guardUntil)) return false;
  s.guardUntil = 0;
  if (attackerFoe) holdFoe(attackerFoe, E.riposte.staggerS);
  gain(s, 1);
  if (feet) fx('flare', [feet[0], feet[1] + 1.2, feet[2]], { material: 'gold' });
  say('Riposte');
  return true;
}

/** @param {object} actor */
export const longView = (actor) => {
  const n = edgeHeld(actor);
  return n > 0 ? { key: 'edge', label: 'Edge', n, of: E.max, shape: 'blade' } : null;
};

/** @param {object} actor */
export const clearLong = (actor) => held.delete(actor);
