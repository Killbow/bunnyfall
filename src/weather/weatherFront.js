// Eases precipitation, sun scale, fog row, and grass dim with the weather front instead of snapping at the cut.
// Enhanced lane only: classic toggles particles on the frame the weather is set, with no intensity.
// Pure: the front clock, the weather word, and seconds come in; what is on screen comes out.

import { seededRng } from './wind.js';
import { precipitationForWeather } from '../world/weather.js';
import { precipLawOn, currentSnowShare, systemWordOf } from './weatherSim.js';

export const PRECIP_PEAK = Object.freeze({ rain: [0.05, 1.0], storm: [0.6, 1.0], snow: [0.05, 0.85], sand: [0.5, 1.0] });
export const PRECIP_SKEW = Object.freeze({ rain: 2, snow: 1.5, storm: 1, sand: 1 });
export const PRECIP_IN = Object.freeze([0.55, 0.95]);
export const PRECIP_OUT = Object.freeze([0.15, 0.60]);
export const PRECIP_SMOOTH_SECONDS = 12;
export const WANDER_FLOOR = 0.6;
const WANDER_SLOW = (2 * Math.PI) / 240;
const WANDER_FAST = (2 * Math.PI) / 73;
export const SHOWN_FLOOR = 0.002;

export const lerp = (a, b, t) => a + (b - a) * t;

import { smoothstep } from '../world/mathf.js';
export { smoothstep };

export const precipKind = (mode) => (mode === 'snow' ? 'snow' : mode === 'sand' ? 'sand' : mode ? 'rain' : null);
const fallOf = (mode) => (mode && mode !== 'sand' && precipLawOn() ? 'wet' : precipKind(mode));

export function rollPeak(mode, u) {
  const r = PRECIP_PEAK[mode];
  if (!r) return 0;
  const v = Math.min(1, Math.max(0, u)) ** (PRECIP_SKEW[mode] ?? 1);
  return r[0] * (1 - v) + r[1] * v;
}

export function wander(tsec, phase = 0) {
  return 0.80 + 0.12 * Math.sin(tsec * WANDER_SLOW + phase) + 0.08 * Math.sin(tsec * WANDER_FAST + 2.1 * phase);
}

export function blendFog(from, to, t) {
  if (!from || t >= 1) return to;
  if (t <= 0) return from;
  if (from.mode !== to.mode) return t < 0.5 ? from : to;
  return {
    mode: to.mode,
    density: lerp(from.density, to.density, t),
    start: lerp(from.start, to.start, t),
    end: lerp(from.end, to.end, t),
    excludeSky: t < 0.5 ? from.excludeSky : to.excludeSky,
  };
}

export function blendTerms(from, to, t) {
  if (!from || t >= 1) return to;
  if (t <= 0) return from;
  return {
    sun: lerp(from.sun, to.sun, t),
    dim: lerp(from.dim ?? 1, to.dim ?? 1, t),
    fog: blendFog(from.fog, to.fog, t),
  };
}

export const FALL_LOOK = Object.freeze([0.05, 0.6]);
export const FALL_FOG_FLOOR = 0.25;
/**
 * @param {{sun: number, dim?: number, fog: any}} terms
 * @param {number} intensity
 * @param {string} weather
 * @param {{sun: number, dim: number}} light
 */
export function fallTerms(terms, intensity, weather, light) {
  const mode = precipitationForWeather(weather);
  if (mode !== 'rain' && mode !== 'storm' && mode !== 'snow') return terms;
  const k = smoothstep(FALL_LOOK[0], FALL_LOOK[1], intensity);
  if (k >= 1) return terms;
  const dim = terms.dim ?? 1;
  return {
    sun: Math.max(terms.sun, lerp(light.sun, terms.sun, k)),
    dim: Math.max(dim, lerp(light.dim, dim, k)),
    fog: terms.fog?.mode === 'exp' ? { ...terms.fog, density: terms.fog.density * lerp(FALL_FOG_FLOOR, 1, k) } : terms.fog,
  };
}

export function phaseTerms(own, word, rowOf, share) {
  if (share == null || !precipLawOn()) return own;
  const sys = systemWordOf(word);
  if (!isWetWord(word) || !isWetWord(sys)) return own;
  const deck = rowOf(sys), wetSide = rowOf(sys === 'snow' ? 'rain' : sys), snowRow = rowOf('snow');
  return { sun: deck.sun, dim: deck.dim, fog: blendFog(wetSide.fog, snowRow.fog, Math.min(1, Math.max(0, share))) };
}
const isWetWord = (w) => w === 'rain' || w === 'thunder' || w === 'snow';

export function soundWeather(sample, weather) {
  if (sample.rain != null) {
    if (sample.rain >= SHOWN_FLOOR && sample.shown !== 'sand') return sample.shown === 'storm' ? 'thunder' : 'rain';
    if (sample.shown === 'sand') return 'cloudy';
    return weather === 'rain' || weather === 'thunder' || weather === 'sandstorm' ? 'cloudy' : weather;
  }
  if (sample.shown === 'storm') return 'thunder';
  if (sample.shown === 'rain') return 'rain';
  if (sample.shown === 'sand') return 'cloudy';
  return weather === 'rain' || weather === 'thunder' || weather === 'sandstorm' ? 'cloudy' : weather;
}

export function createWeatherFront({ seed = 7 } = {}) {
  let last = null;
  let from = null;
  let to = null;
  let episode = null;
  let outgoing = null;
  let intensity = 0;
  let shown = null;
  let drawnSnow = 0;
  let out = null;

  return {
    tick({ dt = 0, weather = 'sunny', arrival = 1, nowMinutes = 0, tsec = 0, jump = false, peak = null } = {}) {
      const first = last === null;
      const law = precipLawOn();
      // On the precipitation law lane a weather is its system: a phase turning under the same storm is no cut,
      // so it starts no new episode.
      const id = systemWordOf(weather);
      // A jump (a load, a travel landing, a respawn roll, a day rolled underground) is taken as a first word:
      // nothing crosses or tapers, and the drops land whole.
      const whole = first || (jump && id !== last);
      let changed = false;
      if (id !== last) {
        changed = !whole;
        from = whole ? weather : (to ?? last);
        to = weather;
        last = id;
        outgoing = whole ? null : episode && { ...episode, snow: drawnSnow };
        const mode = precipitationForWeather(id);
        if (mode) {
          const r = seededRng(seed * 104729 + Math.floor(nowMinutes));
          episode = { mode, peak: rollPeak(mode, r()), phase: r() * Math.PI * 2 };
        } else {
          episode = null;
        }
      } else {
        to = weather;
      }
      // On the world weather map lane the place sets the peak from the system envelope; the seeded roll above
      // applies only on lanes without a map.
      if (episode && peak != null) episode.peak = rollPeak(episode.mode, peak);
      const a = whole && jump ? 1 : Math.min(1, Math.max(0, arrival));
      const inMode = episode?.mode ?? null;
      const outMode = outgoing?.mode ?? null;
      const live = law ? currentSnowShare() : 0;
      let mode = null;
      let target = 0;
      let snow = live;
      if (inMode && outMode && fallOf(inMode) === fallOf(outMode)) {
        mode = a >= 0.5 ? inMode : outMode;
        const k = smoothstep(PRECIP_IN[0], PRECIP_IN[1], a);
        target = lerp(outgoing.peak, episode.peak, k) * wander(tsec, episode.phase);
        snow = lerp(outgoing.snow, live, k);
      } else if (outMode && a < PRECIP_OUT[1]) {
        mode = outMode;
        target = outgoing.peak * wander(tsec, outgoing.phase) * (1 - smoothstep(PRECIP_OUT[0], PRECIP_OUT[1], a));
        snow = outgoing.snow;
      } else if (inMode) {
        mode = inMode;
        target = episode.peak * wander(tsec, episode.phase) * smoothstep(PRECIP_IN[0], PRECIP_IN[1], a);
      } else if (outMode) {
        mode = outMode;
        snow = outgoing.snow;
      }
      // A change of kind mid-fall resets the intensity instead of relabeling the residual.
      if (shown && mode && fallOf(shown) !== fallOf(mode)) intensity = 0;
      if (whole) intensity = target;
      else intensity += (target - intensity) * (1 - Math.exp(-Math.max(0, dt) / PRECIP_SMOOTH_SECONDS));
      if (intensity < SHOWN_FLOOR && target === 0) intensity = 0;
      shown = intensity >= SHOWN_FLOOR ? mode : null;
      drawnSnow = snow;
      const wet = law && shown !== 'sand' && !!shown;
      out = {
        changed, from, to, t: a, shown, kind: precipKind(shown), intensity, peak: episode?.peak ?? 0,
        snow: law ? snow : null, rain: law ? (wet ? intensity * (1 - snow) : 0) : null, flakes: law ? (wet ? intensity * snow : 0) : null,
      };
      return out;
    },
    sample() { return out; },
    state() { return { last, from, to, episode: episode && { ...episode }, outgoing: outgoing && { ...outgoing }, intensity, shown }; },
  };
}
