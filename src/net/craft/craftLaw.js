// @ts-check
// A craft by form and picks resolves to one legacy recipe; pieces are minted, signed, and salvaged
// under that recipe's id. The client and server read this file.
import { RECIPES, recipeById, recipeInputs, rollQuality, qualityOdds, qualitySteps, craftQuality, masterworkSpec } from '../recipeLaw.js';
import { materialOf, topTierOf, PROFESSIONS } from '../professionLaw.js';
import { formById, buildSuitability, potentialOf, slotMix } from './forms.js';
import { statsOf, statBudget, STAT_IDS } from './materialStats.js';

/** @typedef {import('./forms.js').Form} Form */
/** @typedef {{ ok: true, form: Form, legacy: any, picks: Record<string, string> }} Plan */

export const FOCUS_MAX = 2;
export const FOCUS_CHANGE_MARKS = 100;
export const FOCUS_XP = Object.freeze({ focus: 1, other: 0.5 });
export const FOCUS_HALF_RANK = 50;
export const FOCUS_TRACKS = Object.freeze(PROFESSIONS.filter((p) => p.kind === 'crafting' && p.id !== 'provisioning').map((p) => p.id));
export const halfXp = (/** @type {number} */ xp) => Math.ceil(xp * FOCUS_XP.other);
export const focusXp = (/** @type {number} */ xp, /** @type {boolean} */ focus, /** @type {number} */ rank) => (focus || rank < FOCUS_HALF_RANK ? xp : halfXp(xp));
export const NON_FOCUS_QUALITY_MAX = 3;

export function focusOk(/** @type {unknown} */ list, /** @type {readonly string[]} */ crafts) {
  return Array.isArray(list) && list.length <= FOCUS_MAX && new Set(list).size === list.length
    && list.every((c) => typeof c === 'string' && crafts.includes(c));
}

const legacyKey = (/** @type {Form} */ form, /** @type {(i: number) => string} */ at) => `${form.id}|${form.slots.map((s, i) => (s.group || s.extra ? '' : at(i))).join('|')}`;

/** @type {Map<string, any>} */
const LEGACY = new Map();
for (const r of RECIPES) {
  const form = formById(r.product ?? r.id);
  if (form) LEGACY.set(legacyKey(form, (i) => r.inputs[i]?.key ?? ''), r);
}

/** @returns {Plan | { ok: false, error: string, slot?: string }} */
export function planOf(/** @type {unknown} */ formId, /** @type {unknown} */ asked) {
  const form = formById(formId);
  if (!form) return { ok: false, error: 'craft-form' };
  if (form.kind === 'dish') return { ok: false, error: 'craft-later' };
  if (asked == null || typeof asked !== 'object' || Array.isArray(asked)) return { ok: false, error: 'craft-picks' };
  const given = /** @type {Record<string, unknown>} */ (asked);
  const known = new Set(form.slots.map((s) => s.id));
  for (const id of Object.keys(given)) if (!known.has(id)) return { ok: false, error: 'craft-pick', slot: id };
  /** @type {Record<string, string>} */
  const picks = {};
  for (const slot of form.slots) {
    const pick = given[slot.id];
    if (pick == null) {
      if (slot.extra) continue;
      if (slot.group) picks[slot.id] = slot.defaultKey;
      else if (slot.role === 'fixed') picks[slot.id] = slot.defaultKey;
      else if (!slot.optional) return { ok: false, error: 'craft-missing', slot: slot.id };
      continue;
    }
    if (typeof pick !== 'string' || !slot.options.includes(pick)) return { ok: false, error: 'craft-pick', slot: slot.id };
    picks[slot.id] = pick;
  }
  const legacy = LEGACY.get(legacyKey(form, (i) => picks[form.slots[i].id] ?? ''));
  if (!legacy) return { ok: false, error: 'craft-recipe' };
  return { ok: true, form, legacy, picks };
}

/** @returns {{ key: string, n: number }[]} */
export function inputsOf(/** @type {Plan} */ plan, { joiner = false, cracked = false } = {}) {
  const { form, legacy, picks } = plan;
  let inputs = recipeInputs(legacy, { joiner, cracked, heartwood: !!picks.heartwood });
  form.slots.forEach((slot, i) => {
    const old = legacy.inputs[i]?.key;
    const pick = picks[slot.id];
    if (!slot.group || !old || !pick || pick === old) return;
    inputs = inputs.map((inp) => (inp.key === old ? { key: pick, n: inp.n } : inp));
  });
  /** @type {Map<string, number>} */
  const sum = new Map();
  for (const inp of inputs) sum.set(inp.key, (sum.get(inp.key) ?? 0) + inp.n);
  return [...sum].map(([key, n]) => ({ key, n }));
}

export function potentialOfPlan(/** @type {Plan} */ plan) {
  const s = buildSuitability(plan.form, plan.picks);
  if (s == null) return null;
  const band = potentialOf(s);
  return { suitability: s, quality: band.quality, name: band.name };
}

export function qualityCap(/** @type {Plan} */ plan, /** @type {boolean} */ focus) {
  const potential = potentialOfPlan(plan)?.quality ?? 4;
  return focus ? potential : Math.min(potential, NON_FOCUS_QUALITY_MAX);
}

export function craftOdds(/** @type {Plan} */ plan, { rank, clean = false, spec50 = null, spec100 = null, halls = 0, focus = false }) {
  const r = { ...plan.legacy, metal: null, leather: null };
  const base = qualityOdds(rank - r.rank, { masterwright: masterworkSpec(spec100, r) });
  const steps = qualitySteps(r, { clean, spec50, heartwood: false }) + halls;
  const cap = qualityCap(plan, focus);
  const out = [0, 0, 0, 0, 0];
  base.forEach((o, q) => { out[Math.min(craftQuality(q, steps), cap)] += o; });
  return out;
}
export function craftedQuality(/** @type {Plan} */ plan, { u, rank, clean = false, spec50 = null, spec100 = null, halls = 0, focus = false }) {
  const r = { ...plan.legacy, metal: null, leather: null };
  const rolled = rollQuality(u, qualityOdds(rank - r.rank, { masterwright: masterworkSpec(spec100, r) }));
  const execution = craftQuality(rolled, qualitySteps(r, { clean, spec50, heartwood: false }) + halls);
  return Math.min(execution, qualityCap(plan, focus));
}

export const XP_PER_TIER = 10;
export const XP_PER_VALUE = 1;

export const inputsValue = (/** @type {{ key: string, n: number }[]} */ inputs) =>
  inputs.reduce((a, i) => a + (materialOf(i.key, () => 1)?.value ?? 0) * i.n, 0);

export function craftValueXp(/** @type {Plan} */ plan, /** @type {{ key: string, n: number }[]} */ inputs, /** @type {number} */ rank, /** @type {boolean} */ focus) {
  const tier = plan.legacy.tier;
  let xp = XP_PER_TIER * tier + Math.round(inputsValue(inputs) * XP_PER_VALUE);
  if (tier < topTierOf(rank) - 2) xp = Math.floor(xp / 4);
  return focusXp(xp, focus, rank);
}


export const CRAFT_SWING = 20;
export const CRAFTWORK_SWING = 40;
export const CRAFTWORK_TRACKS = Object.freeze(['smithing', 'building', 'outfitting']);
export const CRAFTWORK_XP = 0.5;
export const craftworkPct = (/** @type {number} */ pct, /** @type {boolean} */ on) => (on ? Math.round((100 + (pct || 0)) * CRAFTWORK_XP - 100) : pct);
export const MOD_KINDS = Object.freeze(['weapon', 'staff', 'bow', 'plate', 'chain', 'shield', 'leather', 'garment', 'jewel']);

export function leanOfPlan(/** @type {Plan} */ plan) {
  const out = { h: 0, t: 0, l: 0, a: 0 };
  let total = 0;
  for (const slot of plan.form.slots) {
    const key = plan.picks[slot.id];
    const s = statsOf(key);
    if (!s || !(slot.share > 0)) continue;
    for (const [m, part] of slotMix(plan.form, plan.picks, slot)) {
      const avg = statBudget(m.tier) / 4;
      for (const k of STAT_IDS) out[k] += slot.share * part * Math.max(-1, Math.min(1, (m[k] - avg) / avg));
    }
    total += slot.share;
  }
  if (total > 0) for (const k of STAT_IDS) out[k] /= total;
  return out;
}
export const inspirationOf = (/** @type {number} */ trues, /** @type {number} */ parts) => (parts > 0 && Number.isFinite(trues) ? Math.max(0, Math.min(1, trues / (parts * 2))) : 0);
export const workPartsOf = (/** @type {Plan} */ plan) => Math.max(1, plan.form.slots.filter((s) => s.role !== 'fixed' && plan.picks[s.id]).length);
export function craftModsOf(/** @type {Plan} */ plan, /** @type {number} */ u, /** @type {number} */ inspired = 0, /** @type {number} */ swing = CRAFT_SWING) {
  const lean = leanOfPlan(plan);
  const roll = Math.max(0, Math.min(1, u)) + (1 - Math.max(0, Math.min(1, u))) * Math.max(0, Math.min(1, inspired));
  const out = { h: 0, t: 0, l: 0, a: 0 };
  for (const k of STAT_IDS) {
    const d = lean[k];
    out[k] = Math.round(swing * d * (d >= 0 ? 0.5 + 0.5 * roll : 1 - 0.5 * roll));
  }
  return out;
}
export function craftModRange(/** @type {Plan} */ plan, /** @type {number} */ swing = CRAFT_SWING) {
  const lo = craftModsOf(plan, 0, 0, swing), hi = craftModsOf(plan, 1, 0, swing);
  return Object.fromEntries(STAT_IDS.map((k) => [k, [Math.min(lo[k], hi[k]), Math.max(lo[k], hi[k])]]));
}

// The lawful craft mods of a recipe: every pick set whose plan resolves to it, rolled at the lowest and highest
// roll under both swings (Craftwork or not), so an honest piece made either way lies inside (EQP-01, fix plan S1.3).
// Every bound since mods went live (2026-11-12) lies inside today's; widen, never narrow, or honest pieces are held.
/** @type {Map<string, Map<string, Record<string, [number, number]>>>} */
const MOD_BOUNDS = new Map();
function modBoundsOfForm(/** @type {Form} */ form) {
  /** @type {Map<string, Record<string, [number, number]>>} */
  const out = new Map();
  const slots = form.slots.filter((s) => s.options?.length);
  const walk = (/** @type {number} */ i, /** @type {Record<string, string>} */ picks) => {
    if (i === slots.length) {
      const plan = planOf(form.id, picks);
      if (!plan.ok) return;
      const b = out.get(plan.legacy.id) ?? Object.fromEntries(STAT_IDS.map((k) => [k, /** @type {[number, number]} */ ([Infinity, -Infinity])]));
      for (const swing of [CRAFT_SWING, CRAFTWORK_SWING]) {
        for (const u of [0, 1]) {
          const m = /** @type {Record<string, number>} */ (craftModsOf(plan, u, 0, swing));
          for (const k of STAT_IDS) b[k] = [Math.min(b[k][0], m[k]), Math.max(b[k][1], m[k])];
        }
      }
      out.set(plan.legacy.id, b);
      return;
    }
    const s = slots[i];
    for (const o of s.optional || s.extra ? [undefined, ...s.options] : s.options) walk(i + 1, o === undefined ? picks : { ...picks, [s.id]: o });
  };
  walk(0, {});
  return out;
}
/** @returns {Record<string, [number, number]> | null} */
export function craftModBounds(/** @type {unknown} */ recipeId) {
  const r = recipeById(recipeId);
  if (!r || !MOD_KINDS.includes(r.kind)) return null;
  const form = formById(r.product ?? r.id);
  if (!form) return null;
  if (!MOD_BOUNDS.has(form.id)) MOD_BOUNDS.set(form.id, modBoundsOfForm(form));
  return MOD_BOUNDS.get(form.id)?.get(r.id) ?? null;
}
/** Whether a piece of `recipeId` could carry `mods` ({h, t, l, a}) honestly. */
export function craftModsLawful(/** @type {unknown} */ recipeId, /** @type {any} */ mods) {
  const b = craftModBounds(recipeId);
  return !!b && !!mods && typeof mods === 'object' && STAT_IDS.every((k) => Number.isInteger(mods[k]) && mods[k] >= b[k][0] && mods[k] <= b[k][1]);
}
