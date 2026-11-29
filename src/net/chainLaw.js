// @ts-check
// A chain plans the works that refine a craft's inputs. It never plans a transmutation, a work that spends
// Deadlands Embers, or a work whose input tier is above the tier of its product. Where several works make one
// product, the table order is cheapest first.

import { WORK_RECIPES, SMELT_MAX, STORES_MAX, workOpen, workPer, workSpecRank, materialOf, smeltRecipe, professionName } from './professionLaw.js';

export const CHAIN_DEPTH = 4;

const tierOf = (/** @type {string} */ key) => materialOf(key, () => null)?.tier ?? 0;

export const chainWorkOk = (/** @type {any} */ r) => !!r && !r.spec && !r.embers && r.inputs.every((/** @type {any} */ inp) => tierOf(inp.key) <= tierOf(r.out));

export const CHAIN_WORKS = Object.freeze(WORK_RECIPES.filter(chainWorkOk));

export const producersOf = (/** @type {string} */ key) => CHAIN_WORKS.filter((r) => r.out === key);

/**
 * @param {any} r
 * @param {(profession: string) => TrackView|null|undefined} [track]
 */
export const chainYield = (r, track = () => null) => workPer(r, r.more ? { [r.more.profession]: track(r.more.profession)?.specs?.[workSpecRank(r)] ?? null } : {});

/**
 * @typedef {{ rank?: number, specs?: Record<number, string|null|undefined> }} TrackView
 * @typedef {{ key: string, n: number }} Need
 * @typedef {{ id: string, count: number }} ChainWork
 * @typedef {{ ok: boolean, works: ChainWork[], spent: Need[], short: Need[], full: Need[] }} ChainPlan
 */

const units = (/** @type {unknown} */ v) => { const n = Number(v); return Number.isSafeInteger(n) && n > 0 ? n : 0; };

class Plan {
  /** @param {(key: string) => number} held @param {(key: string) => number} room */
  constructor(held, room) {
    this.held = held;
    this.room = room;
    /** @type {Map<string, number>} */ this.heldLeft = new Map();
    /** @type {Map<string, number>} */ this.pool = new Map();
    /** @type {Map<string, number>} */ this.made = new Map();
    /** @type {Map<string, number>} */ this.spent = new Map();
    /** @type {Map<string, number>} */ this.short = new Map();
    /** @type {Map<string, number>} */ this.full = new Map();
    /** @type {ChainWork[]} */ this.works = [];
  }
  /** @returns {Plan} */
  clone() {
    const p = new Plan(this.held, this.room);
    for (const k of /** @type {const} */ (['heldLeft', 'pool', 'made', 'spent', 'short', 'full'])) p[k] = new Map(this[k]);
    p.works = this.works.slice();
    return p;
  }
  /** @param {Plan} p */
  take(p) { Object.assign(this, { heldLeft: p.heldLeft, pool: p.pool, made: p.made, spent: p.spent, short: p.short, full: p.full, works: p.works }); }
  /** @param {string} key */
  heldOf(key) { return this.heldLeft.has(key) ? /** @type {number} */ (this.heldLeft.get(key)) : units(this.held(key)); }
  /**
   * @param {string} key
   * @param {number} n
   */
  use(key, n) {
    const fromPool = Math.min(this.pool.get(key) ?? 0, n);
    if (fromPool) this.pool.set(key, /** @type {number} */ (this.pool.get(key)) - fromPool);
    const have = this.heldOf(key), t = Math.min(have, n - fromPool);
    this.heldLeft.set(key, have - t);
    if (t > 0) this.spent.set(key, (this.spent.get(key) ?? 0) + t);
    return n - fromPool - t;
  }
  /** @param {string} key */
  roomFor(key) { const r = Number(this.room(key)); return Math.max(0, (Number.isFinite(r) ? Math.floor(r) : Number.MAX_SAFE_INTEGER) - (this.made.get(key) ?? 0)); }
  /**
   * @param {string} key
   * @param {number} made
   * @param {number} want
   */
  produce(key, made, want) {
    this.made.set(key, (this.made.get(key) ?? 0) + made);
    if (made > want) this.pool.set(key, (this.pool.get(key) ?? 0) + made - want);
  }
}

/**
 * @param {Need[]} inputs
 * @param {(key: string) => number} held
 * @param {{ track?: (profession: string) => TrackView|null|undefined, room?: (key: string) => number }} [opts]
 * @returns {ChainPlan}
 */
export function chainPlan(inputs, held, { track = () => null, room = () => Infinity } = {}) {
  const rankOf = (/** @type {any} */ r) => (r.xp ? track(r.xp)?.rank ?? 0 : 0);
  const perOf = (/** @type {any} */ r) => chainYield(r, track);
  /**
   * @param {Plan} p
   * @param {string} key
   * @param {number} n
   * @param {number} depth
   * @param {boolean} lenient
   */
  const cover = (p, key, n, depth, lenient) => {
    let left = p.use(key, n);
    if (left === 0) return true;
    const works = depth < CHAIN_DEPTH ? producersOf(key).filter((r) => workOpen(r, rankOf(r))) : [];
    for (const r of works) {
      const per = perOf(r);
      let lo = 0, hi = Math.min(Math.ceil(left / per), Math.floor(p.roomFor(key) / per)), best = null;
      while (lo < hi) {
        const mid = Math.ceil((lo + hi) / 2);
        const t = p.clone();
        if (r.inputs.every((/** @type {any} */ inp) => cover(t, inp.key, inp.n * mid, depth + 1, false))) { best = { t, mid }; lo = mid; } else hi = mid - 1;
      }
      if (best && best.mid > 0) {
        best.t.works.push({ id: r.id, count: best.mid });
        p.take(best.t);
        const made = best.mid * per;
        p.produce(key, made, Math.min(made, left));
        left = Math.max(0, left - made);
        if (left === 0) return true;
      }
    }
    if (!lenient) return false;
    const r = works[0];
    if (r) {
      const per = perOf(r), count = Math.ceil(left / per);
      if (count * per > p.roomFor(key)) p.full.set(key, (p.full.get(key) ?? 0) + count * per);
      for (const inp of r.inputs) cover(p, inp.key, inp.n * count, depth + 1, true);
      p.works.push({ id: r.id, count });
      p.produce(key, count * per, left);
    } else p.short.set(key, (p.short.get(key) ?? 0) + left);
    return true;
  };
  const p = new Plan(held, room);
  const asked = (inputs ?? []).filter((inp) => typeof inp?.key === 'string' && units(inp?.n) > 0);
  // Held units of every input are taken first; the works plan only what is left of each.
  const rest = asked.map((inp) => ({ key: inp.key, n: p.use(inp.key, units(inp.n)) }));
  for (const inp of rest) if (inp.n > 0) cover(p, inp.key, inp.n, 0, true);
  const list = (/** @type {Map<string, number>} */ m) => [...m].map(([key, n]) => ({ key, n }));
  return { ok: p.short.size === 0 && p.full.size === 0, works: chainWorks(p.works), spent: list(p.spent), short: list(p.short), full: list(p.full) };
}

export function chainWorks(/** @type {ChainWork[]} */ works) {
  /** @type {ChainWork[]} */
  const joined = [];
  for (const w of works) {
    const last = joined[joined.length - 1];
    if (last && last.id === w.id) last.count += w.count; else joined.push({ id: w.id, count: w.count });
  }
  return joined.flatMap((w) => Array.from({ length: Math.ceil(w.count / SMELT_MAX) }, (_, i) => ({ id: w.id, count: Math.min(SMELT_MAX, w.count - i * SMELT_MAX) })));
}

export const storesRoom = (/** @type {{ own?: number, bought?: number, gold?: number, loose?: number }|null|undefined} */ s) => Math.max(0, STORES_MAX - ((s?.own ?? 0) | 0) - ((s?.bought ?? 0) | 0) - ((s?.gold ?? 0) | 0) - ((s?.loose ?? 0) | 0));

export const chainNeeded = (/** @type {Need[]} */ inputs, /** @type {(key: string) => number} */ held) => (inputs ?? []).some((inp) => (Number(held(inp.key)) || 0) < inp.n);

/**
 * @param {{ id: string, count: number, xp?: number, made?: number }[]|null|undefined} refined
 * @param {(key: string) => string} name
 * @param {(profession: string) => TrackView|null|undefined} [track]
 */
export function refinedText(refined, name, track = () => null) {
  if (!Array.isArray(refined) || !refined.length) return '';
  const made = new Map(), xp = new Map();
  for (const w of refined) {
    const r = smeltRecipe(w.id);
    if (!r) continue;
    const n = Number.isSafeInteger(w.made) && /** @type {number} */ (w.made) >= 0 ? /** @type {number} */ (w.made) : w.count * chainYield(r, track);
    made.set(r.out, (made.get(r.out) ?? 0) + n);
    if (r.xp && Number(w.xp) > 0) xp.set(r.xp, (xp.get(r.xp) ?? 0) + Number(w.xp));
  }
  if (!made.size) return '';
  const xps = [...xp].map(([prof, n]) => `+${n} ${professionName(prof)} experience`).join(', ');
  return `Refined first: ${[...made].map(([k, n]) => `${name(k)} x${n}`).join(', ')}${xps ? ` (${xps})` : ''}.`;
}

/**
 * @param {string|null|undefined} stopped
 * @param {string|null|undefined} material
 * @param {(key: string) => string} name
 */
export function chainStopText(stopped, material, name) {
  const r = typeof stopped === 'string' ? smeltRecipe(stopped) : null;
  if (!r) return '';
  return `The chain stopped at the ${name(r.out)}${typeof material === 'string' && material ? `, short of ${name(material)}` : ''}.`;
}
