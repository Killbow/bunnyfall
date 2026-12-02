// @ts-check
// BUNNYFALL RP-TALK: a talking voice made in WebAudio, no files. Plays a babble score (net/talk/talkBabble.js): each
// blip a short tone in the voice's timbre, coloured by the letter's vowel. Through the engine's master bus, so the game's
// Sound volume governs it as it governs every other sound.
import { audio } from './audio.js';

export const TALK_LEVEL = 0.32;
export const TALK_VOICES_MAX = 4;

// Each timbre: the oscillator, how it moves, and what it is filtered through.
const RECIPES = Object.freeze([
  /* soft    */ { wave: 'sine', glide: 0, attack: 0.008, lp: 2400, noise: 0, harm: 0, q: 1 },
  /* reedy   */ { wave: 'square', glide: 0, attack: 0.004, lp: 2000, noise: 0, harm: 0, q: 5 },
  /* bright  */ { wave: 'triangle', glide: 0.04, attack: 0.003, lp: 5200, noise: 0, harm: 2, q: 2 },
  /* gruff   */ { wave: 'sawtooth', glide: -0.08, attack: 0.006, lp: 950, noise: 0.25, harm: 0, q: 2 },
  /* hollow  */ { wave: 'sine', glide: 0, attack: 0.012, lp: 1600, noise: 0, harm: 1.5, q: 6 },
  /* chirpy  */ { wave: 'sine', glide: 0.28, attack: 0.002, lp: 4200, noise: 0, harm: 0, q: 1 },
  /* breathy */ { wave: 'triangle', glide: 0, attack: 0.01, lp: 3200, noise: 0.7, harm: 0, q: 1 },
  /* plucky  */ { wave: 'triangle', glide: -0.2, attack: 0.001, lp: 3600, noise: 0, harm: 0, q: 2 },
]);
// The first formant of a, e, i, o, u.
const FORMANT = Object.freeze([760, 540, 320, 560, 420]);

let live = 0;
/** @type {WeakMap<BaseAudioContext, AudioBuffer>} */
const noiseOf = new WeakMap();
/** @param {BaseAudioContext} c */
function noise(c) {
  let b = noiseOf.get(c);
  if (b) return b;
  b = c.createBuffer(1, Math.floor(c.sampleRate * 0.2), c.sampleRate);
  const d = b.getChannelData(0);
  let x = 22222;
  for (let i = 0; i < d.length; i++) { x = (x * 1103515245 + 12345) & 0x7fffffff; d[i] = x / 0x3fffffff - 1; }
  noiseOf.set(c, b);
  return b;
}

/** @param {BaseAudioContext} c @param {AudioNode} out @param {number} at @param {{ f: number, d: number, v: number, loud: number }} b @param {any} r */
function blip(c, out, at, b, r) {
  const dur = b.d / 1000, end = at + dur;
  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, at);
  g.gain.exponentialRampToValueAtTime(0.9 * b.loud, at + r.attack);
  g.gain.exponentialRampToValueAtTime(0.0001, end);
  const vowel = c.createBiquadFilter();
  vowel.type = 'peaking'; vowel.frequency.value = FORMANT[b.v] ?? 500; vowel.Q.value = r.q; vowel.gain.value = 9;
  const lp = c.createBiquadFilter();
  lp.type = 'lowpass'; lp.frequency.value = r.lp; lp.Q.value = 0.5;
  g.connect(vowel); vowel.connect(lp); lp.connect(out);
  const o = c.createOscillator();
  o.type = r.wave;
  o.frequency.setValueAtTime(b.f, at);
  if (r.glide) o.frequency.exponentialRampToValueAtTime(Math.max(40, b.f * (1 + r.glide)), end);
  o.connect(g); o.start(at); o.stop(end + 0.02);
  /** @type {AudioNode[]} */ const nodes = [o, g, vowel, lp];
  if (r.harm) {
    const h = c.createOscillator(), hg = c.createGain();
    h.type = 'sine'; h.frequency.setValueAtTime(b.f * r.harm, at); hg.gain.value = 0.35;
    h.connect(hg); hg.connect(g); h.start(at); h.stop(end + 0.02);
    nodes.push(h, hg);
  }
  if (r.noise) {
    const n = c.createBufferSource(), ng = c.createGain(), bp = c.createBiquadFilter();
    n.buffer = noise(c); bp.type = 'bandpass'; bp.frequency.value = b.f * 3; bp.Q.value = 1.2; ng.gain.value = r.noise;
    n.connect(bp); bp.connect(ng); ng.connect(g); n.start(at, Math.random() * 0.1, dur + 0.02);
    nodes.push(n, ng, bp);
  }
  o.onended = () => { for (const x of nodes) { try { x.disconnect(); } catch { } } };
}

/** Plays a score at `gain` (0..1, already the player's talk volume and the distance), panned -1..1.
 *  @param {{ ms: number, blips: { t: number, f: number, d: number, v: number, loud: number }[], timbre: number }} score
 *  @param {{ gain?: number, pan?: number, delayMs?: number }} [o] @returns {boolean} */
export function playBabble(score, { gain = 1, pan = 0, delayMs = 0 } = {}) {
  const c = audio.ctx;
  if (!c || c.state !== 'running' || !audio.enabled || !(gain > 0.001) || !score?.blips?.length) return false;
  if (live >= TALK_VOICES_MAX) return false;
  const bus = audio._out?.();
  if (!bus) return false;
  const out = c.createGain();
  out.gain.value = TALK_LEVEL * Math.min(1, gain);
  let tail = /** @type {AudioNode} */ (out);
  if (pan && typeof c.createStereoPanner === 'function') { const p = c.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, pan)); out.connect(p); tail = p; }
  tail.connect(bus);
  const r = RECIPES[score.timbre] ?? RECIPES[0];
  const t0 = c.currentTime + 0.03 + Math.max(0, delayMs) / 1000;
  for (const b of score.blips) blip(c, out, t0 + b.t / 1000, b, r);
  live++;
  setTimeout(() => { live = Math.max(0, live - 1); try { out.disconnect(); tail.disconnect(); } catch { } }, score.ms + delayMs + 600);
  return true;
}
