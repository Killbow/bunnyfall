// @ts-check
import { farmWeek } from '../farmProgressLaw.js';
import { FARM_SEED_IDS } from './cropLaw.js';
import { sackLifeOf } from './herdLaw.js';

export const SACK_LIFE_S = 15 * 60;
export const SACKS_MAX = 500;
export const CARRY_MAX = 4;
export const SACK_GATHER_M = 2.2;

export const liveSacks = (garden, nowS) => { const life = sackLifeOf(garden, nowS, SACK_LIFE_S); return (garden?.sacks ?? []).filter((s) => nowS - s.t < life); };

export function wagonCargo(garden, nowS) {
  const c = garden?.cargo, week = farmWeek(nowS), zero = Object.fromEntries(FARM_SEED_IDS.map((k) => [k, 0]));
  return c && c.week === week ? { ...zero, ...c } : { week, ...zero };
}
export const cargoTotal = (cargo) => FARM_SEED_IDS.reduce((n, k) => n + (cargo[k] ?? 0), 0);

export function validHaul(garden) {
  const int = (n, max) => Number.isSafeInteger(n) && n >= 0 && n <= max;
  if (garden.sacks !== undefined && !(Array.isArray(garden.sacks) && garden.sacks.length <= SACKS_MAX && garden.sacks.every((s) =>
    s && int(s.id, 2147483647) && FARM_SEED_IDS.includes(s.crop) && int(s.qty, 1000) && int(s.bed, 65535) && int(s.t, 2 ** 40)))) return false;
  if (garden.cargo !== undefined && !(garden.cargo && int(garden.cargo.week, 2 ** 31) && Object.keys(garden.cargo).every((k) => k === 'week' || (FARM_SEED_IDS.includes(k) && int(garden.cargo[k], 2147483647))))) return false;
  return garden.nextSack === undefined || int(garden.nextSack, 2147483647);
}

export function laySacks(next, harvests, nowS) {
  if (!harvests.length) return;
  const sacks = liveSacks(next, nowS);
  let id = next.nextSack ?? 1;
  for (const h of harvests) { sacks.push({ id, crop: h.crop, qty: h.qty, bed: h.bed, t: nowS }); id = id >= 2147483647 ? 1 : id + 1; }
  next.sacks = sacks.slice(-SACKS_MAX); next.nextSack = id;
}

export function stepFarmHaul(garden, ids, nowS) {
  if (!Array.isArray(ids) || !ids.length || ids.length > CARRY_MAX || new Set(ids).size !== ids.length || !ids.every((i) => Number.isSafeInteger(i))) return { error: 'farm-haul-bad' };
  const live = liveSacks(garden, nowS), taken = live.filter((s) => ids.includes(s.id));
  if (taken.length !== ids.length) return { error: 'farm-haul-gone' };
  const next = structuredClone(garden), cargo = { ...wagonCargo(garden, nowS) };
  for (const s of taken) cargo[s.crop] = Math.min(2147483647, cargo[s.crop] + s.qty);
  next.sacks = live.filter((s) => !ids.includes(s.id)); next.cargo = cargo;
  return { garden: next, worked: [...new Set(taken.map((s) => s.bed))], hauled: taken.reduce((n, s) => n + s.qty, 0) };
}
