// @ts-check
// ODILE'S STAGE, the staging (Legend chapter 2): what the duel looks and sounds like around its rules
// (odileStageLaw.js). The host (odileStageHost.js) makes one dressing when the hall stands and hands it the duel's
// events; this keeps the Legend show (legendShow.js: title card, letterbox, boss bar, score), the band under her song
// (audio/legendBand.js), the stage light and lamps that change with every verse and pulse on the beat, the beat ring
// that closes round Odile on every mark (the foes' ground telegraph, laid out on the song's clock), the crowd's colours
// (pale while the song holds them, red while they rush, with a warning over a rusher about to reach the player), the
// strike sparks and the ending, where the crowd crumbles away and the hall is empty again.
import { createLegendShow } from './legendShow.js';
import { setLiveBlow } from '../../ai/foeBlows.js';
import { tacticsNow } from '../../ai/tacticsClock.js';
import { zoneBlow } from '../sifrit/sifritDirector.js';
import { legendFx, clearLegendFx, LEGEND_TINT } from './legendFx.js';
import { createLegendBand, bandHits } from '../../audio/legendBand.js';
import { setBatchEliteGlow } from '../../characters/eliteFoes.js';
import { setBatchDissolve } from '../../render/dissolve.js';
import { t as tr } from '../../ui/textManager.js';
import {
  ODILE_AT, ODILE_AMBIENT, ODILE_BEAT_MS, ODILE_LEAD_BEATS, ODILE_VERSE_BEATS, ODILE_MARK_EVERY, ODILE_VERSES, ODILE_VERSE_WIN,
  ODILE_VERSE_MS, ODILE_LOSE_MAX, CROWD_CONTACT_M, odileMood, isRusher,
} from './odileStageLaw.js';

export const ODILE_SHOW = Object.freeze({
  name: () => tr('legend.odile.show.name', 'Odile Thrane'),
  epithet: () => tr('legend.odile.show.epithet', 'The Unfinished Song'),
  verse: (/** @type {number} */ n) => tr('legend.odile.show.verse', 'Verse {n} of {of}', { n, of: ODILE_VERSES }),
  dance: () => tr('legend.odile.show.dance', 'The Dance'),
  weep: () => tr('legend.odile.show.weep', 'The Weeping'),
  rush: () => tr('legend.odile.show.rush', 'The Rush'),
  laugh: () => tr('legend.odile.show.laugh', 'The Laughter'),
  final: () => tr('legend.odile.show.final', 'The Last Verse'),
  danceSub: () => tr('legend.odile.show.danceSub', 'Strike when the ring closes'),
  weepSub: () => tr('legend.odile.show.weepSub', 'The ring is gone: play by ear'),
  rushSub: () => tr('legend.odile.show.rushSub', 'The red ones come for you: shove them back'),
  laughSub: () => tr('legend.odile.show.laughSub', 'They surge: keep the beat'),
  finalSub: () => tr('legend.odile.show.finalSub', 'The whole hall rushes the stage'),
  step: () => tr('legend.odile.show.step', 'Step onto the stage'),
  marks: (/** @type {string} */ mood, /** @type {number} */ hits, /** @type {number} */ need) => tr('legend.odile.show.marks', '{mood} · {hits} of {need} marks', { mood, hits, need }),
  rest: (/** @type {number} */ lost) => tr('legend.odile.show.rest', 'Between verses · {lost} of {max} lost', { lost, max: ODILE_LOSE_MAX }),
  wonVerse: () => tr('legend.odile.show.wonVerse', 'The verse is yours'),
  lostVerse: () => tr('legend.odile.show.lostVerse', 'The verse slips away'),
  fallsApart: () => tr('legend.odile.show.fallsApart', 'The Song Falls Apart'),
  fromTheTop: () => tr('legend.odile.show.fromTheTop', 'Odile starts again from the top'),
  finished: () => tr('legend.odile.show.finished', 'The Song Is Finished'),
  herName: () => tr('legend.odile.show.herName', 'Odile Thrane remembers her name'),
});

/** @typedef {'dance'|'weep'|'rush'|'laugh'|'final'} StageMood */
/** The verse's mood as the stage plays it: the fifth verse is the finale, whatever its crowd does. */
export const stageMood = (/** @type {import('./odileStageLaw.js').OdileState} */ st) => /** @type {StageMood} */ (st.verse >= ODILE_VERSES - 1 ? 'final' : odileMood(st).mood);

// The stage light by mood: lamplight for the dance, cold for the weeping, red for the rushes, near dark for the finale.
export const ODILE_LIGHTS = Object.freeze({
  idle: ODILE_AMBIENT,
  dance: Object.freeze([0.44, 0.33, 0.22]),
  weep: Object.freeze([0.13, 0.15, 0.27]),
  rush: Object.freeze([0.42, 0.2, 0.15]),
  laugh: Object.freeze([0.42, 0.33, 0.14]),
  final: Object.freeze([0.26, 0.06, 0.09]),
  done: Object.freeze([0.5, 0.43, 0.33]),
});
// And the lamps under it (legendStages.js `lamp`): warm for the dance, blue for the weeping, red and nearly out for the finale.
export const ODILE_LAMPS = Object.freeze({
  idle: Object.freeze([1, 1, 1]),
  dance: Object.freeze([1.02, 0.96, 0.86]),
  weep: Object.freeze([0.32, 0.42, 0.85]),
  rush: Object.freeze([1, 0.55, 0.45]),
  laugh: Object.freeze([1.08, 0.95, 0.55]),
  final: Object.freeze([0.5, 0.1, 0.1]),
  done: Object.freeze([1.15, 1.08, 0.95]),
});
const BEAT_PULSE = 0.22;
const LIGHT_EASE_S = 0.9;

/** How far past the last beat this is, 1 on the beat falling to 0 (a quick decay): the light's pulse. */
export function beatPulse(/** @type {import('./odileStageLaw.js').OdileState} */ st, /** @type {number} */ t) {
  if (st.phase !== 'verse') return 0;
  const since = t - st.t0 - ODILE_LEAD_BEATS * ODILE_BEAT_MS;
  if (since < 0 || since > ODILE_VERSE_BEATS * ODILE_BEAT_MS) return 0;
  const into = since % ODILE_BEAT_MS, onMark = Math.floor(since / ODILE_BEAT_MS) % ODILE_MARK_EVERY === 0;
  return Math.exp(-into / 140) * (onMark ? 1 : 0.45);
}

/**
 * The bar: Odile's song, draining verse by verse. Ticks at the end of the weeping and of the laughter.
 * @param {import('./odileStageLaw.js').OdileState} st @param {number} t
 */
export function odileBarView(st, t) {
  if (st.phase === 'done') return { frac: 0, callout: null, fallen: true };
  const prog = st.phase === 'verse' ? Math.max(0, Math.min(1, (t - st.t0) / ODILE_VERSE_MS)) : 0;
  const frac = 1 - (st.verse + prog) / ODILE_VERSES;
  const mood = stageMood(st);
  const callout = st.phase === 'verse'
    ? { text: ODILE_SHOW.marks(moodTitle(mood), st.hits, ODILE_VERSE_WIN), t: Math.min(1, st.hits / ODILE_VERSE_WIN), color: mood === 'final' || mood === 'rush' ? '#ff8a70' : '#ffc870' }
    : st.phase === 'idle' ? { text: ODILE_SHOW.step(), t: 0 } : { text: ODILE_SHOW.rest(st.lost), t: st.lost / ODILE_LOSE_MAX, color: '#d9b98a' };
  return { frac, callout, fallen: false };
}
const moodTitle = (/** @type {StageMood} */ m) => ODILE_SHOW[m]();
const moodSub = (/** @type {StageMood} */ m) => ODILE_SHOW[/** @type {'danceSub'} */ (`${m}Sub`)]();

// The crowd's and Odile's colours.
const HELD = Object.freeze([0.72, 0.76, 0.92]);
const RUSHING = Object.freeze([1, 0.74, 0.68]);
const NEAR = Object.freeze([1, 0.48, 0.42]);
const ODILE_GOLD = Object.freeze([1, 0.88, 0.64]);
/** How close a rusher comes before its warning shows: a little more than a second at its run. */
export const RUSH_WARN_M = CROWD_CONTACT_M + 2.4;
const WARN_EVERY_MS = 1100;
const RING_KEY = Object.freeze({ id: 'odile-beat' });
const RING_HOLD_MS = 140;

/**
 * The beat ring: a circle round Odile that fills toward the next mark and lands on it, drawn with the foes' ground
 * telegraph. It is laid out again every frame from the song's own clock, so it never drifts from the music while the
 * telegraph's clock (the tactics clock, which a long frame holds back) runs its own pace. None in the weeping verse.
 * @param {import('./odileStageLaw.js').OdileState} st @param {number} t the song's clock (ms) @param {number} tn the tactics clock (s)
 */
export function beatRing(st, t, tn) {
  if (st.phase !== 'verse' || odileMood(st).hide) return null;
  const next = st.marks.find((m) => m.at >= t - RING_HOLD_MS);
  if (!next) return null;
  const gap = (ODILE_MARK_EVERY * ODILE_BEAT_MS) / 1000, toLand = (next.at - t) / 1000;
  const final = st.verse >= ODILE_VERSES - 1;
  return zoneBlow({ shape: 'circle', at: [ODILE_AT[0], ODILE_AT[2]], r: 1.8, color: final ? [1, 0.55, 0.45] : [0.8, 0.92, 1] }, ODILE_AT[1], tn + toLand - gap, tn + toLand);
}
const CRUMBLE_S = 2.6;

/**
 * @param {{ hidden?: () => boolean, shake?: (k: number) => void, sound?: (id: number, vol?: number) => void,
 *   makeShow?: (o: any) => any, band?: () => any, ring?: (blow: any) => void, tactics?: () => number }} [o]
 */
export function createOdileDressing({
  hidden = () => false, shake = () => {}, sound, makeShow = (o) => createLegendShow(o), band = () => createLegendBand(),
  ring = (blow) => setLiveBlow(RING_KEY, blow), tactics = tacticsNow,
} = {}) {
  const show = makeShow({ chapter: 2, name: ODILE_SHOW.name(), epithet: ODILE_SHOW.epithet(), theme: 'brass', ring: '#ffc870', shake, hidden, ...(sound ? { sound } : {}) });
  /** @type {any} */ let drums = null;
  /** @type {number[]} */ let light = [...ODILE_AMBIENT];
  /** @type {number[]} */ let lit = [...ODILE_AMBIENT];
  /** @type {number[]} */ let lamp = [1, 1, 1];
  /** @type {number[]} */ let lampLit = [1, 1, 1];
  /** @type {number[]} */ const warnedAt = [];
  let endAt = 0, last = 0;
  const head = (/** @type {readonly number[]} */ at, up = 1.9) => [at[0], at[1] + up, at[2]];

  return {
    show,
    /** The light the hall is lit with now (the arena's look reads it every frame). */
    get ambient() { return lit; },
    /** The lamps' colour now. */
    get lamp() { return lampLit; },
    /** The level stood: the opening. */
    open(/** @type {number} */ t) { show.open(t); last = t; },
    opening: (/** @type {number} */ t) => show.opening(t),
    /** A verse begins with the song: the band, the beat ring on every mark, the card. */
    verse(/** @type {import('./odileStageLaw.js').OdileState} */ st, /** @type {number} */ t) {
      const mood = stageMood(st);
      try {
        drums ??= band();
        drums?.play(bandHits(mood, { beatMs: ODILE_BEAT_MS, lead: ODILE_LEAD_BEATS, beats: ODILE_VERSE_BEATS, markEvery: ODILE_MARK_EVERY }), mood === 'weep' ? 0.4 : 0.5);
      } catch (e) { console.warn('[odile] the band would not play', /** @type {any} */ (e)?.message ?? e); }
      show.moment(t, { kicker: ODILE_SHOW.verse(st.verse + 1), main: moodTitle(mood), sub: moodSub(mood), color: mood === 'final' ? '#ff8a70' : '#ffc870', sound: mood === 'weep' ? 1 : 85, ms: 2600 });
      legendFx('circle', ODILE_AT, { scale: 0.8, tint: mood === 'final' ? LEGEND_TINT.red : LEGEND_TINT.odile });
    },
    /** A strike was judged. */
    strike(/** @type {string | null} */ grade, /** @type {readonly number[] | null} */ me) {
      if (!grade || grade === 'off') return;
      const at = head(ODILE_AT, 1.2);
      if (grade === 'perfect') { legendFx('star', at, { scale: 0.28, tint: LEGEND_TINT.odile }); show.cue({ sound: 433, vol: 0.45 }); }
      else legendFx('spark', at, { scale: 1.1, tint: LEGEND_TINT.odile });
      if (me) legendFx('spark', head(me, 1.1), { scale: 0.7, tint: LEGEND_TINT.odile });
    },
    /** The duel's other events. */
    event(/** @type {import('./odileStageLaw.js').OdileEvent} */ ev, /** @type {number} */ t, /** @type {readonly number[] | null} */ me) {
      if (ev.kind === 'won') { show.cue({ flash: 'rgba(255,214,140,0.35)', sound: 96, vol: 0.6 }); legendFx('burst', head(ODILE_AT, 1), { scale: 0.4, tint: LEGEND_TINT.odile }); }
      else if (ev.kind === 'lost') show.cue({ flash: 'rgba(40,40,80,0.4)', sound: 66, vol: 0.7 });
      else if (ev.kind === 'restart') { drums?.stop(); ring(null); show.lose(t, { main: ODILE_SHOW.fallsApart(), sub: ODILE_SHOW.fromTheTop() }); }
      else if (ev.kind === 'jostle') { show.cue({ flash: 'rgba(170,30,20,0.45)', shake: 1.3, sound: 109, vol: 0.8 }); if (ev.from) legendFx('spark', head(ev.from, 1.2), { scale: 1.2, tint: LEGEND_TINT.red }); }
      else if (ev.kind === 'finished') {
        drums?.stop(); ring(null);
        show.win(t, { main: ODILE_SHOW.finished(), sub: ODILE_SHOW.herName(), sound: 32 });
        endAt = t;
        for (let k = 0; k < 6; k++) legendFx('star', [ODILE_AT[0] + Math.cos(k) * 3, ODILE_AT[1] + 2.2, ODILE_AT[2] + Math.sin(k) * 1.5 + 1], { scale: 0.32, delay: k * 0.18, tint: LEGEND_TINT.odile });
      }
      if (me && ev.kind === 'won') legendFx('spark', head(me, 1.1), { scale: 1, tint: LEGEND_TINT.odile });
    },
    /** A swing shoved some of the crowd back. */
    shoved(/** @type {import('./odileStageLaw.js').OdileState} */ st, /** @type {number} */ t) {
      for (const c of st.crowd) if (c.pushUntil > t && c.pushUntil - t > 400) legendFx('burst', head(c.at, 1), { scale: 0.32, tint: LEGEND_TINT.white });
      show.cue({ sound: 15, vol: 0.5 });
    },
    /**
     * Every frame: the light, the colours, the warnings, the bar and the song.
     * @param {import('./odileStageLaw.js').OdileState} st @param {number} t
     * @param {{ odile: any, crowd: any[], me: number[] | null }} w
     */
    frame(st, t, { odile, crowd, me }) {
      const dt = Math.min(0.25, Math.max(0, (t - last) / 1000));
      last = t;
      const mood = st.phase === 'done' ? 'done' : st.phase === 'verse' ? stageMood(st) : st.phase === 'idle' ? 'idle' : stageMood(st);
      const goal = /** @type {readonly number[]} */ (ODILE_LIGHTS[/** @type {keyof typeof ODILE_LIGHTS} */ (mood)] ?? ODILE_AMBIENT);
      const ease = Math.min(1, dt / LIGHT_EASE_S), pulse = beatPulse(st, t) * BEAT_PULSE * (odileMood(st).hide ? 0.35 : 1);
      light = light.map((v, i) => v + (goal[i] - v) * ease);
      lit = light.map((v, i) => Math.min(1, v * (1 + pulse) + (i === 0 ? pulse * 0.05 : 0)));
      const lampGoal = /** @type {readonly number[]} */ (ODILE_LAMPS[/** @type {keyof typeof ODILE_LAMPS} */ (mood)] ?? ODILE_LAMPS.idle);
      lamp = lamp.map((v, i) => v + (lampGoal[i] - v) * ease);
      lampLit = lamp.map((v) => v * (1 + pulse * 1.4));
      ring(beatRing(st, t, tactics()));
      if (odile) {
        odile.tint = ODILE_GOLD;
        setBatchEliteGlow(odile, st.phase === 'verse' ? 0.35 + beatPulse(st, t) * 0.65 : st.phase === 'done' ? 0 : 0.3, t / 1000);
      }
      const ended = endAt ? Math.min(1, (t - endAt) / 1000 / CRUMBLE_S) : 0;
      st.crowd.forEach((c, i) => {
        const b = crowd[i];
        if (!b) return;
        let tint = HELD;
        if (isRusher(st, c.i) && t >= c.stunUntil) {
          const d = me ? Math.hypot(me[0] - c.at[0], me[2] - c.at[2]) : Infinity;
          tint = d <= RUSH_WARN_M ? NEAR : RUSHING;
          if (d <= RUSH_WARN_M && t - (warnedAt[i] ?? -1e9) > WARN_EVERY_MS) { warnedAt[i] = t; legendFx('engine-warning', head(c.at, 2.3), { scale: 0.45, tint: LEGEND_TINT.red }); }
        }
        b.tint = tint;
        // The ending: the crowd crumbles away, the nearest to the stage last.
        if (endAt) setBatchDissolve(b, Math.max(0, Math.min(1, ended * 1.6 - (i % 4) * 0.12)));
      });
      const bar = odileBarView(st, t);
      show.frame(t, { frac: bar.frac, ticks: [3 / 5, 1 / 5], callout: bar.callout, fallen: bar.fallen, fallenText: ODILE_SHOW.finished(), song: st.phase === 'verse' ? null : 'odile' });
    },
    /** The song started over from the stage's ask: the ending undone, the band and the ring stopped. */
    reset(/** @type {any[]} */ crowd = []) { endAt = 0; drums?.stop(); ring(null); for (const b of crowd) if (b) setBatchDissolve(b, 0); },
    /** The hall torn down. */
    close() { drums?.stop(); ring(null); show.close(); clearLegendFx(); },
  };
}
