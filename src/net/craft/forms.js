// @ts-check
// Forms derive from recipeLaw.js RECIPES; the first input is the primary slot and picks the DFU material.
import { RECIPES, takesHeartwood } from '../recipeLaw.js';
import { trackOf, HEARTWOOD } from '../professionLaw.js';
import { MATERIAL_STATS, statsOf, suitabilityOf } from './materialStats.js';

/** @typedef {import('./materialStats.js').StatWeights} StatWeights */

/** @type {Readonly<Record<string, Readonly<StatWeights> | null>>} */
export const FAMILY_WEIGHTS = Object.freeze({
  weapons: Object.freeze({ h: 0.5, t: 0.3, l: 0.15, a: 0.05 }),
  armour: Object.freeze({ h: 0.25, t: 0.5, l: 0.2, a: 0.05 }),
  tools: Object.freeze({ h: 0.3, t: 0.6, l: 0.1, a: 0 }),
  kits: Object.freeze({ h: 0.1, t: 0.7, l: 0.1, a: 0.1 }),
  staves: Object.freeze({ h: 0, t: 0.2, l: 0.2, a: 0.6 }),
  bows: Object.freeze({ h: 0.1, t: 0.25, l: 0.5, a: 0.15 }),
  arrows: Object.freeze({ h: 0.4, t: 0.1, l: 0.5, a: 0 }),
  siege: Object.freeze({ h: 0.3, t: 0.5, l: 0, a: 0.2 }),
  furniture: Object.freeze({ h: 0.2, t: 0.5, l: 0, a: 0.3 }),
  furnishings: Object.freeze({ h: 0, t: 0.4, l: 0.2, a: 0.4 }),
  stonework: Object.freeze({ h: 0.3, t: 0.5, l: 0, a: 0.2 }),
  leather: Object.freeze({ h: 0.2, t: 0.5, l: 0.3, a: 0 }),
  clothing: Object.freeze({ h: 0, t: 0.25, l: 0.35, a: 0.4 }),
  jewellery: Object.freeze({ h: 0.05, t: 0.15, l: 0.1, a: 0.7 }),
  dishes: null,
});

/** @type {Readonly<Record<string, readonly string[]>>} */
export const GROUPS = Object.freeze({
  flux: Object.freeze(MATERIAL_STATS.filter((s) => s.kind === 'flux').map((s) => s.key)),
  wrap: Object.freeze(MATERIAL_STATS.filter((s) => s.kind === 'leather' || s.kind === 'cloth').map((s) => s.key)),
  haft: Object.freeze(MATERIAL_STATS.filter((s) => s.kind === 'plank').map((s) => s.key)),
  binder: Object.freeze(['wood:resin', 'cloth:linen', 'leather:cured']),
  head: Object.freeze(MATERIAL_STATS.filter((s) => s.kind === 'ingot').map((s) => s.key)),
});

const FIXED_KEY_GROUP = Object.freeze({
  'metal:tin': 'flux', 'metal:copper': 'flux',
  'leather:cured': 'wrap', 'cloth:linen': 'wrap',
  'plank:oak': 'haft', 'plank:pine': 'haft',
  'wood:resin': 'binder',
  'ingot:iron': 'head',
});

function labelOf(group, family) {
  if (group === 'flux') return 'Flux';
  if (group === 'haft') return 'Haft';
  if (group === 'binder') return 'Binder';
  if (group === 'head') return family === 'arrows' ? 'Arrowhead' : 'Fittings';
  if (family === 'weapons') return 'Grip';
  if (family === 'armour' || family === 'leather') return 'Lining';
  if (family === 'clothing') return 'Straps';
  return 'Wrap';
}

export function categoryOf(/** @type {string} */ key) {
  const head = String(key).split(':')[0];
  return head === 'p1' || head === 'p2' ? 'herb' : head;
}

export const SECONDARY_SHARE = 0.1;

/**
 * @typedef {{ id: string, label: string, role: 'primary'|'secondary'|'fixed'|'extra', group: string|null, categories: string[],
 *   options: string[], defaultKey: string, n: number, nMax: number, optional: boolean, share: number, extra?: boolean, standsIn?: string }} Slot
 * @typedef {{ id: string, name: string, discipline: string, track: string, family: string, kind: string,
 *   templateIndex: number, tierMin: number, tierMax: number, rankMin: number, rankMax: number, recipes: number,
 *   slots: Slot[], weights: Readonly<StatWeights> | null }} Form
 */

/**
 * @param {any[]} rs
 * @returns {Slot[]}
 */
function slotsOf(rs) {
  const cheapest = [...rs].sort((a, b) => a.tier - b.tier || a.rank - b.rank)[0];
  const width = Math.max(...rs.map((r) => r.inputs.length));
  const family = rs[0].family;
  /** @type {Slot[]} */
  const slots = [];
  for (let i = 0; i < width; i++) {
    const have = rs.filter((r) => r.inputs[i]);
    const keys = [...new Set(have.map((r) => r.inputs[i].key))];
    const counts = have.map((r) => r.inputs[i].n);
    const first = cheapest.inputs[i]?.key ?? keys[0];
    const group = i > 0 && keys.length === 1 ? FIXED_KEY_GROUP[keys[0]] ?? null : null;
    const options = group ? [...GROUPS[group]] : keys;
    slots.push({
      id: `${categoryOf(first)}${i}`,
      label: group ? labelOf(group, family) : i === 0 ? 'Main' : categoryOf(first),
      role: i === 0 ? 'primary' : group || keys.length > 1 ? 'secondary' : 'fixed',
      group,
      categories: [...new Set(options.map(categoryOf))],
      options,
      defaultKey: group ? keys[0] : options[0],
      n: Math.min(...counts),
      nMax: Math.max(...counts),
      optional: have.length < rs.length,
      share: 0,
    });
  }
  const counts = (/** @type {Slot} */ s) => !s.optional && s.categories.every((c) => c !== 'gem') && s.options.every((k) => statsOf(k));
  const secondaries = slots.filter((s, i) => i > 0 && counts(s));
  if (counts(slots[0])) {
    for (const s of secondaries) s.share = SECONDARY_SHARE;
    slots[0].share = 1 - SECONDARY_SHARE * secondaries.length;
  }
  const woodSlot = slots.find((s) => s.options.some((k) => k.startsWith('plank:')));
  if (woodSlot && rs.some((r) => takesHeartwood(r))) {
    slots.push({
      id: 'heartwood', label: `Heartwood (for one ${woodSlot.label === 'Main' ? 'plank' : woodSlot.label.toLowerCase()})`, role: 'extra', group: null,
      categories: ['wood'], options: [HEARTWOOD.key], defaultKey: HEARTWOOD.key, n: 1, nMax: 1, optional: true, share: 0, extra: true, standsIn: woodSlot.id,
    });
  }
  return slots;
}

/** @returns {[any, number][]} */
export function slotMix(/** @type {Form} */ form, /** @type {Record<string, string>} */ picks, /** @type {Slot} */ slot) {
  const s = statsOf(picks[slot.id]);
  if (!s) return [];
  const heart = picks.heartwood ? form.slots.find((x) => x.id === 'heartwood') : null;
  if (!heart || heart.standsIn !== slot.id) return [[s, 1]];
  const n = Math.max(1, slot.n);
  return n === 1 ? [[statsOf(HEARTWOOD.key), 1]] : [[s, (n - 1) / n], [statsOf(HEARTWOOD.key), 1 / n]];
}

/** @returns {Form[]} */
function build() {
  /** @type {Map<string, any[]>} */
  const byProduct = new Map();
  for (const r of RECIPES) {
    const id = r.product ?? r.id;
    const list = byProduct.get(id);
    if (list) list.push(r); else byProduct.set(id, [r]);
  }
  return [...byProduct.entries()].map(([id, rs]) => {
    const r = rs[0];
    return {
      id,
      name: r.kind === 'garment' ? `${r.pattern ?? r.name} (${r.group === 'WomensClothing' ? "women's" : "men's"})` : r.pattern ?? r.name,
      discipline: r.profession,
      track: trackOf(r.profession),
      family: r.family,
      kind: r.kind,
      templateIndex: r.templateIndex,
      tierMin: Math.min(...rs.map((x) => x.tier)),
      tierMax: Math.max(...rs.map((x) => x.tier)),
      rankMin: Math.min(...rs.map((x) => x.rank)),
      rankMax: Math.max(...rs.map((x) => x.rank)),
      recipes: rs.length,
      slots: slotsOf(rs),
      weights: FAMILY_WEIGHTS[r.family] ?? null,
    };
  });
}

export const FORMS = Object.freeze(build());

/** @type {ReadonlyMap<string, Form>} */
const BY_ID = new Map(FORMS.map((f) => [f.id, f]));

export const formById = (id) => (typeof id === 'string' ? BY_ID.get(id) ?? null : null);

export function buildSuitability(/** @type {Form} */ form, /** @type {Record<string, string>} */ picks) {
  if (!form.weights) return null;
  let sum = 0, share = 0;
  for (const slot of form.slots) {
    if (!slot.share) continue;
    const key = picks[slot.id];
    const s = statsOf(key);
    if (!s || !slot.options.includes(key)) return null;
    sum += slot.share * slotMix(form, picks, slot).reduce((a, [m, part]) => a + part * suitabilityOf(m, form.weights), 0);
    share += slot.share;
  }
  if (share <= 0) return null;
  const main = form.slots.reduce((a, slot) => ((slot.share ?? 0) > (a?.share ?? 0) ? slot : a), null);
  const lift = main && TOP_METALS.has(picks[main.id]) ? TOP_METAL_LIFT : 0;
  return Math.min(1, sum / share + lift);
}
export const TOP_METALS = Object.freeze(new Set(['ingot:adamantium', 'ingot:daedric', 'ingot:orichalcum', 'ingot:dwarven']));
export const TOP_METAL_LIFT = 0.09;

export const POTENTIAL_BANDS = Object.freeze([
  Object.freeze({ from: 0.88, quality: 4, name: 'Masterwork' }),
  Object.freeze({ from: 0.78, quality: 3, name: 'Superior' }),
  Object.freeze({ from: 0.64, quality: 2, name: 'Fine' }),
  Object.freeze({ from: 0.48, quality: 1, name: 'Standard' }),
  Object.freeze({ from: 0, quality: 0, name: 'Crude' }),
]);

export const potentialOf = (/** @type {number} */ suitability) => POTENTIAL_BANDS.find((b) => suitability >= b.from) ?? POTENTIAL_BANDS[POTENTIAL_BANDS.length - 1];
