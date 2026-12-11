// @ts-check
// THE LEGEND OF THE BAY's music: a generated score for each chapter's boss fight, written with the Spire's score writer
// (src/systems/eliteGates/egScore.js `makeScoreSong`), so it plays through the game's own synth and music volume and a
// music pack can replace any song by name. Each fight asks for one song a frame through `setLegendScore`; the frame's
// music chain (src/scenes/frame/inputFrame.js) gives `legendScoreFrame` the first say, before the dungeon's own music.
//
//   LGOPEN   the sting under a chapter's title card
//   LGJAMES1 James's chase through the market; LGJAMES2 over the roofs; LGJAMES3 his last stand in the stable
//   LGODILE  the empty hall between Odile's verses (the verses themselves are her song and its band, not this)
//   LGORRY3, LGORRY2, LGORRY1 Corvin's orrery with three, two and one ring still turning; LGORRYE when it has stopped
//   LGHULD1-3, LGHULDE Grimsbane's deep hall; LGALDR/G/C/M/T/E the Wabbajack's forms; LGEDRG, LGEDRT, LGEDRN1/2, LGEDRD
//   Hale's post (the gate, the truce, the night and dawn); LGVEYD1/2, LGVEYK, LGVEYB, LGVEYY Veyl's causeway;
//   LGYSMW1-3 the veil as it fights harder, LGYSMR Ysmay remembering; LGILSD, LGILSL, LGILSS, LGILSA the Heart (dark,
//   lanterns lit, Ilsabet seen, the city answering)
//   LGWIN    a boss beaten; LGLOSE a fight lost
import { makeScoreSong } from '../systems/eliteGates/egScore.js';
import { midiNote } from '../worldEvents/gateScore.js';

// Music packs replace songs by name, so the names keep the 8-character stem of the other made songs.
export const LEGEND_SONGS = Object.freeze({
  open: 'LGOPEN.HMI', win: 'LGWIN.HMI', lose: 'LGLOSE.HMI',
  james1: 'LGJAMES1.HMI', james2: 'LGJAMES2.HMI', james3: 'LGJAMES3.HMI',
  odile: 'LGODILE.HMI',
  orrery3: 'LGORRY3.HMI', orrery2: 'LGORRY2.HMI', orrery1: 'LGORRY1.HMI', orreryEnd: 'LGORRYE.HMI',
  hulda1: 'LGHULD1.HMI', hulda2: 'LGHULD2.HMI', hulda3: 'LGHULD3.HMI', huldaEnd: 'LGHULDE.HMI',
  aldousRats: 'LGALDR.HMI', aldousGiant: 'LGALDG.HMI', aldousCopy: 'LGALDC.HMI', aldousMan: 'LGALDM.HMI', aldousTurn: 'LGALDT.HMI', aldousEnd: 'LGALDE.HMI',
  edrinGate: 'LGEDRG.HMI', edrinTruce: 'LGEDRT.HMI', edrinNight1: 'LGEDRN1.HMI', edrinNight2: 'LGEDRN2.HMI', edrinDawn: 'LGEDRD.HMI',
  veylDuel1: 'LGVEYD1.HMI', veylDuel2: 'LGVEYD2.HMI', veylDark: 'LGVEYK.HMI', veylBeasts: 'LGVEYB.HMI', veylYield: 'LGVEYY.HMI',
  ysmayWeave1: 'LGYSMW1.HMI', ysmayWeave2: 'LGYSMW2.HMI', ysmayWeave3: 'LGYSMW3.HMI', ysmayRemember: 'LGYSMR.HMI',
  ilsabetDark: 'LGILSD.HMI', ilsabetLamps: 'LGILSL.HMI', ilsabetSeen: 'LGILSS.HMI', ilsabetAnswer: 'LGILSA.HMI',
  rodneyCourt: 'LGRODC.HMI', rodneyBare: 'LGRODB.HMI', rodneyEnd: 'LGRODE.HMI',
});
/** How long a sting plays before the score lets it fade: about its own length. */
export const LEGEND_STING_MS = Object.freeze({ open: 5200, win: 9600, lose: 6000 });

const PRESS = (/** @type {number} */ out) => Object.freeze({ threshold: -18, knee: 12, ratio: 3, attack: 0.012, release: 0.25, ceiling: -1, out });

// A chord as the parts play it: the bass, a pad, the strings' voicing and an arpeggio for the plucked parts.
/** @typedef {{ bass: string, pad: string[], str: string[], arp: string[] }} Chord */
/** @type {Record<string, Chord>} */
const CH = {
  Dm: { bass: 'D2', pad: ['D3', 'F3', 'A3'], str: ['D4', 'F4', 'A4'], arp: ['D4', 'F4', 'A4', 'D5'] },
  Bb: { bass: 'Bb1', pad: ['Bb2', 'D3', 'F3'], str: ['D4', 'F4', 'Bb4'], arp: ['Bb3', 'D4', 'F4', 'Bb4'] },
  C: { bass: 'C2', pad: ['C3', 'E3', 'G3'], str: ['E4', 'G4', 'C5'], arp: ['C4', 'E4', 'G4', 'C5'] },
  Gm: { bass: 'G1', pad: ['G2', 'Bb2', 'D3'], str: ['D4', 'G4', 'Bb4'], arp: ['G3', 'Bb3', 'D4', 'G4'] },
  A: { bass: 'A1', pad: ['A2', 'C#3', 'E3'], str: ['C#4', 'E4', 'A4'], arp: ['A3', 'C#4', 'E4', 'A4'] },
  D: { bass: 'D2', pad: ['D3', 'F#3', 'A3'], str: ['D4', 'F#4', 'A4'], arp: ['D4', 'F#4', 'A4', 'D5'] },
  G: { bass: 'G1', pad: ['G2', 'B2', 'D3'], str: ['D4', 'G4', 'B4'], arp: ['G3', 'B3', 'D4', 'G4'] },
  Em: { bass: 'E2', pad: ['E3', 'G3', 'B3'], str: ['E4', 'G4', 'B4'], arp: ['E4', 'G4', 'B4', 'E5'] },
  F: { bass: 'F2', pad: ['F3', 'A3', 'C4'], str: ['F4', 'A4', 'C5'], arp: ['F4', 'A4', 'C5', 'F5'] },
  Fsus: { bass: 'F2', pad: ['F3', 'Bb3', 'C4'], str: ['F4', 'Bb4', 'C5'], arp: ['F4', 'Bb4', 'C5', 'F5'] },
  Dmo: { bass: 'D2', pad: ['D3', 'F3', 'C4'], str: ['F4', 'A4', 'C5'], arp: ['D4', 'F4', 'A4', 'C5'] },
  Am: { bass: 'A1', pad: ['A2', 'C3', 'E3'], str: ['C4', 'E4', 'A4'], arp: ['A3', 'C4', 'E4', 'A4'] },
  Bdim: { bass: 'B1', pad: ['B2', 'D3', 'F3'], str: ['B3', 'D4', 'F4'], arp: ['B3', 'D4', 'F4', 'B4'] },
  Cm: { bass: 'C2', pad: ['C3', 'Eb3', 'G3'], str: ['Eb4', 'G4', 'C5'], arp: ['C4', 'Eb4', 'G4', 'C5'] },
  Eb: { bass: 'Eb2', pad: ['Eb3', 'G3', 'Bb3'], str: ['Eb4', 'G4', 'Bb4'], arp: ['Eb4', 'G4', 'Bb4', 'Eb5'] },
  B: { bass: 'B1', pad: ['B2', 'D#3', 'F#3'], str: ['D#4', 'F#4', 'B4'], arp: ['B3', 'D#4', 'F#4', 'B4'] },
  E: { bass: 'E2', pad: ['E3', 'G#3', 'B3'], str: ['E4', 'G#4', 'B4'], arp: ['E4', 'G#4', 'B4', 'E5'] },
  Fsm: { bass: 'F#2', pad: ['F#3', 'A3', 'C#4'], str: ['F#4', 'A4', 'C#5'], arp: ['F#4', 'A4', 'C#5', 'F#5'] },
};

/** Writes a melody of [note | 'R', beats] pairs from a bar on, one bar of four beats after another. */
function melody(/** @type {any} */ w, /** @type {string} */ voice, /** @type {number} */ bar0, /** @type {Array<[string, number]>} */ notes, /** @type {number} */ vel, octave = 0) {
  let beat = 0;
  for (const [n, beats] of notes) {
    if (n !== 'R') w.note(voice, bar0 + Math.floor(beat / 4), beat % 4, beats * 0.92, midiNote(n) + 12 * octave, vel + (beat % 4 === 0 ? 8 : 0));
    beat += beats;
  }
}
const chordOf = (/** @type {string[]} */ prog, /** @type {number} */ bar) => CH[prog[bar % prog.length]];
const pad = (/** @type {any} */ w, /** @type {string} */ voice, /** @type {number} */ bar, /** @type {string[]} */ notes, /** @type {number} */ vel, beats = 4, beat = 0) => { for (const n of notes) w.note(voice, bar, beat, beats, n, vel); };

// ── James, the Forgotten Messenger: a night chase in D minor ──
// The messenger's call: a post-horn's figure, the thing he still carries, played by the horns and answered by the bells.
const CALL = /** @type {Array<[string, number]>} */ ([['D4', 0.5], ['A4', 0.5], ['D5', 1], ['C5', 0.5], ['A4', 0.5], ['F4', 1], ['G4', 0.5], ['A4', 0.5], ['Bb4', 1], ['A4', 1.5], ['R', 0.5]]);
const CALL_ANSWER = /** @type {Array<[string, number]>} */ ([['F5', 0.5], ['E5', 0.5], ['D5', 1], ['C5', 1], ['A4', 1], ['Bb4', 0.5], ['A4', 0.5], ['G4', 1], ['C#5', 1], ['D5', 1]]);
const JAMES_PROG = ['Dm', 'Dm', 'Bb', 'C', 'Dm', 'Gm', 'A', 'A'];

function jamesSong(/** @type {1|2|3} */ leg) {
  const name = leg === 1 ? LEGEND_SONGS.james1 : leg === 2 ? LEGEND_SONGS.james2 : LEGEND_SONGS.james3;
  const bpm = leg === 2 ? 162 : leg === 3 ? 144 : 150;
  const bars = 8;
  return makeScoreSong(name, bpm, bars, (/** @type {any} */ w) => {
    for (let bar = 0; bar < bars; bar++) {
      const c = chordOf(JAMES_PROG, bar), last = bar === bars - 1;
      if (leg < 3) {
        // The running pulse: plucked eighths over the chord, the bass on the beat and its push.
        for (let i = 0; i < 8; i++) w.note('pizz', bar, i * 0.5, 0.4, c.arp[[0, 1, 2, 1, 3, 1, 2, 1][i]], i % 2 ? 70 : 88);
        for (const [b, v] of [[0, 104], [1.5, 88], [2, 96], [3.5, 84]]) w.note('bass', bar, b, 0.45, c.bass, v);
        w.hit('kick', bar, 0, 108); w.hit('kick', bar, 1.5, 92); w.hit('kick', bar, 2.5, 96);
        w.hit('snare', bar, 1, 96); w.hit('snare', bar, 3, 104);
        for (let i = 0; i < 8; i++) w.hit('hat', bar, i * 0.5, i % 2 ? 52 : 70);
        if (last) for (let i = 0; i < 8; i++) w.hit('snare', bar, 2 + i * 0.25, 60 + i * 6);
        if (bar % 4 === 0) w.hit('crash', bar, 0, bar === 0 ? 96 : 80);
        if (leg === 2) {
          // Over the roofs: the strings saw, the brass kicks on the offbeats, the kick runs in eighths.
          for (let i = 0; i < 16; i++) w.note('trem', bar, i * 0.25, 0.22, c.str[i % 3], 52);
          for (const b of [0.5, 1.5, 2.5, 3.5]) pad(w, 'brass', bar, c.pad, 74, 0.3, b);
          for (let i = 0; i < 8; i++) w.hit('kick', bar, i * 0.5, i % 2 ? 72 : 96);
          w.hit('openHat', bar, 3.5, 70);
        } else pad(w, 'strings', bar, c.str, 58);
      } else {
        // The stable: half time and heavy, timpani and choir, the call in the low brass.
        w.note('timpani', bar, 0, 1, c.bass, 112); w.note('timpani', bar, 2, 1, c.bass, 96);
        if (bar % 2) for (let i = 0; i < 4; i++) w.note('timpani', bar, 3 + i * 0.25, 0.2, c.bass, 70 + i * 10);
        pad(w, 'choir', bar, c.pad, 72); pad(w, 'strings', bar, c.str, 70);
        w.note('bass', bar, 0, 3.6, c.bass, 104);
        w.hit('surdo', bar, 0, 118); w.hit('surdo', bar, 2.5, 104); w.hit('snare', bar, 2, 108);
        for (let i = 0; i < 4; i++) w.hit('hat', bar, i, 56);
        if (bar % 4 === 0) { w.hit('crash2', bar, 0, 104); pad(w, 'hit', bar, c.pad, 104, 1); }
        for (let i = 0; i < 8; i++) w.note('ostinato', bar, i * 0.5, 0.4, c.bass, i % 2 ? 60 : 78);
      }
    }
    // The call, over bars 0-1 and 4-5; its answer, from the bells, over bars 2-3 on the first two legs.
    melody(w, leg === 3 ? 'brass' : 'horn', 0, CALL, leg === 3 ? 96 : 92, leg === 3 ? -1 : 0);
    melody(w, leg === 3 ? 'brass' : 'horn', 4, CALL, leg === 3 ? 100 : 96, leg === 3 ? -1 : 0);
    if (leg < 3) melody(w, leg === 2 ? 'bells' : 'harp', 2, CALL_ANSWER, 78);
    else melody(w, 'strings', 2, CALL_ANSWER, 84, -1);
  }, leg === 3 ? 1.55 : 1.5, PRESS(leg === 2 ? 5.6 : 5.2));
}

// ── Corvin Ashgale's orrery: clockwork in E phrygian ──
// The rings: a three-note figure in dotted eighths against the four-beat bar, so the pattern turns over the bar line
// as the rings turn over the floor; the ticks are the orrery's own gears.
const ORRERY_PROG = ['Em', 'F', 'Em', 'Dmo', 'Em', 'F', 'G', 'F'];
function orrerySong(/** @type {0|1|2|3} */ broken, /** @type {boolean} */ end) {
  const name = end ? LEGEND_SONGS.orreryEnd : broken >= 2 ? LEGEND_SONGS.orrery1 : broken === 1 ? LEGEND_SONGS.orrery2 : LEGEND_SONGS.orrery3;
  const bpm = end ? 60 : 88 + broken * 6, bars = 8;
  return makeScoreSong(name, bpm, bars, (/** @type {any} */ w) => {
    for (let bar = 0; bar < bars; bar++) {
      const c = chordOf(ORRERY_PROG, bar);
      if (end) {
        // Stopped: one held chord a bar, a bell now and then, the choir very low. Something is listening.
        pad(w, 'choir', bar, c.pad, 54); pad(w, 'swell', bar, [c.bass], 60);
        if (bar % 2 === 0) w.note('bells', bar, 0, 3, c.arp[3], 64);
        if (bar % 4 === 3) w.note('bells', bar, 2.5, 1.5, c.arp[1], 50);
        continue;
      }
      // The gears: tick and tock on the eighths.
      for (let i = 0; i < 8; i++) w.hit(i % 2 ? 'woodLo' : 'woodHi', bar, i * 0.5, i % 2 ? 54 : 66);
      // The rings: three notes in dotted eighths, so the figure lands somewhere new on each beat.
      for (let k = 0; k < 6; k++) w.note('bells', bar, k * 0.75, 0.6, c.arp[k % 3], 70 - (k % 3) * 6);
      w.note('harp', bar, 0, 1.6, c.arp[0], 72); w.note('harp', bar, 2, 1.6, c.arp[2], 64);
      w.note('bass', bar, 0, 3.8, c.bass, 92);
      pad(w, 'swell', bar, c.pad, 58);
      if (broken >= 1) {
        // Two rings left: the strings tremble and the timpani walks.
        for (let i = 0; i < 16; i++) w.note('trem', bar, i * 0.25, 0.22, c.str[i % 3], 50);
        w.note('timpani', bar, 0, 0.8, c.bass, 98); w.note('timpani', bar, 1.5, 0.6, c.bass, 78); w.note('timpani', bar, 3, 0.8, c.bass, 88);
      }
      if (broken >= 2) {
        // One ring left: the brass holds the chord, the choir rises, a kick drives the gears.
        pad(w, 'brass', bar, c.pad, 78); pad(w, 'choir', bar, c.str, 66);
        for (let i = 0; i < 4; i++) w.hit('kick', bar, i, i ? 88 : 104);
        w.hit('snare', bar, 1, 84); w.hit('snare', bar, 3, 92);
        if (bar % 4 === 0) w.hit('crash', bar, 0, 88);
      }
    }
    if (!end) {
      // The orrery's theme, in the horn: a slow climb that keeps falling back a step.
      const THEME = /** @type {Array<[string, number]>} */ ([['E4', 2], ['F4', 1], ['G4', 1], ['F4', 2], ['E4', 2], ['G4', 1.5], ['A4', 0.5], ['B4', 1], ['C5', 1], ['B4', 4]]);
      melody(w, broken >= 2 ? 'brass' : 'horn', 0, THEME, 80 + broken * 6);
      melody(w, broken >= 1 ? 'strings' : 'horn', 4, THEME, 74 + broken * 6, broken >= 1 ? 1 : 0);
    }
  }, end ? 1.3 : 1.4 + broken * 0.08, PRESS(end ? 4.2 : 4.8 + broken * 0.4));
}

// ── Hulda Grimsbane's deep hall: a miners' work song in A minor, gone wrong ──
// The picks: an anvil on the work beats, a low surdo under them, the bass a drone on the open fifth. The crew's tune is
// in the horn. Each stall broken adds a layer: trembling strings and the timpani, then the brass and a driving kick.
const HULDA_PROG = ['Am', 'Am', 'F', 'Em', 'Am', 'Dm', 'Em', 'Am'];
function huldaSong(/** @type {1|2|3} */ depth, /** @type {boolean} */ end) {
  const name = end ? LEGEND_SONGS.huldaEnd : depth >= 3 ? LEGEND_SONGS.hulda3 : depth === 2 ? LEGEND_SONGS.hulda2 : LEGEND_SONGS.hulda1;
  const bpm = end ? 58 : 70 + depth * 6, bars = 8;
  return makeScoreSong(name, bpm, bars, (/** @type {any} */ w) => {
    for (let bar = 0; bar < bars; bar++) {
      const c = chordOf(HULDA_PROG, bar);
      if (end) {
        // The names on the wall: the choir low and slow, a bell for each name.
        pad(w, 'choir', bar, c.pad, 56); pad(w, 'strings', bar, c.str, 48);
        w.note('bass', bar, 0, 3.8, c.bass, 66);
        w.note('bells', bar, 0, 2.5, c.arp[2], 58);
        if (bar % 2 === 1) w.note('bells', bar, 2, 2, c.arp[0], 50);
        continue;
      }
      // The picks: strike on one and three, the echo off the rock a beat later and softer.
      w.hit('anvil', bar, 0, 92); w.hit('anvil', bar, 2, 84);
      w.hit('anvil', bar, 1, 46); w.hit('anvil', bar, 3, 40);
      w.hit('surdo', bar, 0, 100); w.hit('muteSurdo', bar, 2.5, 76);
      w.note('bass', bar, 0, 3.8, c.bass, 90); w.note('bass', bar, 0, 3.8, midiNote(c.bass) + 7, 60);
      pad(w, 'swell', bar, c.pad, 54);
      if (depth >= 2) {
        // The hall deeper: strings tremble and the timpani rolls under the picks.
        for (let i = 0; i < 16; i++) w.note('trem', bar, i * 0.25, 0.22, c.str[i % 3], 50);
        w.note('timpani', bar, 0, 0.8, c.bass, 96); w.note('timpani', bar, 3.5, 0.4, c.bass, 82);
      }
      if (depth >= 3) {
        // The last stall: brass on the chord, the choir up, a kick driving the work beat.
        pad(w, 'brass', bar, c.pad, 80); pad(w, 'choir', bar, c.str, 64);
        for (let i = 0; i < 4; i++) w.hit('kick', bar, i, i % 2 ? 86 : 104);
        w.hit('snare', bar, 1, 80); w.hit('snare', bar, 3, 90);
        if (bar % 4 === 0) w.hit('crash', bar, 0, 86);
      }
    }
    if (!end) {
      // The crew's work tune, the one they sang going down: four notes up and a long fall back.
      const TUNE = /** @type {Array<[string, number]>} */ ([['A3', 1], ['C4', 1], ['D4', 1], ['E4', 1], ['G4', 2], ['E4', 1], ['D4', 1], ['C4', 2], ['B3', 1], ['A3', 1], ['A3', 4]]);
      melody(w, depth >= 3 ? 'brass' : 'horn', 0, TUNE, 76 + depth * 6);
      melody(w, depth >= 2 ? 'strings' : 'horn', 4, TUNE, 70 + depth * 6, depth >= 2 ? 1 : 0);
    } else {
      melody(w, 'horn', 2, [['E4', 2], ['D4', 1], ['C4', 1], ['B3', 2], ['A3', 2], ['A3', 4]], 56);
    }
  }, end ? 1.2 : 1.35 + depth * 0.08, PRESS(end ? 4 : 4.6 + depth * 0.4));
}

// ── Aldous Vane and the Wabbajack: one carnival tune in D minor, rearranged for whatever the staff makes him ──
// The staff's tune is the same in every form, so the fight sounds like one joke told five ways: scurrying pizzicato for
// the rats, a lumbering march for the giant, a canon (the tune and its own echo a beat late) for the copy, a trembling
// clock for the frightened man, a music box while the staff turns him, and the box winding down at the end.
const ALDOUS_PROG = ['Dm', 'A', 'Dm', 'Bb', 'Gm', 'A', 'Dm', 'A'];
const ALDOUS_TUNE = /** @type {Array<[string, number]>} */ ([['D4', 0.5], ['F4', 0.5], ['A4', 0.5], ['G#4', 0.5], ['A4', 1], ['D5', 1], ['C#5', 0.5], ['A4', 0.5], ['F4', 0.5], ['E4', 0.5], ['D4', 2]]);
function aldousSong(/** @type {'rats'|'giant'|'copy'|'man'|'turn'|'end'} */ form) {
  const name = { rats: LEGEND_SONGS.aldousRats, giant: LEGEND_SONGS.aldousGiant, copy: LEGEND_SONGS.aldousCopy, man: LEGEND_SONGS.aldousMan, turn: LEGEND_SONGS.aldousTurn, end: LEGEND_SONGS.aldousEnd }[form];
  const bpm = { rats: 138, giant: 62, copy: 100, man: 116, turn: 96, end: 54 }[form], bars = 8;
  return makeScoreSong(name, bpm, bars, (/** @type {any} */ w) => {
    for (let bar = 0; bar < bars; bar++) {
      const c = chordOf(ALDOUS_PROG, bar);
      if (form === 'turn' || form === 'end') {
        // The music box: bells on the arpeggio, nothing under it but a soft pad.
        for (let i = 0; i < 8; i++) w.note('bells', bar, i * 0.5, 0.45, c.arp[i % 4], (form === 'end' ? 56 : 70) - (form === 'end' ? bar * 3 : 0));
        pad(w, 'swell', bar, c.pad, 44);
        continue;
      }
      if (form === 'rats') {
        for (let i = 0; i < 8; i++) w.note('pizz', bar, i * 0.5, 0.25, c.arp[(i * 3) % 4], 74 + (i % 2) * 10);
        for (let i = 0; i < 8; i++) w.hit(i % 2 ? 'hat' : 'shaker', bar, i * 0.5, 58);
        w.note('bass', bar, 0, 1.8, c.bass, 84); w.note('bass', bar, 2, 1.8, c.bass, 76);
      } else if (form === 'giant') {
        w.note('timpani', bar, 0, 1.6, c.bass, 110); w.note('timpani', bar, 2, 1.6, c.bass, 96);
        w.hit('surdo', bar, 0, 104); w.hit('surdo', bar, 2, 92);
        pad(w, 'brass', bar, c.pad, 76, 4); w.note('bass', bar, 0, 3.8, c.bass, 96);
      } else if (form === 'copy') {
        pad(w, 'strings', bar, c.str, 58); w.note('bass', bar, 0, 3.8, c.bass, 80);
        for (let i = 0; i < 4; i++) w.note('harp', bar, i, 0.9, c.arp[i], 62);
      } else {
        // The frightened man: the strings tremble, a clock ticks, the timpani rolls closer every bar.
        for (let i = 0; i < 16; i++) w.note('trem', bar, i * 0.25, 0.22, c.str[i % 3], 52 + bar * 3);
        for (let i = 0; i < 4; i++) w.hit('woodHi', bar, i, 70);
        w.note('timpani', bar, 3, 1, c.bass, 70 + bar * 5); w.note('bass', bar, 0, 3.8, c.bass, 82);
      }
    }
    if (form === 'turn' || form === 'end') { melody(w, 'bells', 0, ALDOUS_TUNE, form === 'end' ? 54 : 66, 1); return; }
    const lead = { rats: 'pizz', giant: 'brass', copy: 'horn', man: 'strings' }[form];
    const oct = form === 'giant' ? -1 : 0;
    melody(w, lead, 0, ALDOUS_TUNE, 82, oct); melody(w, lead, 4, ALDOUS_TUNE, 78, oct);
    // The copy's canon: the same tune in the bells, a beat behind.
    if (form === 'copy') { for (const b0 of [0, 4]) { let beat = 1; for (const [n, d] of ALDOUS_TUNE) { w.note('bells', b0 + Math.floor(beat / 4), beat % 4, d * 0.9, n, 62); beat += d; } } }
  }, form === 'end' ? 1.1 : 1.35, PRESS(form === 'end' ? 3.8 : 4.6));
}

// ── Edrin Hale's post: one march in G minor, the garrison's own ──
// At the gate it is a snare tattoo and low brass, a garrison calling itself to arms. While he hears James's name it is
// the horn alone over the strings. The night is the same march slowed to a watch: an ostinato and the timpani, the
// choir coming in over it as dawn nears (a second, fuller arrangement for the last part). At sunrise the march turns
// to G major in the choir and strings, the minor's third raised.
const EDRIN_PROG = ['Gm', 'Gm', 'Eb', 'D', 'Gm', 'Cm', 'D', 'D'];
const EDRIN_DAWN_PROG = ['G', 'G', 'C', 'D', 'G', 'Em', 'C', 'D'];
const EDRIN_THEME = /** @type {Array<[string, number]>} */ ([['G4', 1], ['A4', 0.5], ['Bb4', 0.5], ['D5', 1.5], ['C5', 0.5], ['Bb4', 1], ['A4', 1], ['G4', 1], ['F#4', 1], ['G4', 2], ['R', 2]]);
function edrinSong(/** @type {'gate'|'truce'|'night1'|'night2'|'dawn'} */ part) {
  const name = { gate: LEGEND_SONGS.edrinGate, truce: LEGEND_SONGS.edrinTruce, night1: LEGEND_SONGS.edrinNight1, night2: LEGEND_SONGS.edrinNight2, dawn: LEGEND_SONGS.edrinDawn }[part];
  const bpm = { gate: 112, truce: 66, night1: 84, night2: 92, dawn: 72 }[part], bars = 8;
  const prog = part === 'dawn' ? EDRIN_DAWN_PROG : EDRIN_PROG;
  return makeScoreSong(name, bpm, bars, (/** @type {any} */ w) => {
    for (let bar = 0; bar < bars; bar++) {
      const c = chordOf(prog, bar);
      if (part === 'gate') {
        // The tattoo: snare on every eighth, accents on one and three, a low brass chord on each bar.
        for (let i = 0; i < 8; i++) w.hit('snare', bar, i * 0.5, i % 4 === 0 ? 96 : 62);
        w.hit('kick', bar, 0, 100); w.hit('kick', bar, 2, 84);
        pad(w, 'brass', bar, c.pad, 78, 2); pad(w, 'brass', bar, c.pad, 66, 2, 2);
        w.note('bass', bar, 0, 1.8, c.bass, 92); w.note('bass', bar, 2, 1.8, c.bass, 84);
      } else if (part === 'truce') {
        pad(w, 'strings', bar, c.pad, 50); w.note('bass', bar, 0, 3.8, c.bass, 62);
      } else if (part === 'dawn') {
        pad(w, 'choir', bar, c.pad, 72); pad(w, 'strings', bar, c.str, 70); w.note('bass', bar, 0, 3.8, c.bass, 84);
        for (let i = 0; i < 4; i++) w.note('harp', bar, i, 0.9, c.arp[i], 58);
        if (bar % 4 === 0) w.note('timpani', bar, 0, 2, c.bass, 92);
      } else {
        // The watch: a low ostinato under a muffled drum; the second arrangement adds the choir and the toms.
        for (let i = 0; i < 8; i++) w.note('ostinato', bar, i * 0.5, 0.45, c.arp[i % 2 ? 2 : 0], 60 + (part === 'night2' ? 12 : 0));
        w.hit('muteSurdo', bar, 0, 86); w.hit('muteSurdo', bar, 2.5, 70);
        w.note('timpani', bar, 3, 1, c.bass, 66 + bar * 3);
        w.note('bass', bar, 0, 3.8, c.bass, 82);
        pad(w, 'swell', bar, c.pad, 46);
        if (part === 'night2') { pad(w, 'choir', bar, c.pad, 60); w.hit('tom', bar, 3.5, 74); }
      }
    }
    const lead = { gate: 'horn', truce: 'horn', night1: 'strings', night2: 'brass', dawn: 'brass' }[part];
    const theme = part === 'dawn' ? EDRIN_THEME.map(([n, d]) => /** @type {[string, number]} */ ([n === 'Bb4' ? 'B4' : n, d])) : EDRIN_THEME;
    melody(w, lead, 0, theme, part === 'truce' ? 64 : 80); melody(w, lead, 4, theme, part === 'truce' ? 58 : 76);
  }, part === 'truce' ? 1.1 : 1.35, PRESS(part === 'truce' ? 3.8 : 4.6));
}

// ── Brannoc Veyl's causeway: E minor, a soldier's music with no ornament ──
// The duel is two drums and the low strings, a bell from the circle's stakes on every bar's first beat, the horn
// stating his figure; in the last bout the brass and a snare come in. The dark takes everything away but the bells and
// a drone. The creatures bring an ostinato and the toms back under the bells. At the yield the figure is played once
// on the horn, slowly, ending on the major chord.
const VEYL_PROG = ['Em', 'Em', 'C', 'B', 'Em', 'Am', 'B', 'B'];
const VEYL_YIELD_PROG = ['Am', 'Em', 'C', 'G', 'Am', 'Em', 'B', 'G'];
const VEYL_FIGURE = /** @type {Array<[string, number]>} */ ([['E4', 1.5], ['B3', 0.5], ['E4', 1], ['G4', 1], ['F#4', 1.5], ['E4', 0.5], ['D#4', 2], ['R', 1], ['E4', 1], ['G4', 1], ['B4', 1], ['A4', 1.5], ['G4', 0.5], ['F#4', 1], ['E4', 2]]);
function veylSong(/** @type {'duel1'|'duel2'|'dark'|'beasts'|'yield'} */ part) {
  const name = { duel1: LEGEND_SONGS.veylDuel1, duel2: LEGEND_SONGS.veylDuel2, dark: LEGEND_SONGS.veylDark, beasts: LEGEND_SONGS.veylBeasts, yield: LEGEND_SONGS.veylYield }[part];
  const bpm = { duel1: 92, duel2: 100, dark: 54, beasts: 120, yield: 66 }[part], bars = 8;
  const prog = part === 'yield' ? VEYL_YIELD_PROG : VEYL_PROG;
  return makeScoreSong(name, bpm, bars, (/** @type {any} */ w) => {
    for (let bar = 0; bar < bars; bar++) {
      const c = chordOf(prog, bar);
      if (part === 'dark') {
        // Only the bells and a drone: the sound thins.
        if (bar % 2 === 0) w.note('bells', bar, 0, 3.5, c.bass, 58);
        w.note('bass', bar, 0, 3.9, 'E2', 46);
        if (bar % 4 === 3) w.note('bells', bar, 2, 1.5, 'B4', 44);
        continue;
      }
      if (part === 'yield') {
        pad(w, 'strings', bar, c.pad, 52); w.note('bass', bar, 0, 3.8, c.bass, 66);
        if (bar % 2 === 0) w.note('bells', bar, 0, 2, c.arp[0], 50);
        continue;
      }
      w.note('bells', bar, 0, 1.5, c.arp[part === 'beasts' ? 3 : 0], part === 'beasts' ? 60 : 68);
      if (part === 'beasts') {
        for (let i = 0; i < 8; i++) w.note('ostinato', bar, i * 0.5, 0.45, c.arp[[0, 2, 1, 2][i % 4]], 66);
        w.hit('lowTom', bar, 0, 96); w.hit('tom', bar, 1.5, 80); w.hit('lowTom', bar, 2, 90); w.hit('hiMidTom', bar, 3.5, 78);
        pad(w, 'swell', bar, c.pad, 50); w.note('bass', bar, 0, 1.9, c.bass, 90); w.note('bass', bar, 2, 1.9, c.bass, 84);
        continue;
      }
      // The duel: two drums in a slow two-step, the low strings and the bass.
      w.hit('surdo', bar, 0, 100); w.hit('muteSurdo', bar, 1.5, 70); w.hit('surdo', bar, 2, 88);
      pad(w, 'strings', bar, c.pad, 58); w.note('bass', bar, 0, 3.8, c.bass, 86);
      if (part === 'duel2') {
        for (let i = 0; i < 4; i++) w.hit('snare', bar, i + 0.5, 58);
        pad(w, 'brass', bar, c.pad, 70, 2, 2);
        if (bar % 4 === 0) w.note('timpani', bar, 0, 2, c.bass, 104);
      }
    }
    if (part === 'dark') return;
    const lead = { duel1: 'horn', duel2: 'brass', beasts: 'strings', yield: 'horn' }[part];
    const fig = part === 'yield' ? VEYL_FIGURE.map(([n, d]) => /** @type {[string, number]} */ ([n === 'D#4' ? 'E4' : n, d])) : VEYL_FIGURE;
    melody(w, lead, 0, fig, part === 'yield' ? 62 : 80);
    if (part !== 'yield') melody(w, lead, 4, fig, 76);
  }, part === 'dark' || part === 'yield' ? 1.1 : 1.35, PRESS(part === 'dark' || part === 'yield' ? 3.8 : 4.6));
}

// ── Ysmay Arden's veil: A minor, a spell that has been held too long ──
// The weave is the harp running sixteenths up and down each chord, a choir holding the chord and plucked strings on
// the beat; as threads are cut it grows: the tremolo strings and the timpani, then the brass and the toms, the barrier
// fighting harder. Her figure is played by the choir, as if half remembered. When she remembers her name the harp and
// choir play the figure slowly in A major.
const YSMAY_PROG = ['Am', 'Am', 'F', 'E', 'Am', 'Dm', 'E', 'E'];
const YSMAY_REMEMBER_PROG = ['A', 'E', 'Fsm', 'D', 'A', 'D', 'E', 'A'];
const YSMAY_FIGURE = /** @type {Array<[string, number]>} */ ([['A4', 1], ['C5', 1], ['B4', 0.5], ['A4', 0.5], ['E5', 2], ['R', 1], ['D5', 1], ['C5', 1], ['B4', 1], ['G#4', 3], ['R', 1], ['A4', 2], ['R', 2]]);
function ysmaySong(/** @type {1|2|3|0} */ tierN) {
  const end = tierN === 0;
  const name = end ? LEGEND_SONGS.ysmayRemember : tierN === 1 ? LEGEND_SONGS.ysmayWeave1 : tierN === 2 ? LEGEND_SONGS.ysmayWeave2 : LEGEND_SONGS.ysmayWeave3;
  const bpm = end ? 64 : [0, 96, 104, 112][tierN], bars = 8;
  const prog = end ? YSMAY_REMEMBER_PROG : YSMAY_PROG;
  return makeScoreSong(name, bpm, bars, (/** @type {any} */ w) => {
    for (let bar = 0; bar < bars; bar++) {
      const c = chordOf(prog, bar);
      if (end) {
        for (let i = 0; i < 8; i++) w.note('harp', bar, i * 0.5, 0.9, c.arp[[0, 1, 2, 3, 2, 1, 2, 1][i]], 52);
        pad(w, 'choir', bar, c.pad, 58); pad(w, 'strings', bar, c.str, 46); w.note('bass', bar, 0, 3.8, c.bass, 62);
        continue;
      }
      // The weave: sixteenths up and down the chord on the harp.
      for (let i = 0; i < 16; i++) { const j = i < 8 ? i : 15 - i; w.note('harp', bar, i * 0.25, 0.4, midiNote(c.arp[j % 4]) + 12 * Math.floor(j / 4), 50 + (i % 4 === 0 ? 10 : 0)); }
      pad(w, 'choir', bar, c.pad, 52); w.note('bass', bar, 0, 3.8, c.bass, 78);
      for (let i = 0; i < 4; i++) w.note('pizz', bar, i, 0.4, c.arp[0], 60);
      if (tierN >= 2) {
        pad(w, 'trem', bar, c.str, 56);
        if (bar % 2 === 0) w.note('timpani', bar, 0, 2, c.bass, 90);
      }
      if (tierN >= 3) {
        pad(w, 'brass', bar, c.pad, 70, 2, 2);
        w.hit('lowTom', bar, 0, 92); w.hit('tom', bar, 2.5, 78); w.hit('hiMidTom', bar, 3.5, 74);
      }
    }
    const lead = end ? 'choir' : tierN === 3 ? 'brass' : 'choir';
    const fig = end ? YSMAY_FIGURE.map(([n, d]) => /** @type {[string, number]} */ ([n === 'C5' ? 'C#5' : n, d])) : YSMAY_FIGURE;
    melody(w, lead, 0, fig, end ? 64 : 74);
    melody(w, end ? 'harp' : lead, 4, fig, end ? 58 : 70);
  }, end ? 1.1 : 1.35, PRESS(end ? 3.8 : 4.6));
}

// ── The Heart, Ilsabet Corrow's square: D minor, a lullaby ──
// No fight music: a lullaby on the bells over a drone and a slow heartbeat, the watching presence. As lanterns are lit
// the harp and strings come in under it; when she can be seen the choir and organ take it up over the timpani. When
// she answers it turns to D major in the strings and choir, the harp carrying the tune.
const ILSABET_PROG = ['Dm', 'Bb', 'Gm', 'A', 'Dm', 'Bb', 'Gm', 'A'];
const ILSABET_ANSWER_PROG = ['D', 'G', 'Em', 'A', 'D', 'G', 'A', 'D'];
const LULLABY = /** @type {Array<[string, number]>} */ ([['A4', 1], ['F4', 1], ['G4', 1], ['A4', 1], ['D5', 2], ['C5', 1], ['A4', 1], ['Bb4', 1], ['A4', 1], ['G4', 1], ['F4', 1], ['E4', 3], ['R', 1]]);
function ilsabetSong(/** @type {'dark'|'lamps'|'seen'|'answer'} */ part) {
  const name = { dark: LEGEND_SONGS.ilsabetDark, lamps: LEGEND_SONGS.ilsabetLamps, seen: LEGEND_SONGS.ilsabetSeen, answer: LEGEND_SONGS.ilsabetAnswer }[part];
  const bpm = { dark: 58, lamps: 64, seen: 70, answer: 66 }[part], bars = 8;
  const prog = part === 'answer' ? ILSABET_ANSWER_PROG : ILSABET_PROG;
  return makeScoreSong(name, bpm, bars, (/** @type {any} */ w) => {
    for (let bar = 0; bar < bars; bar++) {
      const c = chordOf(prog, bar);
      if (part === 'answer') {
        pad(w, 'strings', bar, c.str, 60); pad(w, 'choir', bar, c.pad, 56); w.note('bass', bar, 0, 3.8, c.bass, 70);
        for (let i = 0; i < 4; i++) w.note('harp', bar, i, 0.9, c.arp[i], 50);
        continue;
      }
      // The drone and the heartbeat: a low note held, two soft beats.
      w.note('bass', bar, 0, 3.9, c.bass, part === 'dark' ? 52 : 62);
      w.hit('muteSurdo', bar, 0, part === 'seen' ? 84 : 64); w.hit('muteSurdo', bar, 0.6, part === 'seen' ? 66 : 48);
      pad(w, 'swell', bar, c.pad, part === 'dark' ? 40 : 46);
      if (part !== 'dark') { pad(w, 'strings', bar, c.pad, 48); for (let i = 0; i < 4; i++) w.note('harp', bar, i, 0.9, c.arp[i], 44); }
      if (part === 'seen') { pad(w, 'choir', bar, c.pad, 54); pad(w, 'organ', bar, c.pad, 40); if (bar % 2 === 0) w.note('timpani', bar, 0, 2, c.bass, 78); }
    }
    const lead = { dark: 'bells', lamps: 'bells', seen: 'choir', answer: 'harp' }[part];
    const tune = part === 'answer' ? LULLABY.map(([n, d]) => /** @type {[string, number]} */ ([n === 'F4' ? 'F#4' : n === 'C5' ? 'C#5' : n === 'Bb4' ? 'B4' : n, d])) : LULLABY;
    melody(w, lead, 0, tune, part === 'dark' ? 54 : 62);
    melody(w, part === 'seen' ? 'strings' : lead, 4, tune, part === 'dark' ? 50 : 60);
  }, 1.1, PRESS(3.8));
}

// ── Rodney's throne room: D minor, the key every Legend fight began in ──
// His court is a processional: organ and low brass on a slow march, the choir carrying a falling figure, the snare of
// a court that thinks it is grand. Each room the staff rebuilds plays its own chapter's song instead (rodneyShow.js).
// With Nyxaratah bare it runs faster on toms and trembling strings, the brass taking the figure. When the staves meet
// it turns to D major and slows, strings and choir under the harp, the figure raised at its end.
const RODNEY_PROG = ['Dm', 'Bb', 'Gm', 'A', 'Dm', 'F', 'Gm', 'A'];
const RODNEY_END_PROG = ['D', 'G', 'Em', 'A', 'D', 'G', 'A', 'D'];
const PROCESSION = /** @type {Array<[string, number]>} */ ([['D5', 1.5], ['C5', 0.5], ['Bb4', 1], ['A4', 1], ['G4', 1.5], ['A4', 0.5], ['Bb4', 1], ['A4', 1], ['F4', 1], ['E4', 1], ['D4', 2]]);
function rodneySong(/** @type {'court'|'bare'|'end'} */ part) {
  const name = { court: LEGEND_SONGS.rodneyCourt, bare: LEGEND_SONGS.rodneyBare, end: LEGEND_SONGS.rodneyEnd }[part];
  const bpm = { court: 84, bare: 108, end: 70 }[part], bars = 8;
  const prog = part === 'end' ? RODNEY_END_PROG : RODNEY_PROG;
  return makeScoreSong(name, bpm, bars, (/** @type {any} */ w) => {
    for (let bar = 0; bar < bars; bar++) {
      const c = chordOf(prog, bar);
      if (part === 'end') {
        pad(w, 'strings', bar, c.str, 62); pad(w, 'choir', bar, c.pad, 58); w.note('bass', bar, 0, 3.8, c.bass, 72);
        for (let i = 0; i < 4; i++) w.note('harp', bar, i, 0.9, c.arp[i], 52);
        continue;
      }
      w.note('bass', bar, 0, 1.8, c.bass, 84); w.note('bass', bar, 2, 1.8, c.bass, 78);
      pad(w, 'organ', bar, c.pad, part === 'bare' ? 58 : 52);
      if (part === 'court') {
        pad(w, 'brass', bar, c.pad, 50, 2, 2);
        w.hit('muteSurdo', bar, 0, 80); w.hit('muteSurdo', bar, 2, 70);
        for (const b of [1, 3, 3.5]) w.hit('tom', bar, b, 52);
      } else {
        pad(w, 'trem', bar, c.str, 64);
        if (bar % 2 === 0) w.note('timpani', bar, 0, 2, c.bass, 96);
        w.hit('lowTom', bar, 0, 96); w.hit('tom', bar, 1.5, 84); w.hit('hiMidTom', bar, 2.5, 80); w.hit('tom', bar, 3, 82);
        if (bar % 4 === 0) w.hit('crash2', bar, 0, 90);
      }
    }
    const tune = part === 'end' ? PROCESSION.map(([n, d], i) => /** @type {[string, number]} */ ([i === PROCESSION.length - 1 ? 'D5' : n === 'F4' ? 'F#4' : n === 'C5' ? 'C#5' : n === 'Bb4' ? 'B4' : n, d])) : PROCESSION;
    const lead = { court: 'choir', bare: 'brass', end: 'harp' }[part];
    melody(w, lead, 0, tune, part === 'end' ? 60 : 76);
    melody(w, part === 'court' ? 'horn' : part === 'bare' ? 'choir' : 'strings', 4, tune, part === 'end' ? 56 : 72);
  }, part === 'end' ? 1.2 : 1.4, PRESS(part === 'end' ? 4 : 4.8));
}

// ── Odile Thrane's empty hall, between verses: D dorian, slow, the song's own key ──
function odileHallSong() {
  const prog = ['Dm', 'C', 'Dm', 'Am', 'Bb', 'C', 'Dm', 'Dm'];
  return makeScoreSong(LEGEND_SONGS.odile, 64, 8, (/** @type {any} */ w) => {
    for (let bar = 0; bar < 8; bar++) {
      const c = chordOf(prog, bar);
      pad(w, 'strings', bar, c.pad, 54);
      for (let i = 0; i < 4; i++) w.note('harp', bar, i, 0.9, c.arp[[0, 2, 1, 3][i]], 58);
      w.note('bass', bar, 0, 3.8, c.bass, 72);
    }
    melody(w, 'horn', 2, [['A4', 1.5], ['G4', 0.5], ['F4', 1], ['E4', 1], ['D4', 3], ['R', 1]], 58);
  }, 1.1, PRESS(3.8));
}

// ── The stings ──
function openSting() {
  return makeScoreSong(LEGEND_SONGS.open, 80, 3, (/** @type {any} */ w) => {
    w.note('hit', 0, 0, 1.5, 'D2', 118); w.note('hit', 0, 0, 1.5, 'A2', 112);
    w.hit('crash2', 0, 0, 110);
    for (let i = 0; i < 12; i++) w.note('timpani', 1, i * 0.25, 0.2, 'D2', 60 + i * 5);
    pad(w, 'swell', 0, ['D3', 'A3'], 80, 8);
    pad(w, 'choir', 1, ['D3', 'A3', 'F4'], 84, 8);
    pad(w, 'brass', 2, ['D3', 'A3', 'D4'], 96, 4);
    w.note('timpani', 2, 0, 2, 'D2', 120); w.hit('crash', 2, 0, 104);
  }, 1.5, PRESS(5));
}
function winSting() {
  return makeScoreSong(LEGEND_SONGS.win, 96, 8, (/** @type {any} */ w) => {
    // A fanfare in D major, the minor of the fights resolved: the call again, its last note raised.
    melody(w, 'brass', 0, [['D4', 0.5], ['A4', 0.5], ['D5', 1], ['C#5', 0.5], ['A4', 0.5], ['F#4', 1], ['G4', 0.5], ['A4', 0.5], ['B4', 1], ['D5', 2]], 104);
    for (let i = 0; i < 8; i++) w.note('timpani', 0, 3 + i * 0.125, 0.12, 'D2', 70 + i * 6);
    w.hit('crash2', 1, 0, 112);
    const prog = ['D', 'D', 'G', 'D', 'Bb', 'C', 'D', 'D'];
    for (let bar = 1; bar < 8; bar++) {
      const c = chordOf(prog, bar);
      pad(w, 'strings', bar, c.str, 84); pad(w, 'choir', bar, c.pad, 76); w.note('bass', bar, 0, 3.8, c.bass, 96);
      for (let i = 0; i < 4; i++) w.note('harp', bar, i, 0.9, c.arp[i], 66);
    }
    melody(w, 'horn', 2, [['F#4', 2], ['A4', 2], ['G4', 1.5], ['F#4', 0.5], ['E4', 1], ['D4', 1], ['F4', 2], ['G4', 2], ['A4', 4], ['D5', 4]], 88);
    w.note('timpani', 6, 0, 2, 'D2', 110); w.hit('crash', 6, 0, 96);
  }, 1.5, PRESS(5));
}
function loseSting() {
  return makeScoreSong(LEGEND_SONGS.lose, 60, 3, (/** @type {any} */ w) => {
    pad(w, 'strings', 0, ['D3', 'F3', 'A3'], 70, 4); pad(w, 'strings', 1, ['C#3', 'E3', 'Bb3'], 66, 4); pad(w, 'strings', 2, ['D3', 'F3', 'A3'], 56, 4);
    w.note('bass', 0, 0, 12, 'D2', 84);
    melody(w, 'horn', 0, [['A4', 1], ['G4', 1], ['F4', 2], ['E4', 2], ['C#4', 2], ['D4', 4]], 64);
  }, 1.1, PRESS(3.8));
}

/** Every Legend song, built once. */
export function legendScoreSongs() {
  return [openSting(), winSting(), loseSting(), jamesSong(1), jamesSong(2), jamesSong(3), odileHallSong(), orrerySong(0, false), orrerySong(1, false), orrerySong(2, false), orrerySong(3, true),
    huldaSong(1, false), huldaSong(2, false), huldaSong(3, false), huldaSong(1, true),
    aldousSong('rats'), aldousSong('giant'), aldousSong('copy'), aldousSong('man'), aldousSong('turn'), aldousSong('end'),
    edrinSong('gate'), edrinSong('truce'), edrinSong('night1'), edrinSong('night2'), edrinSong('dawn'),
    veylSong('duel1'), veylSong('duel2'), veylSong('dark'), veylSong('beasts'), veylSong('yield'),
    ysmaySong(1), ysmaySong(2), ysmaySong(3), ysmaySong(0),
    ilsabetSong('dark'), ilsabetSong('lamps'), ilsabetSong('seen'), ilsabetSong('answer'),
    rodneySong('court'), rodneySong('bare'), rodneySong('end')];
}

// ── The fights ask; the frame's music chain answers ──
/** @type {string | null} */ let want = null;
let made = false, held = false;

/** A fight's song for this frame, by its key in LEGEND_SONGS, or null for the place's own music. */
export function setLegendScore(/** @type {keyof typeof LEGEND_SONGS | null} */ key) { want = key ? LEGEND_SONGS[key] ?? null : null; }
/** The song asked for now, by name, or null. */
export const legendScoreWanted = () => want;

/**
 * The music chain's Legend link (src/scenes/frame/inputFrame.js): true while a Legend fight holds the music.
 * @param {{ registerSong: (name: string, song: any) => void, playSong: (name: string) => any, fadeOut: () => void }} music
 */
export function legendScoreFrame(music) {
  if (!want) {
    if (held) { held = false; try { music.fadeOut(); } catch { } }
    return false;
  }
  if (!made) { made = true; for (const song of legendScoreSongs()) music.registerSong(song.name, song); }
  held = true;
  try { music.playSong(want); } catch { }
  return true;
}
