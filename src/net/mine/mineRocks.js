// @ts-check
// BUNNYFALL (2026-12-03, deep caverns): ROCK WALLS - a fall of rock across a cavern tunnel (cavernLayout.js `rocks`),
// broken with melee. Each hit takes the weapon's material's damage off the rock's hit points (iron 6 up to daedric 15,
// Daggerfall's material order 0..9), wears the region's stability by half a pick strike and makes one alarm of noise.
// A socket may swing at most once per ROCK_SWING_MS (the relay checks it).
export const ROCK_DAMAGE = Object.freeze([6, 7, 8, 9, 10, 11, 12, 13, 14, 15]);
export const ROCK_STAB_COST = 0.3;
export const ROCK_NOISE = 1;
export const ROCK_SWING_MS = 350;

/** @param {number} material Daggerfall's weapon material index (0 iron .. 9 daedric); anything else is clamped. */
export const rockDamage = (material) => ROCK_DAMAGE[Number.isFinite(material) ? Math.max(0, Math.min(ROCK_DAMAGE.length - 1, Math.floor(material))) : 0];
