// @ts-check
// THE HEART, the staging (Legend chapter 9): what the fight looks and sounds like around its rules (ilsabetLaw.js).
// The host (ilsabetHost.js) makes one dressing when the level stands and tells it what happens; this keeps the Legend
// show (legendShow.js: title card, letterbox, boss bar, score), doors broken open, lanterns lit and going out, her
// frightened people and Rodney's creatures, the dark she brings down, and her answer.
import { createLegendShow } from './legendShow.js';
import { legendFx, clearLegendFx, LEGEND_TINT } from './legendFx.js';
import { setBatchEliteGlow } from '../../characters/eliteFoes.js';
import { t as tr } from '../../ui/textManager.js';
import { SOUND } from '../../audio/soundClips.js';
import { LAMPS, HEART_CENTRE, litCount, hazeTier } from './ilsabetLaw.js';
import { hazeClockText } from '../../world/wild/cromwark.js';

export const ILSABET_SHOW = Object.freeze({
  name: () => tr('legend.ilsabet.show.name', 'Ilsabet Corrow'),
  epithet: () => tr('legend.ilsabet.show.epithet', 'The Watching Presence'),
  litCall: (/** @type {number} */ n, /** @type {number} */ of, /** @type {string} */ clock) => tr('legend.ilsabet.show.litCall', 'Lanterns {n} of {of} · haze {clock}', { n, of, clock }),
  read: () => tr('legend.ilsabet.show.read', 'Read the plea to her'),
  hold: () => tr('legend.ilsabet.show.hold', 'Keep every lantern lit'),
  lit: () => tr('legend.ilsabet.show.lit', 'A Light in the Haze'),
  found: () => tr('legend.ilsabet.show.found', 'A Cellar Found'),
  foundSub: () => tr('legend.ilsabet.show.foundSub', 'The haze thickens'),
  dark: () => tr('legend.ilsabet.show.dark', 'The Dark Comes Down'),
  darkSub: () => tr('legend.ilsabet.show.darkSub', 'Don\'t strike anyone who is hers'),
  seen: () => tr('legend.ilsabet.show.seen', 'She Can Be Seen'),
  seenSub: () => tr('legend.ilsabet.show.seenSub', 'Stand in front of her and read'),
  answer: () => tr('legend.ilsabet.show.answer', 'The City Answers'),
  answerSub: () => tr('legend.ilsabet.show.answerSub', 'Ilsabet Corrow, reeve of the city'),
  still: () => tr('legend.ilsabet.show.still', 'We are still here'),
});

const AMBER = '#ffc870';
const HAZE = '#b48cff';
const RED = '#ff6a4a';

/** The bar: the dark still on the square (or the plea still unread), with the haze clock in the callout. @param {{ v: import('./ilsabetLaw.js').Heart }} st */
export function ilsabetBarView(st) {
  const f = st.v;
  if (f.phase === 'answer' || f.phase === 'done') return { frac: 0, callout: { text: ILSABET_SHOW.still(), t: 1, color: AMBER }, fallen: true };
  const lit = litCount(f), clock = hazeClockText(f.haze);
  if (f.phase === 'seen') {
    const frac = 1 - f.read / f.readS;
    return { frac: 0.25 * frac, callout: { text: lit < LAMPS ? ILSABET_SHOW.hold() : ILSABET_SHOW.read(), t: 1 - frac, color: lit < LAMPS ? RED : AMBER }, fallen: false };
  }
  return { frac: 0.25 + 0.75 * (1 - lit / LAMPS), callout: { text: ILSABET_SHOW.litCall(lit, LAMPS, clock), t: lit / LAMPS, color: hazeTier(f) >= 2 ? RED : HAZE }, fallen: false };
}

/** The song: the dark square, the square half lit, her seen, and her answer (audio/legendScore.js). */
export function ilsabetSong(/** @type {import('./ilsabetLaw.js').Heart} */ f) {
  if (f.phase === 'answer' || f.phase === 'done') return 'ilsabetAnswer';
  if (f.phase === 'seen') return 'ilsabetSeen';
  return litCount(f) >= LAMPS / 2 ? 'ilsabetLamps' : 'ilsabetDark';
}

/**
 * @param {{ hidden?: () => boolean, shake?: (k: number) => void, sound?: (id: number, vol?: number) => void, makeShow?: (o: any) => any }} [o]
 */
export function createIlsabetDressing({ hidden = () => false, shake = () => {}, sound, makeShow = (o) => createLegendShow(o) } = {}) {
  const show = makeShow({ chapter: 9, name: ILSABET_SHOW.name(), epithet: ILSABET_SHOW.epithet(), theme: 'brass', ring: AMBER, shake, hidden, ...(sound ? { sound } : {}) });
  let glintAt = 0;
  return {
    show,
    open(/** @type {number} */ ms) { show.open(ms); },
    doorHit(/** @type {readonly number[]} */ at) { legendFx('engine-cinders', [at[0], 1.2, at[2]], { scale: 0.6, tint: LEGEND_TINT.dust }); show.cue({ sound: SOUND.PlayerDoorBash, shake: 0.3 }); },
    door(/** @type {readonly number[]} */ at) { legendFx('engine-cinders', [at[0], 1, at[2]], { scale: 1.1, tint: LEGEND_TINT.dust }); show.cue({ sound: SOUND.NormalDoorOpen, shake: 0.5 }); },
    take(/** @type {readonly number[]} */ at) { legendFx('spark', [at[0], 0.8, at[2]], { scale: 0.6, tint: LEGEND_TINT.fire }); show.cue({ sound: SOUND.EquipLeather }); },
    tending(/** @type {readonly number[]} */ at) { legendFx('spark', [at[0], 2.1, at[2]], { scale: 0.4, tint: LEGEND_TINT.fire }); show.cue({ sound: SOUND.Ignite }); },
    lit(/** @type {number} */ ms, /** @type {readonly number[]} */ at, /** @type {boolean} */ first, /** @type {number} */ n) {
      legendFx('crit', [at[0], 2.2, at[2]], { scale: 0.9, tint: LEGEND_TINT.fire });
      if (first && n < LAMPS) show.moment(ms, { kicker: '', main: ILSABET_SHOW.lit(), sub: `${n} / ${LAMPS}`, color: AMBER, flash: 'rgba(255,210,140,0.22)', sound: SOUND.SpellImpactFire });
      else show.cue({ sound: SOUND.SpellImpactFire, flash: 'rgba(255,210,140,0.12)' });
    },
    out(/** @type {readonly number[]} */ at) { legendFx('engine-cinders', [at[0], 2.1, at[2]], { scale: 0.5, tint: LEGEND_TINT.blight }); show.cue({ sound: SOUND.SpookyMid }); },
    fright(/** @type {readonly number[]} */ at) { legendFx('portal', [at[0], 0.8, at[2]], { scale: 0.6, tint: LEGEND_TINT.blight }); },
    calmed(/** @type {readonly number[]} */ at) { legendFx('rune', [at[0], 0.1, at[2]], { scale: 0.8, tint: LEGEND_TINT.odile }); show.cue({ sound: SOUND.ArenaFanfareLevelUp, flash: 'rgba(255,230,190,0.15)' }); },
    snuffed(/** @type {readonly number[]} */ at) { legendFx('engine-cinders', [at[0], 2.1, at[2]], { scale: 0.7, tint: LEGEND_TINT.blight }); show.cue({ sound: SOUND.SpookyMid, flash: 'rgba(60,30,90,0.3)' }); },
    creature(/** @type {readonly number[]} */ at) { legendFx('portal', [at[0], 1, at[2]], { scale: 1, tint: LEGEND_TINT.blight }); show.cue({ sound: SOUND.AmbientWindMoanDeep }); },
    follow(/** @type {readonly number[]} */ at) { legendFx('charge', [at[0], 1.2, at[2]], { scale: 0.5, tint: LEGEND_TINT.red }); },
    lost(/** @type {readonly number[]} */ at) { legendFx('portal', [at[0], 1, at[2]], { scale: 0.9, tint: LEGEND_TINT.white }); show.cue({ sound: SOUND.SpookyMid }); },
    sniffing(/** @type {readonly number[]} */ at) { legendFx('charge', [at[0], 0.6, at[2]], { scale: 0.7, tint: LEGEND_TINT.red }); },
    found(/** @type {number} */ ms, /** @type {readonly number[]} */ at) {
      legendFx('engine-slam', [at[0], 0.1, at[2]], { scale: 1.2, tint: LEGEND_TINT.red });
      show.moment(ms, { kicker: '', main: ILSABET_SHOW.found(), sub: ILSABET_SHOW.foundSub(), color: RED, flash: 'rgba(120,20,40,0.4)', shake: 1, sound: SOUND.BretonFemalePain3 });
    },
    stagger(/** @type {readonly number[]} */ at) { legendFx('spark', [at[0], 1, at[2]], { scale: 0.8, tint: LEGEND_TINT.white }); show.cue({ sound: SOUND.Hit3 }); },
    bite() { show.cue({ flash: 'rgba(160,30,40,0.35)', shake: 0.5 }); },
    darkened(/** @type {number} */ ms) {
      const c = HEART_CENTRE;
      legendFx('portal', [c[0], 1.4, c[2]], { scale: 2.4, tint: LEGEND_TINT.blight });
      show.moment(ms, { kicker: '', main: ILSABET_SHOW.dark(), sub: ILSABET_SHOW.darkSub(), color: HAZE, flash: 'rgba(20,10,40,0.75)', shake: 1.2, sound: SOUND.AmbientWindMoanDeep });
    },
    seen(/** @type {number} */ ms) {
      const c = HEART_CENTRE;
      legendFx('rune', [c[0], 0.1, c[2]], { scale: 2, tint: LEGEND_TINT.odile });
      show.moment(ms, { kicker: '', main: ILSABET_SHOW.seen(), sub: ILSABET_SHOW.seenSub(), color: AMBER, flash: 'rgba(255,220,160,0.3)', shake: 0.6, sound: SOUND.ArenaFanfareLevelUp });
    },
    fade() { show.cue({ sound: SOUND.SpookyMid, flash: 'rgba(40,20,60,0.35)' }); },
    plea() { const c = HEART_CENTRE; legendFx('rune', [c[0], 0.1, c[2]], { scale: 1.2, tint: LEGEND_TINT.white }); },
    answer(/** @type {number} */ ms) {
      const c = HEART_CENTRE;
      legendFx('portal', [c[0], 1.5, c[2]], { scale: 2.2, tint: LEGEND_TINT.white });
      show.win(ms, { main: ILSABET_SHOW.answer(), sub: ILSABET_SHOW.answerSub(), sound: SOUND.ArenaFanfareLevelUp });
    },
    /**
     * Every frame: Ilsabet's glow by how much of her shows, the creatures' glow, a glint on the lanterns, the bar and
     * the song.
     * @param {{ v: import('./ilsabetLaw.js').Heart, glowing: any[], lurking: any[], posts: ReadonlyArray<readonly number[]> }} st @param {number} ms @param {number} s
     */
    frame(st, ms, s) {
      const f = st.v;
      for (const b of st.glowing) if (b) setBatchEliteGlow(b, f.phase === 'light' ? 0.3 : f.phase === 'seen' ? 0.6 + 0.15 * Math.sin(s * 1.5) : 0.4, s);
      for (const b of st.lurking) if (b) setBatchEliteGlow(b, 0.5, s);
      if (s - glintAt > 0.7) {
        glintAt = s;
        f.lamps.forEach((l, k) => { if (l.lit && l.oil < 15) legendFx('spark', [st.posts[k][0], st.posts[k][1] + 0.2, st.posts[k][2]], { scale: 0.35, tint: LEGEND_TINT.red }); });
      }
      const bar = ilsabetBarView(st);
      show.frame(ms, { frac: bar.frac, ticks: [0.5, 0.25], callout: bar.callout, fallen: bar.fallen, fallenText: ILSABET_SHOW.still(), song: ilsabetSong(f) });
    },
    close() { show.close(); clearLegendFx(); },
  };
}
