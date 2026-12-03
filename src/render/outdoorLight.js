// @ts-check
// BUNNYFALL LIGHT1: the Enhanced lane's daylight outdoors. Daggerfall Unity lights the open world with a flat 0.9
// ambient, a 0.6 sun and a lamp on the player; under the lane's tone curve that left a sunlit wall and a shaded one a
// few percent apart, so nothing outdoors cast a readable shadow. Here the sky fills from above (blue), the ground
// bounces back from below (warm, dim), the sides sit between, and the sun carries the day, warming as it sets.
// The host passes the flat ambient on through its own tints (moon, storms, the Ether) and then shapes it with
// `outdoorTrilight`, so every tint reaches all three. The Classic lane keeps Daggerfall Unity's numbers.
// `?outdoorLight=dfu` turns this off for a side-by-side look.

import { daylightScale, EXTERIOR_NIGHT_AMBIENT, isNight, sunDirection } from '../world/worldClock.js';
import { pageParam } from '../platform/pageQuery.js';

/** The sides' daylight ambient, display-encoded: clear sky and a fully overcast one. */
export const OUTDOOR_EQUATOR_CLEAR = Object.freeze([0.52, 0.54, 0.58]);
export const OUTDOOR_EQUATOR_OVERCAST = Object.freeze([0.62, 0.63, 0.65]);
/** The sky's (facing up) and the ground's (facing down) share of the sides' light, per channel, by day. */
export const OUTDOOR_SKY_K_CLEAR = Object.freeze([1.08, 1.16, 1.3]);
export const OUTDOOR_SKY_K_OVERCAST = Object.freeze([1.08, 1.09, 1.1]);
export const OUTDOOR_GROUND_K = Object.freeze([0.78, 0.72, 0.62]);
/** The sun against Daggerfall Unity's 0.6 rig: about 1.6 at noon. */
export const OUTDOOR_SUN_GAIN = 2.6;
/** The sun's colour high in the sky and at the horizon, display-encoded. */
export const OUTDOOR_SUN_HIGH = Object.freeze([1.0, 0.96, 0.9]);
export const OUTDOOR_SUN_LOW = Object.freeze([1.0, 0.7, 0.42]);
/** The sun turns gold below this height (the y of its direction) and is fully gold at OUTDOOR_GOLD_FULL. */
export const OUTDOOR_GOLD_START = 0.32;
export const OUTDOOR_GOLD_FULL = 0.04;
/** The Iliac Bay's latitude, and the sun's seasonal swing about it, in degrees: a noon of 19 to 65 degrees high. */
export const OUTDOOR_LATITUDE_DEG = 48;
export const OUTDOOR_DECLINATION_DEG = 23.4;
/** The year's shortest day: the 21st of Evening Star in Tamriel's 360-day year. */
export const OUTDOOR_SOLSTICE_DAY = 351;
/** The lamp Daggerfall Unity hangs on the player lit every wall that faced the camera; the sky does that job now. */
export const OUTDOOR_INDIRECT_GAIN = 0.3;
/** The ambient occlusion's reach outdoors, in metres (airPass's 0.8 suits a room's corners): a wall darkens the
 *  ground at its foot, a house sits on the street instead of floating over it. */
export const OUTDOOR_AO_REACH = 2.2;
/** ...and its strength (airPass's own is 1): the open sky's fill is the light it takes away. */
export const OUTDOOR_AO_STRENGTH = 1.8;
/** The daylight curve peaks here (worldClock LIGHT_CURVE), so a share of it reads 0 at night and 1 at noon. */
const NOON = 0.9;

const clamp01 = (x) => Math.min(Math.max(x, 0), 1);
const smooth = (a, b, x) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const mix = (a, b, t) => a + (b - a) * t;

/** @param {string} [search] */
export function outdoorLightOn(search = globalThis.location?.search ?? '') {
  return pageParam('outdoorLight', search) !== 'dfu';
}

/**
 * @param {number} minute minute of the day
 * @param {number} nightScale the NightAmbientLightScale setting
 * @param {number} weatherSun 1 in clear weather, toward 0 under cloud
 */
export function outdoorLight(minute, nightScale = 1, weatherSun = 1) {
  const w = clamp01(Number.isFinite(weatherSun) ? weatherSun : 1);
  const day = isNight(minute) ? 0 : clamp01(daylightScale(minute) / NOON);
  const sunY = sunDirection(minute)[1];
  const gold = isNight(minute) ? 0 : 1 - smooth(OUTDOOR_GOLD_FULL, OUTDOOR_GOLD_START, sunY);
  const ambient = new Float32Array(3), skyK = new Float32Array(3), groundK = new Float32Array(3), sunColor = new Float32Array(3);
  for (let i = 0; i < 3; i++) {
    const night = EXTERIOR_NIGHT_AMBIENT[i] * nightScale;
    // Overcast keeps the day's brightness in the sky light, since there is no sun to carry it.
    const noon = mix(OUTDOOR_EQUATOR_OVERCAST[i], OUTDOOR_EQUATOR_CLEAR[i], w);
    // Ambient eases in with the daylight the way Daggerfall Unity's does, in display space.
    ambient[i] = night + (noon - night) * day * mix(0.85, 1, w);
    // Dawn and dusk tint the sky light toward the sun's gold a little, and the night is flat.
    const sky = mix(OUTDOOR_SKY_K_OVERCAST[i], OUTDOOR_SKY_K_CLEAR[i], w);
    skyK[i] = mix(1, mix(sky, mix(sky, OUTDOOR_SUN_LOW[i] * 1.15, 0.35), gold * w), day);
    groundK[i] = mix(1, OUTDOOR_GROUND_K[i], day);
    sunColor[i] = mix(OUTDOOR_SUN_HIGH[i], OUTDOOR_SUN_LOW[i], gold);
  }
  return { ambient, skyK, groundK, sunColor, sunGain: OUTDOOR_SUN_GAIN, indirectGain: OUTDOOR_INDIRECT_GAIN, aoReach: OUTDOOR_AO_REACH, aoStrength: OUTDOOR_AO_STRENGTH };
}

/**
 * How far the sun's arc leans south on this day of the year (1-360), in radians, for worldClock's setSunTilt.
 * @param {number} dayOfYear
 */
export function sunTiltFor(dayOfYear) {
  const declination = -OUTDOOR_DECLINATION_DEG * Math.cos(2 * Math.PI * (dayOfYear - OUTDOOR_SOLSTICE_DAY) / 360);
  return (OUTDOOR_LATITUDE_DEG - declination) * Math.PI / 180;
}

/**
 * The renderer's trilight for a flat ambient the host has finished tinting.
 * @param {ArrayLike<number>} equator @param {{ skyK: ArrayLike<number>, groundK: ArrayLike<number> }} light
 */
export function outdoorTrilight(equator, light) {
  const sky = [0, 0, 0], ground = [0, 0, 0];
  for (let i = 0; i < 3; i++) {
    sky[i] = Math.min(equator[i] * light.skyK[i], 1);
    ground[i] = equator[i] * light.groundK[i];
  }
  return { sky, ground };
}
