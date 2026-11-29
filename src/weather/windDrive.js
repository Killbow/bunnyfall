// One mapping from the wind seam to every consumer unit. windDrive(sky, tsec, dt) reads it once a frame.
// The rain, grass, wisps, loop, and sway share the same numbers. Pure.

import { labWindSlider } from '../render/labGrass.js';
import { isEnhanced } from '../ui/uiSkin.js';
import { getPref } from '../ui/uiPrefs.js';
import { TALL_FLAT_HEIGHT } from '../world/flatDistance.js';
import { pageParam } from '../platform/pageQuery.js';

export const LAB_WIND_RATE = 0.16;
export const WIND_SLIDER_MAX = 200;
export const WIND_STEP_DT_MAX = 0.05;

export function legacyGust(tsec) {
  return 0.72 + 0.20 * Math.sin(tsec * 0.31) + 0.14 * Math.sin(tsec * 0.83 + 1.7) + 0.10 * Math.sin(tsec * 2.10 + 0.4);
}

export function windDrive(sky, tsec, dt = 0) {
  const on = !!sky?.cloudShadow;
  const w = sky?.cloudShadow?.wind ?? [0, 0];
  const mag = Math.hypot(w[0], w[1]);
  const dir = mag > 1e-6 ? [w[0] / mag, w[1] / mag] : [1, 0];
  const slider = labWindSlider(w);
  const gust = sky?.gustAt?.(tsec) ?? legacyGust(tsec);
  const rate = slider * LAB_WIND_RATE;
  const windV = [dir[0] * rate, dir[1] * rate];
  const ds = Math.min(WIND_STEP_DT_MAX, Math.max(0, Number(dt) || 0));
  return {
    on, w, dir, slider,
    strength01: Math.min(1, slider / WIND_SLIDER_MAX),
    gust,
    windV,
    step: [windV[0] * gust * ds, windV[1] * gust * ds],
  };
}

// The gust wave phase is carried across the floating origin shift, so crossing a map pixel does not snap every
// blade and tree to a new pose.
export const GUST_RATE = 1.7;
export const GUST_K = 0.35;
export function gustPhaseAfterShift(phase, offset, windV) {
  const l = Math.hypot(windV[0], windV[1]);
  const dx = l > 1e-4 ? windV[0] / l : 1, dz = l > 1e-4 ? windV[1] / l : 0;
  const p = (phase + GUST_K * (offset[0] * dx + offset[2] * dz)) % (2 * Math.PI);
  return p < 0 ? p + 2 * Math.PI : p;
}
export const gustClock = (tsec, phase) => tsec + phase / GUST_RATE;

export const WIND_NONE = Object.freeze({ on: false, w: [0, 0], dir: [1, 0], slider: 0, strength01: 0, gust: 1, windV: [0, 0], step: [0, 0] });

export function floraSwayOf(archive, natureArchive, height) {
  if (natureArchive instanceof Set ? !natureArchive.has(archive) : archive !== natureArchive) return 0;
  return height >= TALL_FLAT_HEIGHT ? 1 : 0.6;
}

export function floraSwayOn(search = globalThis.location?.search ?? '') {
  return isEnhanced() && !!getPref('floraSway') && !swayDisabled(search);
}

export function swayDisabled(search = globalThis.location?.search ?? '') {
  return pageParam('sway', search) === 'off';
}
