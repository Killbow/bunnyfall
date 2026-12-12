// @ts-check
// GRAND CITIES: the town clocks. Both clock pictures are repainted once a game minute. The live textures take the new
// pixels in place, so every clock in the world shows one time.
import { CITY_ART_ARCHIVE, CITY_TEX, clockLoaded, clockPicture, setShownClock } from './cityArt.js';
import { PROP_ART_ARCHIVE, PROP_TEX } from './propArt.js';
import { dfLook, lookSeed } from '../dfLook.js';
import { replaceVendorPicture } from '../../render/textureReplacement.js';

const TARGETS = Object.freeze([[CITY_ART_ARCHIVE, CITY_TEX.clock], [PROP_ART_ARCHIVE, PROP_TEX.clock]]);
const painted = [-1, -1];

/** The minute of the game day (0 to 1439) for classic minutes. */
export const clockMinuteOf = (/** @type {number} */ classicMinutes) => ((Math.floor(classicMinutes) % 1440) + 1440) % 1440;

/**
 * Called each frame outdoors. Does nothing until a clock mesh exists, and nothing again until the minute changes.
 * @param {{ hasTexture: (a: number, r: number) => boolean, refreshTexture: (a: number, r: number, c: any) => number }} renderer
 */
export function tickTownClock(renderer, /** @type {number} */ classicMinutes) {
  if (!clockLoaded()) return;
  const m = clockMinuteOf(classicMinutes);
  setShownClock(m);
  for (let i = 0; i < TARGETS.length; i++) {
    if (painted[i] === m) continue;
    const [archive, record] = TARGETS[i];
    if (!renderer.hasTexture(archive, record)) continue;
    const c32 = replaceVendorPicture(archive, record, dfLook(clockPicture(m), lookSeed(archive, record)));
    if (c32 && renderer.refreshTexture(archive, record, c32)) painted[i] = m;
  }
}
