// @ts-check
import { PATRON_KEEPSAKE_TEMPLATE } from './patronLaw.js';
import { contentOn } from '../mods/contentOff.js';
// Merchant's Counter: the client and the account service run these same rules. A customer's budget, patience and mood
// stay on the service; the client only ever sees counterView.
// The skill ids this law reads (characters/skills.js SKILLS; the tests keep the two in step), so the service need not load the UI.
export const COUNTER_SKILL = Object.freeze({
  Etiquette: 1, Streetwise: 2, Orcish: 4, Harpy: 5, Giantish: 6, Dragonish: 7, Nymph: 8, Daedric: 9,
  Spriggan: 10, Centaurian: 11, Impish: 12, Mercantile: 14,
});
const SKILLS = COUNTER_SKILL;
export const COUNTER_CUSTOMERS = 6;
export const COUNTER_SHIFT_MAX_S = 3600;
export const COUNTER_NEXT_MIN_S = 15;
export const COUNTER_PCT_MIN = 10;
export const COUNTER_PCT_MAX = 200;
export const COUNTER_PCT_STEP = 5;
export const COUNTER_DAY_GOLD = 50_000;
export const COUNTER_OFFERS_MAX = 60;
export const COUNTER_LEAGUE_FACTION = 2004;
export const COUNTER_READ_BLIND = 30;

/** @type {(id: string, skill: number | null, lo: number, hi: number, patience: number, weight: number, homes: number[]) => Readonly<{ id: string, skill: number | null, lo: number, hi: number, patience: number, weight: number, homes: readonly number[] }>} */
const kind = (id, skill, lo, hi, patience, weight, homes) => Object.freeze({ id, skill, lo, hi, patience, weight, homes: Object.freeze(homes) });
export const COUNTER_KINDS = Object.freeze([
  kind('commoner', null, 70, 120, 3, 50, []),
  kind('noble', SKILLS.Etiquette, 100, 160, 2, 20, []),
  kind('rogue', SKILLS.Streetwise, 60, 130, 4, 18, []),
  kind('orc', SKILLS.Orcish, 120, 180, 2, 2, [16, 26]),
  kind('giant', SKILLS.Giantish, 120, 180, 2, 1, [1, 16]),
  kind('centaur', SKILLS.Centaurian, 120, 180, 2, 2, [6, 8, 27]),
  kind('imp', SKILLS.Impish, 120, 180, 2, 1, [7, 57]),
  kind('nymph', SKILLS.Nymph, 120, 180, 2, 1, [9, 12]),
  kind('spriggan', SKILLS.Spriggan, 120, 180, 2, 2, [4, 59]),
  kind('harpy', SKILLS.Harpy, 120, 180, 2, 1, [13, 14]),
  kind('dragonkin', SKILLS.Dragonish, 120, 180, 2, 1, [0, 1]),
  kind('daedra', SKILLS.Daedric, 120, 180, 2, 1, [7, 52]),
]);
const HOME_WEIGHT = 4;
const READ_PICKS = 4096;
const CLIENTELE_SHIFT = 8;
const PLAIN_SKILL = new Set(/** @type {number[]} */ ([SKILLS.Etiquette, SKILLS.Streetwise]));
/** A creature kind speaks a tongue skill; commoners, nobles and rogues do not. @param {{ skill: number | null }} k */
const isCreature = (k) => k.skill !== null && !PLAIN_SKILL.has(k.skill);

export const COUNTER_TITLES = /** @type {ReadonlyArray<readonly [string, number]>} */ (Object.freeze([
  Object.freeze(['peddler', 10_000]),
  Object.freeze(['shopkeeper', 100_000]),
  Object.freeze(['tradesmerchant', 500_000]),
  Object.freeze(['merchantprince', 2_000_000]),
  Object.freeze(['coinsovereign', 10_000_000]),
]));
/** @param {number} total */
export const counterTitlesFor = (total) => COUNTER_TITLES.filter(([, n]) => Number(total) >= n).map(([t]) => t);
/** @param {number} before @param {number} after */
export const counterTitleCrossed = (before, after) => COUNTER_TITLES.find(([, n]) => Number(before) < n && Number(after) >= n)?.[0] ?? null;
/** The next ledger title and its threshold, or null once every title is earned. @param {number} total */
export function counterNextTitle(total) {
  const next = COUNTER_TITLES.find(([, n]) => !(Number(total) >= n));
  return next ? { title: next[0], at: next[1] } : null;
}

export const counterRuns = () => contentOn('merchantCounter');

/** Draws to 0..n-1 from sfc32 over 128 bits of state seeded by `bytes` (16 bytes or more): no 32-bit value is ever the
 *  whole state, so seeing a customer leaves nothing small to search. @param {ArrayLike<number>} bytes */
function counterStream(bytes) {
  if (!bytes || bytes.length < 16) throw new Error('counter draw needs 16 bytes');
  const word = (/** @type {number} */ i) => ((bytes[i] << 24) | (bytes[i + 1] << 16) | (bytes[i + 2] << 8) | bytes[i + 3]) >>> 0;
  let a = word(0), b = word(4), c = word(8), d = word(12);
  const next = () => {
    const out = (((a + b) >>> 0) + d) >>> 0;
    d = (d + 1) >>> 0;
    a = b ^ (b >>> 9);
    b = (c + (c << 3)) >>> 0;
    c = (((c << 21) | (c >>> 11)) + out) >>> 0;
    return out;
  };
  for (let i = 0; i < 16; i++) next();
  return (/** @type {number} */ n) => next() % n;
}
const clamp = (/** @type {number} */ n, /** @type {number} */ lo, /** @type {number} */ hi) => Math.max(lo, Math.min(hi, n));
const down5 = (/** @type {number} */ n) => Math.floor(n / COUNTER_PCT_STEP) * COUNTER_PCT_STEP;

/** @param {any} item */
export const counterTakes = (item) => !!item && typeof item === 'object' && !item.questItem && !item.livingKeepsake
  && item.templateIndex !== PATRON_KEEPSAKE_TEMPLATE && item.stolen !== true
  && !(Array.isArray(item.socketBought) ? item.socketBought.length : item.socketBought)
  && (item.counterBought !== true || (typeof item.counterPaid === 'number' && Number.isFinite(item.counterPaid)));
/** @param {any} item @param {number} worth */
export const counterPriceCap = (item, worth) => item?.counterBought === true && Number.isFinite(item.counterPaid)
  ? Math.min(2 * worth, item.counterPaid) : 2 * worth;

/** @param {any} save */
export function counterSkills(save) {
  const raw = Array.isArray(save?.skills) ? save.skills : [];
  const skills = Array.from({ length: 35 }, (_, i) => clamp(Math.trunc(Number(raw[i])) || 0, 0, 100));
  const p = Number(save?.stats?.personality);
  const g = save?.modData?.BunnyGuilds?.merchants;
  return {
    merc: skills[COUNTER_SKILL.Mercantile], personality: Number.isFinite(p) ? p : 50, skills,
    rank: g ? clamp(Math.trunc(Number(g.rank)) || 0, 0, 9) : 0, member: !!g,
  };
}
/** @param {any} skills @param {number | null} id */
const skillOf = (skills, id) => (id === null ? 0 : clamp(Math.trunc(Number(skills?.skills?.[id])) || 0, 0, 100));
/** The skill that reads and sways this kind: its own, or Mercantile for commoners. @param {any} k @param {any} skills */
const socialOf = (k, skills) => (k.skill === null ? clamp(Number(skills?.merc) || 0, 0, 100) : skillOf(skills, k.skill));
const kindOf = (/** @type {string} */ id) => COUNTER_KINDS.find((k) => k.id === id) ?? COUNTER_KINDS[0];

// Each customer is drawn from `bytes`, 16 fresh random bytes the service draws when it deals them and never sends; it
// keeps the customer it dealt, so nothing needs to replay the draw. The law stays deterministic over the bytes it is
// given, so tests pass fixed ones. `res` is the service's own fresh draw, only echoed: it ties a look to nothing secret.
// `shop` is the house's draw input (counterShopLaw.js counterShopDraw): clientele shifts every budget range up 8 points a
// step and brings more nobles; `budget` (0..10) and `noble` (x0.25..2) are the market stall's place and market-day inputs
// (counterStallLaw.js stallDrawOf), neutral at home; the sign doubles the creature kinds' weight, half again for kinds from outside the region.
/** @param {{ bytes: ArrayLike<number>, index: number, res: number, region: number, shelf: { id: string, worth: number, cap: number }[], headroom: number, skills: any, shop?: { clientele: number, sign: boolean, budget?: number, noble?: number } }} o */
export function dealCustomer({ bytes, index, res, region, shelf, headroom, skills, shop = { clientele: 0, sign: false } }) {
  const fit = (shelf ?? []).filter((r) => r.cap <= headroom);
  if (!fit.length) return null;
  const draw = counterStream(bytes);
  const clientele = clamp(Math.trunc(Number(shop?.clientele)) || 0, 0, 2);
  const extra = clamp(Math.trunc(Number(shop?.budget)) || 0, 0, 10);
  const nobleW = Number.isFinite(Number(shop?.noble)) && shop?.noble !== undefined ? clamp(Number(shop.noble), 0.25, 2) : 1;
  const weights = COUNTER_KINDS.map((k) => {
    const home = k.homes.includes(region);
    let w = k.weight * (home ? HOME_WEIGHT : 1);
    if (k.id === 'noble') w *= (1 + 0.5 * clientele) * nobleW;
    if (shop?.sign && isCreature(k)) w *= home ? 2 : 3;
    return w;
  });
  let pick = draw(weights.reduce((a, b) => a + b, 0));
  let ki = 0;
  while (pick >= weights[ki]) pick -= weights[ki++];
  const k = COUNTER_KINDS[ki];
  const row = fit[draw(fit.length)];
  const merc = clamp(Number(skills?.merc) || 0, 0, 100);
  const personality = Number.isFinite(Number(skills?.personality)) ? Number(skills.personality) : 50;
  const sway = Math.floor(merc / 5) + (Number(skills?.rank) || 0) + Math.floor((personality - 50) / 10);
  const budget = clamp(k.lo + CLIENTELE_SHIFT * clientele + extra + draw(k.hi - k.lo + 1) + sway, COUNTER_PCT_MIN, COUNTER_PCT_MAX);
  const mood = draw(21);
  const own = socialOf(k, skills);
  const patience = Math.max(1, k.patience + (own >= 50 ? 1 : 0) - (isCreature(k) && own < COUNTER_READ_BLIND ? 1 : 0));
  // The opening offer is 55%-80% of the budget, so it tells the player little about where the budget lies.
  const offer = Math.max(COUNTER_PCT_MIN, down5(Math.floor(budget * (55 + draw(26)) / 100)));
  // Where the read's window sits around the budget: hidden, never in counterView.
  const readPick = draw(READ_PICKS) / READ_PICKS;
  return { index, kind: k.id, want: row.id, worth: row.worth, cap: row.cap, budget, patience, mood, offer, readPick, res: res >>> 0 };
}

/** @param {any} c @param {any} pct */
export function askCustomer(c, pct) {
  if (!Number.isInteger(pct) || pct < COUNTER_PCT_MIN || pct > COUNTER_PCT_MAX || pct % COUNTER_PCT_STEP) return { error: 'counter-bad' };
  if (pct <= c.budget) return { outcome: 'sale', pct };
  if (pct <= c.budget + c.mood && c.patience > 1) {
    const offer = down5(c.offer + (c.budget - c.offer) / 2);
    return { outcome: 'counter', offer, customer: { ...c, patience: c.patience - 1, offer } };
  }
  return { outcome: 'walk' };
}

/** @param {number} cap @param {number} worth @param {number} pct */
export const counterGold = (cap, worth, pct) => Math.min(cap, Math.round(worth * pct / 100));

/** @param {any} c @param {any} skills @returns {{ lo: number, hi: number } | null} */
export function counterRead(c, skills) {
  const k = kindOf(c.kind);
  if (isCreature(k) && skillOf(skills, k.skill) < COUNTER_READ_BLIND) return null;
  const merc = clamp(Number(skills?.merc) || 0, 0, 100);
  const raw = Math.max(10, 60 - Math.floor((merc + socialOf(k, skills)) / 4));
  const w = Math.ceil(raw / COUNTER_PCT_STEP) * COUNTER_PCT_STEP;
  const top = down5(c.budget);
  const bottom = Math.ceil((c.budget - w) / COUNTER_PCT_STEP) * COUNTER_PCT_STEP;
  const steps = (top - bottom) / COUNTER_PCT_STEP + 1;
  let lo = bottom + Math.min(steps - 1, Math.floor(clamp(Number(c.readPick) || 0, 0, 1) * steps)) * COUNTER_PCT_STEP;
  lo = clamp(lo, COUNTER_PCT_MIN, COUNTER_PCT_MAX - w);
  return { lo, hi: lo + w };
}

/** @param {any} c @param {any} skills */
export const counterView = (c, skills) => ({ index: c.index, kind: c.kind, want: c.want, worth: c.worth, offer: c.offer, read: counterRead(c, skills), res: c.res });

// Merchants' League members earn half again as much reputation from a counter sale, rounded up (as Bards earn more at the
// tavern): a good sale gives 2 instead of 1, a streak's sale 3 instead of 2.
export const COUNTER_MEMBER_REP_SHARE = 0.5;
/** @param {number} pct @param {number} streak @param {boolean} [member] */
export function counterRep(pct, streak, member = false) {
  const base = pct >= 100 ? (streak >= 3 ? 2 : 1) : 0;
  return member ? Math.ceil(base * (1 + COUNTER_MEMBER_REP_SHARE)) : base;
}
