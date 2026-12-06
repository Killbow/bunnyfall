// @ts-check
// A hidden boss's waking: an `all`/`any` tree of conditions the player meets at its site (the hour, the weather,
// Masser's face, an item carried, a thing used, a quest step). Pure: the boss host builds the context from the game
// and asks the relay to wake the boss once it holds. Card: tools/codex/cards/bestiary-hidden-bosses.md.

/** The weather names a waking may name (world/weather.js WEATHER_TYPES; tools/bestiary.test.mjs keeps them equal). */
export const WAKING_WEATHER = Object.freeze(['sunny', 'cloudy', 'overcast', 'fog', 'rain', 'thunder', 'snow', 'sandstorm']);
/** Masser's faces (world/gameDate.js LUNAR_PHASES: New 0, waxing 1-3, Full 4, waning 5-7). */
export const WAKING_MOONS = Object.freeze(['full', 'new', 'waxing', 'waning']);
export const WAKING_KEYS = Object.freeze(['all', 'any', 'atSite', 'hour', 'weather', 'moon', 'carries', 'uses', 'questStep']);
export const WAKING_DEPTH_MAX = 4;
export const WAKING_BRANCH_MAX = 8;
const KEY_RE = /^[a-z][a-z0-9-]{0,47}$/;

/** @typedef {{ atSite?: boolean, hour?: number, weather?: string|null, moon?: number|null,
 *   carries?: (key: string) => boolean, uses?: (key: string) => boolean, questStep?: (step: string) => boolean }} WakingCtx */

const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const hourOk = (h) => Number.isInteger(h) && h >= 0 && h <= 23;

/** Whether a waking tree is well formed. @param {any} w @param {number} [depth] */
export function wakingOk(w, depth = 0) {
  if (!isObj(w) || depth > WAKING_DEPTH_MAX) return false;
  const keys = Object.keys(w);
  if (keys.length !== 1 || !WAKING_KEYS.includes(keys[0])) return false;
  const [k] = keys, v = w[k];
  if (k === 'all' || k === 'any') return Array.isArray(v) && v.length > 0 && v.length <= WAKING_BRANCH_MAX && v.every((c) => wakingOk(c, depth + 1));
  if (k === 'atSite') return v === true;
  if (k === 'hour') return Array.isArray(v) && v.length === 2 && hourOk(v[0]) && hourOk(v[1]);
  if (k === 'weather') return Array.isArray(v) && v.length > 0 && v.every((n) => WAKING_WEATHER.includes(n));
  if (k === 'moon') return WAKING_MOONS.includes(v);
  return typeof v === 'string' && KEY_RE.test(v);   // carries, uses, questStep
}

/** Whether Masser's phase (0-7) shows a face. @param {string} face @param {number|null|undefined} phase */
export function moonShows(face, phase) {
  if (!Number.isInteger(phase) || phase < 0 || phase > 7) return false;
  if (face === 'full') return phase === 4;
  if (face === 'new') return phase === 0;
  if (face === 'waxing') return phase >= 1 && phase <= 3;
  return face === 'waning' && phase >= 5;
}

/** Whether an hour of the day (0-24) falls in [from, to], whole hours, wrapping past midnight when from > to.
 *  @param {[number, number]} span @param {number|undefined} hour */
export function hourIn([from, to], hour) {
  if (!Number.isFinite(hour)) return false;
  const h = Math.floor(/** @type {number} */ (hour)) % 24;
  return from <= to ? h >= from && h <= to : h >= from || h <= to;
}

/**
 * Whether a waking holds now. A malformed tree never holds.
 * @param {any} w
 * @param {WakingCtx} ctx
 * @returns {boolean}
 */
export function wakingHolds(w, ctx) {
  if (!isObj(w)) return false;
  const [k] = Object.keys(w), v = w[k];
  switch (k) {
    case 'all': return Array.isArray(v) && v.length > 0 && v.every((c) => wakingHolds(c, ctx));
    case 'any': return Array.isArray(v) && v.some((c) => wakingHolds(c, ctx));
    case 'atSite': return ctx.atSite === true;
    case 'hour': return Array.isArray(v) && hourIn(/** @type {[number, number]} */ (v), ctx.hour);
    case 'weather': return Array.isArray(v) && typeof ctx.weather === 'string' && v.includes(ctx.weather);
    case 'moon': return moonShows(v, ctx.moon);
    case 'carries': return ctx.carries?.(v) === true;
    case 'uses': return ctx.uses?.(v) === true;
    case 'questStep': return ctx.questStep?.(v) === true;
    default: return false;
  }
}

/** Every key a waking names under one condition (the `uses` keys the host places a thing to use for).
 *  @param {any} w @param {string} kind @returns {string[]} */
export function wakingNames(w, kind) {
  if (!isObj(w)) return [];
  const [k] = Object.keys(w), v = w[k];
  if (k === 'all' || k === 'any') return Array.isArray(v) ? [...new Set(v.flatMap((c) => wakingNames(c, kind)))] : [];
  return k === kind && typeof v === 'string' ? [v] : [];
}
