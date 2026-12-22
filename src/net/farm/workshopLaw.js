// @ts-check
import { farmWeek } from '../farmProgressLaw.js';
import { FARM_SEEDS, seedGrowsIn } from './cropLaw.js';

const HOUR = 3600;
const r = (id, input, n, out, qty, hours) => Object.freeze({ id, in: input, n, out, qty, s: hours * HOUR });

export const WORKSHOPS = Object.freeze({
  windmill: Object.freeze({ gold: 12000, buildS: 24 * HOUR, recipes: Object.freeze([r('flour', 'food:grain', 8, 'food:flour', 8, 2), r('cornmeal', 'food:corn', 8, 'food:cornmeal', 8, 2)]) }),
  press: Object.freeze({ gold: 8000, buildS: 12 * HOUR, recipes: Object.freeze([r('wine', 'food:grapes', 8, 'food:wine', 4, 6), r('oil', 'food:sunseed', 8, 'food:oil', 4, 6), r('berrywine', 'food:berries', 8, 'food:berrywine', 4, 6),
    r('rootoil', 'food:root', 8, 'food:oil', 3, 6), r('grainoil', 'food:grain', 12, 'food:oil', 3, 6)]) }),
  churn: Object.freeze({ gold: 3000, buildS: 4 * HOUR, recipes: Object.freeze([r('butter', 'food:milk', 6, 'food:butter', 3, 4), r('cheesewheel', 'food:milk', 8, 'food:cheesewheel', 2, 6)]) }),
  smokehouse: Object.freeze({ gold: 5000, buildS: 8 * HOUR, recipes: Object.freeze([r('smokedmeat', 'food:meat', 4, 'food:smokedmeat', 4, 8), r('smokedboar', 'food:boar', 4, 'food:smokedmeat', 4, 8),
    r('smokedbear', 'food:bear', 4, 'food:smokedmeat', 4, 8), r('smokedfish', 'food:fish', 4, 'food:smokedfish', 4, 8)]) }),
  loom: Object.freeze({ gold: 6000, buildS: 6 * HOUR, recipes: Object.freeze([r('linen', 'food:flax', 6, 'cloth:linen', 2, 3),
    r('rootlinen', 'food:root', 8, 'cloth:linen', 2, 3), r('strawlinen', 'food:grain', 12, 'cloth:linen', 2, 3)]) }),
  brewery: Object.freeze({ gold: 9000, buildS: 12 * HOUR, recipes: Object.freeze([r('ale', 'food:grain', 10, 'food:ale', 5, 12), r('mead', 'food:honey', 6, 'food:mead', 3, 12)]) }),
  apiary: Object.freeze({ gold: 4000, buildS: 6 * HOUR, recipes: Object.freeze([r('honey', null, 0, 'food:honey', 4, 12)]) }),
});
export const WORKSHOP_IDS = Object.freeze(Object.keys(WORKSHOPS));
export const recipeOf = (workshop, id) => WORKSHOPS[workshop]?.recipes.find((x) => x.id === id) ?? null;
export const BATCH_WORK = 10;

export function stageOf(garden, id, nowS) {
  const at = garden?.built?.[id];
  return at === undefined ? 0 : at > nowS ? 1 : 2;
}
export function batchState(garden, id, nowS) {
  const b = garden?.batches?.[id];
  return !b ? 0 : b.t1 > nowS ? 1 : 2;
}
export function workshopStages(garden, nowS) {
  const out = {};
  for (const id of WORKSHOP_IDS) { out[`wk_${id}`] = stageOf(garden, id, nowS) + 1; out[`wo_${id}`] = batchState(garden, id, nowS); }
  return out;
}

export const PRODUCT_ORDERS = Object.freeze([
  Object.freeze({ key: 'food:flour', qty: 40, gold: 600 }), Object.freeze({ key: 'food:cornmeal', qty: 40, gold: 600 }),
  Object.freeze({ key: 'food:butter', qty: 24, gold: 600 }), Object.freeze({ key: 'food:cheesewheel', qty: 20, gold: 900 }),
  Object.freeze({ key: 'food:wine', qty: 12, gold: 800 }), Object.freeze({ key: 'food:oil', qty: 12, gold: 700 }),
  Object.freeze({ key: 'food:ale', qty: 20, gold: 700 }), Object.freeze({ key: 'food:mead', qty: 12, gold: 800 }),
  Object.freeze({ key: 'food:smokedmeat', qty: 24, gold: 800 }), Object.freeze({ key: 'cloth:linen', qty: 12, gold: 700 }),
  Object.freeze({ key: 'food:honey', qty: 12, gold: 600 }),
]);
const hash = (...xs) => { let h = 0x811c9dc5; for (const x of xs) { h = Math.imul(h ^ (x | 0), 0x01000193) >>> 0; h = Math.imul(h ^ (h >>> 13), 0x5bd1e995) >>> 0; } return (h ^ (h >>> 15)) >>> 0; };
const CROP_OF = new Map(FARM_SEEDS.filter((x) => x.material).map((x) => [x.material, x]));
const inputGrows = (key, climate) => !CROP_OF.has(key) || seedGrowsIn(CROP_OF.get(key), climate);
// An order is fillable when some workshop recipe makes it from nothing or from an input the farm's climate grows.
export const orderFillable = (order, climate) => Object.values(WORKSHOPS)
  .some((w) => w.recipes.some((x) => x.out === order.key && (!x.in || inputGrows(x.in, climate))));
// The farm's climate decides the week's choices (never its greenhouse), so an order cannot change within a week.
export const ordersFor = (climate) => {
  const fit = Number.isFinite(climate) ? PRODUCT_ORDERS.filter((o) => orderFillable(o, climate)) : [];
  return fit.length ? fit : PRODUCT_ORDERS;
};
/** @param {number} mapId @param {number} week @param {number|null} [climate] */
export const productOrder = (mapId, week, climate = null) => {
  const list = ordersFor(climate);
  return list[hash(mapId >>> 0, week, 4) % list.length];
};
export const productOpen = (garden, nowS) => garden?.prodWeek !== farmWeek(nowS);

export function validWorkshops(garden) {
  const int = (n, max) => Number.isSafeInteger(n) && n >= 0 && n <= max;
  if (garden.prodWeek !== undefined && !int(garden.prodWeek, 2 ** 31)) return false;
  if (garden.built !== undefined && !(garden.built && typeof garden.built === 'object' && !Array.isArray(garden.built)
    && Object.entries(garden.built).every(([k, v]) => WORKSHOP_IDS.includes(k) && int(v, 2 ** 40)))) return false;
  return garden.batches === undefined || !!(garden.batches && typeof garden.batches === 'object' && !Array.isArray(garden.batches)
    && Object.entries(garden.batches).every(([k, b]) => WORKSHOP_IDS.includes(k) && b && typeof b.out === 'string' && b.out.length <= 32 && int(b.qty, 1000) && int(b.t0, 2 ** 40) && int(b.t1, 2 ** 40) && !!recipeOf(k, b.r)));
}

function collectDone(next, id, nowS) {
  const b = next.batches?.[id];
  if (!b || b.t1 > nowS) return null;
  delete next.batches[id];
  if (!Object.keys(next.batches).length) delete next.batches;
  return { material: b.out, qty: b.qty };
}

export function stepFarmWorkshop(garden, { act, workshop, recipe, mapId = 0, climate = null }, nowS) {
  const next = structuredClone(garden);
  if (act === 'order') {
    if (!productOpen(garden, nowS)) return { error: 'farm-order-week' };
    const o = productOrder(mapId, farmWeek(nowS), climate);
    next.prodWeek = farmWeek(nowS);
    return { garden: next, consume: { key: o.key, units: o.qty }, earn: o.gold, worked: [], order: o };
  }
  const W = WORKSHOPS[workshop];
  if (!W) return { error: 'farm-workshop-bad' };
  const stage = stageOf(garden, workshop, nowS);
  if (act === 'build') {
    if (stage > 0) return { error: 'farm-workshop-built' };
    next.built = { ...(garden.built ?? {}), [workshop]: nowS + W.buildS };
    return { garden: next, gold: W.gold, worked: [], built: workshop };
  }
  if (stage < 2) return { error: 'farm-workshop-rising' };
  if (act === 'collect') {
    const dep = collectDone(next, workshop, nowS);
    return dep ? { garden: next, deposit: [dep], worked: [], collected: dep } : { error: 'farm-workshop-nothing' };
  }
  if (act === 'start') {
    const rec = recipeOf(workshop, recipe);
    if (!rec) return { error: 'farm-workshop-bad' };
    if (batchState(garden, workshop, nowS) === 1) return { error: 'farm-workshop-busy' };
    const dep = collectDone(next, workshop, nowS);
    next.batches = { ...(next.batches ?? {}), [workshop]: { r: rec.id, t0: nowS, t1: nowS + rec.s, out: rec.out, qty: rec.qty } };
    return { garden: next, ...(rec.in ? { consume: { key: rec.in, units: rec.n } } : {}), deposit: dep ? [dep] : [], started: 1, worked: [] };
  }
  return { error: 'farm-workshop-bad' };
}
