// @ts-check
// ODILE'S BAND (Legend chapter 2): the drums under her song, made in WebAudio and scheduled on the same audio clock as
// the verse the bard synth plays (src/trade/tavern/bardSynth.js), so a kick lands on every mark to the sample. The
// pattern is chosen by the verse's mood (src/systems/legend/odileStageLaw.js ODILE_MOODS): the dance has the whole
// kit, the weeping verse only a heartbeat on the marks (it is the one verse played by ear), the rushes drive harder.
import { audio } from './audio.js';

/** @typedef {'dance'|'weep'|'rush'|'laugh'|'final'} BandMood */
/** @typedef {{ at: number, kind: 'kick'|'snare'|'hat'|'clap'|'jingle'|'heart'|'crash', v: number }} BandHit */

/**
 * The hits of one verse, in milliseconds from its start: the count-in on the rim, then sixteen beats.
 * @param {BandMood} mood @param {{ beatMs: number, lead: number, beats: number, markEvery: number }} song
 * @returns {BandHit[]}
 */
export function bandHits(mood, { beatMs, lead, beats, markEvery }) {
  /** @type {BandHit[]} */ const out = [];
  const at = (/** @type {number} */ beat) => (lead + beat) * beatMs;
  for (let b = 0; b < lead; b++) out.push({ at: b * beatMs, kind: 'clap', v: b === lead - 1 ? 0.9 : 0.6 });
  for (let b = 0; b < beats; b++) {
    const mark = b % markEvery === 0;
    if (mood === 'weep') {
      // The heartbeat: two soft thumps, the first on the mark.
      if (mark) { out.push({ at: at(b), kind: 'heart', v: 1 }); out.push({ at: at(b) + beatMs * 0.28, kind: 'heart', v: 0.55 }); }
      continue;
    }
    if (mark) out.push({ at: at(b), kind: 'kick', v: 1 });
    else out.push({ at: at(b), kind: mood === 'laugh' ? 'clap' : 'snare', v: mood === 'dance' ? 0.7 : 0.85 });
    out.push({ at: at(b) + beatMs / 2, kind: 'hat', v: 0.45 });
    if (mood !== 'dance') out.push({ at: at(b), kind: 'hat', v: 0.6 });
    if (mood === 'rush' || mood === 'final') for (const q of [0.25, 0.75]) out.push({ at: at(b) + beatMs * q, kind: 'jingle', v: 0.4 });
    if (mood === 'final' && mark) out.push({ at: at(b) + beatMs / 2, kind: 'kick', v: 0.7 });
  }
  if (mood !== 'weep') out.push({ at: at(0), kind: 'crash', v: mood === 'final' ? 1 : 0.7 });
  if (mood === 'final') out.push({ at: at(beats - 1) + beatMs, kind: 'crash', v: 1 });
  return out.sort((a, b) => a.at - b.at);
}

/** A band on the game's audio context: `play(hits, volume)` starts now, `stop()` silences it. */
export function createLegendBand() {
  /** @type {GainNode | null} */ let bus = null;
  /** @type {AudioBuffer | null} */ let noise = null;
  /** @type {Set<AudioScheduledSourceNode>} */ const live = new Set();
  /** @type {any} */ let timer = null;
  /** @type {BandHit[]} */ let queue = [];
  let t0 = 0, next = 0;

  const ctxOf = () => { try { audio._ensureCtx?.(); } catch { return null; } return audio.ctx ?? null; };
  const noiseOf = (/** @type {AudioContext} */ c) => {
    if (noise) return noise;
    const len = Math.floor(c.sampleRate * 1.2), buf = c.createBuffer(1, len, c.sampleRate), d = buf.getChannelData(0);
    let seed = 0x51f3;
    for (let i = 0; i < len; i++) { seed = (seed * 1103515245 + 12345) & 0x7fffffff; d[i] = (seed / 0x7fffffff) * 2 - 1; }
    return (noise = buf);
  };
  const keep = (/** @type {AudioScheduledSourceNode} */ s, /** @type {AudioNode[]} */ nodes) => {
    live.add(s);
    s.onended = () => { live.delete(s); for (const n of nodes) { try { n.disconnect(); } catch { } } };
  };
  /** A pitched thump: a kick, or the heartbeat a little higher and softer. */
  const thump = (/** @type {AudioContext} */ c, /** @type {number} */ at, /** @type {number} */ v, hz = 120, end = 46, len = 0.32) => {
    const o = c.createOscillator(), g = c.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(hz, at); o.frequency.exponentialRampToValueAtTime(end, at + len * 0.6);
    g.gain.setValueAtTime(0.0001, at); g.gain.linearRampToValueAtTime(0.9 * v, at + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, at + len);
    o.connect(g); g.connect(/** @type {AudioNode} */ (bus));
    o.start(at); o.stop(at + len + 0.05);
    keep(o, [o, g]);
  };
  /** A burst of filtered noise: the snare's rattle, the hat, a clap, the tambourine's jingle, the crash. */
  const hiss = (/** @type {AudioContext} */ c, /** @type {number} */ at, /** @type {number} */ v, /** @type {BiquadFilterType} */ type, /** @type {number} */ hz, /** @type {number} */ len, q = 0.8) => {
    const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    s.buffer = noiseOf(c);
    f.type = type; f.frequency.value = hz; f.Q.value = q;
    g.gain.setValueAtTime(0.0001, at); g.gain.linearRampToValueAtTime(v, at + 0.002); g.gain.exponentialRampToValueAtTime(0.0001, at + len);
    s.connect(f); f.connect(g); g.connect(/** @type {AudioNode} */ (bus));
    s.start(at, Math.random() * 0.8); s.stop(at + len + 0.05);
    keep(s, [s, f, g]);
  };
  const strike = (/** @type {AudioContext} */ c, /** @type {BandHit} */ h) => {
    const at = t0 + h.at / 1000;
    if (at < c.currentTime - 0.02) return;
    if (h.kind === 'kick') thump(c, at, h.v);
    else if (h.kind === 'heart') thump(c, at, h.v * 0.8, 80, 40, 0.22);
    else if (h.kind === 'snare') { hiss(c, at, 0.5 * h.v, 'bandpass', 1900, 0.18, 0.7); thump(c, at, 0.35 * h.v, 220, 150, 0.1); }
    else if (h.kind === 'hat') hiss(c, at, 0.22 * h.v, 'highpass', 7600, 0.05);
    else if (h.kind === 'clap') for (const d of [0, 0.011, 0.023]) hiss(c, at + d, 0.42 * h.v, 'bandpass', 1300, 0.09, 1.2);
    else if (h.kind === 'jingle') hiss(c, at, 0.2 * h.v, 'bandpass', 9000, 0.12, 3);
    else if (h.kind === 'crash') hiss(c, at, 0.34 * h.v, 'highpass', 4200, 1.6, 0.5);
  };
  const pump = () => {
    const c = audio.ctx;
    if (!c || !bus) return stop();
    while (next < queue.length && t0 + queue[next].at / 1000 < c.currentTime + 0.6) strike(c, queue[next++]);
    if (next >= queue.length && live.size === 0) stop();
  };
  function stop() {
    if (timer) { clearInterval(timer); timer = null; }
    for (const s of live) { try { s.stop(); } catch { } }
    live.clear(); queue = []; next = 0;
    const b = bus; bus = null;
    setTimeout(() => { try { b?.disconnect(); } catch { } }, 400);
  }
  return {
    /** Starts the hits now (the moment the verse's song starts), at volume 0-1. */
    play(/** @type {BandHit[]} */ hits, volume = 0.5) {
      stop();
      const c = ctxOf(), out = c && audio._out?.();
      if (!c || !out) return false;
      bus = c.createGain(); bus.gain.value = Math.max(0, Math.min(1, volume)); bus.connect(out);
      queue = hits.slice(); next = 0; t0 = c.currentTime;
      pump();
      timer = setInterval(pump, 200);
      return true;
    },
    stop,
    get playing() { return !!bus; },
  };
}
