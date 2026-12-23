// @ts-check
// BUNNYFALL: the Devotion windows' pictures (public/art/bunnyfall-devotion): a medallion for each god, the vigil's
// candle in its states and the litany's four sign tiles. Generated art made for the project (see the folder's README).
import { APP_ROOT } from '../../platform/appRoot.js';

const art = (/** @type {string} */ f) => new URL(`art/bunnyfall-devotion/${f}`, APP_ROOT).href;

/** The medallion of a god by name, e.g. 'Clavicus Vile' -> god-clavicus-vile.png. */
export const godArt = (/** @type {string} */ god) => art(`god-${god.toLowerCase().replace(/\s+/g, '-')}.png`);

// Sign order matches templeWorkWindow's SIGN_NAMES: Sun, Moon, Star, Flame.
const SIGN_FILES = ['sun', 'moon', 'star', 'flame'];
export const signArt = (/** @type {number} */ i, /** @type {boolean} */ on) => art(`sign-${SIGN_FILES[i]}-${on ? 'on' : 'off'}.png`);

export const SMOKE_MS = 1200; // how long a candle that just went out shows its smoke before it shows cold
const FRAME_MS = 160; // flicker frame time

/**
 * The candle picture for a flame amount.
 * @param {'lit' | 'gutter' | 'out'} state
 * @param {number} ms   a running clock, for the flicker
 * @param {number} outMs how long the candle has been out
 * @param {number} i    the candle's place, so the six candles do not flicker in step
 */
export function candleArt(state, ms, outMs, i) {
  const f = Math.floor(ms / FRAME_MS) + i * 3;
  if (state === 'lit') return art(`candle-lit-${f % 4}.png`);
  if (state === 'gutter') return art(`candle-gutter-${f % 2}.png`);
  return art(outMs < SMOKE_MS ? 'candle-smoke.png' : 'candle-cold.png');
}
