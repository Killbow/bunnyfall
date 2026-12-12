// @ts-check
// HALE'S POST, the staging (Legend chapter 6): what the fight looks and sounds like around its rules (edrinLaw.js).
// The host (edrinHost.js) makes one dressing when the level stands and tells it what happens; this keeps the Legend
// show (legendShow.js: title card, letterbox, boss bar, score), the garrison's blows and bolts, the crossbowmen
// kneeling and Edrin's rally, the truce under James's name, the night's set pieces (braziers going out and catching,
// the blight drawing back, creatures cut down at the gate, the gate giving) and the sunrise.
import { createLegendShow } from './legendShow.js';
import { legendFx, clearLegendFx, LEGEND_TINT } from './legendFx.js';
import { setBatchEliteGlow } from '../../characters/eliteFoes.js';
import { t as tr } from '../../ui/textManager.js';
import { SOUND } from '../../audio/soundClips.js';
import { POSTS, BRAZIERS, DAWN_S, EDRIN_AT_GATE, EDRIN_ON_WALL, kneeling, dawnFrac } from './edrinLaw.js';

export const EDRIN_SHOW = Object.freeze({
  name: () => tr('legend.edrin.show.name', 'Edrin Hale'),
  epithet: () => tr('legend.edrin.show.epithet', 'The Half-Ration Knight'),
  testCall: (/** @type {number} */ n, /** @type {number} */ of) => tr('legend.edrin.show.testCall', 'Make the crossbowmen kneel · {n} of {of}', { n, of }),
  rally: () => tr('legend.edrin.show.rally', 'To Arms'),
  rallySub: () => tr('legend.edrin.show.rallySub', 'You hit a man who was kneeling. The whole garrison stands again.'),
  truce: () => tr('legend.edrin.show.truce', 'Stand Down'),
  truceSub: () => tr('legend.edrin.show.truceSub', 'The garrison of Hale\'s Post lowers its weapons'),
  truceCall: () => tr('legend.edrin.show.truceCall', 'Edrin Hale is listening'),
  night: () => tr('legend.edrin.show.night', 'Hold Until Dawn'),
  nightSub: () => tr('legend.edrin.show.nightSub', 'Keep the braziers lit · cut down what comes down the road'),
  nightCall: (/** @type {number} */ s) => tr('legend.edrin.show.nightCall', 'Hold the gate · dawn in {s} s', { s }),
  fall: () => tr('legend.edrin.show.fall', 'The Gate Gives'),
  fallSub: () => tr('legend.edrin.show.fallSub', 'The night begins again'),
  dawn: () => tr('legend.edrin.show.dawn', 'Dawn'),
  dawnSub: () => tr('legend.edrin.show.dawnSub', 'Edrin Hale\'s watch is over'),
  askCall: () => tr('legend.edrin.show.askCall', 'Who holds the road now?'),
  rest: () => tr('legend.edrin.show.rest', 'The garrison rests'),
});

const FROST = '#b8d8ff';
const GOLD = '#ffcf7a';
const RED = '#ff6a4a';

/** The bar: the test's kneeling crossbowmen, then the night's hold on the gate, callouts by phase. @param {{ post: import('./edrinLaw.js').Post }} st */
export function edrinBarView(st) {
  const f = st.post;
  if (f.phase === 'test') return { frac: 1 - kneeling(f) / POSTS.length * 0.5, callout: { text: EDRIN_SHOW.testCall(kneeling(f), POSTS.length), t: kneeling(f) / POSTS.length, color: FROST }, fallen: false };
  if (f.phase === 'truce') return { frac: 0.5, callout: { text: EDRIN_SHOW.truceCall(), t: 1, color: GOLD }, fallen: false };
  if (f.phase === 'night' || f.phase === 'fallen') {
    const left = Math.max(0, Math.ceil(DAWN_S - f.dawn));
    return { frac: 0.5 * (1 - dawnFrac(f)), callout: { text: EDRIN_SHOW.nightCall(left), t: f.hold, color: f.hold < 0.4 ? RED : FROST }, fallen: false };
  }
  if (f.phase === 'ask') return { frac: 0, callout: { text: EDRIN_SHOW.askCall(), t: 1, color: GOLD }, fallen: true };
  return { frac: 0, callout: { text: EDRIN_SHOW.rest(), t: 1, color: GOLD }, fallen: true };
}

/** The song by phase (audio/legendScore.js). */
export function edrinSong(/** @type {import('./edrinLaw.js').Post} */ f) {
  if (f.phase === 'test') return 'edrinGate';
  if (f.phase === 'truce') return 'edrinTruce';
  if (f.phase === 'night' || f.phase === 'fallen') return dawnFrac(f) >= 2 / 3 ? 'edrinNight2' : 'edrinNight1';
  return 'edrinDawn';
}

/**
 * @param {{ hidden?: () => boolean, shake?: (k: number) => void, sound?: (id: number, vol?: number) => void, makeShow?: (o: any) => any }} [o]
 */
export function createEdrinDressing({ hidden = () => false, shake = () => {}, sound, makeShow = (o) => createLegendShow(o) } = {}) {
  const show = makeShow({ chapter: 6, name: EDRIN_SHOW.name(), epithet: EDRIN_SHOW.epithet(), theme: 'brass', ring: FROST, shake, hidden, ...(sound ? { sound } : {}) });
  return {
    show,
    open(/** @type {number} */ ms) { show.open(ms); },
    wind(/** @type {readonly number[]} */ at) { legendFx('spark', [at[0], 1.4, at[2]], { scale: 0.5, tint: LEGEND_TINT.frost }); },
    blow(/** @type {boolean} */ landed) { if (landed) show.cue({ flash: 'rgba(160,200,255,0.25)', shake: 0.5 }); },
    aim(/** @type {number} */ k) { const p = POSTS[k]; legendFx('spark', [p[0], p[1] + 1.4, p[2]], { scale: 0.6, tint: LEGEND_TINT.frost }); },
    bolt(/** @type {readonly number[]} */ to, /** @type {boolean} */ landed) {
      legendFx('engine-slam', [to[0], 0.05, to[2]], { scale: 0.5, tint: LEGEND_TINT.frost });
      if (landed) show.cue({ flash: 'rgba(180,210,255,0.35)', shake: 0.8, sound: SOUND.ArrowHit });
    },
    hit(/** @type {readonly number[]} */ at, y = 1) { legendFx('spark', [at[0], y, at[2]], { scale: 1, tint: LEGEND_TINT.white }); },
    down(/** @type {readonly number[]} */ at) { legendFx('engine-cinders', [at[0], 0.5, at[2]], { scale: 1.1, tint: LEGEND_TINT.frost }); },
    kneel(/** @type {number} */ k) { const p = POSTS[k]; legendFx('rune', [p[0], p[1] + 0.2, p[2]], { scale: 0.5, tint: LEGEND_TINT.frost }); show.cue({ sound: SOUND.EquipStaff }); },
    rally(/** @type {number} */ ms) {
      for (const p of POSTS) legendFx('crit', [p[0], p[1] + 1, p[2]], { scale: 0.8, tint: LEGEND_TINT.red });
      show.moment(ms, { kicker: '', main: EDRIN_SHOW.rally(), sub: EDRIN_SHOW.rallySub(), color: RED, flash: 'rgba(255,80,60,0.4)', shake: 1.4, sound: SOUND.SpookyMid });
    },
    truce(/** @type {number} */ ms) {
      legendFx('portal', [EDRIN_ON_WALL[0], EDRIN_ON_WALL[1] + 1, EDRIN_ON_WALL[2]], { scale: 0.9, tint: LEGEND_TINT.frost });
      show.moment(ms, { kicker: '', main: EDRIN_SHOW.truce(), sub: EDRIN_SHOW.truceSub(), color: GOLD, flash: 'rgba(255,240,210,0.35)', shake: 0.6, sound: SOUND.ArenaFanfareLevelUp });
    },
    descend() { legendFx('portal', [EDRIN_AT_GATE[0], 1, EDRIN_AT_GATE[2]], { scale: 0.8, tint: LEGEND_TINT.frost }); },
    night(/** @type {number} */ ms, /** @type {number} */ n) {
      for (const b of BRAZIERS) legendFx('charge', [b[0], 1.4, b[2]], { scale: 0.5, tint: LEGEND_TINT.fire });
      show.moment(ms, { kicker: n > 1 ? '' : EDRIN_SHOW.name(), main: EDRIN_SHOW.night(), sub: EDRIN_SHOW.nightSub(), color: FROST, flash: 'rgba(40,20,80,0.4)', shake: 0.8, sound: SOUND.CastSpell3 });
    },
    creature(/** @type {readonly number[]} */ at) { legendFx('engine-cinders', [at[0], 1, at[2] + 0.5], { scale: 1, tint: LEGEND_TINT.blight }); },
    out(/** @type {number} */ k) { const b = BRAZIERS[k]; legendFx('engine-cinders', [b[0], 1.2, b[2]], { scale: 0.9, tint: LEGEND_TINT.dust }); show.cue({ sound: SOUND.AmbientWindBlow1 }); },
    lit(/** @type {number} */ k) { const b = BRAZIERS[k]; legendFx('charge', [b[0], 1.4, b[2]], { scale: 0.6, tint: LEGEND_TINT.fire }); show.cue({ sound: SOUND.Ignite }); },
    push(/** @type {readonly number[]} */ at) { for (let i = 0; i < 3; i++) legendFx('portal', [at[0] + (i - 1) * 2, 2, at[2]], { scale: 0.9, delay: i * 0.08, tint: LEGEND_TINT.blight }); show.cue({ flash: 'rgba(255,190,110,0.25)', shake: 0.5 }); },
    guard(/** @type {readonly number[]} */ at) { legendFx('crit', [at[0], 1.1, at[2]], { scale: 1, tint: LEGEND_TINT.frost }); },
    volley(/** @type {readonly number[]} */ at) { for (let i = 0; i < 3; i++) legendFx('spark', [at[0] + (i - 1) * 0.5, 1, at[2]], { scale: 0.8, delay: i * 0.06, tint: LEGEND_TINT.frost }); },
    leak(/** @type {readonly number[]} */ at) { legendFx('engine-slam', [at[0], 0.5, at[2]], { scale: 1, tint: LEGEND_TINT.blight }); show.cue({ flash: 'rgba(150,60,220,0.3)', shake: 1, sound: SOUND.PlayerDoorBash }); },
    bite() { show.cue({ flash: 'rgba(255,60,60,0.2)', shake: 0.4 }); },
    fall(/** @type {number} */ ms) { show.moment(ms, { kicker: '', main: EDRIN_SHOW.fall(), sub: EDRIN_SHOW.fallSub(), color: RED, flash: 'rgba(120,40,200,0.5)', shake: 1.8, sound: SOUND.SpookyMid }); },
    sunrise(/** @type {number} */ ms) {
      legendFx('portal', [EDRIN_AT_GATE[0], 2, EDRIN_AT_GATE[2] - 6], { scale: 1.6, tint: LEGEND_TINT.white });
      show.win(ms, { main: EDRIN_SHOW.dawn(), sub: EDRIN_SHOW.dawnSub(), sound: SOUND.ArenaFanfareLevelUp });
    },
    answered() { legendFx('rune', [EDRIN_AT_GATE[0], 0.5, EDRIN_AT_GATE[2]], { scale: 0.8, tint: LEGEND_TINT.white }); show.cue({ flash: 'rgba(255,230,170,0.35)' }); },
    /**
     * Every frame: the garrison's glow, the bar and the song.
     * @param {{ post: import('./edrinLaw.js').Post, figures: any[] }} st @param {number} ms @param {number} s
     */
    frame(st, ms, s) {
      const f = st.post;
      const glow = f.phase === 'test' || f.phase === 'night' ? 0.35 + 0.12 * Math.sin(s * 2.5) : 0;
      for (const b of st.figures) if (b) setBatchEliteGlow(b, glow, s);
      const bar = edrinBarView(st);
      show.frame(ms, { frac: bar.frac, ticks: [0.5, 0.25], callout: bar.callout, fallen: bar.fallen, fallenText: EDRIN_SHOW.rest(), song: edrinSong(f) });
    },
    close() { show.close(); clearLegendFx(); },
  };
}
