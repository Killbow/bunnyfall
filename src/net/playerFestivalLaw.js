// @ts-check
// Both ends read this law: server-account/src/playerFestival.js and src/systems/festival/playerFestivals.js.

export const FEST_NAME_MAX = 40;
export const FEST_TEXT_MAX = 140;
export const FEST_TOWN_MAX = 60;
export const FEST_COST_GOLD = 500;
export const FEST_HOURS = 2;
export const FEST_DURATION_S = FEST_HOURS * 3600;
export const FEST_ACTIVE_MAX = 24;
export const FEST_BUFF_NAME = 'Festival Cheer';
export const FEST_BUFF_STAT = 'personality';
export const FEST_BUFF_AMOUNT = 5;
export const FEST_BUFF_ROUNDS = 120;

const clean = (/** @type {unknown} */ v, /** @type {number} */ max) => {
  if (typeof v !== 'string') return null;
  const s = v.replace(/[\u0000-\u001f\u007f]+/g, ' ').replace(/\s+/g, ' ').trim();
  return s && s.length <= max ? s : null;
};
export const festName = (/** @type {unknown} */ v) => clean(v, FEST_NAME_MAX);
export const festText = (/** @type {unknown} */ v) => clean(v, FEST_TEXT_MAX);
export const festTown = (/** @type {unknown} */ v) => clean(v, FEST_TOWN_MAX);
export const festMapIdOk = (/** @type {unknown} */ v) => Number.isSafeInteger(v) && /** @type {number} */ (v) > 0 && /** @type {number} */ (v) <= 0xffffffff;

export const festStanding = (/** @type {{ endsAt: number }} */ f, /** @type {number} */ nowS) => Number(f?.endsAt) > nowS;
export const festMinutesLeft = (/** @type {{ endsAt: number }} */ f, /** @type {number} */ nowS) => Math.max(0, Math.ceil((Number(f?.endsAt) - nowS) / 60));
