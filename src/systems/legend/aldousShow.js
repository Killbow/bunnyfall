// @ts-check
// SIFRIT'S GREY HALL, the staging (Legend chapter 5): what the fight looks and sounds like around its rules
// (aldousLaw.js). The host (aldousHost.js) makes one dressing when the level stands and tells it what happens; this
// keeps the Legend show (legendShow.js: title card, letterbox, boss bar, score), the staff's announcement of each form
// (a card, a violet burst and the music box), the staff's jokes on the party, the set pieces of each form (a giant
// going down on the chain, his stomp, rats caught in the sigil, the copy's late swing, mummies at the gates and falling)
// and the end, the staff dropping and Aldous running for the rift.
import { createLegendShow } from './legendShow.js';
import { legendFx, clearLegendFx, LEGEND_TINT } from './legendFx.js';
import { setBatchEliteGlow } from '../../characters/eliteFoes.js';
import { t as tr } from '../../ui/textManager.js';
import { SOUND } from '../../audio/soundClips.js';
import { ALDOUS_CENTRE, PEN_AT, FORMS, RAT_NEED, TRIPS, COPY_HITS, MAN_S, gateAt, formNow, formProgress, ratsCaught } from './aldousLaw.js';

export const ALDOUS_SHOW = Object.freeze({
  name: () => tr('legend.aldous.show.name', 'Aldous Vane'),
  epithet: () => tr('legend.aldous.show.epithet', "The Wabbajack's Last Hand"),
  formOf: (/** @type {number} */ n, /** @type {number} */ of) => tr('legend.aldous.show.formOf', 'The staff laughs · {n} of {of}', { n, of }),
  rats: () => tr('legend.aldous.show.rats', 'A Swarm of Rats'),
  ratsSub: () => tr('legend.aldous.show.ratsSub', 'Herd them into the sigil'),
  giant: () => tr('legend.aldous.show.giant', 'A Giant'),
  giantSub: () => tr('legend.aldous.show.giantSub', 'Trip him on the chains'),
  copy: () => tr('legend.aldous.show.copy', 'Yourself'),
  copySub: () => tr('legend.aldous.show.copySub', 'It does what you do, a beat late'),
  man: () => tr('legend.aldous.show.man', 'A Frightened Man'),
  manSub: () => tr('legend.aldous.show.manSub', 'Keep the mummies off him'),
  ratsCall: (/** @type {number} */ n, /** @type {number} */ of) => tr('legend.aldous.show.ratsCall', 'Herd the rats into the sigil · {n} of {of}', { n, of }),
  giantCall: () => tr('legend.aldous.show.giantCall', 'Lure him over a chain · strike its anchor'),
  downCall: () => tr('legend.aldous.show.downCall', 'He is down · strike!'),
  copyCall: () => tr('legend.aldous.show.copyCall', 'Strike your copy, then step back'),
  manCall: (/** @type {number} */ s) => tr('legend.aldous.show.manCall', 'Keep the mummies off him · {s} s', { s }),
  turning: () => tr('legend.aldous.show.turning', 'The staff is deciding'),
  again: () => tr('legend.aldous.show.again', 'Again'),
  againSub: () => tr('legend.aldous.show.againSub', 'He broke. The staff starts him over.'),
  lets: () => tr('legend.aldous.show.lets', 'The Staff Lets Go'),
  letsSub: () => tr('legend.aldous.show.letsSub', 'Aldous Vane, the Wabbajack\'s Last Hand, is only a man'),
  settle: () => tr('legend.aldous.show.settle', 'The Wabbajack lies still'),
});

const VIOLET = '#c890ff';
const RED = '#ff6a4a';
const PRANK_SOUNDS = Object.freeze([SOUND.AnimalPig, SOUND.AnimalCow, SOUND.AnimalCat, SOUND.AnimalDog, SOUND.AnimalHorse, SOUND.SpellImpactMagic]);
const PRANK_FLASH = Object.freeze(['rgba(255,170,190,0.4)', 'rgba(240,240,240,0.4)', 'rgba(255,210,120,0.35)', 'rgba(200,150,90,0.35)', 'rgba(170,120,80,0.35)', 'rgba(255,230,120,0.45)']);
const FORM_CARD = Object.freeze({ rats: ['rats', 'ratsSub'], giant: ['giant', 'giantSub'], copy: ['copy', 'copySub'], man: ['man', 'manSub'] });

/** The bar: forms still to come, the callout of the moment. @param {{ staff: import('./aldousLaw.js').Staff }} st */
export function aldousBarView(st) {
  const f = st.staff, frac = Math.max(0, 1 - (f.done + formProgress(f)) / FORMS.length);
  if (f.phase === 'fleeing' || f.phase === 'done') return { frac: 0, callout: { text: ALDOUS_SHOW.settle(), t: 1, color: VIOLET }, fallen: true };
  if (f.phase === 'turning') return { frac, callout: { text: ALDOUS_SHOW.turning(), t: 0, color: VIOLET }, fallen: false };
  const form = formNow(f);
  if (form === 'rats') return { frac, callout: { text: ALDOUS_SHOW.ratsCall(ratsCaught(f), RAT_NEED), t: ratsCaught(f) / RAT_NEED, color: VIOLET }, fallen: false };
  if (form === 'giant') return { frac, callout: f.giant.down > 0 ? { text: ALDOUS_SHOW.downCall(), t: f.giant.down / 6, color: RED } : { text: ALDOUS_SHOW.giantCall(), t: f.giant.trips / TRIPS, color: VIOLET }, fallen: false };
  if (form === 'copy') return { frac, callout: { text: ALDOUS_SHOW.copyCall(), t: f.copy.hits / COPY_HITS, color: VIOLET }, fallen: false };
  return { frac, callout: { text: ALDOUS_SHOW.manCall(Math.max(0, Math.ceil(MAN_S - f.man.t))), t: f.man.nerve, color: f.man.nerve < 0.5 ? RED : VIOLET }, fallen: false };
}

/** The song by what the staff has made of him (audio/legendScore.js). */
export function aldousSong(/** @type {import('./aldousLaw.js').Staff} */ f) {
  if (f.phase === 'fleeing' || f.phase === 'done') return 'aldousEnd';
  if (f.phase === 'turning') return 'aldousTurn';
  return /** @type {const} */ ({ rats: 'aldousRats', giant: 'aldousGiant', copy: 'aldousCopy', man: 'aldousMan' })[formNow(f)];
}

/**
 * @param {{ hidden?: () => boolean, shake?: (k: number) => void, sound?: (id: number, vol?: number) => void, makeShow?: (o: any) => any }} [o]
 */
export function createAldousDressing({ hidden = () => false, shake = () => {}, sound, makeShow = (o) => createLegendShow(o) } = {}) {
  const show = makeShow({ chapter: 5, name: ALDOUS_SHOW.name(), epithet: ALDOUS_SHOW.epithet(), theme: 'necro', ring: VIOLET, shake, hidden, ...(sound ? { sound } : {}) });
  let laughAt = 0;
  const centre = (/** @type {number} */ y) => [ALDOUS_CENTRE[0], y, ALDOUS_CENTRE[2]];
  return {
    show,
    open(/** @type {number} */ ms) { show.open(ms); },
    /** The staff names the next form. */
    turn(/** @type {number} */ ms, /** @type {import('./aldousLaw.js').Form} */ form, /** @type {number} */ n) {
      const [main, sub] = FORM_CARD[form];
      legendFx('portal', centre(1.2), { scale: 1.1, tint: [0.78, 0.5, 1] });
      for (let i = 0; i < 6; i++) legendFx('rune', centre(0.4 + i * 0.5), { scale: 0.3, delay: 0.1 * i, tint: [0.8, 0.55, 1] });
      show.moment(ms, { kicker: ALDOUS_SHOW.formOf(n, FORMS.length), main: ALDOUS_SHOW[main](), sub: ALDOUS_SHOW[sub](), color: VIOLET, flash: 'rgba(200,140,255,0.45)', shake: 1.2, sound: SOUND.CastSpell3 });
    },
    /** A form answered: a burst where he stood. */
    formDone(/** @type {readonly number[]} */ at) {
      legendFx('crit', [at[0], 1.2, at[2]], { scale: 1.2, tint: [0.8, 0.55, 1] });
      show.cue({ flash: 'rgba(255,255,255,0.35)', shake: 1.4, sound: SOUND.SpellImpactMagic });
    },
    /** The staff's joke on the party. */
    prank(/** @type {number} */ n) { show.cue({ flash: PRANK_FLASH[n % PRANK_FLASH.length], shake: 0.4, sound: PRANK_SOUNDS[n % PRANK_SOUNDS.length] }); },
    caught() { legendFx('rune', [PEN_AT[0], 0.3, PEN_AT[2]], { scale: 0.4, tint: [0.8, 0.55, 1] }); },
    scatter(/** @type {readonly number[]} */ at) { legendFx('spark', [at[0], 0.4, at[2]], { scale: 0.7, tint: LEGEND_TINT.white }); },
    stompTell(/** @type {readonly number[]} */ at) { legendFx('engine-warning', [at[0], 0.05, at[2]], { scale: 1.3, tint: LEGEND_TINT.red }); },
    stomp(/** @type {readonly number[]} */ at, /** @type {boolean} */ near) {
      legendFx('engine-slam', at, { scale: 1.5, tint: LEGEND_TINT.white });
      show.cue({ shake: near ? 2.4 : 1.2, sound: SOUND.FallHard });
    },
    chain(/** @type {readonly number[][]} */ anchors) { for (const a of anchors) legendFx('spark', a, { scale: 1, tint: LEGEND_TINT.white }); show.cue({ sound: SOUND.ActivateLockUnlock }); },
    trip(/** @type {readonly number[]} */ at) {
      for (let i = 0; i < 4; i++) legendFx('engine-slam', [at[0] + (i - 1.5) * 0.9, 0, at[2]], { scale: 1.2, delay: 0.06 * i, tint: LEGEND_TINT.white });
      show.cue({ flash: 'rgba(255,240,220,0.35)', shake: 2.6, sound: SOUND.FallHard });
    },
    hit(/** @type {readonly number[]} */ at) { legendFx('spark', [at[0], 1, at[2]], { scale: 1.1, tint: LEGEND_TINT.white }); },
    echo(/** @type {readonly number[]} */ at, /** @type {boolean} */ landed) { legendFx('spark', [at[0], 1.2, at[2]], { scale: 1, tint: [0.8, 0.55, 1] }); if (landed) show.cue({ flash: 'rgba(200,120,255,0.3)', shake: 0.8 }); },
    mummy(/** @type {number} */ g) { const p = gateAt(g); legendFx('engine-cinders', [p[0], 1, p[2]], { scale: 1, tint: [0.7, 0.62, 0.48] }); },
    mummyDown(/** @type {readonly number[]} */ at) { legendFx('engine-cinders', [at[0], 0.6, at[2]], { scale: 1.2, tint: [0.7, 0.62, 0.48] }); },
    grab() { show.cue({ flash: 'rgba(255,80,60,0.25)', shake: 0.6, sound: SOUND.Groan }); },
    broke(/** @type {number} */ ms) { show.moment(ms, { kicker: '', main: ALDOUS_SHOW.again(), sub: ALDOUS_SHOW.againSub(), color: RED, flash: 'rgba(255,90,70,0.4)', shake: 1.6, sound: SOUND.SpookyMid }); },
    drop(/** @type {number} */ ms) {
      legendFx('portal', centre(1), { scale: 1.4, tint: [0.78, 0.5, 1] });
      show.win(ms, { main: ALDOUS_SHOW.lets(), sub: ALDOUS_SHOW.letsSub(), sound: SOUND.ArenaFanfareLevelUp });
    },
    /**
     * Every frame: the staff's glow and laugh, the figures' glow, the bar and the song.
     * @param {{ staff: import('./aldousLaw.js').Staff, figures: any[], staffAt: number[], starAt: number[] }} st @param {number} ms @param {number} s
     */
    frame(st, ms, s) {
      const f = st.staff;
      if (f.phase !== 'done' && s - laughAt >= 0.9) { laughAt = s; legendFx('charge', st.starAt, { scale: 0.45, tint: LEGEND_TINT.red }); }
      for (const b of st.figures) if (b) setBatchEliteGlow(b, f.phase === 'form' || f.phase === 'turning' ? 0.4 + 0.15 * Math.sin(s * 3) : 0, s);
      const bar = aldousBarView(st);
      show.frame(ms, { frac: bar.frac, ticks: [0.76, 0.51], callout: bar.callout, fallen: bar.fallen, fallenText: ALDOUS_SHOW.lets(), song: aldousSong(f) });
    },
    close() { show.close(); clearLegendFx(); },
  };
}
