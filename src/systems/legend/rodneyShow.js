// @ts-check
// THE THRONE ROOM, the staging (Legend chapter 10): what the last fight looks and sounds like around its rules
// (rodneyLaw.js). The host (rodneyHost.js) makes one dressing when the level stands and tells it what happens; this
// keeps the Legend show (legendShow.js: title card, letterbox, boss bar, score), each room the staff rebuilds with its
// own chapter's song, the Wabbajack's loosings, the ward cracking, the staves meeting and the choice at the end.
import { createLegendShow } from './legendShow.js';
import { legendFx, clearLegendFx, LEGEND_TINT } from './legendFx.js';
import { setBatchEliteGlow } from '../../characters/eliteFoes.js';
import { t as tr } from '../../ui/textManager.js';
import { SOUND } from '../../audio/soundClips.js';
import { WARD, RODNEY_AT, THRONE, skyTurning, turnFrac } from './rodneyLaw.js';

export const RODNEY_SHOW = Object.freeze({
  name: () => tr('legend.rodney.show.name', 'Rodney'),
  epithet: () => tr('legend.rodney.show.epithet', 'The Sorcerer of Cromwark'),
  court: () => tr('legend.rodney.show.court', 'The Throne Room'),
  inn: () => tr('legend.rodney.show.inn', 'The Coaching Inn'),
  stage: () => tr('legend.rodney.show.stage', 'The Last Verse'),
  orrery: () => tr('legend.rodney.show.orrery', 'The Orrery'),
  mine: () => tr('legend.rodney.show.mine', 'The Deep Hall'),
  gate: () => tr('legend.rodney.show.gate', 'Hale\'s Post'),
  innRule: () => tr('legend.rodney.show.innRule', 'The tables fly · keep moving'),
  stageRule: () => tr('legend.rodney.show.stageRule', 'Step out of the rings on the floor'),
  orreryRule: () => tr('legend.rodney.show.orreryRule', 'Do not look up while it turns'),
  mineRule: () => tr('legend.rodney.show.mineRule', 'Get out from under the falling roof'),
  gateRule: () => tr('legend.rodney.show.gateRule', 'The garrison fires on his court'),
  courtRule: () => tr('legend.rodney.show.courtRule', 'Take the Wabbajack from Selantha'),
  rebuilds: () => tr('legend.rodney.show.rebuilds', 'The staff rebuilds the hall'),
  crack: () => tr('legend.rodney.show.crack', 'The Ward Cracks'),
  wardLeft: (/** @type {number} */ n, /** @type {number} */ of) => tr('legend.rodney.show.wardLeft', '{n} of {of} ward rings left', { n, of }),
  turnUp: () => tr('legend.rodney.show.turnUp', 'Do not look up'),
  bare: () => tr('legend.rodney.show.bare', 'Nyxaratah Unguarded'),
  bareSub: () => tr('legend.rodney.show.bareSub', 'Swing the Wabbajack at him once more'),
  hand: () => tr('legend.rodney.show.hand', 'Hand the staff on'),
  meet: () => tr('legend.rodney.show.meet', 'A Man Again'),
  meetSub: () => tr('legend.rodney.show.meetSub', 'Rodney of Cromwark'),
  fate: () => tr('legend.rodney.show.fate', 'What Becomes of Him'),
  fateSub: () => tr('legend.rodney.show.fateSub', 'The banner, the lantern, or the throne'),
  guild: () => tr('legend.rodney.show.guild', 'To the Guild'),
  city: () => tr('legend.rodney.show.city', 'To the City'),
  left: () => tr('legend.rodney.show.left', 'To the Castle'),
  done: () => tr('legend.rodney.show.done', 'The Legend of the Bay'),
});

const GOLD = '#ffd27a';
const VIOLET = '#c690ff';
const RED = '#ff6a4a';
const GREEN = '#9fe0a0';
/** Each room's song: the chapter's own (audio/legendScore.js). */
export const ROOM_SONGS = Object.freeze({ court: 'rodneyCourt', inn: 'james2', stage: 'odile', orrery: 'orrery2', mine: 'hulda2', gate: 'edrinNight1' });
const ROOM_TINT = Object.freeze({ court: LEGEND_TINT.blight, inn: LEGEND_TINT.james, stage: LEGEND_TINT.odile, orrery: LEGEND_TINT.corvin, mine: LEGEND_TINT.hulda, gate: LEGEND_TINT.frost });

const ROOM_TITLE = Object.freeze({ court: RODNEY_SHOW.court, inn: RODNEY_SHOW.inn, stage: RODNEY_SHOW.stage, orrery: RODNEY_SHOW.orrery, mine: RODNEY_SHOW.mine, gate: RODNEY_SHOW.gate });
const ROOM_RULE = Object.freeze({ court: RODNEY_SHOW.courtRule, inn: RODNEY_SHOW.innRule, stage: RODNEY_SHOW.stageRule, orrery: RODNEY_SHOW.orreryRule, mine: RODNEY_SHOW.mineRule, gate: RODNEY_SHOW.gateRule });
/** A room's name and what to do in it. */
export const roomTitle = (/** @type {string} */ room) => (/** @type {Record<string, () => string>} */ (ROOM_TITLE))[room]?.() ?? RODNEY_SHOW.court();
export const roomRule = (/** @type {string} */ room) => (/** @type {Record<string, () => string>} */ (ROOM_RULE))[room]?.() ?? RODNEY_SHOW.courtRule();

/** The bar: the hoops of the ward still standing, with the room's rule (or the staff's turning) in the callout. @param {{ v: import('./rodneyLaw.js').Throne }} st */
export function rodneyBarView(st) {
  const f = st.v;
  if (f.phase === 'meet' || f.phase === 'fate' || f.phase === 'end' || f.phase === 'done') return { frac: 0, callout: { text: f.phase === 'fate' ? RODNEY_SHOW.fateSub() : RODNEY_SHOW.meetSub(), t: 1, color: GOLD }, fallen: true };
  if (f.phase === 'bare') return { frac: 0.04, callout: { text: RODNEY_SHOW.bareSub(), t: 1, color: GOLD }, fallen: false };
  const frac = f.ward / WARD;
  if (f.holder === 'me' && turnFrac(f) > 0.6) return { frac, callout: { text: RODNEY_SHOW.hand(), t: turnFrac(f), color: RED }, fallen: false };
  if (skyTurning(f)) return { frac, callout: { text: RODNEY_SHOW.turnUp(), t: 1, color: RED }, fallen: false };
  return { frac, callout: { text: roomRule(f.room), t: 1 - frac, color: VIOLET }, fallen: false };
}

/** The song: the throne room's own, each room's chapter song, the bare staff, the end (audio/legendScore.js). */
export function rodneySong(/** @type {import('./rodneyLaw.js').Throne} */ f) {
  if (f.phase === 'meet' || f.phase === 'fate' || f.phase === 'end' || f.phase === 'done') return 'rodneyEnd';
  if (f.phase === 'bare') return 'rodneyBare';
  return ROOM_SONGS[f.room] ?? 'rodneyCourt';
}

/**
 * @param {{ hidden?: () => boolean, shake?: (k: number) => void, sound?: (id: number, vol?: number) => void, makeShow?: (o: any) => any }} [o]
 */
export function createRodneyDressing({ hidden = () => false, shake = () => {}, sound, makeShow = (o) => createLegendShow(o) } = {}) {
  const show = makeShow({ chapter: 10, name: RODNEY_SHOW.name(), epithet: RODNEY_SHOW.epithet(), theme: 'necro', ring: VIOLET, shake, hidden, ...(sound ? { sound } : {}) });
  let sparkAt = 0;
  const him = () => [RODNEY_AT[0], RODNEY_AT[1] + 1.2, RODNEY_AT[2]];
  return {
    show,
    open(/** @type {number} */ ms) { show.open(ms); },
    rebuild(/** @type {number} */ ms, /** @type {string} */ room) {
      const tint = /** @type {Record<string, readonly number[]>} */ (ROOM_TINT)[room] ?? LEGEND_TINT.blight;
      legendFx('portal', him(), { scale: 2.6, tint });
      show.moment(ms, { kicker: RODNEY_SHOW.rebuilds(), main: roomTitle(room), sub: roomRule(room), color: VIOLET, flash: 'rgba(120,60,200,0.35)', shake: 0.8, sound: SOUND.SpellImpactMagic });
    },
    took(/** @type {readonly number[]} */ at) { legendFx('crit', [at[0], 1.2, at[2]], { scale: 0.8, tint: LEGEND_TINT.red }); show.cue({ sound: SOUND.CastSpell2 }); },
    gave(/** @type {readonly number[]} */ at) { legendFx('spark', [at[0], 1.2, at[2]], { scale: 0.7, tint: LEGEND_TINT.white }); show.cue({ sound: SOUND.EquipLeather }); },
    turning() { show.cue({ sound: SOUND.SpookyMid, flash: 'rgba(160,40,60,0.2)' }); },
    turned() { show.cue({ sound: SOUND.BretonFemalePain3, flash: 'rgba(200,40,80,0.45)', shake: 1 }); },
    warn(/** @type {string} */ kind) { if (kind === 'bolt') show.cue({ sound: SOUND.CastSpell4 }); },
    land(/** @type {string} */ kind, /** @type {readonly number[]} */ at, /** @type {boolean} */ hit) {
      const tint = kind === 'bolt' ? LEGEND_TINT.blight : kind === 'fling' ? LEGEND_TINT.dust : kind === 'verse' ? LEGEND_TINT.odile : kind === 'star' ? LEGEND_TINT.corvin : LEGEND_TINT.dust;
      const fx = kind === 'cave' || kind === 'fling' ? 'engine-slam' : kind === 'bolt' ? 'spark' : 'crit';
      legendFx(fx, [at[0], 0.2, at[2]], { scale: kind === 'cave' ? 1.6 : 1, tint });
      if (hit) show.cue({ sound: SOUND.Hit4, flash: 'rgba(160,30,40,0.35)', shake: 0.6 });
      else if (kind === 'cave' || kind === 'fling') show.cue({ sound: SOUND.Hit2, shake: 0.3 });
    },
    skyWarn() { show.cue({ sound: SOUND.SpookyMid, flash: 'rgba(255,170,60,0.15)' }); },
    skyTurns(/** @type {number} */ ms) { show.moment(ms, { kicker: '', main: RODNEY_SHOW.turnUp(), sub: '', color: RED, flash: 'rgba(255,150,40,0.2)', shake: 0.4, sound: SOUND.AmbientWindMoanDeep }); },
    lookedUp() { show.cue({ sound: SOUND.SpellImpactFire, flash: 'rgba(255,200,120,0.5)', shake: 0.5 }); },
    courtier(/** @type {readonly number[]} */ at) { legendFx('portal', [at[0], 1.1, at[2]], { scale: 1.1, tint: LEGEND_TINT.blight }); },
    courtierHit(/** @type {readonly number[]} */ at) { legendFx('spark', [at[0], 1.1, at[2]], { scale: 0.8, tint: LEGEND_TINT.white }); show.cue({ sound: SOUND.Hit3 }); },
    courtierDown(/** @type {readonly number[]} */ at) { legendFx('engine-cinders', [at[0], 1, at[2]], { scale: 1, tint: LEGEND_TINT.blight }); show.cue({ sound: SOUND.Hit1 }); },
    shot(/** @type {readonly number[]} */ at) { legendFx('spark', [at[0], 1.3, at[2]], { scale: 0.7, tint: LEGEND_TINT.frost }); show.cue({ sound: SOUND.Parry6 }); },
    bite() { show.cue({ flash: 'rgba(160,30,40,0.35)', shake: 0.5 }); },
    warded() { legendFx('rune', [RODNEY_AT[0], 0.5, RODNEY_AT[2]], { scale: 1.6, tint: LEGEND_TINT.blight }); show.cue({ sound: SOUND.SpellImpactMagic }); },
    loose(/** @type {number} */ ms, /** @type {string} */ what) {
      legendFx('charge', him(), { scale: 1.4, tint: LEGEND_TINT.red });
      if (what === 'rats' || what === 'laugh' || what === 'mend') show.cue({ sound: SOUND.CastSpell5, flash: 'rgba(255,90,60,0.2)' });
      else show.cue({ sound: SOUND.CastSpell1, flash: 'rgba(255,120,80,0.25)', shake: 0.5 });
      void ms;
    },
    crack(/** @type {number} */ ms, /** @type {number} */ left, /** @type {readonly number[]} */ at) {
      legendFx('crit', at, { scale: 1.6, tint: LEGEND_TINT.white });
      legendFx('engine-cinders', at, { scale: 1.2, tint: LEGEND_TINT.blight });
      show.moment(ms, { kicker: '', main: RODNEY_SHOW.crack(), sub: RODNEY_SHOW.wardLeft(left, WARD), color: GOLD, flash: 'rgba(255,230,255,0.4)', shake: 1, sound: SOUND.SpellImpactMagic });
    },
    mend(/** @type {readonly number[]} */ at) { legendFx('rune', at, { scale: 1.4, tint: LEGEND_TINT.blight }); show.cue({ sound: SOUND.CastSpell3 }); },
    rat(/** @type {readonly number[]} */ at) { legendFx('engine-cinders', [at[0], 0.4, at[2]], { scale: 0.7, tint: LEGEND_TINT.dust }); },
    bare(/** @type {number} */ ms) {
      legendFx('portal', him(), { scale: 3, tint: LEGEND_TINT.blight });
      show.moment(ms, { kicker: '', main: RODNEY_SHOW.bare(), sub: RODNEY_SHOW.bareSub(), color: GOLD, flash: 'rgba(200,120,255,0.45)', shake: 1.4, sound: SOUND.ArenaFanfareLevelUp });
    },
    meet(/** @type {number} */ ms) {
      legendFx('crit', him(), { scale: 2.6, tint: LEGEND_TINT.white });
      legendFx('engine-slam', [RODNEY_AT[0], 0.3, RODNEY_AT[2]], { scale: 2.2, tint: LEGEND_TINT.blight });
      show.win(ms, { main: RODNEY_SHOW.meet(), sub: RODNEY_SHOW.meetSub(), sound: SOUND.ArenaFanfareLevelUp });
    },
    above() { show.cue({ sound: SOUND.AmbientWindMoanDeep, flash: 'rgba(0,0,0,0.7)' }); },
    fate(/** @type {number} */ ms) { show.moment(ms, { kicker: '', main: RODNEY_SHOW.fate(), sub: RODNEY_SHOW.fateSub(), color: GOLD, flash: 'rgba(255,240,200,0.2)', sound: SOUND.SpookyMid }); },
    chosen(/** @type {number} */ ms, /** @type {string} */ fate, /** @type {readonly number[]} */ at) {
      legendFx('crit', [at[0], 1.6, at[2]], { scale: 1.4, tint: fate === 'guild' ? LEGEND_TINT.white : fate === 'city' ? LEGEND_TINT.fire : LEGEND_TINT.blight });
      const main = fate === 'guild' ? RODNEY_SHOW.guild() : fate === 'city' ? RODNEY_SHOW.city() : RODNEY_SHOW.left();
      show.moment(ms, { kicker: RODNEY_SHOW.done(), main, sub: RODNEY_SHOW.meetSub(), color: fate === 'guild' ? GREEN : GOLD, flash: 'rgba(255,240,200,0.3)', shake: fate === 'left' ? 1 : 0.3, sound: SOUND.ArenaFanfareLevelUp });
    },
    /**
     * Every frame: Rodney's glow, his court's glow, sparks along the ward, the bar and the song.
     * @param {{ v: import('./rodneyLaw.js').Throne, glowing: any[], lurking: any[], hoops: ReadonlyArray<{ r: number, y: number }> }} st @param {number} ms @param {number} s
     */
    frame(st, ms, s) {
      const f = st.v;
      for (const b of st.glowing) if (b) setBatchEliteGlow(b, f.phase === 'court' ? 0.45 : f.phase === 'bare' ? 0.8 + 0.2 * Math.sin(s * 4) : 0, s);
      for (const b of st.lurking) if (b) setBatchEliteGlow(b, 0.5, s);
      if ((f.phase === 'court' || f.phase === 'bare') && s - sparkAt > 0.25) {
        sparkAt = s;
        const k = Math.floor(s * 4) % Math.max(1, f.ward), h = st.hoops[k];
        if (h && f.ward > 0) { const a = s * 2.3; legendFx('spark', [THRONE[0] + Math.cos(a) * h.r, h.y, THRONE[2] + Math.sin(a) * h.r], { scale: 0.45, tint: LEGEND_TINT.blight }); }
      }
      const bar = rodneyBarView(st);
      show.frame(ms, { frac: bar.frac, ticks: [0.5, 1 / 6], callout: bar.callout, fallen: bar.fallen, fallenText: RODNEY_SHOW.meet(), song: rodneySong(f) });
    },
    close() { show.close(); clearLegendFx(); },
  };
}
