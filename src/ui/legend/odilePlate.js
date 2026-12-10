// @ts-check
// ODILE'S STAGE, the HUD plate (Legend chapter 2): the song's name, the verse with the verses won and lost, a beat track
// whose marks slide to the strike line, and the last strike's judgement. Built from the kit (docs/UI.md); its host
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
  listen: () => t('legend.odile.plate.listen', 'The crowd weeps. Play by ear.'),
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
  const track = h('div', { doc, class: 'odile-plate-track', style: { position: 'relative', height: '24px', margin: '6px 0', background: 'var(--ui-track)', border: '1px solid var(--ui-line)', overflow: 'hidden' } }, line, ...pips, hush);
  const judged = h('div', { doc, class: 'odile-plate-judged', style: { minHeight: '1.3em', fontSize: 'var(--ui-fs-md)', color: 'var(--ui-title)' } });
  const foot = h('div', { doc, style: { display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: '12px' } }, marks, judged);
  const node = uiPanel({ heading: ODILE_PLATE_TEXT.title(), doc, className: 'odile-plate' }, [verse, track, foot]);
  Object.assign(node.style, { position: 'fixed', bottom: '104px', left: '50%', transform: 'translateX(-50%)', width: 'min(380px, 86vw)', height: 'auto', minHeight: '0', pointerEvents: 'none', zIndex: 'var(--ui-z-hud)' });
  const reveal = (/** @type {boolean} */ on) => { node.hidden = !on; node.style.display = on ? '' : 'none'; };
  reveal(false);
  doc.body?.append(node);
  const text = (/** @type {any} */ el, /** @type {string} */ s) => { if (el.textContent !== s) el.textContent = s; };
  return {
    node,
    /** @param {import('../../systems/legend/odileStageLaw.js').OdileState | null} st @param {number} now */
    set(st, now) {
      // Hidden until the first verse begins: the hall's own line tells the player to step onto the stage.
      reveal(!!st && st.phase !== 'done' && st.phase !== 'idle');
      if (!st || st.phase === 'done' || st.phase === 'idle') return;
      text(verse, ODILE_PLATE_TEXT.verse(Math.min(ODILE_VERSES, st.verse + 1), st.won, st.lost));
      const playing = st.phase === 'verse';
      text(marks, playing ? ODILE_PLATE_TEXT.marks(st.hits, st.marks.length) : ODILE_PLATE_TEXT.wait());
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
      const j = st.judged && now - st.judged.at < JUDGED_MS ? st.judged.grade : '';
      text(judged, j === 'perfect' ? ODILE_PLATE_TEXT.perfect() : j === 'good' ? ODILE_PLATE_TEXT.good() : j === 'off' ? ODILE_PLATE_TEXT.off() : '');
    },
    hide() { reveal(false); },
    dispose() { node.remove(); },
  };
}
