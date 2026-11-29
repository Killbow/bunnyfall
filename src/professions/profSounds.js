// @ts-check
// Cue table for the professions acts: each cue names a clip, or a roll of clips, and a volume.
import { audio } from '../audio/audio.js';
import { SOUND } from '../audio/soundClips.js';

const HITS = Object.freeze([0, 1, 2, 3, 4].map((i) => SOUND.Hit1 + i));

export const PROF_CUES = Object.freeze({
  strike: Object.freeze({ clips: HITS, volume: 0.55 }),
  glint: Object.freeze({ clips: Object.freeze([SOUND.Parry6]), volume: 0.8 }),
  clean: Object.freeze({ clips: Object.freeze([SOUND.ActivateLockUnlock]), volume: 0.6 }),
  swing: Object.freeze({ clips: Object.freeze([SOUND.SwingLowPitch]), volume: 0.45 }),
  splash: Object.freeze({ clips: Object.freeze([SOUND.SplashLarge]), volume: 0.7 }),
  tug: Object.freeze({ clips: Object.freeze([SOUND.SplashLarge]), volume: 0.35 }),
  tick: Object.freeze({ clips: Object.freeze([SOUND.ButtonClick]), volume: 0.3 }),
  slip: Object.freeze({ clips: Object.freeze([SOUND.SwingHighPitch]), volume: 0.35 }),
});

let _sink = (clip, volume) => audio.playOneShot(clip, volume);
let _roll = () => Math.random();

export function profCue(name) {
  const c = PROF_CUES[name];
  if (!c || !c.clips.length) return false;
  const clip = c.clips[Math.min(c.clips.length - 1, Math.floor(_roll() * c.clips.length))];
  try { _sink(clip, c.volume); } catch { return false; }
  return true;
}

export function setProfCueSink(sink = null, roll = null) {
  _sink = sink ?? ((clip, volume) => audio.playOneShot(clip, volume));
  _roll = roll ?? (() => Math.random());
}
