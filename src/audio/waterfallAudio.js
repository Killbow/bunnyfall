// @ts-check
// WILD LANDS: the roar of waterfalls. Daggerfall has no waterfall sound, so the roar is made as the bazaar's Artaeum
// falls are (audio/bazaarAudio.js): looped noise through a low-pass, deeper and louder the taller the fall, placed at
// the fall's foot. It carries five times the fall's height (a 30 m fall to about 150 m) and fades linearly to nothing
// there. The nearest few falls in reach sound; one that leaves reach fades out, and all of them when the frames stop coming. Fed each frame by render/waterfallFx.js.
// More: tools/codex/cards/wild-lands-river-water.md.

import { placeAudio, releaseNodes } from './audio.js';

const VOICES = 3;
const FADE_S = 0.6;

/** How far (m) a fall's roar carries, by its height (m). @param {number} heightM */
export const roarReach = (heightM) => 5 * heightM;

/** The roar's gain at a distance (m): louder for taller falls, linear to nothing at its reach. */
export function roarGain(d, heightM) {
  const reach = roarReach(heightM);
  if (!(d < reach)) return 0;
  return Math.min(1, 0.35 + heightM / 45) * (1 - d / reach);
}

let noise = null, noiseCtx = null;
function noiseBuffer(ctx) {
  if (noise && noiseCtx === ctx) return noise;
  const len = Math.floor(ctx.sampleRate * 2), buf = ctx.createBuffer(1, len, ctx.sampleRate), data = buf.getChannelData(0);
  let s = 0x57a7e4f1, last = 0;
  for (let i = 0; i < len; i++) {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    last = last * 0.7 + ((s / 2147483648) - 1) * 0.3;   // a little brown: a roar, not a hiss
    data[i] = last * 2.2;
  }
  noise = buf; noiseCtx = ctx;
  return buf;
}

/**
 * @param {any} audio  the game's audio (audio/audio.js)
 * @returns {{ frame(falls: Array<{ key: string, pos: number[], heightM: number }>, eye: number[]): void, stop(): void }}
 */
export function createWaterfallAudio(audio) {
  /** @type {Map<string, { src: AudioBufferSourceNode, flt: BiquadFilterNode, gain: GainNode, pan: PannerNode }>} */
  const voices = new Map();
  const drop = (key, v) => {
    const t = v.gain.context.currentTime;
    v.gain.gain.cancelScheduledValues(t);
    v.gain.gain.setValueAtTime(v.gain.gain.value, t);
    v.gain.gain.linearRampToValueAtTime(0, t + FADE_S);
    try { v.src.stop(t + FADE_S + 0.05); } catch { }
    setTimeout(() => releaseNodes(v.src, v.flt, v.gain, v.pan), (FADE_S + 0.2) * 1000);
    voices.delete(key);
  };
  let quiet = null;
  const stopAll = () => { for (const [k, v] of [...voices]) drop(k, v); };
  return {
    frame(falls, eye) {
      if (!audio?._ready?.()) return;
      // a frame that stops coming (indoors, a dungeon, the title) lets the roar go
      clearTimeout(quiet); quiet = setTimeout(stopAll, 500);
      const ctx = audio.ctx;
      const heard = falls.map((f) => ({ f, d: Math.hypot(f.pos[0] - eye[0], f.pos[1] - eye[1], f.pos[2] - eye[2]) }))
        .filter((h) => h.d < roarReach(h.f.heightM)).sort((a, b) => a.d - b.d).slice(0, VOICES);
      const keep = new Set(heard.map((h) => h.f.key));
      for (const [k, v] of [...voices]) if (!keep.has(k)) drop(k, v);
      for (const { f, d } of heard) {
        let v = voices.get(f.key);
        if (!v) {
          const src = ctx.createBufferSource(); src.buffer = noiseBuffer(ctx); src.loop = true;
          const flt = ctx.createBiquadFilter(); flt.type = 'lowpass'; flt.Q.value = 0.6; flt.frequency.value = Math.max(260, 900 - f.heightM * 12);
          const gain = ctx.createGain(); gain.gain.value = 0;
          const pan = ctx.createPanner(); pan.panningModel = 'equalpower'; pan.distanceModel = 'linear'; pan.refDistance = 1; pan.maxDistance = 1e5; pan.rolloffFactor = 0;
          src.connect(flt).connect(gain).connect(pan).connect(audio._out());
          src.start(ctx.currentTime + Math.random() * 0.05);
          voices.set(f.key, v = { src, flt, gain, pan });
        }
        placeAudio(v.pan, f.pos);
        v.gain.gain.setTargetAtTime(roarGain(d, f.heightM), ctx.currentTime, 0.15);
      }
    },
    stop() { clearTimeout(quiet); stopAll(); },
  };
}
