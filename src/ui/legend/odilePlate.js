// @ts-check
// ODILE'S STAGE, the HUD plate (Legend chapter 2): the song's name, the verse with the verses won and lost, the button to
// press and when, a beat track whose marks slide to the strike line, and the last press's judgement. Built from the kit (docs/UI.md); its host
// (systems/legend/odileStageHost.js) sets it every frame in the hall and hides it outside.
import { h, uiPanel } from '../kit/kit.js';
import { t } from '../textManager.js';
import { ODILE_VERSES, ODILE_GOOD_MS, odileMood } from '../../systems/legend/odileStageLaw.js';

// How far ahead the track shows a mark, and where its strike line stands (a share of the track from the left).
export const PLATE_AHEAD_MS = 2500;
export const PLATE_LINE = 0.14;
const JUDGED_MS = 700;

export const ODILE_PLATE_TEXT = Object.freeze({
  title: () => t('legend.odile.plate.title', 'The Unfinished Song'),
  verse: (/** @type {number} */ n, /** @type {number} */ won, /** @type {number} */ lost) => t('legend.odile.plate.verse', 'Verse {n} of {of}: won {won}, lost {lost}', { n, of: ODILE_VERSES, won, lost }),
  marks: (/** @type {number} */ hits, /** @type {number} */ of) => t('legend.odile.plate.marks', 'Marks struck: {hits} of {of}', { hits, of }),
  wait: () => t('legend.odile.plate.wait', 'The next verse starts when you stand on the stage'),
  start: () => t('legend.odile.plate.start', 'Climb the steps onto the stage to start the song'),
  listen: () => t('legend.odile.plate.listen', 'The crowd weeps. Play by ear.'),
  /** The button that plays a beat: the Swing Weapon binding's name, or a plain fallback. */
  key: (/** @type {string | null | undefined} */ name) => name || t('legend.odile.plate.keyFallback', 'your attack button'),
  how: (/** @type {string} */ key) => t('legend.odile.plate.how', 'Press {key} when a mark reaches the line', { key }),
  howEar: (/** @type {string} */ key) => t('legend.odile.plate.howEar', 'Press {key} on each low note', { key }),
  howRush: (/** @type {string} */ key) => t('legend.odile.plate.howRush', 'Press {key} on the marks. Swing your weapon at the crowd to push them back.', { key }),
  offStage: () => t('legend.odile.plate.offStage', 'Get back on the stage to play'),
  perfect: () => t('legend.odile.plate.perfect', 'Perfect'),
  good: () => t('legend.odile.plate.good', 'Good'),
  off: () => t('legend.odile.plate.off', 'Off the beat'),
});

const MARK_LOOK = Object.freeze({ perfect: 'var(--ui-ok)', good: 'var(--ui-accent-hi)', miss: 'var(--ui-danger)' });

/** @param {{ doc?: any }} [o] */
export function createOdilePlate({ doc = globalThis.document } = {}) {
  const verse = h('div', { doc, class: 'odile-plate-verse' });
  const marks = h('div', { doc, class: 'odile-plate-marks', style: { color: 'var(--ui-text-dim)' } });
  const line = h('div', { doc, style: { position: 'absolute', left: `${PLATE_LINE * 100}%`, top: '0', bottom: '0', width: '3px', background: 'var(--ui-accent)' } });
  const pips = Array.from({ length: 8 }, () => h('div', { doc, style: { position: 'absolute', top: '4px', width: '10px', height: '16px', marginLeft: '-5px', background: 'var(--ui-text)', display: 'none' } }));
  const hush = h('div', { doc, style: { position: 'absolute', inset: '0', display: 'none', alignItems: 'center', justifyContent: 'center', color: 'var(--ui-text-dim)', fontSize: 'var(--ui-fs-sm)' } }, ODILE_PLATE_TEXT.listen());
  const how = h('div', { doc, class: 'odile-plate-how', style: { marginTop: '4px', color: 'var(--ui-title)', fontSize: 'var(--ui-fs-md)' } });
  const track = h('div', { doc, class: 'odile-plate-track', style: { position: 'relative', height: '24px', margin: '6px 0', background: 'var(--ui-track)', border: '1px solid var(--ui-line)', overflow: 'hidden' } }, line, ...pips, hush);
  const judged = h('div', { doc, class: 'odile-plate-judged', style: { minHeight: '1.3em', fontSize: 'var(--ui-fs-md)', color: 'var(--ui-title)' } });
  const foot = h('div', { doc, style: { display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: '12px' } }, marks, judged);
  const node = uiPanel({ heading: ODILE_PLATE_TEXT.title(), doc, className: 'odile-plate' }, [verse, how, track, foot]);
  Object.assign(node.style, { position: 'fixed', bottom: '104px', left: '50%', transform: 'translateX(-50%)', width: 'min(380px, 86vw)', height: 'auto', minHeight: '0', pointerEvents: 'none', zIndex: 'var(--ui-z-hud)' });
  const reveal = (/** @type {boolean} */ on) => { node.hidden = !on; node.style.display = on ? '' : 'none'; };
  reveal(false);
  doc.body?.append(node);
  const text = (/** @type {any} */ el, /** @type {string} */ s) => { if (el.textContent !== s) el.textContent = s; };
  return {
    node,
    /**
     * @param {import('../../systems/legend/odileStageLaw.js').OdileState | null} st @param {number} now
     * @param {{ key?: string | null, onStage?: boolean }} [o] key: the Swing Weapon button's name; onStage: where the player stands
     */
    set(st, now, { key = null, onStage = true } = {}) {
      reveal(!!st && st.phase !== 'done');
      if (!st || st.phase === 'done') return;
      const button = ODILE_PLATE_TEXT.key(key);
      const playing = st.phase === 'verse';
      const mood = odileMood(st);
      // Before the first verse the plate says how to start and what to press, so nobody steps up not knowing.
      text(verse, st.phase === 'idle' ? ODILE_PLATE_TEXT.start() : ODILE_PLATE_TEXT.verse(Math.min(ODILE_VERSES, st.verse + 1), st.won, st.lost));
      text(how, playing && !onStage ? ODILE_PLATE_TEXT.offStage()
        : mood.hide ? ODILE_PLATE_TEXT.howEar(button) : mood.rush > 0 ? ODILE_PLATE_TEXT.howRush(button) : ODILE_PLATE_TEXT.how(button));
      how.style.color = playing && !onStage ? 'var(--ui-danger)' : 'var(--ui-title)';
      text(marks, playing ? ODILE_PLATE_TEXT.marks(st.hits, st.marks.length) : st.phase === 'idle' ? '' : ODILE_PLATE_TEXT.wait());
      const hide = playing && odileMood(st).hide;
      hush.style.display = hide ? 'flex' : 'none';
      pips.forEach((p, k) => {
        const m = playing ? st.marks[k] : null;
        const x = m ? PLATE_LINE + ((m.at - now) / PLATE_AHEAD_MS) * (1 - PLATE_LINE) : -1;
        const shown = !!m && !hide && x >= -0.05 && x <= 1.02 && !(m.got && now - m.at > ODILE_GOOD_MS + 400);
        p.style.display = shown ? '' : 'none';
        if (!shown || !m) return;
        p.style.left = `${(x * 100).toFixed(2)}%`;
        p.style.background = m.got ? MARK_LOOK[m.got] : 'var(--ui-text)';
      });
      // The strike line lights while an open mark is inside the window, so the moment to press can be seen.
      const live = playing && !hide && st.marks.some((m) => !m.got && Math.abs(now - m.at) <= ODILE_GOOD_MS);
      line.style.width = live ? '6px' : '3px';
      line.style.marginLeft = live ? '-1.5px' : '0';
      line.style.background = live ? 'var(--ui-ok)' : 'var(--ui-accent)';
      const j = st.judged && now - st.judged.at < JUDGED_MS ? st.judged.grade : '';
      text(judged, j === 'perfect' ? ODILE_PLATE_TEXT.perfect() : j === 'good' ? ODILE_PLATE_TEXT.good() : j === 'off' ? ODILE_PLATE_TEXT.off() : '');
    },
    hide() { reveal(false); },
    dispose() { node.remove(); },
  };
}
