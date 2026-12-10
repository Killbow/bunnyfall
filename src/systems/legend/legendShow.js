// @ts-check
// THE LEGEND SHOW: what every chapter's boss fight shares on screen and in the ears, so each one opens, turns and ends
// like the capstone it is. A fight host (jamesChaseHost.js, odileStageHost.js, orreryHost.js) makes one show when its
// level stands and drives it every frame:
//
//   open(t)       the opening: the letterbox closes in, the chapter's title card ("The Legend of the Bay, chapter II",
//                 the boss's name, the epithet) and the opening sting. `opening(t)` is true while it lasts, and a fight
//                 holds its first move until it ends.
//   moment(t, m)  a turn of the fight: a title card's kicker, main line and sub line, a flash, a shake and a sound.
//   cue(m)        a flash, a shake or a sound without a card.
//   win(t, m)     the boss beaten: a white flash, the card, the letterbox in again and the victory sting.
//   lose(t, m)    the fight lost: the card and the lament.
//   frame(t, v)   every frame: the boss bar (frac, its two phase ticks, a callout with its fill), the title card, the
//                 letterbox and the fight's song (audio/legendScore.js).
//   close()       the level torn down: everything off.
//
// The bar is the game's boss bar (ui/gateBossBar.js) and the card its title card (ui/gateTitleCard.js), drawn the
// way every other boss draws them.
import { drawGateBossBar } from '../../ui/gateBossBar.js';
import { drawGateTitleCard, titleCardModel } from '../../ui/gateTitleCard.js';
import { screenFlash } from '../../ui/vampire/vampKit.js';
import { createLegendLetterbox } from '../../ui/legend/legendShowView.js';
import { setLegendScore, LEGEND_STING_MS } from '../../audio/legendScore.js';
import { audio } from '../../audio/audio.js';
import { t as tr } from '../../ui/textManager.js';

export const SHOW_OPEN_MS = 5200;
export const SHOW_CARD_MS = 3200;
export const SHOW_WIN_MS = 7000;
const ROMAN = Object.freeze(['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X']);
/** A chapter's number as the cards write it. */
export const chapterNumeral = (/** @type {number} */ n) => ROMAN[n] ?? String(n);

export const SHOW_TEXT = Object.freeze({
  kicker: (/** @type {number} */ n) => tr('legend.show.kicker', 'The Legend of the Bay · Chapter {n}', { n: chapterNumeral(n) }),
  rank: (/** @type {number} */ n) => tr('legend.show.rank', 'Legend {n}', { n: chapterNumeral(n) }),
});

/** The bar's look: the game's boss bar in one of its themes, with the phase ticks a Legend fight has. */
export function legendBarModel(/** @type {{ name: string, title: string, theme: string, ring: string, chapter: number, frac: number, ticks?: number[], callout?: { text: string, t?: number, color?: string } | null, fallen?: boolean, fallenText?: string, now: number }} */ b) {
  const frac = Math.max(0, Math.min(1, b.frac)), ticks = b.ticks?.length === 2 ? b.ticks : [2 / 3, 1 / 3];
  return {
    theme: b.theme, ringCss: b.ring, name: b.name, title: b.title, epithet: '', epithetColor: null, marksView: null, trials: '',
    frac, marks: ticks, phase: 1 + ticks.filter((k) => frac < k).length, spent: ticks.map((k) => frac < k),
    warded: false, fallen: !!b.fallen, fallenText: b.fallenText, callout: b.callout ? { text: b.callout.text, color: b.callout.color ?? b.ring, t: b.callout.t ?? 0 } : null,
    wrath: null, wrathNear: false, fighters: 0, fightersLine: SHOW_TEXT.rank(b.chapter), host: null, reckonIn: null,
    alpha: 1, now: b.now, low: frac > 0 && frac < 0.2,
  };
}

/**
 * @param {{ chapter: number, name: string, epithet: string, theme: string, ring: string,
 *   shake?: (k: number) => void, hidden?: () => boolean, sound?: (id: number, vol?: number) => void, flash?: (colour: string, o?: any) => void,
 *   bar?: (model: any, o: any) => void, card?: (model: any, o: any) => void, score?: (key: any) => void, letterbox?: () => { set: (v: boolean) => void, dispose: () => void } }} o
 */
export function createLegendShow({
  chapter, name, epithet, theme, ring,
  shake = () => {}, hidden = () => false,
  sound = (id, vol = 1) => { try { audio.playOneShot(id, vol); } catch { } },
  flash = (colour, fo) => { try { screenFlash(colour, fo); } catch { } },
  bar = (model, bo) => drawGateBossBar(model, bo), card = (model, co) => drawGateTitleCard(model, co),
  score = (key) => setLegendScore(key), letterbox = () => createLegendLetterbox(),
}) {
  /** @type {{ kind: string, at: number, until: number, kicker?: string, main: string, sub?: string, color?: string | null } | null} */
  let beat = null;
  let openUntil = 0, stingUntil = 0, boxUntil = 0, barUp = false, closed = false, pendingOpen = false;
  /** @type {'open'|'win'|'lose'|null} */ let sting = null;
  /** @type {{ set: (v: boolean) => void, dispose: () => void } | null} */ let box = null;
  const boxOf = () => (box ??= letterbox());

  const show = {
    chapter, name, epithet,
    /**
     * The opening: letterbox, title card, sting. Asked when the level stands, it starts on the first frame drawn, so a
     * slow load never eats it.
     */
    open(/** @type {number} */ t) { pendingOpen = true; openUntil = Infinity; void t; },
    /** @param {number} t */
    _start(t) {
      pendingOpen = false;
      openUntil = t + SHOW_OPEN_MS; boxUntil = openUntil; stingUntil = t + LEGEND_STING_MS.open; sting = 'open';
      beat = { kind: 'legend-open', at: t + 600, until: t + SHOW_OPEN_MS, kicker: SHOW_TEXT.kicker(chapter), main: name, sub: epithet };
    },
    /** True while the opening plays: the fight holds its first move. */
    opening: (/** @type {number} */ t) => t < openUntil,
    /** A turn of the fight. */
    moment(/** @type {number} */ t, /** @type {{ kicker?: string, main: string, sub?: string, color?: string, flash?: string, shake?: number, sound?: number, ms?: number }} */ m) {
      beat = { kind: 'legend-moment', at: t, until: t + (m.ms ?? SHOW_CARD_MS), kicker: m.kicker ?? '', main: m.main, sub: m.sub ?? '', color: m.color ?? null };
      if (m.flash) flash(m.flash, { ms: 520, peak: 0.5 });
      if (m.shake) shake(m.shake);
      if (m.sound != null) sound(m.sound, 1);
    },
    /** A flash, a shake and a sound, with no card. */
    cue(/** @type {{ flash?: string, shake?: number, sound?: number, vol?: number }} */ m) {
      if (m.flash) flash(m.flash, { ms: 420, peak: 0.4 });
      if (m.shake) shake(m.shake);
      if (m.sound != null) sound(m.sound, m.vol ?? 1);
    },
    /** The boss beaten. */
    win(/** @type {number} */ t, /** @type {{ main: string, sub?: string, sound?: number }} */ m) {
      beat = { kind: 'legend-win', at: t + 400, until: t + SHOW_WIN_MS, kicker: SHOW_TEXT.kicker(chapter), main: m.main, sub: m.sub ?? '' };
      flash('rgba(255,244,214,0.95)', { ms: 900, peak: 0.75, shape: 'ring' });
      shake(2.5);
      if (m.sound != null) sound(m.sound, 1);
      boxUntil = t + SHOW_WIN_MS; stingUntil = t + LEGEND_STING_MS.win; sting = 'win';
    },
    /** The fight lost. */
    lose(/** @type {number} */ t, /** @type {{ main: string, sub?: string }} */ m) {
      beat = { kind: 'legend-lose', at: t, until: t + SHOW_CARD_MS + 800, kicker: SHOW_TEXT.kicker(chapter), main: m.main, sub: m.sub ?? '' };
      flash('rgba(60,0,0,0.85)', { ms: 900, peak: 0.6 });
      stingUntil = t + LEGEND_STING_MS.lose; sting = 'lose';
    },
    /**
     * Every frame: the bar, the card, the letterbox and the song.
     * @param {number} t
     * @param {{ frac: number, ticks?: number[], callout?: { text: string, t?: number, color?: string } | null, song?: any, fallen?: boolean, fallenText?: string, title?: string, barOff?: boolean }} v
     */
    frame(t, v) {
      if (closed) return;
      if (pendingOpen) show._start(t);
      const hide = hidden();
      const opening = t < openUntil;
      const model = opening || v.barOff ? null : legendBarModel({ name, title: v.title ?? epithet, theme, ring, chapter, frac: v.frac, ticks: v.ticks, callout: v.callout ?? null, fallen: v.fallen, fallenText: v.fallenText, now: t });
      if (model || barUp) { bar(model, { hidden: hide }); barUp = !!model; }
      card(titleCardModel(beat, t), { hidden: hide });
      if (beat && t >= beat.until) beat = null;
      boxOf().set(!hide && t < boxUntil);
      if (sting && t >= stingUntil) sting = null;
      score(sting ?? v.song ?? null);
    },
    close() {
      if (closed) return;
      closed = true;
      if (barUp) { bar(null, {}); barUp = false; }
      card(null, {});
      box?.dispose(); box = null;
      score(null);
    },
  };
  return show;
}
