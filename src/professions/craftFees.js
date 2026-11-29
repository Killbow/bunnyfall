// @ts-check
import { recipeById } from '../net/recipeLaw.js';
import { potionById } from '../net/alchemyLaw.js';
import { materialOf } from '../net/professionLaw.js';
import { mintPiece } from './smithItems.js';
import { itemValueOf } from '../items/itemTemplates.js';

export const FEE_SHARE = 0.1;
const PRICE_PROVENANCE = '0000000000000000';

export function valueFee(value, ceiling) {
  if (!(ceiling > 0)) return 0;
  const v = Number(value);
  return Math.min(ceiling, Math.max(1, Math.round((Number.isFinite(v) && v > 0 ? v : 0) * FEE_SHARE)));
}

export function recipeValue(recipeId) {
  if (!recipeById(recipeId)) return 0;
  try {
    const it = mintPiece({ recipe: recipeId, quality: 1, seed: 1 }, PRICE_PROVENANCE);
    return it ? itemValueOf(it) * Math.max(1, Number(it.stackCount) || 1) : 0;
  } catch { return 0; }
}

export const materialValue = (key, count = 1) => (materialOf(key, () => 1)?.value ?? 0) * Math.max(1, Number(count) || 1);

export const potionValue = (potion) => potionById(potion)?.price ?? 0;

export const pricedStation = (station, value) => (station ? { ...station, fee: valueFee(value, station.fee) } : station);

export const itemFeeValue = (item) => (item ? itemValueOf(item) : 0);
