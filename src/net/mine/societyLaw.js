// @ts-check
import { METALS, ORES, TIER_VALUES } from '../professionLaw.js';

export const SOCIETY_ORE_PACK = 25;
export const SOCIETY_ORE_PRICES = Object.freeze(Object.fromEntries(
  [...METALS.filter((ore) => ore.key !== 'metal:brass'), ...ORES].map((ore) => [ore.key, TIER_VALUES[ore.tier - 1]]),
));

export const SOCIETY_CONTRACTS = Object.freeze({
  'metal:iron': Object.freeze({ n: 400, seals: 40 }), 'metal:copper': Object.freeze({ n: 400, seals: 40 }), 'metal:tin': Object.freeze({ n: 400, seals: 40 }),
  'metal:silver': Object.freeze({ n: 200, seals: 60 }), 'metal:gold': Object.freeze({ n: 150, seals: 70 }), 'metal:platinum': Object.freeze({ n: 100, seals: 80 }),
  'ore:mithril': Object.freeze({ n: 40, seals: 110 }), 'ore:ebony': Object.freeze({ n: 30, seals: 120 }), 'ore:orichalcum': Object.freeze({ n: 30, seals: 120 }),
  'ore:adamantium': Object.freeze({ n: 30, seals: 130 }),
});
export const SOCIETY_ORES = Object.freeze(Object.keys(SOCIETY_CONTRACTS));
export const SOCIETY_OFFERS = 3;

export const SOCIETY_WARES = Object.freeze([
  Object.freeze({ id: 'title:prospector', seals: 150, needs: null, name: 'Prospector' }),
  Object.freeze({ id: 'title:delver', seals: 400, needs: 'title:prospector', name: 'Delver' }),
  Object.freeze({ id: 'title:deepwarden', seals: 900, needs: 'title:delver', name: 'Deepwarden' }),
  Object.freeze({ id: 'title:masteroftheseam', seals: 1800, needs: 'title:deepwarden', name: 'Master of the Seam' }),
  Object.freeze({ id: 'aura:burningstair', seals: 4000, needs: null, name: 'The Burning Stair' }),
]);
export const SOCIETY_TITLES = Object.freeze(SOCIETY_WARES.filter((w) => w.id.startsWith('title:')).map((w) => w.id.slice(6)));
const WARES_MAX = 16;

export function societyWaresHeld(/** @type {unknown} */ s) {
  if (typeof s !== 'string') return [];
  const ids = new Set(/** @type {string[]} */ (SOCIETY_WARES.map((w) => w.id)));
  return [...new Set(s.trim().split(/\s+/).filter((id) => ids.has(id)))].slice(0, WARES_MAX);
}

const hashOf = (/** @type {string} */ s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; };

export function societyOffers(/** @type {string} */ character, /** @type {number} */ day) {
  const weights = SOCIETY_ORES.map((o) => (SOCIETY_CONTRACTS[/** @type {keyof typeof SOCIETY_CONTRACTS} */ (o)].seals >= 100 ? 1 : SOCIETY_CONTRACTS[/** @type {keyof typeof SOCIETY_CONTRACTS} */ (o)].seals >= 60 ? 2 : 4));
  let h = hashOf(`${character}|${day}`);
  const out = [];
  for (let tries = 0; out.length < SOCIETY_OFFERS && tries < 64; tries++) {
    h = Math.imul(h ^ (h >>> 15), 2246822507) >>> 0;
    let r = h % weights.reduce((a, b) => a + b, 0);
    let i = 0;
    while (r >= weights[i]) { r -= weights[i]; i++; }
    if (!out.includes(SOCIETY_ORES[i])) out.push(SOCIETY_ORES[i]);
  }
  return out.map((ore) => ({ ore, ...SOCIETY_CONTRACTS[/** @type {keyof typeof SOCIETY_CONTRACTS} */ (ore)] }));
}

export function societyBuyRefused(/** @type {string} */ id, /** @type {string[]} */ held, /** @type {number} */ seals) {
  const w = SOCIETY_WARES.find((x) => x.id === id);
  if (!w) return 'bad-ware';
  if (held.includes(id)) return 'owned';
  if (w.needs && !held.includes(w.needs)) return 'ladder';
  if (!(seals >= w.seals)) return 'seals-short';
  return null;
}

export const SOCIETY_KIT = Object.freeze([
  Object.freeze({ id: 'drill', name: 'Mining Drill', gold: 1500, per: 1, owned: true }),
  Object.freeze({ id: 'fuel', name: 'Drill Fuel', gold: 250, per: 5, owned: false }),
  Object.freeze({ id: 'lamp', name: 'Mine Lamp', gold: 120, per: 2, owned: false }),
  Object.freeze({ id: 'rod', name: 'Survey Rod', gold: 400, per: 1, owned: true }),
]);
export const SOCIETY_KIT_IDS = Object.freeze(SOCIETY_KIT.map((k) => k.id));
export const SOCIETY_KIT_MAX = 99;
export const SOCIETY_RANK_SHARE = 0.1;
export const societySealsFor = (/** @type {number} */ seals, /** @type {number} */ rank) => Math.round(seals * (1 + SOCIETY_RANK_SHARE * Math.max(0, Math.min(9, rank | 0))));
export const SOCIETY_CONTRACT_REP = 3;
