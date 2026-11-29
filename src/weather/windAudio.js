// Wind loop: one noise bed looped by the engine, with gain following the wind strength and gusts and slew-limited.
// Enhanced lane only. Hosts tick it on the exterior frame and stop it on every modal frame.

import { audio as defaultAudio } from '../audio/audio.js';
import { enhancedSoundsOn } from '../audio/enhancedSounds.js';
import { pageParam } from '../platform/pageQuery.js';
import { section, mulberry32 } from '../audio/soundscape/bedDsp.js';

export const WIND_GAIN_MAX = 0.18;
export const WIND_SLEW_PER_S = 0.06;
export const WIND_GAIN_FLOOR = 0.004;

export const WIND_BED_KEY = 'wind:bed';
export const WIND_BED_RATE = 22050;
export const WIND_BED_SECONDS = 8;
export const WIND_BED_RMS = 0.0349;
export const WIND_BED_SHAPE = Object.freeze({ centreHz: 500, q: 0.6, lowpassHz: 1800 });
export const WIND_BED_SEED = 0x57494e44;

const smooth = (a, b, x) => { const u = Math.max(0, Math.min(1, (x - a) / (b - a))); return u * u * (3 - 2 * u); };

export function windGain(strength01, gust = 1) {
  const g = Math.max(0, Math.min(1, gust));
  return Math.min(WIND_GAIN_MAX, WIND_GAIN_MAX * smooth(0.12, 0.85, strength01) * (0.80 + 0.20 * g));
}

export function windPitchFor(strength01) {
  return 0.92 + 0.16 * Math.max(0, Math.min(1, strength01));
}

// The noise runs through both filter sections twice and keeps the second pass, so the last sample runs into the
// first and the native loop has no seam.
export function windBedSamples({ sampleRate = WIND_BED_RATE, seconds = WIND_BED_SECONDS, seed = WIND_BED_SEED, rms = WIND_BED_RMS } = {}) {
  const n = Math.max(1, Math.round(sampleRate * seconds));
  const next = mulberry32(seed);
  const x = new Float32Array(n);
  for (let i = 0; i < n; i++) x[i] = next() * 2 - 1;
  const { centreHz, q, lowpassHz } = WIND_BED_SHAPE;
  const [p0, p1, p2, p3, p4] = section('bandpass', centreHz, q, sampleRate);
  const [l0, l1, l2, l3, l4] = section('lowpass', lowpassHz, Math.SQRT1_2, sampleRate);
  // Filter history carries from sample to sample and from the first pass into the second.
  let x1 = 0, x2 = 0, b1 = 0, b2 = 0, y1 = 0, y2 = 0;
  const y = new Float64Array(n);
  for (let pass = 0; pass < 2; pass++) {
    for (let i = 0; i < n; i++) {
      const v = x[i];
      const b = p0 * v + p1 * x1 + p2 * x2 - p3 * b1 - p4 * b2;
      const l = l0 * b + l1 * b1 + l2 * b2 - l3 * y1 - l4 * y2;
      x2 = x1; x1 = v; b2 = b1; b1 = b; y2 = y1; y1 = l;
      y[i] = l;
    }
  }
  let acc = 0;
  for (let i = 0; i < n; i++) acc += y[i] * y[i];
  const k = acc > 0 ? rms / Math.sqrt(acc / n) : 0;
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) out[i] = y[i] * k;
  return out;
}

let _bed = null;
const theBed = () => (_bed ??= windBedSamples());

export function windSoundOn(search = globalThis.location?.search ?? '') {
  return enhancedSoundsOn() && pageParam('windaudio', search) !== 'off';
}

export function createWindAudio(engine = defaultAudio) {
  let gain = 0;
  let loop = null;
  const release = () => { if (loop) { loop.stop(); loop = null; } };
  return {
    get gain() { return gain; },
    get playing() { return loop != null; },
    update(wd, dt, on = true) {
      const target = on && wd?.on ? windGain(wd.strength01, wd.gust) : 0;
      const slew = WIND_SLEW_PER_S * Math.max(0, Number(dt) || 0);
      gain += Math.max(-slew, Math.min(slew, target - gain));
      if (gain < WIND_GAIN_FLOOR && target < WIND_GAIN_FLOOR) {
        gain = 0;
        release();
        return;
      }
      if (!loop) {
        if (!engine.registerSamples?.(WIND_BED_KEY, theBed(), WIND_BED_RATE)) return;
        loop = engine.loop(WIND_BED_KEY, gain) ?? null;
        if (!loop) return;
      } else loop.setVolume(gain);
      loop.setPitch?.(windPitchFor(wd?.strength01 ?? 0));
    },
    stop() {
      gain = 0;
      release();
    },
  };
}
