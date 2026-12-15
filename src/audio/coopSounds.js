// @ts-check
// Co-op move sounds made in WebAudio, no files: a throw's heave and whoosh, a springboard's thump and rising twang,
// and a covered blow's shield clang. Through the engine's master bus, so the game's Sound volume governs them.
// Each sound is a list of voices (data below); `playCoopSound` schedules them on the live context.
import { audio } from './audio.js';

export const COOP_SOUND_LEVEL = 0.5;

// A voice: `wave` an oscillator type or 'noise'; f0 to f1 (Hz) over `glide` s; attack and decay (s); an optional
// filter (`filter` type, `ff` frequency, `q`); `gain`; `at` its start after the sound's (s).
/** @typedef {{ wave: OscillatorType | 'noise', f0: number, f1?: number, glide?: number, attack: number, decay: number, filter?: BiquadFilterType, ff?: number, ff1?: number, q?: number, gain: number, at?: number }} CoopVoice */
/** @param {CoopVoice[]} list */
const voices = (list) => Object.freeze(list.map((v) => Object.freeze(v)));
export const COOP_SOUNDS = Object.freeze({
  // A low heave, then air rushing past: band-passed noise sweeping up.
  throw: voices([
    { wave: 'sine', f0: 150, f1: 85, glide: 0.14, attack: 0.01, decay: 0.16, gain: 0.55 },
    { wave: 'noise', f0: 0, attack: 0.05, decay: 0.38, filter: 'bandpass', ff: 380, ff1: 2200, q: 1.4, gain: 0.7, at: 0.04 },
  ]),
  // A soft thump under the feet and a twang that rises with the leap.
  spring: voices([
    { wave: 'sine', f0: 95, f1: 48, glide: 0.12, attack: 0.004, decay: 0.14, gain: 0.7 },
    { wave: 'triangle', f0: 190, f1: 560, glide: 0.2, attack: 0.006, decay: 0.24, filter: 'lowpass', ff: 2600, q: 1, gain: 0.4, at: 0.02 },
  ]),
  // Metal struck: a noise click and four inharmonic partials ringing down at different rates.
  cover: voices([
    { wave: 'noise', f0: 0, attack: 0.001, decay: 0.035, filter: 'highpass', ff: 2500, q: 0.7, gain: 0.6 },
    { wave: 'sine', f0: 523, attack: 0.002, decay: 0.55, gain: 0.42 },
    { wave: 'sine', f0: 1247, attack: 0.002, decay: 0.38, gain: 0.3 },
    { wave: 'sine', f0: 2119, attack: 0.002, decay: 0.26, gain: 0.2 },
    { wave: 'sine', f0: 3083, attack: 0.002, decay: 0.16, gain: 0.12 },
  ]),
});

/** @type {WeakMap<BaseAudioContext, AudioBuffer>} */
const noiseOf = new WeakMap();
/** @param {BaseAudioContext} c */
function noise(c) {
  let b = noiseOf.get(c);
  if (b) return b;
  b = c.createBuffer(1, Math.floor(c.sampleRate * 0.5), c.sampleRate);
  const d = b.getChannelData(0);
  let x = 4242;
  for (let i = 0; i < d.length; i++) { x = (x * 1103515245 + 12345) & 0x7fffffff; d[i] = x / 0x3fffffff - 1; }
  noiseOf.set(c, b);
  return b;
}

/** @param {BaseAudioContext} c @param {AudioNode} out @param {number} t0 @param {CoopVoice} v */
function voice(c, out, t0, v) {
  const at = t0 + (v.at ?? 0), end = at + v.attack + v.decay;
  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, at);
  g.gain.exponentialRampToValueAtTime(Math.max(0.0002, v.gain), at + v.attack);
  g.gain.exponentialRampToValueAtTime(0.0001, end);
  /** @type {AudioNode[]} */ const nodes = [g];
  let into = /** @type {AudioNode} */ (g);
  if (v.filter) {
    const f = c.createBiquadFilter();
    f.type = v.filter; f.Q.value = v.q ?? 1;
    f.frequency.setValueAtTime(v.ff ?? 1000, at);
    if (v.ff1) f.frequency.exponentialRampToValueAtTime(v.ff1, end);
    f.connect(g); into = f; nodes.push(f);
  }
  g.connect(out);
  /** @type {AudioScheduledSourceNode} */ let src;
  if (v.wave === 'noise') {
    const n = c.createBufferSource(); n.buffer = noise(c); src = n;
  } else {
    const o = c.createOscillator(); o.type = v.wave;
    o.frequency.setValueAtTime(v.f0, at);
    if (v.f1) o.frequency.exponentialRampToValueAtTime(v.f1, at + (v.glide ?? v.decay));
    src = o;
  }
  src.connect(into); src.start(at); src.stop(end + 0.02);
  nodes.push(src);
  src.onended = () => { for (const x of nodes) { try { x.disconnect(); } catch { } } };
}

/**
 * Plays one co-op sound now, at `gain` (0..1). False when there is no running context or the sound is unknown.
 * @param {'throw' | 'spring' | 'cover'} kind @param {{ gain?: number, ctx?: BaseAudioContext | null, bus?: AudioNode | null }} [o]
 */
export function playCoopSound(kind, { gain = 1, ctx = audio.ctx, bus = null } = {}) {
  const list = COOP_SOUNDS[kind];
  const c = ctx;
  if (!list || !c || c.state !== 'running' || !(gain > 0.001)) return false;
  const tail = bus ?? (audio.enabled ? audio._out?.() : null);
  if (!tail) return false;
  const out = c.createGain();
  out.gain.value = COOP_SOUND_LEVEL * Math.min(1, gain);
  out.connect(tail);
  const t0 = c.currentTime + 0.01;
  let longest = 0;
  for (const v of list) { voice(c, out, t0, v); longest = Math.max(longest, (v.at ?? 0) + v.attack + v.decay); }
  setTimeout(() => { try { out.disconnect(); } catch { } }, (longest + 0.3) * 1000);
  return true;
}
