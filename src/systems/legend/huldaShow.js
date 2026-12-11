// @ts-check
// GRIMSBANE'S DEEP HALL, the staging (Legend chapter 4): what the fight looks and sounds like around its rules
// (huldaLaw.js). The host (huldaHost.js) makes one dressing when the level stands and tells it what happens; this keeps
// the Legend show (legendShow.js: title card, letterbox, boss bar, score), the dust that falls where she eats the rock
// and trails along the wall as she moves, the warning before she bursts out (a red seam on the bay's face, and the
// lane across the hall when the bay will not hold), the set pieces of a stall broken and of a bay caving in, the small
// sparks of the work (a plank wedged, a lamp relit, ore laid) and her end, the rock letting her go.
import { createLegendShow } from './legendShow.js';
import { legendFx, clearLegendFx, LEGEND_TINT } from './legendFx.js';
import { setBatchEliteGlow } from '../../characters/eliteFoes.js';
import { t as tr } from '../../ui/textManager.js';
import { SOUND } from '../../audio/soundClips.js';
import { HULDA_CENTRE, NAMES_BAY, BAY_R, CEIL_H, STALL_AT, WOUNDS_TO_WIN, CAVED_TO_LOSE, HITS_TO_BREAK, bayAngle, bayPoint, faceAt, pinnedAt, cavedCount } from './huldaLaw.js';

export const HULDA_SHOW = Object.freeze({
  name: () => tr('legend.hulda.show.name', 'Hulda Grimsbane'),
  epithet: () => tr('legend.hulda.show.epithet', 'The Seam-Eater'),
  find: () => tr('legend.hulda.show.find', 'Look for falling dust · shore up that bay'),
  eating: () => tr('legend.hulda.show.eating', 'She\'s digging into a bay · shore it past the mark'),
  coming: () => tr('legend.hulda.show.coming', 'She\'s coming out · the bay will hold her'),
  lane: () => tr('legend.hulda.show.lane', 'She\'s coming out · shore it up or get out of the way'),
  pinned: () => tr('legend.hulda.show.pinned', 'Stuck in the timbers · strike!'),
  settle: () => tr('legend.hulda.show.settle', 'The seam lets go'),
  stallOf: (/** @type {number} */ n, /** @type {number} */ of) => tr('legend.hulda.show.stallOf', 'Wound {n} of {of}', { n, of }),
  bites: () => tr('legend.hulda.show.bites', 'The Pick Bites'),
  deeper: () => tr('legend.hulda.show.deeper', 'She digs faster now'),
  lastOne: () => tr('legend.hulda.show.lastOne', 'One more wound'),
  caveIn: () => tr('legend.hulda.show.caveIn', 'A Bay Caves In'),
  caveOf: (/** @type {number} */ n, /** @type {number} */ of) => tr('legend.hulda.show.caveOf', '{n} of {of} caved in · the last one brings the hall down', { n, of }),
  lets: () => tr('legend.hulda.show.lets', 'The Seam Lets Go'),
  letsSub: () => tr('legend.hulda.show.letsSub', 'Hulda Grimsbane, the Seam-Eater, is at rest'),
  collapse: () => tr('legend.hulda.show.collapse', 'The Hall Comes Down'),
  collapseSub: () => tr('legend.hulda.show.collapseSub', 'Dragged out alive. The survey still points the way in.'),
});

const AMBER = '#f0a050';
const RED = '#ff6a4a';
const DUST_EVERY_S = 0.7;
const TRAIL_EVERY_S = 0.28;
const NEAR_M = 9;

/**
 * The bar: stalls still to break, a tick at each phase, and the callout of the moment.
 * @param {{ mine: import('./huldaLaw.js').Mine }} st
 */
export function huldaBarView(st) {
  const m = st.mine, h = m.hulda, frac = (WOUNDS_TO_WIN - m.wounds) / WOUNDS_TO_WIN;
  if (m.won) return { frac: 0, callout: { text: HULDA_SHOW.settle(), t: 1, color: AMBER }, fallen: true };
  if (h.mode === 'stalled') return { frac, callout: { text: HULDA_SHOW.pinned(), t: Math.min(1, h.hits / HITS_TO_BREAK), color: AMBER }, fallen: false };
  if (h.mode === 'telling') {
    const holds = m.stab[h.bay] >= STALL_AT;
    return { frac, callout: { text: holds ? HULDA_SHOW.coming() : HULDA_SHOW.lane(), t: Math.min(1, h.t / h.dur), color: holds ? AMBER : RED }, fallen: false };
  }
  if (h.mode === 'dwelling') return { frac, callout: { text: HULDA_SHOW.eating(), t: Math.max(0, Math.min(1, m.stab[h.bay] / STALL_AT)), color: m.stab[h.bay] >= STALL_AT ? AMBER : RED }, fallen: false };
  return { frac, callout: { text: HULDA_SHOW.find(), t: 0, color: AMBER }, fallen: false };
}

/** The song by stalls broken (audio/legendScore.js). */
export const huldaSong = (/** @type {number} */ wounds, /** @type {boolean} */ over) => (over ? 'huldaEnd' : wounds >= 3 ? 'hulda3' : wounds === 2 ? 'hulda2' : 'hulda1');

/**
 * @param {{ hidden?: () => boolean, shake?: (k: number) => void, sound?: (id: number, vol?: number) => void, makeShow?: (o: any) => any }} [o]
 */
export function createHuldaDressing({ hidden = () => false, shake = () => {}, sound, makeShow = (o) => createLegendShow(o) } = {}) {
  const show = makeShow({ chapter: 4, name: HULDA_SHOW.name(), epithet: HULDA_SHOW.epithet(), theme: 'brass', ring: AMBER, shake, hidden, ...(sound ? { sound } : {}) });
  let dustAt = 0, trailAt = 0, seamAt = 0, ended = false;
  const near = (/** @type {number[] | null} */ me, /** @type {readonly number[]} */ p) => !!me && Math.hypot(me[0] - p[0], me[2] - p[2]) < NEAR_M;
  return {
    show,
    open(/** @type {number} */ ms) { show.open(ms); },
    /** She came to rest behind bay k: a burst of dust off its face. */
    arrive(/** @type {number} */ k) { const f = faceAt(k); legendFx('engine-cinders', [f[0], 3.2, f[2]], { scale: 1.3, tint: LEGEND_TINT.dust }); },
    /** She is about to burst out of bay k: a red seam opens on its face; `holds` says whether the timbers will take her. */
    tell(/** @type {number} */ k, /** @type {boolean} */ holds, /** @type {number[] | null} */ me) {
      const f = faceAt(k);
      legendFx('engine-warning', [f[0], 0.05, f[2]], { scale: 1.2, tint: holds ? LEGEND_TINT.hulda : LEGEND_TINT.red });
      for (let i = 0; i < 4; i++) legendFx('charge', [f[0], 0.6 + i * 0.9, f[2]], { scale: 0.5, delay: 0.15 * i, tint: holds ? LEGEND_TINT.hulda : LEGEND_TINT.red });
      show.cue({ shake: near(me, f) ? 1.4 : 0.6, sound: SOUND.AmbientWindMoanDeep, vol: 0.9 });
    },
    /** She burst into timbers that held: pinned. */
    stall(/** @type {number} */ k) {
      const f = pinnedAt(k);
      legendFx('engine-slam', [f[0], 0, f[2]], { scale: 1.3, tint: LEGEND_TINT.hulda });
      for (let i = 0; i < 6; i++) legendFx('engine-shard', bayPoint(k, BAY_R - 2.4, 0.5 + (i % 3) * 1.1, (i - 2.5) * 0.9), { scale: 0.9, delay: 0.05 * i, tint: LEGEND_TINT.dust });
      show.cue({ flash: 'rgba(255,170,80,0.35)', shake: 1.8, sound: SOUND.PlayerDoorBash });
    },
    /** A pick bit her: a spark where it landed. */
    bite(/** @type {number} */ k) { const f = pinnedAt(k); legendFx('spark', [f[0], f[1] + 0.2, f[2]], { scale: 1.3, tint: LEGEND_TINT.white }); },
    /** The stall is broken: a wound; `n` of WOUNDS_TO_WIN. */
    wound(/** @type {number} */ ms, /** @type {number} */ k, /** @type {number} */ n) {
      const f = pinnedAt(k);
      legendFx('crit', [f[0], f[1], f[2]], { scale: 1.2, tint: LEGEND_TINT.hulda });
      legendFx('engine-cinders', [f[0], 1, f[2]], { scale: 1.6, delay: 0.2, tint: LEGEND_TINT.dust });
      if (n < WOUNDS_TO_WIN) show.moment(ms, { kicker: HULDA_SHOW.stallOf(n, WOUNDS_TO_WIN), main: HULDA_SHOW.bites(), sub: n === WOUNDS_TO_WIN - 1 ? HULDA_SHOW.lastOne() : n >= 2 ? HULDA_SHOW.deeper() : '', color: AMBER, flash: 'rgba(255,200,120,0.45)', shake: 2.2, sound: SOUND.EnemyFemaleVampireBark });
    },
    /** She tore free of timbers that held too short a while. */
    tear(/** @type {number} */ k) { const f = faceAt(k); legendFx('engine-shard', [f[0], 1.2, f[2]], { scale: 1.2, tint: LEGEND_TINT.dust }); show.cue({ shake: 0.9, sound: SOUND.PlayerDoorBash, vol: 0.7 }); },
    /** Bay k caved in; `lane` when she charged out of it, `me` the player's feet. */
    cave(/** @type {number} */ ms, /** @type {any} */ mine, /** @type {number} */ k, /** @type {boolean} */ lane, /** @type {number[] | null} */ me) {
      const n = cavedCount(mine);
      for (let i = 0; i < 5; i++) legendFx('engine-slam', bayPoint(k, BAY_R - 1 - i * 1.1, 0, ((i % 3) - 1) * 1.6), { scale: 1.1 + i * 0.1, delay: 0.07 * i, tint: LEGEND_TINT.dust });
      legendFx('engine-cinders', bayPoint(k, BAY_R - 3, 0), { scale: 2.2, delay: 0.3, tint: LEGEND_TINT.dust });
      if (lane) for (let i = 0; i < 8; i++) legendFx('engine-shard', bayPoint(k, BAY_R - 2 - i * 4.6, 0.8), { scale: 1, delay: 0.06 * i, tint: LEGEND_TINT.red });
      if (n < CAVED_TO_LOSE) show.moment(ms, { kicker: '', main: HULDA_SHOW.caveIn(), sub: HULDA_SHOW.caveOf(n, CAVED_TO_LOSE), color: RED, flash: 'rgba(120,90,60,0.55)', shake: near(me, bayPoint(k, BAY_R - 3, 0)) ? 3 : 1.8, sound: SOUND.FallHard });
      else show.cue({ shake: 3, sound: SOUND.FallHard });
    },
    /** A lamp went out in bay k. */
    dark(/** @type {number} */ k, /** @type {number[] | null} */ me) { if (near(me, bayPoint(k, BAY_R - 4, 0))) show.cue({ sound: SOUND.SpookyMid, vol: 0.5 }); },
    /** The work's small sparks. */
    worked(/** @type {'plank'|'ore'|'shored'|'holds'|'bait'|'relit'|'knock'} */ what, /** @type {readonly number[]} */ at) {
      if (what === 'relit') legendFx('charge', at, { scale: 0.6, tint: LEGEND_TINT.hulda });
      else if (what === 'bait') legendFx('rune', [at[0], 0.4, at[2]], { scale: 0.45, tint: LEGEND_TINT.hulda });
      else if (what === 'holds') { legendFx('spark', at, { scale: 1.3, tint: LEGEND_TINT.white }); show.cue({ flash: 'rgba(255,220,150,0.25)', sound: SOUND.PlayerDoorBash }); }
      else legendFx('spark', at, { scale: 0.8, tint: LEGEND_TINT.hulda });
    },
    won(/** @type {number} */ ms) { show.win(ms, { main: HULDA_SHOW.lets(), sub: HULDA_SHOW.letsSub(), sound: SOUND.ArenaFanfareLevelUp }); },
    lost(/** @type {number} */ ms) { show.lose(ms, { main: HULDA_SHOW.collapse(), sub: HULDA_SHOW.collapseSub() }); },
    /**
     * Every frame: dust where she eats, the trail as she moves, her glow, the names lit at the end, the bar and the song.
     * @param {{ mine: import('./huldaLaw.js').Mine, hulda: any, endAt: number }} st @param {number} ms the show's clock @param {number} s the fight's seconds
     */
    frame(st, ms, s) {
      const m = st.mine, h = m.hulda;
      if ((h.mode === 'dwelling' || h.mode === 'telling') && s - dustAt >= DUST_EVERY_S * (h.mode === 'telling' ? 0.4 : 1)) {
        dustAt = s;
        const side = (Math.sin(s * 7.3) * 0.5) * 4;
        legendFx('engine-cinders', bayPoint(h.bay, BAY_R - 0.8, CEIL_H - 1.2, side), { scale: 0.7, tint: LEGEND_TINT.dust });
      }
      if (h.mode === 'moving' && s - trailAt >= TRAIL_EVERY_S) {
        trailAt = s;
        const a0 = bayAngle(h.from), a1 = bayAngle(h.bay);
        let d = a1 - a0; if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2;
        const u = Math.min(1, h.t / Math.max(0.01, h.dur)), a = a0 + d * u;
        legendFx('engine-cinders', [HULDA_CENTRE[0] + Math.cos(a) * (BAY_R - 0.7), 1.2 + Math.sin(s * 5) * 0.6, HULDA_CENTRE[2] + Math.sin(a) * (BAY_R - 0.7)], { scale: 0.55, tint: LEGEND_TINT.dust });
      }
      if (h.mode === 'telling' && s - seamAt >= 0.35) { seamAt = s; const f = faceAt(h.bay); legendFx('spark', [f[0], 0.4 + Math.random() * 3, f[2]], { scale: 0.6, tint: m.stab[h.bay] >= STALL_AT ? LEGEND_TINT.hulda : LEGEND_TINT.red }); }
      if (st.hulda) {
        st.hulda.tint = h.mode === 'dying' ? [0.9, 0.88, 0.84] : [1.05, 0.9, 0.76];
        setBatchEliteGlow(st.hulda, h.mode === 'stalled' ? 0.55 + 0.25 * Math.sin(s * 9) : h.mode === 'dying' ? Math.max(0, 0.4 - h.t * 0.1) : 0.3, s);
      }
      if (m.won && !ended && h.t > 9) {
        ended = true;
        for (let i = 0; i < 6; i++) legendFx('rune', bayPoint(NAMES_BAY, BAY_R - 0.4, 0.8 + i * 0.6), { scale: 0.32, delay: 0.2 * i, tint: [0.78, 0.6, 1] });
      }
      const bar = huldaBarView(st);
      show.frame(ms, { frac: bar.frac, ticks: [0.51, 0.26], callout: bar.callout, fallen: bar.fallen, fallenText: HULDA_SHOW.lets(), song: huldaSong(m.wounds, m.won), barOff: m.lost });
    },
    close() { show.close(); clearLegendFx(); },
  };
}

