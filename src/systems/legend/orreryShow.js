// @ts-check
// CORVIN'S ORRERY, the staging (Legend chapter 3): what the fight looks and sounds like around its rules
// (orreryLaw.js). The host (orreryHost.js) makes one dressing when the level stands and tells it what happens; this
// keeps the Legend show (legendShow.js: title card, letterbox, boss bar, score), the joins' glow (a brass charge on
// every join still whole, and a rune over the twin of a join just struck, with the bar counting its window down), the
// set piece of a ring breaking (a slam where it falls, flying shards, a flash and the music stepping up a ring), the
// shards' warnings and landings, the cold flash of a mark, and Corvin's ending, a trail of light as he looks up and goes.
import { createLegendShow } from './legendShow.js';
import { legendFx, clearLegendFx, LEGEND_TINT } from './legendFx.js';
import { setBatchEliteGlow } from '../../characters/eliteFoes.js';
import { t as tr } from '../../ui/textManager.js';
import { SOUND } from '../../audio/soundClips.js';
import { ORRERY_RINGS, ORRERY_CENTRE, HUB_H, JOIN_WINDOW_S, LOOK_UP_AT_S, ringFrame, ringJoins } from './orreryLaw.js';

export const ORRERY_SHOW = Object.freeze({
  name: () => tr('legend.orrery.show.name', 'Corvin'),
  epithet: () => tr('legend.orrery.show.epithet', 'The Orrery Wright'),
  strike: () => tr('legend.orrery.show.strike', 'Strike both joins · eyes on the floor'),
  twin: () => tr('legend.orrery.show.twin', 'One join struck · strike its twin'),
  watched: () => tr('legend.orrery.show.watched', 'Something is watching · look down'),
  settle: () => tr('legend.orrery.show.settle', 'The attention settles'),
  falls: () => tr('legend.orrery.show.falls', 'A Ring Falls'),
  ringOf: (/** @type {number} */ n, /** @type {number} */ of) => tr('legend.orrery.show.ringOf', 'Ring {n} of {of}', { n, of }),
  twoLeft: () => tr('legend.orrery.show.twoLeft', 'Two rings still turn'),
  oneLeft: () => tr('legend.orrery.show.oneLeft', 'One ring still turns, faster'),
  stops: () => tr('legend.orrery.show.stops', 'The Orrery Stops'),
  stopsSub: () => tr('legend.orrery.show.stopsSub', 'Corvin remembers his name'),
  marked: () => tr('legend.orrery.show.marked', 'Marked'),
  gone: () => tr('legend.orrery.show.gone', 'He Looks Up'),
  goneSub: () => tr('legend.orrery.show.goneSub', 'Corvin Ashgale, the Orrery Wright, is gone'),
});

const BRASS = '#ffb45a';
const JOIN_PULSE_S = 1.15;
const NEAR_SHARD_M = 6;

/**
 * The bar: the rings still turning, a tick at each ring's fall, and the callout of the moment.
 * @param {{ phase: string, broken: boolean[], watch: number, struckAt: number[][] }} st @param {number} s seconds
 */
export function orreryBarView(st, s) {
  const n = ORRERY_RINGS.length, left = st.broken.filter((b) => !b).length;
  if (st.phase !== 'turning') return { frac: 0, callout: { text: ORRERY_SHOW.settle(), t: 1, color: '#c9b8ff' }, fallen: st.phase === 'done' };
  // A join struck and its twin still whole: the window counting down.
  let open = 0;
  st.struckAt.forEach((pair, k) => {
    if (st.broken[k]) return;
    for (const at of pair) if (Number.isFinite(at)) open = Math.max(open, 1 - (s - at) / JOIN_WINDOW_S);
  });
  const callout = st.watch > 0.05 ? { text: ORRERY_SHOW.watched(), t: st.watch, color: '#c9b8ff' }
    : open > 0 ? { text: ORRERY_SHOW.twin(), t: open, color: BRASS } : { text: ORRERY_SHOW.strike(), t: 0, color: BRASS };
  return { frac: left / n, callout, fallen: false };
}

/** The song by rings still turning (audio/legendScore.js). */
export const orrerySong = (/** @type {number} */ left, /** @type {boolean} */ over) => (over ? 'orreryEnd' : left >= 3 ? 'orrery3' : left === 2 ? 'orrery2' : 'orrery1');

/**
 * @param {{ hidden?: () => boolean, shake?: (k: number) => void, sound?: (id: number, vol?: number) => void, makeShow?: (o: any) => any }} [o]
 */
export function createOrreryDressing({ hidden = () => false, shake = () => {}, sound, makeShow = (o) => createLegendShow(o) } = {}) {
  const show = makeShow({ chapter: 3, name: ORRERY_SHOW.name(), epithet: ORRERY_SHOW.epithet(), theme: 'star', ring: BRASS, shake, hidden, ...(sound ? { sound } : {}) });
  let pulseAt = 0, wasWatched = false, beamed = false;
  const corvinAt = () => [ORRERY_CENTRE[0], HUB_H, ORRERY_CENTRE[2] + 1.2];
  return {
    show,
    open(/** @type {number} */ ms) { show.open(ms); },
    /** A ring cracked: the set piece. `left` rings still turn after it. */
    ringFalls(/** @type {number} */ ms, /** @type {number} */ k, /** @type {number} */ a, /** @type {number} */ left) {
      const f = ringFrame(k, a), n = ORRERY_RINGS.length;
      legendFx('engine-slam', f.low, { scale: 1.6, tint: LEGEND_TINT.corvin });
      for (let i = 0; i < 5; i++) {
        const u = (i - 2) * 1.1;
        legendFx('engine-shard', [f.low[0] + f.tangent[0] * u, 0.4 + (i % 2) * 0.9, f.low[2] + f.tangent[2] * u], { scale: 1.1, delay: 0.08 * i, tint: LEGEND_TINT.corvin });
      }
      legendFx('engine-cinders', f.low, { scale: 1.4, delay: 0.25, tint: LEGEND_TINT.corvin });
      if (left > 0) show.moment(ms, { kicker: ORRERY_SHOW.ringOf(n - left, n), main: ORRERY_SHOW.falls(), sub: left === 2 ? ORRERY_SHOW.twoLeft() : ORRERY_SHOW.oneLeft(), color: BRASS, flash: 'rgba(255,190,110,0.5)', shake: 2.2, sound: SOUND.CastSpell3 });
      else show.win(ms, { main: ORRERY_SHOW.stops(), sub: ORRERY_SHOW.stopsSub(), sound: SOUND.ArenaFanfareLevelUp });
    },
    /** A join rang under a blow; `twin` is the other join's place when it is still to strike. */
    joinStruck(/** @type {number[]} */ at, /** @type {number[] | null} */ twin) {
      legendFx('spark', at, { scale: 1.2, tint: LEGEND_TINT.corvin });
      if (twin) legendFx('rune', twin, { scale: 0.35, tint: LEGEND_TINT.white });
    },
    /** A shard's warning began at `spot`. */
    shardTell(/** @type {number[]} */ spot) { legendFx('engine-warning', [spot[0], 0.05, spot[2]], { scale: 0.9, tint: LEGEND_TINT.red }); },
    /** A shard landed at `spot`; `me` the player's feet. */
    shardLands(/** @type {number[]} */ spot, /** @type {number[] | null} */ me) {
      legendFx('engine-slam', spot, { scale: 0.9, tint: LEGEND_TINT.corvin });
      legendFx('engine-cinders', spot, { scale: 0.8, delay: 0.1, tint: LEGEND_TINT.corvin });
      if (me && Math.hypot(me[0] - spot[0], me[2] - spot[2]) < NEAR_SHARD_M) show.cue({ shake: 1.1 });
    },
    /** A mark taken from the attention above. */
    marked() { show.cue({ flash: 'rgba(120,90,210,0.4)', shake: 0.8, sound: SOUND.SpookyMid, vol: 0.8 }); },
    /**
     * Every frame: the joins' glow, Corvin's look, the watched cue, the ending's beam, the bar and the song.
     * @param {{ phase: string, broken: boolean[], frozen: number[], watch: number, struckAt: number[][], endAt: number, corvin: any }} st
     * @param {number} ms the show's clock @param {number} s the fight's seconds @param {number} wall wall-clock seconds
     * @param {(k: number, wall: number) => number} angleOf
     */
    frame(st, ms, s, wall, angleOf) {
      const left = st.broken.filter((b) => !b).length;
      if (st.phase === 'turning' && s - pulseAt >= JOIN_PULSE_S) {
        pulseAt = s;
        ORRERY_RINGS.forEach((_, k) => { if (!st.broken[k]) for (const j of ringJoins(k, angleOf(k, wall))) legendFx('charge', j, { scale: 0.42, tint: LEGEND_TINT.corvin }); });
      }
      const watched = st.phase === 'turning' && st.watch > 0.05;
      if (watched && !wasWatched) show.cue({ sound: SOUND.AmbientWindMoanDeep, vol: 0.7 });
      wasWatched = watched;
      if (st.corvin) {
        st.corvin.tint = st.phase === 'turning' ? [1, 0.9, 0.74] : [0.86, 0.86, 1];
        setBatchEliteGlow(st.corvin, st.phase === 'done' ? 0 : 0.45 + 0.25 * Math.sin(s * 2.2), s);
      }
      if (st.phase !== 'turning' && !beamed && s - st.endAt >= LOOK_UP_AT_S) {
        beamed = true;
        const c = corvinAt();
        for (let i = 0; i < 8; i++) legendFx('star', [c[0], c[1] + 1 + i * 1.2, c[2]], { scale: 0.3 + i * 0.03, delay: 0.12 * i, tint: LEGEND_TINT.white });
        legendFx('portal', [ORRERY_CENTRE[0], HUB_H + 9, ORRERY_CENTRE[2] + 1.2], { scale: 0.9, delay: 0.3, tint: [0.78, 0.72, 1] });
        show.moment(ms, { kicker: '', main: ORRERY_SHOW.gone(), sub: ORRERY_SHOW.goneSub(), color: '#c9b8ff', flash: 'rgba(230,226,255,0.55)', sound: SOUND.SpellImpactMagic, ms: 4200 });
      }
      const bar = orreryBarView(st, s);
      show.frame(ms, { frac: bar.frac, ticks: [2 / 3, 1 / 3], callout: bar.callout, fallen: bar.fallen, fallenText: ORRERY_SHOW.stops(), song: orrerySong(left, st.phase !== 'turning') });
    },
    close() { show.close(); clearLegendFx(); },
  };
}
