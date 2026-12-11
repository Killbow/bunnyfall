// @ts-check
// THE CAUSEWAY, the staging (Legend chapter 7): what the fight looks and sounds like around its rules (veylLaw.js).
// The host (veylHost.js) makes one dressing when the level stands and tells it what happens; this keeps the Legend
// show (legendShow.js: title card, letterbox, boss bar, score), Veyl's blows and parries, the bouts, the dark coming
// over the causeway with its bells and stakes, the creatures out of the marsh, his men falling and the yield.
import { createLegendShow } from './legendShow.js';
import { legendFx, clearLegendFx, LEGEND_TINT } from './legendFx.js';
import { setBatchEliteGlow } from '../../characters/eliteFoes.js';
import { t as tr } from '../../ui/textManager.js';
import { SOUND } from '../../audio/soundClips.js';
import { BOUTS, POISE, STAKES, MEN, BEASTS_TOTAL, beastsLeft, menStanding } from './veylLaw.js';

export const VEYL_SHOW = Object.freeze({
  name: () => tr('legend.veyl.show.name', 'Brannoc Veyl'),
  epithet: () => tr('legend.veyl.show.epithet', 'First of the Mageslayers'),
  duelCall: (/** @type {number} */ n, /** @type {number} */ of) => tr('legend.veyl.show.duelCall', 'The duel · bout {n} of {of}', { n, of }),
  spentCall: () => tr('legend.veyl.show.spentCall', 'Out of breath · step out of the circle'),
  bout: () => tr('legend.veyl.show.bout', 'Bout to You'),
  boutSub: (/** @type {number} */ n, /** @type {number} */ of) => tr('legend.veyl.show.boutSub', '{n} of {of}. He raises his sword again.', { n, of }),
  dark: () => tr('legend.veyl.show.dark', 'The Sky Goes Wrong'),
  darkSub: () => tr('legend.veyl.show.darkSub', 'Ring the bells · drive the stakes'),
  beastsCall: (/** @type {number} */ n, /** @type {number} */ of) => tr('legend.veyl.show.beastsCall', 'Keep his men standing · {n} of {of}', { n, of }),
  fall: () => tr('legend.veyl.show.fall', 'His Men Fall'),
  fallSub: () => tr('legend.veyl.show.fallSub', 'The dark comes on again'),
  yield: () => tr('legend.veyl.show.yield', 'Stopped'),
  yieldSub: () => tr('legend.veyl.show.yieldSub', 'Brannoc Veyl lowers his sword'),
  yielded: () => tr('legend.veyl.show.yielded', 'Not beaten · only stopped'),
});

const ASH = '#d8d2c4';
const STEEL = '#a9c2d8';
const RED = '#ff6a4a';
const GOLD = '#ffcf7a';
const PARRY = 'rgba(220,230,255,0.28)';

/** The bar: three bouts of the duel down to two fifths, then the creatures left; callouts by phase. @param {{ c: import('./veylLaw.js').Causeway }} st */
export function veylBarView(st) {
  const f = st.c;
  if (f.phase === 'duel') {
    const bout = Math.min(BOUTS, f.bouts + (f.veyl.stance === 'stagger' ? 0 : (POISE - f.veyl.poise) / POISE));
    return { frac: 1 - 0.6 * (bout / BOUTS), callout: f.spent ? { text: VEYL_SHOW.spentCall(), t: f.breath, color: RED } : { text: VEYL_SHOW.duelCall(Math.min(BOUTS, f.bouts + 1), BOUTS), t: f.breath, color: STEEL }, fallen: false };
  }
  if (f.phase === 'dark' || f.phase === 'fallen') return { frac: 0.4, callout: { text: VEYL_SHOW.darkSub(), t: 1, color: ASH }, fallen: false };
  if (f.phase === 'beasts') return { frac: 0.4 * (beastsLeft(f) / BEASTS_TOTAL), callout: { text: VEYL_SHOW.beastsCall(menStanding(f), MEN.length), t: menStanding(f) / MEN.length, color: menStanding(f) < MEN.length ? RED : ASH }, fallen: false };
  return { frac: 0, callout: { text: VEYL_SHOW.yielded(), t: 1, color: GOLD }, fallen: true };
}

/** The song by phase (audio/legendScore.js). */
export function veylSong(/** @type {import('./veylLaw.js').Causeway} */ f) {
  if (f.phase === 'duel') return f.bouts >= BOUTS - 1 ? 'veylDuel2' : 'veylDuel1';
  if (f.phase === 'dark' || f.phase === 'fallen') return 'veylDark';
  if (f.phase === 'beasts') return 'veylBeasts';
  return 'veylYield';
}

/**
 * @param {{ hidden?: () => boolean, shake?: (k: number) => void, sound?: (id: number, vol?: number) => void, makeShow?: (o: any) => any }} [o]
 */
export function createVeylDressing({ hidden = () => false, shake = () => {}, sound, makeShow = (o) => createLegendShow(o) } = {}) {
  const show = makeShow({ chapter: 7, name: VEYL_SHOW.name(), epithet: VEYL_SHOW.epithet(), theme: 'brass', ring: STEEL, shake, hidden, ...(sound ? { sound } : {}) });
  return {
    show,
    open(/** @type {number} */ ms) { show.open(ms); },
    wind(/** @type {readonly number[]} */ at, /** @type {string} */ move) {
      legendFx(move === 'lunge' ? 'charge' : 'spark', [at[0], 1.5, at[2]], { scale: move === 'riposte' ? 0.4 : 0.6, tint: LEGEND_TINT.white });
    },
    land(/** @type {readonly number[]} */ at, /** @type {string} */ move, /** @type {boolean} */ landed) {
      legendFx(move === 'sweep' ? 'engine-slam' : 'crit', [at[0], move === 'sweep' ? 0.1 : 1, at[2]], { scale: move === 'sweep' ? 0.9 : 0.6, tint: LEGEND_TINT.white });
      show.cue({ sound: SOUND.SwingLowPitch, ...(landed ? { flash: 'rgba(255,90,70,0.3)', shake: move === 'lunge' ? 1 : 0.7 } : {}) });
    },
    parry(/** @type {readonly number[]} */ at) { legendFx('spark', [at[0], 1.3, at[2]], { scale: 1, tint: LEGEND_TINT.frost }); show.cue({ flash: PARRY, shake: 0.3, sound: SOUND.Parry6 }); },
    hit(/** @type {readonly number[]} */ at) { legendFx('crit', [at[0], 1.2, at[2]], { scale: 0.8, tint: LEGEND_TINT.red }); show.cue({ sound: SOUND.Hit3 }); },
    boutWon(/** @type {number} */ ms, /** @type {readonly number[]} */ at, /** @type {number} */ n) {
      legendFx('rune', [at[0], 0.1, at[2]], { scale: 0.9, tint: LEGEND_TINT.white });
      if (n < BOUTS) show.moment(ms, { kicker: '', main: VEYL_SHOW.bout(), sub: VEYL_SHOW.boutSub(n, BOUTS), color: GOLD, flash: 'rgba(255,240,210,0.3)', shake: 0.8, sound: SOUND.SelectClassDrums });
    },
    spent() { show.cue({ flash: 'rgba(90,90,110,0.3)' }); },
    shove(/** @type {readonly number[]} */ at) { legendFx('engine-slam', [at[0], 0.4, at[2]], { scale: 0.6, tint: LEGEND_TINT.frost }); show.cue({ shake: 0.5, sound: SOUND.PlayerDoorBash }); },
    dark(/** @type {number} */ ms, /** @type {number} */ n) {
      show.moment(ms, { kicker: n > 1 ? '' : VEYL_SHOW.name(), main: VEYL_SHOW.dark(), sub: VEYL_SHOW.darkSub(), color: ASH, flash: 'rgba(10,0,20,0.7)', shake: 0.6, sound: SOUND.AmbientWindMoanDeep });
    },
    bell(/** @type {number} */ k) {
      const s = STAKES[(k * 3) % 12];
      legendFx('portal', [s[0], 1.6, s[2]], { scale: 0.5, tint: LEGEND_TINT.white });
    },
    stake(/** @type {readonly number[]} */ at) { legendFx('engine-cinders', [at[0], 0.3, at[2]], { scale: 0.7, tint: LEGEND_TINT.dust }); show.cue({ sound: SOUND.EquipMaceOrHammer }); },
    beast(/** @type {readonly number[]} */ at) { legendFx('engine-cinders', [at[0], 0.4, at[2]], { scale: 1.1, tint: LEGEND_TINT.blight }); show.cue({ sound: SOUND.SplashLarge }); },
    beastHit(/** @type {readonly number[]} */ at) { legendFx('spark', [at[0], 0.8, at[2]], { scale: 0.9, tint: LEGEND_TINT.white }); },
    beastDown(/** @type {readonly number[]} */ at) { legendFx('engine-cinders', [at[0], 0.5, at[2]], { scale: 1.1, tint: LEGEND_TINT.blight }); },
    veylKill(/** @type {readonly number[]} */ at) { legendFx('crit', [at[0], 1, at[2]], { scale: 1, tint: LEGEND_TINT.white }); show.cue({ sound: SOUND.Hit3 }); },
    manHurt(/** @type {readonly number[]} */ at) { legendFx('spark', [at[0], 1.2, at[2]], { scale: 0.6, tint: LEGEND_TINT.red }); },
    manDown(/** @type {readonly number[]} */ at) { legendFx('engine-slam', [at[0], 0.2, at[2]], { scale: 0.8, tint: LEGEND_TINT.red }); show.cue({ flash: 'rgba(255,60,40,0.25)', shake: 0.6, sound: SOUND.BodyFall }); },
    bite() { show.cue({ flash: 'rgba(255,60,60,0.2)', shake: 0.4 }); },
    fall(/** @type {number} */ ms) { show.moment(ms, { kicker: '', main: VEYL_SHOW.fall(), sub: VEYL_SHOW.fallSub(), color: RED, flash: 'rgba(40,0,40,0.55)', shake: 1.6, sound: SOUND.SpookyMid }); },
    passes(/** @type {readonly number[]} */ at) { legendFx('portal', [at[0], 2, at[2]], { scale: 1.4, tint: LEGEND_TINT.white }); },
    yielded(/** @type {number} */ ms) { show.win(ms, { main: VEYL_SHOW.yield(), sub: VEYL_SHOW.yieldSub(), sound: SOUND.ArenaFanfareLevelUp }); },
    /**
     * Every frame: the glow on Veyl (brightest while he is open to a blow), the bar and the song.
     * @param {{ c: import('./veylLaw.js').Causeway, glowing: any[], lurking?: any[] }} st @param {number} ms @param {number} s
     */
    frame(st, ms, s) {
      const f = st.c;
      const glow = f.phase === 'duel' ? (f.veyl.stance === 'open' ? 0.7 : 0.3) + 0.1 * Math.sin(s * 3) : f.phase === 'beasts' ? 0.35 : 0;
      for (const b of st.glowing) if (b) setBatchEliteGlow(b, glow, s);
      // Rodney's creatures carry a glow in the dark, so they read against it.
      for (const b of st.lurking ?? []) if (b) setBatchEliteGlow(b, f.phase === 'beasts' ? 0.55 + 0.1 * Math.sin(s * 4) : 0, s);
      const bar = veylBarView(st);
      show.frame(ms, { frac: bar.frac, ticks: [0.8, 0.6], callout: bar.callout, fallen: bar.fallen, fallenText: VEYL_SHOW.yielded(), song: veylSong(f) });
    },
    close() { show.close(); clearLegendFx(); },
  };
}
