// @ts-check
// Phase 2: a fight's own music. While the player is in a fight (combat/combatState.js) the music chain plays one of
// two generated loops, written with the Spire's score writer (eliteGates/egScore.js) like the Legend scores, and lets
// the place's music back when the fight ends. Outdoors a driving D minor; in dungeons a darker, slower C minor.
// Boss scores (Legend, gates, arena) sit earlier in the chain and win. Music packs replace the songs by name.
import { makeScoreSong } from '../systems/eliteGates/egScore.js';
import { midiNote } from '../worldEvents/gateScore.js';
import { combatEngaged } from '../combat/combatState.js';

export const COMBAT_SONGS = Object.freeze({ open: 'BFFIGHT1.HMI', deep: 'BFFIGHT2.HMI' });

const PRESS = (/** @type {number} */ out) => Object.freeze({ threshold: -18, knee: 12, ratio: 3, attack: 0.012, release: 0.25, ceiling: -1, out });

/** @typedef {{ bass: string, pad: string[], arp: string[] }} Chord */
/** @type {Record<string, Chord>} */
const CH = {
  Dm: { bass: 'D2', pad: ['D3', 'F3', 'A3'], arp: ['D4', 'F4', 'A4', 'D5'] },
  Bb: { bass: 'Bb1', pad: ['Bb2', 'D3', 'F3'], arp: ['Bb3', 'D4', 'F4', 'Bb4'] },
  C: { bass: 'C2', pad: ['C3', 'E3', 'G3'], arp: ['C4', 'E4', 'G4', 'C5'] },
  A: { bass: 'A1', pad: ['A2', 'C#3', 'E3'], arp: ['A3', 'C#4', 'E4', 'A4'] },
  Cm: { bass: 'C2', pad: ['C3', 'Eb3', 'G3'], arp: ['C4', 'Eb4', 'G4', 'C5'] },
  Ab: { bass: 'Ab1', pad: ['Ab2', 'C3', 'Eb3'], arp: ['Ab3', 'C4', 'Eb4', 'Ab4'] },
  Fm: { bass: 'F1', pad: ['F2', 'Ab2', 'C3'], arp: ['F3', 'Ab3', 'C4', 'F4'] },
  G: { bass: 'G1', pad: ['G2', 'B2', 'D3'], arp: ['G3', 'B3', 'D4', 'G4'] },
};

/** A melody of [note | 'R', beats] pairs from bar0 on, four beats a bar. */
function melody(/** @type {any} */ w, /** @type {string} */ voice, /** @type {number} */ bar0, /** @type {Array<[string, number]>} */ notes, /** @type {number} */ vel) {
  let beat = 0;
  for (const [n, beats] of notes) {
    if (n !== 'R') w.note(voice, bar0 + Math.floor(beat / 4), beat % 4, beats * 0.92, midiNote(n), vel + (beat % 4 === 0 ? 8 : 0));
    beat += beats;
  }
}
const pad = (/** @type {any} */ w, /** @type {string} */ voice, /** @type {number} */ bar, /** @type {string[]} */ notes, /** @type {number} */ vel, beats = 4, beat = 0) => { for (const n of notes) w.note(voice, bar, beat, beats, n, vel); };

// Outdoors: eighth-note strings over a running kick, the horns calling a rising figure.
const OPEN_PROG = ['Dm', 'Dm', 'Bb', 'C', 'Dm', 'Bb', 'A', 'A'];
const OPEN_CALL = /** @type {Array<[string, number]>} */ ([['D4', 1], ['A4', 1], ['G4', 0.5], ['F4', 0.5], ['E4', 1], ['F4', 1.5], ['G4', 0.5], ['A4', 2]]);
function openSong() {
  const bars = 8;
  return makeScoreSong(COMBAT_SONGS.open, 138, bars, (/** @type {any} */ w) => {
    for (let bar = 0; bar < bars; bar++) {
      const c = CH[OPEN_PROG[bar]];
      for (let i = 0; i < 8; i++) w.note('ostinato', bar, i * 0.5, 0.4, c.arp[[0, 2, 1, 2, 0, 3, 1, 2][i]], i % 2 ? 64 : 80);
      for (const [b, v] of [[0, 104], [1.5, 86], [2, 96], [3, 84]]) w.note('bass', bar, b, 0.45, c.bass, v);
      w.hit('kick', bar, 0, 104); w.hit('kick', bar, 1.5, 88); w.hit('kick', bar, 2, 98);
      w.hit('snare', bar, 1, 92); w.hit('snare', bar, 3, 100);
      for (let i = 0; i < 8; i++) w.hit('hat', bar, i * 0.5, i % 2 ? 48 : 64);
      pad(w, 'strings', bar, c.pad, 60);
      if (bar % 4 === 0) w.hit('crash', bar, 0, 84);
      if (bar === bars - 1) for (let i = 0; i < 8; i++) w.hit('snare', bar, 2 + i * 0.25, 58 + i * 6);
    }
    melody(w, 'horn', 0, OPEN_CALL, 88);
    melody(w, 'brass', 4, OPEN_CALL, 92);
  }, 1.45, PRESS(5));
}

// Dungeons: half time, timpani and low strings, a creeping figure in the cellos.
const DEEP_PROG = ['Cm', 'Cm', 'Ab', 'Fm', 'Cm', 'Ab', 'G', 'G'];
const DEEP_FIGURE = /** @type {Array<[string, number]>} */ ([['C4', 1.5], ['D4', 0.5], ['Eb4', 1], ['D4', 1], ['C4', 1.5], ['B3', 0.5], ['C4', 2]]);
function deepSong() {
  const bars = 8;
  return makeScoreSong(COMBAT_SONGS.deep, 112, bars, (/** @type {any} */ w) => {
    for (let bar = 0; bar < bars; bar++) {
      const c = CH[DEEP_PROG[bar]];
      w.note('timpani', bar, 0, 1, c.bass, 110); w.note('timpani', bar, 2.5, 1, c.bass, 92);
      if (bar % 2) for (let i = 0; i < 4; i++) w.note('timpani', bar, 3 + i * 0.25, 0.2, c.bass, 66 + i * 10);
      w.note('bass', bar, 0, 3.6, c.bass, 100);
      pad(w, 'trem', bar, c.pad, 56);
      for (let i = 0; i < 8; i++) w.note('pizz', bar, i * 0.5, 0.35, c.arp[i % 4], i % 2 ? 54 : 70);
      w.hit('surdo', bar, 0, 112); w.hit('surdo', bar, 2.5, 98); w.hit('snare', bar, 2, 96);
      if (bar % 4 === 0) { w.hit('crash2', bar, 0, 92); pad(w, 'hit', bar, c.pad, 96, 1); }
    }
    melody(w, 'strings', 0, DEEP_FIGURE, 84);
    melody(w, 'choir', 4, DEEP_FIGURE, 70);
  }, 1.5, PRESS(5));
}

let made = false, held = false;

/**
 * The music chain's fight link (scenes/frame/inputFrame.js): true while a fight holds the music.
 * @param {{ registerSong: (name: string, song: any) => void, playSong: (name: string) => any, fadeOut: () => void }} music
 * @param {{ deep?: boolean, engaged?: boolean }} [o] `deep`: inside a dungeon
 */
export function combatScoreFrame(music, { deep = false, engaged = combatEngaged() } = {}) {
  if (!engaged) {
    if (held) { held = false; try { music.fadeOut(); } catch { } }
    return false;
  }
  if (!made) { made = true; for (const song of [openSong(), deepSong()]) music.registerSong(song.name, song); }
  held = true;
  try { music.playSong(deep ? COMBAT_SONGS.deep : COMBAT_SONGS.open); } catch { }
  return true;
}

/** Both songs, for tests and music packs. */
export const combatScoreSongs = () => [openSong(), deepSong()];
