// @ts-check
// Sounds made in WebAudio, no files: a sound is a list of voices (data), scheduled on the live context through the
// engine's master bus, so the game's Sound volume governs them. Used by audio/coopSounds.js and audio/widowSounds.js.
import { audio } from './audio.js';

// A voice: `wave` an oscillator type or 'noise'; f0 to f1 (Hz) over `glide` s; attack and decay (s); an optional
// filter (`filter` type, `ff` to `ff1` Hz, `q`); `gain`; `at` its start after the sound's (s).
/** @typedef {{ wave: OscillatorType | 'noise', f0: number, f1?: number, glide?: number, attack: number, decay: number, filter?: BiquadFilterType, ff?: number, ff1?: number, q?: number, gain: number, at?: number }} SynthVoice */

/** A sound's voices, frozen. @param {SynthVoice[]} list */
export const synthVoices = (list) => Object.freeze(list.map((v) => Object.freeze(v)));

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

/** @param {BaseAudioContext} c @param {AudioNode} out @param {number} t0 @param {SynthVoice} v */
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
 * Plays `list` now at `level` x `gain` (0..1). False when there is no running context, no bus or no voices.
 * @param {readonly SynthVoice[] | null | undefined} list @param {number} level
 * @param {{ gain?: number, ctx?: BaseAudioContext | null, bus?: AudioNode | null }} [o]
 */
export function playSynth(list, level, { gain = 1, ctx = audio.ctx, bus = null } = {}) {
  const c = ctx;
  if (!list?.length || !c || c.state !== 'running' || !(gain > 0.001)) return false;
  const tail = bus ?? (audio.enabled ? audio._out?.() : null);
  if (!tail) return false;
  const out = c.createGain();
  out.gain.value = level * Math.min(1, gain);
  out.connect(tail);
  const t0 = c.currentTime + 0.01;
  let longest = 0;
  for (const v of list) { voice(c, out, t0, v); longest = Math.max(longest, (v.at ?? 0) + v.attack + v.decay); }
  setTimeout(() => { try { out.disconnect(); } catch { } }, (longest + 0.3) * 1000);
  return true;
}
