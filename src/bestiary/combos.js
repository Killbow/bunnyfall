// @ts-check
// Combos: a kit enemy's blows come in written sequences ("charge, sweep, sweep, then recover 1.5 s") instead of one
// random shape at a time. Pure: ai/tactics.js keeps the state on the enemy's brain (`_tac.kc`) and runs each step
// through its own chain state. Card: tools/codex/cards/bestiary-moves-and-combos.md.

/** @typedef {import('./bestiaryLaw.js').EnemyFile} EnemyFile */
/** @typedef {import('./bestiaryLaw.js').Combo} Combo */
/** @typedef {{ combo: number|null, step: number }} ComboState */
/** @typedef {{ dist: number, health: number, near: number, now?: number, roll: number,
 *   canThrow?: (move: string) => boolean }} ComboCtx */

/** @param {Combo} c @param {ComboCtx} ctx */
export function comboHolds(c, ctx) {
  const w = c.when;
  if (w?.range && !(ctx.dist >= w.range[0] && ctx.dist <= w.range[1])) return false;
  if (w?.healthBelow != null && !(ctx.health < w.healthBelow)) return false;
  if (w?.near != null && !(ctx.near >= w.near)) return false;
  return !ctx.canThrow || ctx.canThrow(c.steps[0].move);
}

/** The combos a file may start now, with their indices. @param {EnemyFile} file @param {ComboCtx} ctx */
export function openCombos(file, ctx) {
  return file.fight.combos.map((c, i) => ({ c, i })).filter(({ c }) => comboHolds(c, ctx));
}

/** Picks among the open combos by weight with one roll in [0, 1). @param {EnemyFile} file @param {ComboCtx} ctx */
export function pickCombo(file, ctx) {
  const open = openCombos(file, ctx);
  if (!open.length) return null;
  const total = open.reduce((a, { c }) => a + c.weight, 0);
  let r = Math.max(0, Math.min(0.999999999, ctx.roll)) * total;
  for (const o of open) { r -= o.c.weight; if (r < 0) return o.i; }
  return open[open.length - 1].i;
}

/**
 * The next step of the enemy's combo. With none running it picks one (by weight, among those whose `when` holds and
 * whose first move can be thrown now) and gives its first move; then each call gives the next move with its gap,
 * and after the last the combo's recovery, ending it. Null when no combo can start.
 * @param {EnemyFile} file
 * @param {ComboState} state
 * @param {ComboCtx} ctx
 * @returns {{ move: string, gap: number } | { recover: number } | null}
 */
export function nextComboStep(file, state, ctx) {
  if (state.combo == null) {
    const i = pickCombo(file, ctx);
    if (i == null) return null;
    state.combo = i; state.step = 0;
    const s0 = file.fight.combos[i].steps[0];
    return { move: s0.move, gap: s0.gap ?? 0 };
  }
  const c = file.fight.combos[state.combo];
  if (!c) { state.combo = null; state.step = 0; return null; }
  state.step++;
  const s = c.steps[state.step];
  if (s) return { move: s.move, gap: s.gap ?? 0 };
  state.combo = null; state.step = 0;
  return { recover: c.recover };
}

/** A poise break (or any cut) ends the combo; gives the recovery it starts, 0 with none running.
 *  @param {EnemyFile|null} file @param {ComboState|null|undefined} state */
export function comboBroken(file, state) {
  if (!state || state.combo == null) return 0;
  const c = file?.fight.combos[state.combo];
  state.combo = null; state.step = 0;
  return c?.recover ?? 0;
}

/** Every move a file throws, in combo order, once each (its pool for chains and the telegraph pool).
 *  @param {EnemyFile} file */
export function fileMoves(file) {
  const out = [];
  for (const c of file.fight.combos) for (const s of c.steps) if (!out.includes(s.move)) out.push(s.move);
  return Object.freeze(out);
}
