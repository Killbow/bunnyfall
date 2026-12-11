// @ts-check
// INSIDE THE VEIL, the staging (Legend chapter 8): what the fight looks and sounds like around its rules (ysmayLaw.js).
// The host (ysmayHost.js) makes one dressing when the level stands and tells it what happens; this keeps the Legend
// show (legendShow.js: title card, letterbox, boss bar, score), the barrier's patterns as they begin, threads cut and
// mended, the verdict's gold and violet, the flood and the stones, and her remembering.
import { createLegendShow } from './legendShow.js';
import { legendFx, clearLegendFx, LEGEND_TINT } from './legendFx.js';
import { setBatchEliteGlow } from '../../characters/eliteFoes.js';
import { t as tr } from '../../ui/textManager.js';
import { SOUND } from '../../audio/soundClips.js';
import { THREADS, ANCHORS, YSMAY_CENTRE, cutCount, exposed, tier } from './ysmayLaw.js';

export const YSMAY_SHOW = Object.freeze({
  name: () => tr('legend.ysmay.show.name', 'Ysmay Arden'),
  epithet: () => tr('legend.ysmay.show.epithet', 'The Veilwarden'),
  cutCall: (/** @type {number} */ n, /** @type {number} */ of) => tr('legend.ysmay.show.cutCall', 'Cut the bright thread · {n} of {of}', { n, of }),
  spiral: () => tr('legend.ysmay.show.spiral', 'The barrier turns'),
  walls: () => tr('legend.ysmay.show.walls', 'Find the gap'),
  lanes: () => tr('legend.ysmay.show.lanes', 'Off the lanes'),
  verdict: () => tr('legend.ysmay.show.verdict', 'Stand in the gold'),
  flood: () => tr('legend.ysmay.show.flood', 'Behind the stones'),
  cut: () => tr('legend.ysmay.show.cut', 'A Thread Parts'),
  cutSub: (/** @type {number} */ n, /** @type {number} */ of) => tr('legend.ysmay.show.cutSub', '{n} of {of}. The barrier fights harder.', { n, of }),
  remember: () => tr('legend.ysmay.show.remember', 'She Remembers'),
  rememberSub: () => tr('legend.ysmay.show.rememberSub', 'Ysmay Arden, court mage of Cromwark'),
  door: () => tr('legend.ysmay.show.door', 'A door, not a wall'),
});

const VIOLET = '#c79bff';
const GOLD = '#ffcf7a';
const RED = '#ff6a4a';

/** The bar: the threads still binding her, with the pattern's warning as the callout. @param {{ v: import('./ysmayLaw.js').Veil }} st */
export function ysmayBarView(st) {
  const f = st.v;
  if (f.phase !== 'weave') return { frac: 0, callout: { text: YSMAY_SHOW.door(), t: 1, color: GOLD }, fallen: true };
  const p = f.pattern.name, frac = 1 - cutCount(f) / THREADS;
  const warn = p === 'verdict' ? YSMAY_SHOW.verdict() : p === 'flood' ? YSMAY_SHOW.flood() : p === 'lanes' ? YSMAY_SHOW.lanes() : p === 'walls' ? YSMAY_SHOW.walls() : p === 'spiral' ? YSMAY_SHOW.spiral() : null;
  return { frac, callout: { text: warn ?? YSMAY_SHOW.cutCall(cutCount(f), THREADS), t: frac, color: p === 'verdict' ? GOLD : p === 'flood' ? RED : VIOLET }, fallen: false };
}

/** The song by how hard the barrier fights, and her remembering (audio/legendScore.js). */
export function ysmaySong(/** @type {import('./ysmayLaw.js').Veil} */ f) {
  if (f.phase !== 'weave') return 'ysmayRemember';
  return ['ysmayWeave1', 'ysmayWeave2', 'ysmayWeave3', 'ysmayWeave3'][tier(f)];
}

/**
 * @param {{ hidden?: () => boolean, shake?: (k: number) => void, sound?: (id: number, vol?: number) => void, makeShow?: (o: any) => any }} [o]
 */
export function createYsmayDressing({ hidden = () => false, shake = () => {}, sound, makeShow = (o) => createLegendShow(o) } = {}) {
  const show = makeShow({ chapter: 8, name: YSMAY_SHOW.name(), epithet: YSMAY_SHOW.epithet(), theme: 'necro', ring: VIOLET, shake, hidden, ...(sound ? { sound } : {}) });
  let runAt = -1, brightAt = 0;
  return {
    show,
    open(/** @type {number} */ ms) { show.open(ms); },
    pattern(/** @type {string} */ name) {
      const c = YSMAY_CENTRE;
      legendFx(name === 'flood' ? 'charge' : 'portal', [c[0], 1.6, c[2]], { scale: name === 'flood' ? 1.2 : 0.8, tint: LEGEND_TINT.blight });
      if (name !== 'rest') show.cue({ sound: name === 'spiral' ? SOUND.CastSpell2 : name === 'walls' ? SOUND.CastSpell4 : SOUND.CastSpell5 });
    },
    orbHit() { show.cue({ flash: 'rgba(190,120,255,0.3)', shake: 0.4 }); },
    lane(/** @type {readonly number[]} */ at, /** @type {boolean} */ landed) {
      legendFx('engine-slam', [at[0], 0.1, at[2]], { scale: 0.9, tint: LEGEND_TINT.blight });
      if (landed) show.cue({ flash: 'rgba(190,100,255,0.4)', shake: 0.8, sound: SOUND.SpellImpactMagic });
    },
    verdict(/** @type {Array<{ at: number[], gold: boolean }>} */ marks) {
      for (const m of marks) legendFx('rune', [m.at[0], 0.1, m.at[2]], { scale: 1.1, tint: m.gold ? LEGEND_TINT.odile : LEGEND_TINT.blight });
    },
    judged(/** @type {boolean} */ landed, /** @type {string} */ why) {
      show.cue(landed ? { flash: why === 'violet' ? 'rgba(200,60,255,0.5)' : 'rgba(170,90,255,0.45)', shake: 1, sound: SOUND.SpellImpactMagic } : { flash: 'rgba(255,220,140,0.25)', sound: SOUND.ArenaFanfareLevelUp });
    },
    raise(/** @type {readonly number[][]} */ covers) { for (const c of covers) legendFx('engine-cinders', [c[0], 0.4, c[2]], { scale: 0.9, tint: LEGEND_TINT.dust }); show.cue({ shake: 0.6, sound: SOUND.PlayerDoorBash }); },
    flooded(/** @type {boolean} */ landed) {
      legendFx('portal', [YSMAY_CENTRE[0], 1.2, YSMAY_CENTRE[2]], { scale: 2, tint: LEGEND_TINT.blight });
      show.cue({ flash: landed ? 'rgba(200,80,255,0.55)' : 'rgba(160,110,255,0.25)', shake: landed ? 1.4 : 0.6, sound: SOUND.CastSpell3 });
    },
    anchorHit(/** @type {readonly number[]} */ at) { legendFx('spark', [at[0], at[1] + 0.3, at[2]], { scale: 0.9, tint: LEGEND_TINT.odile }); show.cue({ sound: SOUND.Hit3 }); },
    warded(/** @type {readonly number[]} */ at) { legendFx('spark', [at[0], at[1] + 0.3, at[2]], { scale: 0.5, tint: LEGEND_TINT.blight }); show.cue({ sound: SOUND.Parry6 }); },
    cut(/** @type {number} */ ms, /** @type {readonly number[]} */ at, /** @type {number} */ n) {
      legendFx('crit', [at[0], at[1] + 0.5, at[2]], { scale: 1.2, tint: LEGEND_TINT.odile });
      if (n < THREADS) show.moment(ms, { kicker: '', main: YSMAY_SHOW.cut(), sub: YSMAY_SHOW.cutSub(n, THREADS), color: GOLD, flash: 'rgba(255,230,180,0.35)', shake: 0.9, sound: SOUND.SpellImpactFire });
    },
    mender(/** @type {readonly number[]} */ at) { legendFx('portal', [at[0], 1, at[2]], { scale: 0.8, tint: LEGEND_TINT.blight }); },
    mending(/** @type {readonly number[]} */ at) { legendFx('charge', [at[0], 1.2, at[2]], { scale: 0.7, tint: LEGEND_TINT.blight }); },
    mended(/** @type {readonly number[]} */ at) { legendFx('rune', [at[0], 0.2, at[2]], { scale: 0.8, tint: LEGEND_TINT.blight }); show.cue({ flash: 'rgba(150,60,220,0.3)', sound: SOUND.SpookyMid }); },
    menderHit(/** @type {readonly number[]} */ at) { legendFx('spark', [at[0], 0.9, at[2]], { scale: 0.8, tint: LEGEND_TINT.white }); },
    menderDown(/** @type {readonly number[]} */ at) { legendFx('engine-cinders', [at[0], 0.7, at[2]], { scale: 1, tint: LEGEND_TINT.blight }); },
    remember(/** @type {number} */ ms) {
      const c = YSMAY_CENTRE;
      legendFx('portal', [c[0], 1.5, c[2]], { scale: 2, tint: LEGEND_TINT.white });
      show.win(ms, { main: YSMAY_SHOW.remember(), sub: YSMAY_SHOW.rememberSub(), sound: SOUND.ArenaFanfareLevelUp });
    },
    /**
     * Every frame: Ysmay's glow, the bright anchor's sparks, the menders' glow, the bar and the song.
     * @param {{ v: import('./ysmayLaw.js').Veil, glowing: any[], lurking: any[] }} st @param {number} ms @param {number} s
     */
    frame(st, ms, s) {
      const f = st.v;
      for (const b of st.glowing) if (b) setBatchEliteGlow(b, f.phase === 'weave' ? 0.5 + 0.15 * Math.sin(s * 2) : 0.8, s);
      for (const b of st.lurking) if (b) setBatchEliteGlow(b, 0.55, s);
      const k = exposed(f);
      if (f.phase === 'weave' && k >= 0 && s - brightAt > 0.9) { brightAt = s; const a = ANCHORS[k]; legendFx('spark', [a[0], a[1] + 0.5, a[2]], { scale: 0.6, tint: LEGEND_TINT.odile }); }
      // Light running along the bright thread, from her ring to its anchor, so it reads as burning through the haze.
      if (f.phase === 'weave' && k >= 0 && s - runAt > 0.14) {
        runAt = s;
        const a = ANCHORS[k], c = YSMAY_CENTRE;
        for (const u of [(s * 0.9) % 1, (s * 0.9 + 0.5) % 1]) legendFx('spark', [c[0] + (a[0] - c[0]) * u, 2.1 + (a[1] - 2.1) * u, c[2] + (a[2] - c[2]) * u], { scale: 0.5, tint: LEGEND_TINT.odile });
      }
      const bar = ysmayBarView(st);
      show.frame(ms, { frac: bar.frac, ticks: [2 / 3, 1 / 3], callout: bar.callout, fallen: bar.fallen, fallenText: YSMAY_SHOW.door(), song: ysmaySong(f) });
    },
    close() { show.close(); clearLegendFx(); },
  };
}
