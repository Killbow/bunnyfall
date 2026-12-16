// @ts-check
import { materialOf } from './professionLaw.js';
import { BLIGHT_PUSH_PX } from './blightLaw.js';

export const TROOPS = Object.freeze([
  Object.freeze({ key: 'spear', name: 'Spearmen', one: 'Spearman', gold: 300, upkeep: Object.freeze({ food: 1 }), note: 'Hold the streets and gates' }),
  Object.freeze({ key: 'xbow', name: 'Crossbowmen', one: 'Crossbowman', gold: 450, upkeep: Object.freeze({ food: 1, planks: 1 }), note: 'Planks for bolts' }),
  Object.freeze({ key: 'knight', name: 'Knights', one: 'Knight', gold: 1200, upkeep: Object.freeze({ food: 2, ingots: 1 }), note: 'Ingots for steel' }),
  Object.freeze({ key: 'mage', name: 'Battlemages', one: 'Battlemage', gold: 1500, upkeep: Object.freeze({ food: 1, herbs: 1 }), note: 'Herbs for their spells' }),
  Object.freeze({ key: 'healer', name: 'Healers', one: 'Healer', gold: 1000, upkeep: Object.freeze({ food: 1, herbs: 1 }), note: 'Herbs for their salves' }),
]);
export const TROOP_KEYS = Object.freeze(TROOPS.map((t) => t.key));
const BY_KEY = new Map(TROOPS.map((t) => [t.key, t]));
export const troopOf = (k) => BY_KEY.get(k) ?? null;

export const GARRISON_MAX = Object.freeze({ company: 12, charter: 60 });
export const RECRUIT_MAX = 10;

export const SUPPLIES = Object.freeze([
  Object.freeze({ key: 'food', name: 'Food' }), Object.freeze({ key: 'ingots', name: 'Ingots' }),
  Object.freeze({ key: 'planks', name: 'Planks' }), Object.freeze({ key: 'herbs', name: 'Herbs' }),
]);
export function supplyOf(material) {
  if (typeof material !== 'string') return null;
  if (material.startsWith('ingot:')) return 'ingots';
  if (material.startsWith('plank:')) return 'planks';
  // A plant key needs the tier function, or materialOf throws.
  const fam = materialOf(material, () => 1)?.family;
  return fam === 'food' ? 'food' : fam === 'herbs' ? 'herbs' : null;
}

export const ROUTES = Object.freeze([
  Object.freeze({ key: 'palace', name: 'Palace ring' }), Object.freeze({ key: 'gate', name: 'Gate to market' }),
  Object.freeze({ key: 'temple', name: 'Temple and market' }), Object.freeze({ key: 'streets', name: 'Back streets' }),
]);
export const ROUTE_KEYS = Object.freeze(ROUTES.map((r) => r.key));
export const ROUTE_SHOWN_MAX = 4;

export const MARCH_PUSH_PER_TEN = 1;
export const MARCH_PUSH_MAX = 3;
export const MARCH_LOSS = 0.1;

// Each troop type's role, in one table for tuning (work/L1-garrison-roles.md). push: weight toward the march's
// push; saves: losses a marching head prevents; reach: px of the town's watch ring per head on patrol; slow: px a
// day of blight growth held off in the garrison's sector per head on patrol.
export const TROOP_ROLES = Object.freeze({
  spear: Object.freeze({ push: 1, saves: 0, reach: 0, slow: 0 }),
  xbow: Object.freeze({ push: 1, saves: 0, reach: 1, slow: 0 }),
  knight: Object.freeze({ push: 2, saves: 0, reach: 0, slow: 0 }),
  mage: Object.freeze({ push: 1, saves: 0, reach: 0, slow: 0.1 }),
  healer: Object.freeze({ push: 0, saves: 1, reach: 0, slow: 0 }),
});
export const PATROL_REACH_MAX = 6;
export const PATROL_SLOW_MAX = 0.6;
// The march takes fighters first, healers with them; the patrol takes the rest, crossbows and mages first.
export const MARCH_ORDER = Object.freeze(['knight', 'spear', 'healer', 'mage', 'xbow']);
export const PATROL_ORDER = Object.freeze(['xbow', 'mage', 'spear', 'knight', 'healer']);
export const LOSS_ORDER = Object.freeze(['spear', 'xbow', 'mage', 'knight', 'healer']);

const take = (pool, order, n) => {
  const mix = troopsOf({});
  let left = Math.max(0, Math.floor(Number(n) || 0));
  for (const k of order) { const m = Math.min(pool[k], left); mix[k] = m; pool[k] -= m; left -= m; }
  return mix;
};
/** Which heads march when `n` are ordered to the front. */
export const marchMix = (troops, n) => take(troopsOf(troops), MARCH_ORDER, n);
/** Which heads walk the routes: the ones the march leaves, crossbows and mages first. */
export function patrolMix(troops, orders) {
  const o = ordersOf(orders);
  const pool = troopsOf(troops);
  take(pool, MARCH_ORDER, o.march);
  return take(pool, PATROL_ORDER, ROUTE_KEYS.reduce((a, k) => a + o.routes[k], 0));
}
// A bare number is an all-spear march, the rule before roles.
const mixOf = (m) => (typeof m === 'number' ? troopsOf({ spear: m }) : troopsOf(m));
const roleSum = (mix, field) => TROOP_KEYS.reduce((a, k) => a + mix[k] * TROOP_ROLES[k][field], 0);
export const marchPushPx = (m) => { const w = roleSum(mixOf(m), 'push'); return w > 0 ? BLIGHT_PUSH_PX * Math.min(MARCH_PUSH_MAX, (w / 10) * MARCH_PUSH_PER_TEN) : 0; };
const marchLossBase = (mix) => { const n = troopTotal(mix); return n > 0 ? Math.max(1, Math.ceil(n * MARCH_LOSS)) : 0; };
export const marchSaved = (m) => { const mix = mixOf(m); return Math.min(marchLossBase(mix), roleSum(mix, 'saves')); };
export const marchLoss = (m) => { const mix = mixOf(m); return marchLossBase(mix) - marchSaved(mix); };
export const patrolReachPx = (troops, orders) => Math.min(PATROL_REACH_MAX, roleSum(patrolMix(troops, orders), 'reach'));
export const patrolSlowPx = (troops, orders) => Math.min(PATROL_SLOW_MAX, Math.round(roleSum(patrolMix(troops, orders), 'slow') * 100) / 100);

export const GARRISON_DAYS_MAX = 14;

const int = (v) => (Number.isSafeInteger(v) && v > 0 ? v : 0);
export const troopsOf = (raw) => Object.fromEntries(TROOP_KEYS.map((k) => [k, int(raw?.[k])]));
export const troopTotal = (t) => TROOP_KEYS.reduce((a, k) => a + int(t?.[k]), 0);
export const ordersOf = (raw) => ({ routes: Object.fromEntries(ROUTE_KEYS.map((k) => [k, int(raw?.routes?.[k])])), march: int(raw?.march) });
export const orderedTotal = (o) => ROUTE_KEYS.reduce((a, k) => a + o.routes[k], 0) + o.march;

export function upkeepOf(troops) {
  const need = { food: 0, ingots: 0, planks: 0, herbs: 0 };
  for (const t of TROOPS) for (const [s, n] of Object.entries(t.upkeep)) need[s] += int(troops?.[t.key]) * n;
  return need;
}

export function garrisonDay(troops, have, march = 0) {
  const need = upkeepOf(troops);
  const eaten = {}, short = {};
  for (const s of Object.keys(need)) { eaten[s] = Math.min(need[s], int(have?.[s])); short[s] = eaten[s] < need[s]; }
  const out = troopsOf(troops);
  let deserted = 0;
  for (const t of TROOPS) {
    if (!out[t.key]) continue;
    if (Object.keys(t.upkeep).some((s) => short[s])) { const d = Math.ceil(out[t.key] / 2); out[t.key] -= d; deserted += d; }
  }
  // The march is drawn from the soldiers who stayed; its dead come from the march, spearmen first.
  const mix = marchMix(out, march);
  const pushPx = marchPushPx(mix), saved = marchSaved(mix);
  let lost = marchLoss(mix);
  const dead = lost;
  for (const k of LOSS_ORDER) { const n = Math.min(mix[k], lost); out[k] -= n; lost -= n; if (!lost) break; }
  return { eaten, troops: out, deserted, lost: dead, marched: troopTotal(mix), pushPx, saved };
}

export function ordersFit(orders, total) {
  const o = { routes: { ...orders.routes }, march: orders.march };
  let over = orderedTotal(o) - total;
  if (over > 0) { const n = Math.min(o.march, over); o.march -= n; over -= n; }
  for (const k of [...ROUTE_KEYS].reverse()) { if (over <= 0) break; const n = Math.min(o.routes[k], over); o.routes[k] -= n; over -= n; }
  return o;
}

export function dismissFit(troops, orders, key, n) {
  const t = troopsOf(troops);
  if (!troopOf(key) || !Number.isSafeInteger(n) || n < 1 || n > t[key]) return null;
  t[key] -= n;
  const was = ordersOf(orders);
  const o = ordersFit(was, troopTotal(t));
  const recalled = { routes: Object.fromEntries(ROUTE_KEYS.map((k) => [k, was.routes[k] - o.routes[k]])), march: was.march - o.march };
  return { troops: t, orders: o, recalled };
}

export function supplyDays(troops, have) {
  const need = upkeepOf(troops);
  let days = Infinity;
  for (const [s, n] of Object.entries(need)) if (n > 0) days = Math.min(days, Math.floor(int(have?.[s]) / n));
  return days;
}

export const GARRISON_WORDS = Object.freeze({
  'garrison-rank': 'Only the Captain and the Officers recruit, dismiss, and give orders.',
  'garrison-no-hall': 'Your Company needs a hall to keep a guard.',
  'garrison-no-charter': 'Your Company is in no City Charter.',
  'garrison-full': 'The garrison has no room for that many.',
  'garrison-gold': 'Your Company\'s treasury does not hold enough gold.',
  'garrison-empty': 'The garrison has no soldiers yet.',
  'garrison-too-many': 'There are not that many soldiers to give orders to.',
  'garrison-no-front': 'Rodney\'s blight could not be found from here. Try again in a moment.',
  'garrison-few': 'The garrison does not have that many of those soldiers.',
  'garrison-changed': 'The garrison just changed. Check it and try again.',
  'garrison-bad': 'That garrison request was not understood.',
});
export const garrisonWordText = (error) => GARRISON_WORDS[error] ?? 'The garrison could not be changed just now.';
