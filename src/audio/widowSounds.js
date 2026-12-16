// @ts-check
// Vaskarra's cues (FOES-07), made in WebAudio, no files: a growl that rises through her wind-up, a rumble when she
// charges, a hiss when she spits and a wet splat where it lands. Played by src/systems/mine/widowHost.js.
import { synthVoices, playSynth } from './synthVoices.js';

export const WIDOW_SOUND_LEVEL = 0.55;

export const WIDOW_SOUNDS = Object.freeze({
  // Two detuned saws climbing under a low-pass, with a rasp: the 1.2 s wind-up's warning, rising to the charge.
  windup: synthVoices([
    { wave: 'sawtooth', f0: 62, f1: 118, glide: 1.1, attack: 0.25, decay: 0.95, filter: 'lowpass', ff: 380, ff1: 900, q: 3, gain: 0.5 },
    { wave: 'sawtooth', f0: 65, f1: 124, glide: 1.1, attack: 0.25, decay: 0.95, filter: 'lowpass', ff: 380, ff1: 900, q: 3, gain: 0.4 },
    { wave: 'noise', f0: 0, attack: 0.3, decay: 0.85, filter: 'bandpass', ff: 260, ff1: 700, q: 2, gain: 0.3 },
  ]),
  // A heavy thud and the den's floor rumbling under her legs.
  charge: synthVoices([
    { wave: 'sine', f0: 70, f1: 34, glide: 0.3, attack: 0.005, decay: 0.35, gain: 0.8 },
    { wave: 'noise', f0: 0, attack: 0.05, decay: 0.9, filter: 'lowpass', ff: 420, ff1: 160, q: 0.8, gain: 0.55 },
  ]),
  // A hiss falling as the spit leaves her, over a throaty gulp.
  spit: synthVoices([
    { wave: 'noise', f0: 0, attack: 0.02, decay: 0.45, filter: 'bandpass', ff: 2400, ff1: 700, q: 1.6, gain: 0.55 },
    { wave: 'sine', f0: 320, f1: 140, glide: 0.15, attack: 0.005, decay: 0.16, gain: 0.35 },
  ]),
  // Where it lands: a short wet burst.
  splat: synthVoices([
    { wave: 'noise', f0: 0, attack: 0.003, decay: 0.22, filter: 'lowpass', ff: 1400, ff1: 300, q: 1, gain: 0.6 },
    { wave: 'sine', f0: 190, f1: 80, glide: 0.12, attack: 0.003, decay: 0.14, gain: 0.35 },
  ]),
});

/**
 * Plays one of her cues now, at `gain` (0..1).
 * @param {'windup' | 'charge' | 'spit' | 'splat'} kind @param {{ gain?: number, ctx?: BaseAudioContext | null, bus?: AudioNode | null }} [o]
 */
export function playWidowSound(kind, o = {}) {
  return playSynth(WIDOW_SOUNDS[kind], WIDOW_SOUND_LEVEL, o);
}
