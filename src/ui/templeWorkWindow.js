// @ts-check
// BUNNYFALL: temple work at an altar (Devotion): the candle vigil or the litany (systems/devotion/templeGames.js), then
// the score and what it earned. Keys 1 to 6 tend candles, 1 to 4 answer signs.
import { openWindow, uiButton, uiMeter, uiNote, h } from './kit/kit.js';
import { t } from './textManager.js';
import { candleArt, signArt } from '../systems/devotion/devotionArt.js';
import { newVigil, stepVigil, tendCandle, vigilScore, CANDLES, VIGIL_S, CANDLE_GUTTER, newLitany, litanyShown, answerSign, litanyScore, SIGNS, LITANY_LENGTHS } from '../systems/devotion/templeGames.js';

const SIGN_NAMES = [() => t('temple.sign.sun', 'Sun'), () => t('temple.sign.moon', 'Moon'), () => t('temple.sign.star', 'Star'), () => t('temple.sign.flame', 'Flame')];
export const SIGN_SHOW_MS = 650;
const TICK_MS = 100;

/**
 * The words a place's version of the games uses; temple words when left out.
 * @typedef {{ title?: string, how?: string, signs?: string[], lit?: string, gutters?: string, out?: string }} WorkWords
 */
/**
 * @param {{ god?: string, words?: WorkWords, game?: 'vigil' | 'litany', seed?: number, finish: (score: number) => string, onClose?: () => void, doc?: Document }} o
 */
export function openTempleWork(o) {
  const ww = o.words ?? {};
  const pictures = !o.words; // the temple's own games show candles and sign tiles; a guild's or shop's words stay text
  const signName = (i) => ww.signs?.[i] ?? SIGN_NAMES[i]();
  const d = o.doc ?? globalThis.document;
  const view = d.defaultView ?? globalThis;
  const seed = o.seed ?? Math.floor(Math.random() * 2 ** 31);
  const game = o.game ?? (seed % 2 ? 'litany' : 'vigil');
  const body = h('div', { doc: d, class: 'ui-stack' });
  let timer = 0, closed = false;
  const stop = () => { if (timer) view.clearInterval(timer); timer = 0; };
  const win = openWindow({ doc: d, size: 'md', body, foot: [],
    title: ww.title ?? (game === 'vigil' ? t('temple.vigil.title', 'Candle vigil for {god}', { god: o.god ?? '' }) : t('temple.litany.title', 'Litany for {god}', { god: o.god ?? '' })),
    onClose: () => { closed = true; stop(); view.removeEventListener('keydown', onKey, true); o.onClose?.(); } });
  const closeBtn = uiButton({ doc: d, label: t('temple.close', 'Close'), onPress: () => win.close('button') });
  win.foot?.replaceChildren(closeBtn);
  /** @type {(n: number) => void} */
  let press = () => {};
  function onKey(/** @type {KeyboardEvent} */ e) {
    const n = Number(e.key);
    if (Number.isInteger(n) && n >= 1 && n <= 9) { e.preventDefault(); e.stopPropagation(); press(n - 1); }
  }
  view.addEventListener('keydown', onKey, true);

  const end = (score) => {
    stop();
    press = () => {};
    if (closed) return;
    const line = o.finish(score);
    body.append(uiNote(line, 'ok', d));
    win.foot?.replaceChildren(closeBtn);
  };

  if (game === 'vigil') {
    const v = newVigil(seed);
    const meters = [];
    const row = h('div', { doc: d, class: 'ui-grid', style: { display: 'grid', gridTemplateColumns: `repeat(${CANDLES}, 1fr)`, gap: '8px' } });
    for (let i = 0; i < CANDLES; i++) {
      const m = uiMeter({ doc: d, value: 1, kind: 'ok', label: t('temple.vigil.candle', 'Candle {n}', { n: i + 1 }) });
      const btn = h('button', { doc: d, type: 'button', class: 'ui-tile', style: { display: 'flex', flexDirection: 'column', gap: '6px', alignItems: 'stretch' },
        onclick: () => press(i) }, h('span', { doc: d }, String(i + 1)), m.node);
      const word = h('span', { doc: d, class: 'ui-note' });
      const img = pictures ? h('img', { doc: d, alt: '', style: { height: '96px', alignSelf: 'center', objectFit: 'contain' } }) : null;
      if (img) btn.insertBefore(img, m.node);
      btn.append(word);
      meters.push({ m, btn, word, img, outAt: -1 });
      row.append(btn);
    }
    const clock = uiMeter({ doc: d, value: 0, max: VIGIL_S, label: t('temple.vigil.time', 'Time') });
    body.append(uiNote(ww.how ?? t('temple.vigil.how', 'Gusts of wind put the candles out. Press a guttering candle (or its number) to shelter it, and relight any that go out. Pressing a candle that burns well wastes wax.'), null, d), row, clock.node);
    const t0 = view.performance?.now?.() ?? Date.now();
    const paint = () => {
      const ms = (view.performance?.now?.() ?? Date.now()) - t0;
      v.flames.forEach((f, i) => {
        const c = meters[i];
        if (c.img) {
          if (f > 0) c.outAt = -1; else if (c.outAt < 0) c.outAt = ms;
          const src = candleArt(f <= 0 ? 'out' : f < CANDLE_GUTTER ? 'gutter' : 'lit', ms, f <= 0 ? ms - c.outAt : 0, i);
          if (c.img.getAttribute('src') !== src) c.img.setAttribute('src', src);
        }
        meters[i].m.set(f);
        meters[i].m.node.dataset.kind = f <= 0 ? 'danger' : f < CANDLE_GUTTER ? 'warn' : 'ok';
        meters[i].btn.classList.toggle('on', f > 0);
        meters[i].word.textContent = f <= 0 ? (ww.out ?? t('temple.vigil.out', 'Out')) : f < CANDLE_GUTTER ? (ww.gutters ?? t('temple.vigil.gutters', 'Guttering')) : (ww.lit ?? t('temple.vigil.lit', 'Lit'));
        meters[i].btn.setAttribute('aria-pressed', f > 0 ? 'true' : 'false');
      });
      clock.set(v.t);
    };
    press = (i) => { tendCandle(v, i); paint(); };
    let last = view.performance?.now?.() ?? Date.now();
    timer = view.setInterval(() => {
      const now = view.performance?.now?.() ?? Date.now();
      stepVigil(v, Math.min(0.5, (now - last) / 1000));
      last = now;
      paint();
      if (v.done) end(vigilScore(v));
    }, TICK_MS);
    paint();
    return win;
  }

  const l = newLitany(seed);
  const signImgs = Array.from({ length: SIGNS }, (_, i) => (pictures ? h('img', { doc: d, alt: '', src: signArt(i, false), style: { width: '100%', maxWidth: '72px' } }) : null));
  const signs = Array.from({ length: SIGNS }, (_, i) => h('button', { doc: d, type: 'button', class: 'ui-tile', style: pictures ? { display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '6px' } : undefined, onclick: () => press(i) },
    signImgs[i], h('span', { doc: d }, `${i + 1}. ${signName(i)}`)));
  const status = uiNote('', null, d);
  body.append(uiNote(ww.how ?? t('temple.litany.how', 'Watch the signs light up, then press them in the same order (or their numbers). Each round adds one more sign.'), null, d),
    h('div', { doc: d, class: 'ui-grid', style: { display: 'grid', gridTemplateColumns: `repeat(${SIGNS}, 1fr)`, gap: '8px' } }, ...signs), status);
  const light = (i) => signs.forEach((b, k) => {
    b.classList.toggle('on', k === i); b.setAttribute('aria-pressed', k === i ? 'true' : 'false');
    signImgs[k]?.setAttribute('src', signArt(k, k === i));
  });
  let listening = false;
  const show = () => {
    listening = false;
    const chain = litanyShown(l);
    status.textContent = t('temple.litany.watch', 'Round {n} of {all}: watch.', { n: l.round + 1, all: LITANY_LENGTHS.length });
    let k = 0;
    timer = view.setInterval(() => {
      if (k < chain.length * 2) { light(k % 2 === 0 ? chain[k >> 1] : -1); k++; return; }
      stop(); light(-1); listening = true;
      status.textContent = t('temple.litany.repeat', 'Round {n} of {all}: repeat the signs.', { n: l.round + 1, all: LITANY_LENGTHS.length });
    }, SIGN_SHOW_MS / 2);
  };
  press = (i) => {
    if (!listening || i >= SIGNS) return;
    const r = answerSign(l, i);
    if (r === 'next') return;
    if (l.done) { light(-1); end(litanyScore(l)); return; }
    status.textContent = r === 'won' ? t('temple.litany.right', 'Right.') : t('temple.litany.wrong', 'Wrong sign. Next round.');
    listening = false;
    view.setTimeout(() => { if (!closed) show(); }, 700);
  };
  show();
  return win;
}
