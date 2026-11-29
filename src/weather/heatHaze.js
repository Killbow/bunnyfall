// Heat haze state for the desert ring: eligibility, strength easing, ring placement, and the noise texture. Pure.
// The law: Desert or Desert2 climate (Subtropical when allowed), daytime, sunny or cloudy weather.

import { modSetting, modSettingsGeneration } from '../mods/modSettings.js';
import { NetRandom } from '../formats/netRuntime.js';
import { pageParam } from '../platform/pageQuery.js';

export const HEAT_HAZE_VENDOR = 'heat-haze';
export const HAZE_CLIMATES = Object.freeze({ desert: 224, desert2: 225, subtropical: 229 });
export const HAZE = Object.freeze({
  noiseSize: 64, noiseLattice: 8, noiseSeed: 1212701233,
  cylinderSegments: 128, cylinderHalfHeight: 70, layerHeightOffset: 1.5, fadeSeconds: 0.8,
  transitionMinutes: 30, dawnMinute: 360, duskMinute: 1080,
});

const f32 = Math.fround;
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

export function weatherStrength(weather) {
  if (weather === 0 || weather === 'sunny') return 1;
  if (weather === 1 || weather === 'cloudy') return 0.5;
  return 0;
}

export function meetsRules(isExterior, climate, isDay, weather, allowSubtropical) {
  const desert = climate === HAZE_CLIMATES.desert || climate === HAZE_CLIMATES.desert2 || (allowSubtropical && climate === HAZE_CLIMATES.subtropical);
  return isExterior && desert && isDay ? weatherStrength(weather) > 0 : false;
}

const smoothStep01 = (v) => { const t = v < 0 ? 0 : v > 1 ? 1 : v; return t * t * (3 - 2 * t); };
export function daylightStrength(minuteOfDay) {
  const m = minuteOfDay;
  if (m <= HAZE.dawnMinute || m >= HAZE.duskMinute) return 0;
  const rise = smoothStep01((m - HAZE.dawnMinute) / HAZE.transitionMinutes);
  const fall = smoothStep01((HAZE.duskMinute - m) / HAZE.transitionMinutes);
  return rise < fall ? rise : fall;
}

export const isDayMinute = (minuteOfDay) => { const h = Math.floor(minuteOfDay / 60); return h >= 6 && h < 18; };

const roundHalfEven = (x) => { const r = Math.round(x); return Math.abs(x % 1) === 0.5 && r % 2 !== 0 ? r - 1 : r; };
// Single-precision math and the draw order (R lattice value, then G, per point) reproduce the original noise bytes.
export function hazeNoise() {
  const N = HAZE.noiseSize, L = HAZE.noiseLattice;
  const random = new NetRandom(HAZE.noiseSeed);
  const a = new Float32Array(N), b = new Float32Array(N);
  for (let i = 0; i < N; i++) { a[i] = random.nextDouble(); b[i] = random.nextDouble(); }
  const smooth = (v) => f32(f32(f32(v * v)) * f32(3 - f32(2 * v)));
  const lerp = (x, y, t) => f32(x + f32(f32(y - x) * clamp(t, 0, 1)));
  const lattice = (vals, x0, x1, y0, y1, fx, fy) => lerp(lerp(vals[y0 * L + x0], vals[y0 * L + x1], fx), lerp(vals[y1 * L + x0], vals[y1 * L + x1], fx), fy);
  const out = new Uint8Array(N * N * 4);
  for (let j = 0; j < N; j++) {
    const num = f32(f32(j * L) / N);
    const y0 = Math.floor(num) % L, y1 = (y0 + 1) % L;
    const fy = smooth(f32(num - Math.floor(num)));
    for (let k = 0; k < N; k++) {
      const n3 = f32(f32(k * L) / N);
      const x0 = Math.floor(n3) % L, x1 = (x0 + 1) % L;
      const fx = smooth(f32(n3 - Math.floor(n3)));
      const o = (j * N + k) * 4;
      out[o] = roundHalfEven(f32(lattice(a, x0, x1, y0, y1, fx, fy) * 255));
      out[o + 1] = roundHalfEven(f32(lattice(b, x0, x1, y0, y1, fx, fy) * 255));
      out[o + 2] = 0;
      out[o + 3] = 255;
    }
  }
  return out;
}

export function heatHazeSettings(read = (k) => modSetting(HEAT_HAZE_VENDOR, k)) {
  return {
    enabled: read('Enabled') === true,
    allowSubtropical: read('Heat Haze.AllowSubtropical') === true,
    intensity: clamp(Number(read('Heat Haze.Intensity')), 0, 3),
    distance: clamp(Number(read('Heat Haze.FullStrengthDistance')), 50, 3000),
    ringHeight: clamp(Number(read('Heat Haze.RingHeight')), 50, 1500),
    noiseScale: clamp(Number(read('Heat Haze.NoiseScale')), 0.25, 6),
    animationSpeed: clamp(Number(read('Heat Haze.AnimationSpeed')), 0, 4),
  };
}

export const HAZE_OFF = Object.freeze({ enabled: false, allowSubtropical: false, intensity: 0, distance: 400.4, ringHeight: 1006, noiseScale: 4.5, animationSpeed: 4 });

export const heatHazeOn = (search = globalThis.location?.search ?? '') => modSetting(HEAT_HAZE_VENDOR, 'Enabled') === true && pageParam('haze', search) !== 'off';

let _hazeGen = -1, _hazeSettings = null;
export function hazeFrameSettings() {
  if (!heatHazeOn()) return HAZE_OFF;
  const g = modSettingsGeneration();
  if (g !== _hazeGen || !_hazeSettings) { _hazeGen = g; _hazeSettings = heatHazeSettings(); }
  return _hazeSettings;
}

export function createHeatHaze() {
  let current = 0;
  let layerY = 0;
  let layerKnown = false;
  let seconds = 0;
  return {
    tick({ dt = 0, time = dt, exterior = false, climate = -1, weather = null, minuteOfDay = 0, foot = [0, 0, 0], grounded = true, settings = heatHazeSettings() } = {}) {
      seconds += Math.max(0, time);
      if (grounded || !layerKnown) { layerY = foot[1] + HAZE.layerHeightOffset; layerKnown = true; }
      const eligible = meetsRules(exterior, climate, isDayMinute(minuteOfDay), weather, settings.allowSubtropical);
      const strength = eligible ? daylightStrength(minuteOfDay) * weatherStrength(weather) : 0;
      if (!settings.enabled || !eligible) current = 0;
      else {
        const target = settings.intensity * strength;
        const k = 1 - Math.exp(-Math.max(0, dt) / HAZE.fadeSeconds);
        current += (target - current) * k;
        if (Math.abs(current - target) < 0.0001) current = target;
      }
      return {
        visible: current > 0.0001,
        intensity: current,
        center: [foot[0], layerY, foot[2]],
        radius: settings.distance,
        halfHeight: settings.ringHeight / 2,
        noiseScale: settings.noiseScale,
        animationSpeed: settings.animationSpeed,
        seconds,
      };
    },
    offsetOrigin(offset) { if (offset) layerY += offset[1]; },
    suppress() { current = 0; },
    reset() { current = 0; layerKnown = false; },
  };
}
