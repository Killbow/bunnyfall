// @ts-check
// Co-op move sounds made in WebAudio, no files: a throw's heave and whoosh, a springboard's thump and rising twang,
// and a covered blow's shield clang. Through the engine's master bus, so the game's Sound volume governs them.
// Each sound is a list of voices (data below), played by audio/synthVoices.js.
import { synthVoices, playSynth } from './synthVoices.js';

export const COOP_SOUND_LEVEL = 0.5;

const voices = synthVoices;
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

/**
 * Plays one co-op sound now, at `gain` (0..1). False when there is no running context or the sound is unknown.
 * @param {'throw' | 'spring' | 'cover'} kind @param {{ gain?: number, ctx?: BaseAudioContext | null, bus?: AudioNode | null }} [o]
 */
export function playCoopSound(kind, o = {}) {
  return playSynth(COOP_SOUNDS[kind], COOP_SOUND_LEVEL, o);
}
