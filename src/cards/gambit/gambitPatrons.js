// @ts-check
import {
  KG_POINT_BUDGET, KG_POTIONS_PER_SIDE, KG_HAZARD_DAMAGE, KG_UNREACHABLE,
  autoFill, newGambit, gambitAct, nextDouble, checkedRand32, cellIndex, pathMap, hazardAt, reachable, foesInRange, targetInRange,
} from '../../net/kingsGambit.js';
import { drawBelow } from '../../net/dice.js';

/** @typedef {import('../../net/kingsGambit.js').GambitState} GambitState */
/** @typedef {import('../../net/kingsGambit.js').GambitBoard} GambitBoard */
/** @typedef {import('../../net/kingsGambit.js').GambitPiece} GambitPiece */

export const GAMBIT_TIERS = Object.freeze([
  Object.freeze({ key: 'amateur', stake: 10, budget: 220, potions: 2, blunder: 0.35 }),
  Object.freeze({ key: 'seasoned', stake: 50, budget: 300, potions: 3, blunder: 0.15 }),
  Object.freeze({ key: 'veteran', stake: 200, budget: 360, potions: 3, blunder: 0.05 }),
  Object.freeze({ key: 'grandmaster', stake: 1000, budget: 450, potions: 4, blunder: 0 }),
]);
export const GAMBIT_TIER_HASH = Object.freeze([73856093, 0x127409F]);
export const GAMBIT_TIER_BANDS = Object.freeze([40, 75, 93]);

/** @param {number} seed */
export function tierFor(seed) {
  const h = (((Math.imul(seed | 0, GAMBIT_TIER_HASH[0]) ^ GAMBIT_TIER_HASH[1]) % 100) + 100) % 100;
  const band = GAMBIT_TIER_BANDS.findIndex((b) => h < b);
  return GAMBIT_TIERS[band < 0 ? GAMBIT_TIERS.length - 1 : band];
}

/**
 * @param {{budget: number}} tier
 * @param {() => number} rand32
 */
export const regularArmy = (tier, rand32) => autoFill([], tier.budget, rand32);

/** @param {{army: number[], tier: {budget: number, potions: number}, rand32: () => number}} p */
export function dealRegular({ army, tier, rand32 }) {
  return newGambit({ armies: [army, regularArmy(tier, rand32)], rand32, potions: [KG_POTIONS_PER_SIDE, tier.potions], budgets: [KG_POINT_BUDGET, tier.budget] });
}

export const GAMBIT_BLUNDER_STRIKE = 0.5;
export const GAMBIT_POTION_LINE = Object.freeze({ king: 0.5, other: 0.3 });
export const GAMBIT_BLOW_WEIGHTS = Object.freeze({ king: 40, kill: 30 });
export const GAMBIT_MOVE_WEIGHTS = Object.freeze({ alarm: 4, flee: 5, stay: -100, reach: 50, king: 20, space: 0.5, spaceMax: 20, close: 3 });
export const GAMBIT_HAZARD_PENALTY = Object.freeze({ warning: 8, active: 40 });
export const GAMBIT_JITTER = 0.1;

// Scores are rounded to float32, as the mod's C# keeps them.
const f32 = Math.fround;
// Draws come from rand32 in the mod's order, so a seeded game replays; Random.value is inclusive.
/** @param {() => number} rand32 */
const value = (rand32) => f32(nextDouble(rand32));
/**
 * @param {number[][]} maps
 * @param {number} c
 * @param {number} r
 */
const nearestPath = (maps, c, r) => maps.reduce((m, d) => Math.min(m, d[cellIndex(c, r)]), KG_UNREACHABLE);
/**
 * @param {GambitBoard} board
 * @param {number} c
 * @param {number} r
 */
function hazardPenalty(board, c, r) {
  const h = hazardAt(board, c, r);
  return !h ? 0 : h.active ? GAMBIT_HAZARD_PENALTY.active : GAMBIT_HAZARD_PENALTY.warning;
}

/**
 * @param {GambitState} state
 * @param {GambitPiece[]} mine
 * @param {() => number} rand32
 */
function blunder(state, mine, rand32) {
  const p = mine[drawBelow(mine.length, rand32)];
  const foes = foesInRange(state, p);
  if (foes.length > 0 && value(rand32) < f32(GAMBIT_BLUNDER_STRIKE)) {
    return { type: 'attack', piece: p.id, target: foes[drawBelow(foes.length, rand32)].id };
  }
  const cells = reachable(state, p);
  if (!cells.length) return null;
  const [col, row] = cells[drawBelow(cells.length, rand32)];
  return { type: 'move', piece: p.id, col, row };
}

/**
 * @param {GambitState} state
 * @param {GambitPiece} p
 * @param {number[][]} maps
 * @param {() => number} rand32
 */
function escapeCell(state, p, maps, rand32) {
  let best = -Infinity, cell = null;
  for (const [c, r] of reachable(state, p)) {
    if (hazardAt(state, c, r)) continue;
    const near = nearestPath(maps, c, r);
    const score = f32((p.king ? near : -near) + f32(value(rand32) * f32(GAMBIT_JITTER)));
    if (score > best) { best = score; cell = [c, r]; }
  }
  return cell;
}

/** @param {any} tier */
const playable = (tier) => typeof tier?.blunder === 'number' && tier.blunder >= 0 && tier.blunder <= 1;

/**
 * @param {GambitState} state
 * @param {number} side
 * @param {{blunder: number}} tier
 * @param {() => number} rand32
 */
export function regularAction(state, side, tier, rand32) {
  if (!state || !playable(tier)) return null;
  const mine = state.pieces.filter((p) => p.side === side);
  const foes = state.pieces.filter((p) => p.side !== side);
  if (!mine.length || !foes.length) return null;
  const lastAction = state.actions === 1;
  if (value(rand32) < f32(tier.blunder)) return blunder(state, mine, rand32);
  const maps = foes.map((f) => pathMap(state.tiles, f.col, f.row));
  if (state.potions[side] > 0) {
    let drinker = null, low = f32(1);
    for (const p of mine) {
      const share = f32(f32(p.hp) / f32(p.maxHp));
      if (share <= f32(p.king ? GAMBIT_POTION_LINE.king : GAMBIT_POTION_LINE.other) && share < low) { drinker = p; low = share; }
    }
    if (drinker) return { type: 'potion', piece: drinker.id };
  }
  for (const p of mine) {
    const h = hazardAt(state, p.col, p.row);
    if (!h || !h.active || !(lastAction || p.hp <= KG_HAZARD_DAMAGE[h.kind])) continue;
    const cell = escapeCell(state, p, maps, rand32);
    if (cell) return { type: 'move', piece: p.id, col: cell[0], row: cell[1] };
  }
  let best = -Infinity, striker = null, struck = null;
  for (const p of mine) {
    for (const t of foesInRange(state, p)) {
      let score = f32(p.atk + value(rand32));
      if (t.king) score = f32(score + GAMBIT_BLOW_WEIGHTS.king);
      if (t.hp <= p.atk) score = f32(score + GAMBIT_BLOW_WEIGHTS.kill);
      if (score > best) { best = score; striker = p; struck = t; }
    }
  }
  if (striker) return { type: 'attack', piece: striker.id, target: struck.id };
  const W = GAMBIT_MOVE_WEIGHTS;
  let top = f32(0), mover = null, to = null;
  for (const p of mine) {
    const here = nearestPath(maps, p.col, p.row);
    for (const [c, r] of reachable(state, p)) {
      const there = nearestPath(maps, c, r);
      let score;
      if (p.king) {
        score = here <= W.alarm && there > here ? f32((there - here) * W.flee) : W.stay;
      } else {
        let inRange = false, kingInRange = false;
        for (const f of foes) {
          if (targetInRange(state, p, c, r, f)) { inRange = true; if (f.king) kingInRange = true; }
        }
        score = inRange ? f32(W.reach + (kingInRange ? W.king : 0) + (p.ranged ? f32(W.space * Math.min(there, W.spaceMax)) : 0)) : f32((here - there) * W.close);
      }
      score = f32(score - hazardPenalty(state, c, r));
      score = f32(score + f32(value(rand32) * f32(GAMBIT_JITTER)));
      if (score > top) { top = score; mover = p; to = [c, r]; }
    }
  }
  return mover ? { type: 'move', piece: mover.id, col: to[0], row: to[1] } : null;
}

/**
 * @param {GambitState} state
 * @param {number} side
 * @param {{blunder: number}} tier
 * @param {() => number} aiRand
 * @param {() => number} gameRand
 */
export function regularStep(state, side, tier, aiRand, gameRand) {
  if (!state || state.over || state.turn !== side || state.ending || state.actions <= 0 || !playable(tier)) return null;
  let cmd;
  try { cmd = regularAction(state, side, tier, checkedRand32(aiRand)); } catch { return null; }
  const out = cmd ? gambitAct(state, side, cmd, gameRand) : null;
  if (out?.state) return { cmd, state: out.state, events: out.events };
  const end = gambitAct(state, side, { type: 'end' });
  return { cmd: { type: 'end' }, state: end.state, events: end.events };
}
