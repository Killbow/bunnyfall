// @ts-check
import { audio } from '../../audio/audio.js';

const LOOKAHEAD_S = 1.2, TICK_MS = 250, VOICES_MAX = 28;
const midiHz = (/** @type {number} */ k) => 440 * 2 ** ((k - 69) / 12);
export const ROOM_WET = 0.28;
export const ROOM_S = 1.6;
const RING_S = 1.8, BRIGHT_HZ = 3800, DARK_HZ = 900;

function roomImpulse(/** @type {AudioContext} */ c) {
  const len = Math.floor(c.sampleRate * ROOM_S), buf = c.createBuffer(2, len, c.sampleRate);
  let seed = 0x2f6b;
  const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
  for (let ch = 0; ch < 2; ch++) {
    const d = buf.getChannelData(ch);
    for (let i = 0; i < len; i++) d[i] = (rnd() * 2 - 1) * Math.pow(1 - i / len, 3.2) * (i < 40 ? i / 40 : 1);
  }
  return buf;
}

export function createBardSynth() {
  /** @type {any} */ let timer = null;
  /** @type {GainNode | null} */ let bus = null;
  /** @type {AudioNode[]} */ let room = [];
  /** @type {{ t: number, d: number, p: number }[]} */ let notes = [];
  let next = 0, t0 = 0, level = 0.5, live = 0;
  /** @type {(() => void) | null} */ let onEnd = null;
  /** @type {Set<any>} */ const sources = new Set();
  /** @type {AudioBuffer | null} */ let impulse = null;

  function ctxOf() {
    try { audio._ensureCtx?.(); } catch { return null; }
    const c = audio.ctx;
    if (!c) return null;
    if (c.state === 'suspended') c.resume?.().catch?.(() => {});
    return c;
  }

  function makeBus(/** @type {AudioContext} */ c, /** @type {AudioNode} */ out) {
    const g = c.createGain();
    g.gain.value = level;
    g.connect(out);
    room = [];
    try {
      impulse ??= roomImpulse(c);
      const conv = c.createConvolver(), wet = c.createGain();
      conv.buffer = impulse; wet.gain.value = ROOM_WET;
      g.connect(conv); conv.connect(wet); wet.connect(out);
      room = [conv, wet];
    } catch { }
    return g;
  }

  function voice(/** @type {AudioContext} */ c, /** @type {{ t: number, d: number, p: number }} */ n) {
    if (live >= VOICES_MAX) return;
    const at = t0 + n.t / 1000, held = Math.max(0.08, n.d / 1000), ring = Math.min(RING_S, held + 0.6), end = at + ring + 0.1;
    if (end < c.currentTime) return;
    const g = c.createGain(), lp = c.createBiquadFilter(), a = c.createOscillator(), b = c.createOscillator();
    lp.type = 'lowpass'; lp.Q.value = 0.7;
    lp.frequency.setValueAtTime(BRIGHT_HZ, at);
    lp.frequency.exponentialRampToValueAtTime(DARK_HZ, at + Math.min(0.6, ring));
    a.type = 'triangle'; b.type = 'sawtooth';
    a.frequency.value = midiHz(n.p); b.frequency.value = midiHz(n.p) * 1.004;
    const bg = c.createGain(); bg.gain.value = 0.16;
    a.connect(g); b.connect(bg); bg.connect(g); g.connect(lp); lp.connect(/** @type {AudioNode} */ (bus));
    const peak = 0.24 * (n.p < 52 ? 1.15 : n.p > 84 ? 0.7 : 1);
    g.gain.setValueAtTime(0.0001, at);
    g.gain.linearRampToValueAtTime(peak, at + 0.006);
    g.gain.exponentialRampToValueAtTime(peak * 0.35, at + 0.18);
    g.gain.exponentialRampToValueAtTime(0.0001, at + ring);
    a.start(at); b.start(at); a.stop(end); b.stop(end);
    live++;
    sources.add(a);
    a.onended = () => { live--; sources.delete(a); try { g.disconnect(); lp.disconnect(); bg.disconnect(); } catch { } };
  }

  function pump() {
    const c = audio.ctx;
    if (!c || !bus) return stop();
    while (next < notes.length && t0 + notes[next].t / 1000 < c.currentTime + LOOKAHEAD_S) voice(c, notes[next++]);
    if (next >= notes.length && sources.size === 0) { const end = onEnd; stop(); end?.(); }
  }

  function stop() {
    if (timer) { clearInterval(timer); timer = null; }
    for (const s of sources) { try { s.stop(); } catch { } }
    sources.clear(); live = 0; notes = []; next = 0; onEnd = null;
    const b = bus, r = room;
    bus = null; room = [];
    setTimeout(() => { for (const n of [b, ...r]) { try { n?.disconnect(); } catch { } } }, ROOM_S * 1000 + 200);
  }

  function applause(warmth = 0.6, seconds = 3.5) {
    const c = ctxOf();
    const out = c && audio._out?.();
    if (!c || !out) return false;
    const w = Math.max(0.1, Math.min(1, warmth)), len = Math.floor(c.sampleRate * seconds);
    const buf = c.createBuffer(2, len, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = buf.getChannelData(ch);
      const claps = Math.round(seconds * (14 + 40 * w));
      for (let k = 0; k < claps; k++) {
        const s0 = Math.floor(Math.random() * len * 0.92), cl = Math.floor(c.sampleRate * (0.008 + Math.random() * 0.01)), amp = 0.25 + Math.random() * 0.5;
        for (let i = 0; i < cl && s0 + i < len; i++) d[s0 + i] += (Math.random() * 2 - 1) * amp * (1 - i / cl);
      }
      for (let i = 0; i < len; i++) d[i] *= Math.min(1, i / (c.sampleRate * 0.25)) * Math.min(1, (len - i) / (c.sampleRate * 1.2));
    }
    const src = c.createBufferSource(), bp = c.createBiquadFilter(), g = c.createGain();
    src.buffer = buf; bp.type = 'bandpass'; bp.frequency.value = 1800; bp.Q.value = 0.6; g.gain.value = 0.35 * level * (0.6 + 0.4 * w);
    src.connect(bp); bp.connect(g); g.connect(out);
    src.start();
    src.onended = () => { try { src.disconnect(); bp.disconnect(); g.disconnect(); } catch { } };
    for (let k = 0; k < (w > 0.75 ? 2 : w > 0.5 ? 1 : 0); k++) {
      const at = c.currentTime + 0.3 + k * 0.7, o = c.createOscillator(), vg = c.createGain(), f = c.createBiquadFilter();
      o.type = 'sawtooth'; f.type = 'bandpass'; f.frequency.value = 900 + k * 300; f.Q.value = 2;
      o.frequency.setValueAtTime(220 + k * 60, at); o.frequency.exponentialRampToValueAtTime(330 + k * 80, at + 0.25);
      vg.gain.setValueAtTime(0.0001, at); vg.gain.linearRampToValueAtTime(0.08 * level, at + 0.04); vg.gain.exponentialRampToValueAtTime(0.0001, at + 0.4);
      o.connect(f); f.connect(vg); vg.connect(out); o.start(at); o.stop(at + 0.45);
      o.onended = () => { try { o.disconnect(); f.disconnect(); vg.disconnect(); } catch { } };
    }
    return true;
  }

  return {
    play(/** @type {import('../../net/bardTune.js').Tune} */ tune, volume = 0.5, delayS = 0.15, ended = null) {
      stop();
      const c = ctxOf();
      const out = c && audio._out?.();
      if (!c || !out) return false;
      level = Math.max(0, Math.min(1, volume));
      bus = makeBus(c, out);
      notes = tune.notes; next = 0; t0 = c.currentTime + delayS;
      onEnd = typeof ended === 'function' ? ended : null;
      timer = setInterval(pump, TICK_MS);
      pump();
      return true;
    },
    setVolume(/** @type {number} */ v) {
      level = Math.max(0, Math.min(1, v));
      if (bus && audio.ctx) bus.gain.setTargetAtTime(level, audio.ctx.currentTime, 0.08);
    },
    stop,
    applause,
    get playing() { return timer !== null; },
    get elapsedMs() { return timer && audio.ctx ? Math.max(0, (audio.ctx.currentTime - t0) * 1000) : 0; },
  };
}
