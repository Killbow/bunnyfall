// @ts-check
// Critter friends: a wild critter given her treat (traded for crops at a Company farm) comes along as a friend, and
// one at a time walks beside the player and helps in one gathering trade, more as she levels up on the food she is
// fed and the baskets of crops brought to her at the farm. Pure and shared: the client (pals.js, palHost.js)
// and the account service (server-account/src/profHarvest.js, the yield) both read it. No clock, DOM or network.
// Card: tools/codex/cards/critter-friends.md.

// Every number here is a first draft for the owner's balance review.

/** The treat that wins each kind over, traded at a Company farm for a heap of one crop from the Company Stores. */
export const PAL_TREATS = Object.freeze({
  mosscap: Object.freeze({ name: 'Mushroom Pie', material: 'food:mushroom', units: 30 }),
  puddle: Object.freeze({ name: 'Smoked Fish Supper', material: 'food:smokedfish', units: 12 }),
  wooly: Object.freeze({ name: 'Oat Cake', material: 'food:grain', units: 40 }),
  fledge: Object.freeze({ name: 'Candied Apples', material: 'food:apple', units: 30 }),
  dumpling: Object.freeze({ name: 'Seed Cake', material: 'food:corn', units: 30 }),
  tritail: Object.freeze({ name: 'Meat Pie', material: 'food:meat', units: 30 }),
  puddling: Object.freeze({ name: 'Honey Pudding', material: 'food:honey', units: 12 }),
});
/** A basket of her crop brought to a companion at the farm: the units taken and the experience it gives. */
export const PAL_BASKET = Object.freeze({ units: 10, xp: 20 });
/** Experience from one food fed by hand (bought, cooked, foraged): any fresh food, a favourite counting double. */
export const PAL_FOOD_XP = 3;
export const PAL_FAVOURITE_XP = 6;
/** The experience each level starts at; level 1 at 0. */
export const PAL_LEVEL_XP = Object.freeze([0, 20, 60, 120, 200, 320, 480, 680, 920, 1200]);
export const PAL_LEVEL_MAX = PAL_LEVEL_XP.length;
export const PAL_XP_MAX = 100000;
/** @param {number} xp */
export function palLevelOf(xp) {
  let lv = 1;
  for (let i = 0; i < PAL_LEVEL_XP.length; i++) if (xp >= PAL_LEVEL_XP[i]) lv = i + 1;
  return lv;
}
/** Extra yield, in percent, a companion of a level gives on a harvest of her own trade (drawn as the territory bonus is). */
export const palYieldPct = (/** @type {unknown} */ level) => {
  const lv = Number.isSafeInteger(level) ? Math.max(1, Math.min(PAL_LEVEL_MAX, /** @type {number} */ (level))) : 1;
  return 5 + lv;
};

/**
 * What each kind helps with: a gathering profession and, where the profession covers more than one kind of harvest,
 * the harvest kinds she helps with (null: all of the profession's). A kind with no profession is company only.
 * @typedef {{ profession: string | null, kinds: readonly string[] | null }} PalHelp
 */
/** @type {Readonly<Record<string, Readonly<PalHelp>>>} */
export const PAL_HELP = Object.freeze({
  mosscap: Object.freeze({ profession: 'herbalism', kinds: Object.freeze(['herbs']) }),
  dumpling: Object.freeze({ profession: 'herbalism', kinds: Object.freeze(['food']) }),
  puddle: Object.freeze({ profession: 'fishing', kinds: null }),
  tritail: Object.freeze({ profession: 'hunting', kinds: null }),
  fledge: Object.freeze({ profession: 'logging', kinds: null }),
  puddling: Object.freeze({ profession: 'mining', kinds: null }),
  wooly: Object.freeze({ profession: null, kinds: null }),
});
export const PAL_KINDS = Object.freeze(Object.keys(PAL_HELP));
export const isPalKind = (/** @type {unknown} */ k) => typeof k === 'string' && Object.prototype.hasOwnProperty.call(PAL_HELP, k);

/**
 * Whether a companion of `kind` helps with a harvest of `profession` and harvest kind `harvest`.
 * @param {unknown} kind @param {unknown} profession @param {unknown} harvest
 */
export function palHelps(kind, profession, harvest) {
  if (!isPalKind(kind)) return false;
  const h = PAL_HELP[/** @type {string} */ (kind)];
  if (!h.profession || h.profession !== profession) return false;
  return !h.kinds || h.kinds.includes(/** @type {string} */ (harvest));
}

/**
 * The book of one character: treats carried (per kind), the friends and their experience, and the one out with the
 * player (null: none).
 * @typedef {{ treats: Record<string, number>, friends: Record<string, { xp: number }>, out: string | null }} PalBook
 */

/** @returns {PalBook} */
export const newPalBook = () => ({ treats: {}, friends: {}, out: null });
export const TREATS_MAX = 9;

/**
 * A saved book read back, with anything unknown or out of range dropped.
 * @param {any} r @returns {PalBook}
 */
export function palBookOf(r) {
  const book = newPalBook();
  if (!r || typeof r !== 'object') return book;
  for (const k of PAL_KINDS) {
    const n = r.treats?.[k];
    if (Number.isSafeInteger(n) && n > 0) book.treats[k] = Math.min(TREATS_MAX, n);
    const f = r.friends?.[k];
    if (f && typeof f === 'object') book.friends[k] = { xp: Number.isSafeInteger(f.xp) ? Math.max(0, Math.min(PAL_XP_MAX, f.xp)) : 0 };
  }
  book.out = isPalKind(r.out) && book.friends[r.out] ? r.out : null;
  return book;
}

/** Whether a kind is a friend. @param {PalBook} book @param {string} kind */
export const isFriend = (book, kind) => isPalKind(kind) && !!book.friends[kind];

/**
 * A wild critter offered food: with her treat carried she becomes a friend (the treat is eaten), and goes out with the
 * player when none is. Without it, nothing changes here (a plain feeding only makes her follow a while).
 * @param {PalBook} book @param {string} kind
 * @returns {{ befriended: boolean }}
 */
export function palRecruit(book, kind) {
  if (!isPalKind(kind) || isFriend(book, kind) || !(book.treats[kind] > 0)) return { befriended: false };
  book.treats[kind] -= 1;
  if (!book.treats[kind]) delete book.treats[kind];
  book.friends[kind] = { xp: 0 };
  if (!book.out) book.out = kind;
  return { befriended: true };
}

/** A treat the farm handed over. False when already carrying the most. @param {PalBook} book @param {string} kind */
export function palAddTreat(book, kind) {
  if (!isPalKind(kind) || (book.treats[kind] ?? 0) >= TREATS_MAX) return false;
  book.treats[kind] = (book.treats[kind] ?? 0) + 1;
  return true;
}

/**
 * Experience for a friend; returns the levels before and after.
 * @param {PalBook} book @param {string} kind @param {number} xp
 */
export function palGainXp(book, kind, xp) {
  const f = isFriend(book, kind) ? book.friends[kind] : null;
  if (!f) return null;
  const before = palLevelOf(f.xp);
  f.xp = Math.min(PAL_XP_MAX, f.xp + Math.max(0, Math.trunc(xp)));
  return { before, after: palLevelOf(f.xp), xp: f.xp };
}

/**
 * Sends a friend out (and the one out home), or home with null. False when the kind is not a friend.
 * @param {PalBook} book @param {string | null} kind
 */
export function palSetOut(book, kind) {
  if (kind === null) { book.out = null; return true; }
  if (!isFriend(book, kind)) return false;
  book.out = kind;
  return true;
}

// The follow: a companion trails its friend at a little distance, on whichever side it already is, and catches up.
export const PAL_TRAIL_METRES = 1.6;    // the distance it keeps from its friend
export const PAL_NEAR_METRES = 0.4;     // close enough to that spot to stop
export const PAL_WALK_SPEED = 1.6;      // metres per second, like a fed critter
export const PAL_RUN_SPEED = 8;         // the most it runs to catch up (a running player is about 6)
export const PAL_RUN_METRES = 3;        // past this from the spot it runs
export const PAL_SNAP_METRES = 25;      // past this (a fast travel, a door) it is simply put at the spot
export const PAL_CHEER_SECONDS = 1.6;   // the happy pose after a harvest it helped with, or a pat

/**
 * The spot a companion keeps to: PAL_TRAIL_METRES from its friend, toward where it is now. World coordinates.
 * @param {{ x: number, z: number }} friend @param {{ x: number, z: number }} pal @param {number} perMetre native units per metre
 */
export function palSpot(friend, pal, perMetre) {
  const dx = pal.x - friend.x, dz = pal.z - friend.z, l = Math.hypot(dx, dz);
  const r = PAL_TRAIL_METRES * perMetre;
  if (l < 1e-6) return { x: friend.x - r, z: friend.z };
  return { x: friend.x + (dx / l) * r, z: friend.z + (dz / l) * r };
}

/**
 * One step of a following companion toward its spot. `p` is moved in place; returns the act to show.
 * @param {{ x: number, z: number, yaw: number }} p @param {{ x: number, z: number }} spot
 * @param {number} dt seconds @param {number} perMetre
 * @returns {'walk' | 'idle' | 'snap'}
 */
export function palStep(p, spot, dt, perMetre) {
  const dx = spot.x - p.x, dz = spot.z - p.z, l = Math.hypot(dx, dz), d = l / perMetre;
  if (d > PAL_SNAP_METRES) { p.x = spot.x; p.z = spot.z; return 'snap'; }
  if (d < PAL_NEAR_METRES) return 'idle';
  const speed = d > PAL_RUN_METRES ? Math.min(PAL_RUN_SPEED, PAL_WALK_SPEED + (d - PAL_RUN_METRES) * 2) : PAL_WALK_SPEED;
  const s = Math.min(d, speed * dt) * perMetre;
  p.x += (dx / l) * s;
  p.z += (dz / l) * s;
  p.yaw = Math.atan2(dx, dz);
  return 'walk';
}
