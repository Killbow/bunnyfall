// @ts-check
// Tides are a pure function of the week and a salt, so the client, service, and relay roll the same Tide.
import { gateHash } from './gateLaw.js';
import { kingdomOf, isMarch, isFreeLand, KINGDOMS } from './kingdomLaw.js';

// Distinct from GATE_SALT and NODE_SALT so the Tide rolls never share their streams.
export const TIDE_SALT = 0x71de;
export const TIDES = Object.freeze([
  Object.freeze({ id: 'calm', name: 'Calm', weight: 40 }),
  Object.freeze({ id: 'harvest', name: 'Harvest', weight: 10 }),
  Object.freeze({ id: 'blight', name: 'Blight', weight: 5 }),
  Object.freeze({ id: 'plague', name: 'Plague', weight: 5 }),
  Object.freeze({ id: 'orcs', name: 'Orc Raids', weight: 10 }),
  Object.freeze({ id: 'daedra', name: 'Daedric Incursion', weight: 10 }),
  Object.freeze({ id: 'wedding', name: 'Royal Wedding', weight: 5 }),
  Object.freeze({ id: 'bandits', name: 'Bandit Summer', weight: 5 }),
  Object.freeze({ id: 'storms', name: 'Storm Season', weight: 5 }),
  Object.freeze({ id: 'revolt', name: 'Tax Revolt', weight: 5 }),
]);
const TIDE_BY_ID = new Map(TIDES.map((t) => [t.id, t]));
export const TIDE_LANDS = Object.freeze(['daggerfall', 'wayrest', 'sentinel', 'marches', 'free']);
export const tideLandName = (land) => (KINGDOMS[land] ? `the Kingdom of ${KINGDOMS[land].name}` : land === 'marches' ? 'the Marches' : land === 'free' ? 'the Free Lands' : null);
export const tideLandOf = (region) => kingdomOf(region) ?? (isMarch(region) ? 'marches' : isFreeLand(region) ? 'free' : null);
export function tideOf(week, land) {
  const i = TIDE_LANDS.indexOf(land);
  if (i < 0 || !Number.isSafeInteger(week)) return 'calm';
  let r = gateHash(TIDE_SALT, week, i) % 100;
  for (const t of TIDES) {
    if (r < t.weight) return t.id;
    r -= t.weight;
  }
  return 'calm';
}
export const tideAt = (week, region, counted) => (counted ? tideOf(week, tideLandOf(region)) : 'calm');
export const tideName = (id) => TIDE_BY_ID.get(id)?.name ?? null;

export const TIDE_EFFECTS = Object.freeze({
  harvestYield: 1.25, blightYield: 0.75,
  plagueWatch: 0.5, plagueFestival: 2,
  orcsCampInfluence: 50, orcsCampsDay: 5, orcsInfluenceWeek: 250,
  daedraGates: 2,
  weddingFestival: 0.5, weddingStanding: 3,
  banditsCourier: 2,
  stormsFish: 1.5, stormsSea: 1.5,
  revoltTithe: 5, revoltStanding: -3,
});
export const TIDE_WORDS = Object.freeze({
  calm: 'Nothing stirs.',
  harvest: 'Gathering yields a quarter more.',
  blight: 'Herbs and wood yield a quarter less.',
  plague: 'The Watch counts half, and Festivals cost double.',
  orcs: 'Each World of Daggerfall camp cleared gives your guild 50 influence at its seat in the region (up to 5 camps a day, 250 influence a week).',
  daedra: 'Gate kills give double influence and double Imperial Argents.',
  wedding: 'Festivals cost half, and every held seat gains 3 Standing.',
  bandits: 'Couriers into the land take twice as long.',
  storms: 'Fishing yields half again, and the sea is slow.',
  revolt: 'A Tithe above 5% costs 3 Standing more.',
});
export function tideLine(region, now, next) {
  const land = tideLandName(tideLandOf(region));
  if (!land || !now) return null;
  return `The Tide in ${land} this week: ${tideName(now)}. ${TIDE_WORDS[now][0].toLowerCase()}${TIDE_WORDS[now].slice(1)}${next ? ` Next week: ${tideName(next)}.` : ''}`;
}
export const HARVEST_KINDS = Object.freeze(['herb', 'food', 'tree', 'vein', 'boulder']);
export function tideYield(tide, kind) {
  if (tide === 'harvest' && HARVEST_KINDS.includes(kind)) return TIDE_EFFECTS.harvestYield;
  if (tide === 'blight' && (kind === 'herb' || kind === 'tree')) return TIDE_EFFECTS.blightYield;
  if (tide === 'storms' && kind === 'haul') return TIDE_EFFECTS.stormsFish;
  return 1;
}
export const tideCourier = (tide) => (tide === 'bandits' ? TIDE_EFFECTS.banditsCourier : 1);
