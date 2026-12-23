// @ts-check
// Rain catching: a Rain Bucket set out on open ground fills while it rains and the player stays near it. The client
// keeps the bucket and its fill; the service caps the catches a day (server-account/src/profHarvest.js).
// Notes: docs/notes/rain-catching.md

export const RAIN_BUCKET = Object.freeze({ templateIndex: 604, name: 'Rain Bucket', weight: 1.5, hitPoints: 100, price: 30, rarity: 5, icon: Object.freeze([205, 30]) });
export const RAIN_KEY = 'reagent:rain-water';
export const RAIN_BUCKET_HOLDS = 4;
// Seconds of rain, with the player near, for one Rain Water.
export const RAIN_UNIT_S = 60;
export const RAIN_FILL_S = RAIN_UNIT_S * RAIN_BUCKET_HOLDS;
export const RAIN_CATCHES_PER_DAY = 10;
// A bucket set out this many UTC days ago or fewer can still be emptied.
export const RAIN_KEEP_DAYS = 7;
// The bucket fills while the player stands within this many map pixels of it (one pixel is 819.2 m).
export const RAIN_NEAR_PIXELS = 1;
export const RAIN_WORDS = Object.freeze(['rain', 'thunder']);

export const rainKey = ({ x, y, day, id }) => `rain:${x}:${y}:${day}:${id}`;
export const RAIN_KEY_RE = /^rain:(-?\d{1,4}):(-?\d{1,4}):(\d{1,6}):([0-9a-f]{12})$/;
/** @param {number} fillS */
export const rainUnits = (fillS) => Math.max(0, Math.min(RAIN_BUCKET_HOLDS, Math.floor((Number(fillS) || 0) / RAIN_UNIT_S)));
/** @param {unknown} units */
export const rainUnitsOk = (units) => Number.isSafeInteger(units) && /** @type {number} */ (units) >= 1 && /** @type {number} */ (units) <= RAIN_BUCKET_HOLDS;
/** The key's day may be today or up to RAIN_KEEP_DAYS before it. */
export const rainDayOk = (keyDay, today) => Number.isSafeInteger(keyDay) && keyDay <= today && keyDay >= today - RAIN_KEEP_DAYS;
/** Rain falls into the bucket in rain or a storm, and not when the shower falls as snow. */
export const rainFalls = (word, snowShare = 0) => RAIN_WORDS.includes(word) && !((Number(snowShare) || 0) >= 0.5);
export const rainNear = (a, b) => !!a && !!b && Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y)) <= RAIN_NEAR_PIXELS;
