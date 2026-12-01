// @ts-check
import { CARPENTRY_RECIPES, WOOD_MATERIAL, STAFF_TEMPLATE, SHORT_BOW_TEMPLATE, LONG_BOW_TEMPLATE } from './recipeLaw.js';
import { CROSSBOW_TEMPLATE } from '../characters/crossbowIds.js';
import { temperRecipeOf } from './temperLaw.js';
import { trackOf } from './professionLaw.js';

// The game previews and the account service rolls this share; it stays under 1 so craft then salvage never profits.
export const GEAR_SALVAGE_SHARE = 0.4;
export const SALVAGE_XP_PER_TIER = 3;
export const SALVAGE_BATCH_MAX = 40;

const WEAPONS = 'Weapons', ARMOR = 'Armor';
const WOOD_TEMPLATES = Object.freeze([STAFF_TEMPLATE, SHORT_BOW_TEMPLATE, LONG_BOW_TEMPLATE, CROSSBOW_TEMPLATE]);
// Found wood weapons can be Dwarven, Orcish or Daedric, which no wood is: they break as the best wood below them.
const woodRecipeMaterial = (m) => Math.max(0, ...Object.values(WOOD_MATERIAL).filter((w) => w <= m));

/**
 * @param {{ templateIndex?: number, material?: number, group?: string, recipe?: string } | null | undefined} item
 */
export function salvageRecipeOf(item) {
  if (!item || typeof item.templateIndex !== 'number') return null;
  const r = temperRecipeOf(item);
  if (r) return r;
  if (item.group === WEAPONS && WOOD_TEMPLATES.includes(item.templateIndex)) {
    const m = woodRecipeMaterial(item.material ?? 0);
    return CARPENTRY_RECIPES.find((c) => c.templateIndex === item.templateIndex && c.material === m) ?? null;
  }
  return null;
}

export function salvageDescriptor(item) {
  const max = Number(item?.maxCondition) || 0, cur = Number(item?.currentCondition);
  const c = max > 0 && Number.isFinite(cur) ? Math.max(0, Math.min(1, cur / max)) : 1;
  return { t: item?.templateIndex, m: item?.material ?? 0, g: item?.group ?? '', c: Math.round(c * 100) / 100 };
}

export const descriptorItem = (d) => ({ templateIndex: d?.t, material: d?.m, group: d?.g });

export function descriptorOk(d) {
  return !!d && Number.isInteger(d.t) && d.t >= 0 && d.t < 4096 && Number.isInteger(d.m) && d.m >= 0 && d.m < 65536
    && typeof d.g === 'string' && d.g.length <= 32 && typeof d.c === 'number' && d.c >= 0 && d.c <= 1;
}

export const salvageConditionShare = (c) => 0.5 + 0.5 * Math.max(0, Math.min(1, Number.isFinite(c) ? c : 1));

/**
 * @param {any} r
 * @param {number} [c]
 */
export function expectedYield(r, c = 1) {
  if (!r?.inputs) return [];
  const k = GEAR_SALVAGE_SHARE * salvageConditionShare(c);
  return r.inputs.map((i) => ({ key: i.key, n: i.n * k })).filter((y) => y.n > 0);
}

export const roundAtRandom = (x, u) => Math.floor(x) + (u < x - Math.floor(x) ? 1 : 0);

/**
 * @param {any[]} descriptors
 * @param {() => number} rand
 * @returns {{ yields: { key: string, n: number }[], xp: Record<string, number>, broken: number }}
 */
export function rollSalvage(descriptors, rand) {
  const total = new Map();
  /** @type {Record<string, number>} */
  const xp = {};
  let broken = 0;
  for (const d of descriptors) {
    const r = salvageRecipeOf(descriptorItem(d));
    if (!r) continue;
    broken++;
    for (const y of expectedYield(r, d.c)) {
      const n = roundAtRandom(y.n, rand());
      if (n > 0) total.set(y.key, (total.get(y.key) ?? 0) + n);
    }
    const track = trackOf(r.profession);
    xp[track] = (xp[track] ?? 0) + SALVAGE_XP_PER_TIER * Math.max(1, r.tier ?? 1);
  }
  return { yields: [...total].map(([key, n]) => ({ key, n })), xp, broken };
}

export function previewSalvage(items) {
  const total = new Map();
  for (const it of items) {
    const r = salvageRecipeOf(it);
    if (!r) continue;
    for (const y of expectedYield(r, salvageDescriptor(it).c)) total.set(y.key, (total.get(y.key) ?? 0) + y.n);
  }
  return [...total].map(([key, n]) => ({ key, n: Math.round(n * 10) / 10 }));
}

