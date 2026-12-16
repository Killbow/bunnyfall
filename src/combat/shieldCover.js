// @ts-check
// C2: a party mate's raised shield covers me when the holder stands between the blow and me: within COVER.reachM of
// me, and the angle at the holder between the attacker and me at least COVER.angleDeg. Its keep is the holder's
// shield share (their pose, combat/coopStance.js), as a guard registrant, so it multiplies with my own guards and
// passes the guard floor. Melee blows and arrows only; spells and the ring and slam shapes are not covered. The
// holder pays for each covered blow (`onCovered`, sent to them as a coop `cover` frame; shieldGuard.js guardCovered).
import { COOP } from './balance/coop.js';
import { registerBlowTakenMod } from './blowTaken.js';
import { registerPlayerStruckListener } from './formulas.js';
import { foeOf, localPlayer, kitNow } from './kits/kitCore.js';
import { playerDoor } from '../player/playerDoor.js';
import { tacticsNow } from '../ai/tacticsClock.js';
import { stanceOf } from './coopStance.js';

const C = COOP.COVER;
const COS_MIN = Math.cos(C.angleDeg * Math.PI / 180);
const AREA = new Set(['ring', 'slam']);

/** @type {null | (() => { id: string, feet: number[], gd?: number }[])} */
let holdersOf = null;
/** @type {null | ((id: string, damage: number) => void)} */
let onCovered = null;
/** @type {null | { id: string, at: number }} */
let last = null;

/** The online host's party mates (poses with `gd`), and where a covered blow is reported. */
export function setCoverSource(holders, covered) { holdersOf = typeof holders === 'function' ? holders : null; onCovered = typeof covered === 'function' ? covered : null; last = null; }

/**
 * The holder covering `me` from a blow struck from `from`, with its keep, or null.
 * @param {number[]} from @param {number[]} me @param {{ id: string, feet: number[], gd?: number }[]} holders
 */
export function coverFrom(from, me, holders) {
  let best = null;
  for (const h of holders ?? []) {
    const s = stanceOf(h?.gd);
    if (s.keep == null || !h.feet) continue;   // keep is null unless the guard is up
    const ax = from[0] - h.feet[0], az = from[2] - h.feet[2], mx = me[0] - h.feet[0], mz = me[2] - h.feet[2];
    const la = Math.hypot(ax, az), lm = Math.hypot(mx, mz);
    if (!(lm <= C.reachM) || !(la > 1e-6) || !(lm > 1e-6)) continue;
    if ((ax * mx + az * mz) / (la * lm) > COS_MIN) continue;
    if (!best || s.keep < best.keep) best = { id: h.id, keep: s.keep };
  }
  return best;
}

/** The blow-taken guard: a party mate's shield between this foe blow and the local player. */
export function coverTaken(attacker, target, _weapon, info) {
  if (!holdersOf || !localPlayer(target) || !attacker || attacker.isPlayer || info?.kind === 'spell') return 1;
  const foe = foeOf(attacker), from = foe?.ai?.feet, me = playerDoor()?.feet?.();
  if (!from || !me) return 1;
  const fx = foe.ai._blowFx;
  if (fx && tacticsNow() - fx.at <= 0.5 && AREA.has(fx.kind)) return 1;
  let holders = [];
  try { holders = holdersOf() ?? []; } catch { holders = []; }
  const c = coverFrom(from, me, holders);
  if (!c) return 1;
  last = { id: c.id, at: kitNow() };
  return c.keep;
}

/** The struck listener: the covered blow's damage goes to its holder. */
export function coverStruck(attacker, target, damage, now = kitNow()) {
  const l = last; last = null;
  if (!l || !localPlayer(target) || !(damage > 0) || !(now - l.at <= C.freshS)) return null;
  onCovered?.(l.id, damage);
  return l.id;
}

registerBlowTakenMod('shield-cover', coverTaken, { guard: true });
registerPlayerStruckListener('shield-cover', (attacker, target, damage) => { coverStruck(attacker, target, damage); });
