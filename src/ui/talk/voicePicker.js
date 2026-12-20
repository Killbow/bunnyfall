// @ts-check
// BUNNYFALL RP-TALK: the voice picker (/voice, or Voice in the chat box's language menu): a tone, a pitch and a speed,
// tried out loud before it is kept. Kept per character (net/talk/talkBook.js); others hear it on every Local line.
import { t } from '../textManager.js';
import { TALK_TIMBRES, VOICE_STEPS, voiceOf, voiceCode } from '../../net/talk/talkLaw.js';

const ID = 'bf-voice-picker';
const CSS = `
#${ID} { position: fixed; inset: 0; z-index: 100000; display: flex; align-items: center; justify-content: center;
  background: rgba(6, 7, 10, 0.6); font-family: var(--dfo-text-font, 'Alegreya', Georgia, serif); }
#${ID} .vp-card { width: min(440px, calc(100vw - 32px)); background: #16130e; border: 1px solid #8a7a52; padding: 20px 22px 18px;
  color: #efe4c8; box-shadow: 0 10px 40px rgba(0,0,0,0.6); }
#${ID} h2 { margin: 0 0 6px; font-size: 22px; color: var(--ui-accent-hi); font-weight: 700; }
#${ID} p { margin: 0 0 14px; font-size: 15px; line-height: 1.4; color: #cdbf9f; }
#${ID} .vp-label { display: block; font-size: 13px; letter-spacing: 0.04em; color: #b9a77c; margin: 12px 0 6px; }
#${ID} .vp-tones { display: grid; grid-template-columns: repeat(4, 1fr); gap: 6px; }
#${ID} .vp-tones button { font: inherit; font-size: var(--ui-fs-sm, 14px); padding: 6px 4px; color: #efe4c8; background: #0c0b08; border: 1px solid #5d5238; cursor: pointer; }
#${ID} .vp-tones button.on { border-color: var(--ui-accent-hi); color: var(--ui-accent-hi); background: #2a2316; }
#${ID} input[type=range] { width: 100%; accent-color: #f3cf86; }
#${ID} .vp-ends { display: flex; justify-content: space-between; font-size: var(--ui-fs-xs, 12px); color: #9d8f70; }
#${ID} .vp-said { min-height: 1.4em; margin: 14px 0 0; padding: 6px 10px; background: rgba(14, 16, 19, .86); border: 1px solid var(--ui-line);
  border-radius: 6px; font-size: 15px; color: var(--ui-text); }
#${ID} .vp-row { display: flex; gap: 8px; justify-content: flex-end; margin-top: 16px; }
#${ID} .vp-row button { font: inherit; font-size: 15px; padding: 7px 14px; border: 0; cursor: pointer; color: #efe4c8; background: #3a3324; }
#${ID} .vp-row button.vp-done { color: #16130e; background: var(--ui-accent-hi); }
#${ID} .vp-row .vp-gap { flex: 1; }
`;

export const voiceToneName = (/** @type {number} */ i) => {
  switch (TALK_TIMBRES[i]) {
    case 'reedy': return t('talk.tone.reedy', 'Reedy');
    case 'bright': return t('talk.tone.bright', 'Bright');
    case 'gruff': return t('talk.tone.gruff', 'Gruff');
    case 'hollow': return t('talk.tone.hollow', 'Hollow');
    case 'chirpy': return t('talk.tone.chirpy', 'Chirpy');
    case 'breathy': return t('talk.tone.breathy', 'Breathy');
    case 'plucky': return t('talk.tone.plucky', 'Plucky');
    default: return t('talk.tone.soft', 'Soft');
  }
};

let open = false;

/** @param {{ code: number, fallback: number, play: (code: number, text: string) => number, save: (code: number|null) => void }} o
 *  `play` sounds the line in the voice and answers how long it types out, in ms. */
export function showVoicePicker({ code, fallback, play, save }) {
  const doc = globalThis.document;
  if (!doc || open) return false;
  open = true;
  try { doc.exitPointerLock?.(); } catch { }
  let v = voiceOf(code);
  const sample = t('talk.voice.sample', 'Well met, traveller! Have you heard the news from Daggerfall?');
  const root = doc.createElement('div');
  root.id = ID;
  const style = doc.createElement('style');
  style.textContent = CSS;
  const card = doc.createElement('div');
  card.className = 'vp-card';
  const h2 = doc.createElement('h2'); h2.textContent = t('talk.voice.title', 'Your voice');
  const p = doc.createElement('p'); p.textContent = t('talk.voice.blurb', 'When you speak on Local, players nearby hear this voice babble as your words appear over your head.');
  const label = (/** @type {string} */ text) => { const l = doc.createElement('span'); l.className = 'vp-label'; l.textContent = text; return l; };
  const tones = doc.createElement('div'); tones.className = 'vp-tones';
  const toneBtns = TALK_TIMBRES.map((_, i) => {
    const b = doc.createElement('button'); b.type = 'button'; b.textContent = voiceToneName(i);
    b.addEventListener('click', () => { v = { ...v, timbre: i }; sync(); tryIt(); });
    tones.append(b);
    return b;
  });
  const range = (/** @type {'pitch'|'speed'} */ key, /** @type {string} */ low, /** @type {string} */ high) => {
    const r = doc.createElement('input'); r.type = 'range'; r.min = '0'; r.max = String(VOICE_STEPS - 1); r.step = '1';
    r.addEventListener('input', () => { v = { ...v, [key]: Number(r.value) | 0 }; });
    r.addEventListener('change', () => tryIt());
    const ends = doc.createElement('div'); ends.className = 'vp-ends';
    const a = doc.createElement('span'); a.textContent = low; const b = doc.createElement('span'); b.textContent = high;
    ends.append(a, b);
    return { r, ends };
  };
  const pitch = range('pitch', t('talk.voice.low', 'Low'), t('talk.voice.high', 'High'));
  const speed = range('speed', t('talk.voice.slow', 'Slow'), t('talk.voice.fast', 'Fast'));
  const said = doc.createElement('div'); said.className = 'vp-said';
  const row = doc.createElement('div'); row.className = 'vp-row';
  const btn = (/** @type {string} */ text, /** @type {string} */ cls, /** @type {() => void} */ fn) => {
    const b = doc.createElement('button'); b.type = 'button'; b.textContent = text; b.className = cls; b.addEventListener('click', fn); return b;
  };
  /** @type {any} */ let typer = null;
  const tryIt = () => {
    const ms = play(voiceCode(v), sample) || 0;
    if (typer) clearInterval(typer);
    const chars = [...sample], t0 = Date.now();
    said.textContent = '';
    typer = setInterval(() => {
      const n = ms > 0 ? Math.min(chars.length, Math.ceil(((Date.now() - t0) / ms) * chars.length)) : chars.length;
      said.textContent = chars.slice(0, n).join('');
      if (n >= chars.length) { clearInterval(typer); typer = null; }
    }, 30);
  };
  const close = () => { if (typer) clearInterval(typer); root.remove(); open = false; };
  const gap = doc.createElement('span'); gap.className = 'vp-gap';
  row.append(
    btn(t('talk.voice.reset', 'Default'), 'vp-reset', () => { v = voiceOf(fallback); sync(); tryIt(); }),
    gap,
    btn(t('talk.voice.try', 'Try it'), 'vp-try', tryIt),
    btn(t('talk.voice.cancel', 'Cancel'), 'vp-cancel', close),
    btn(t('talk.voice.done', 'Done'), 'vp-done', () => { const c = voiceCode(v); save(c === fallback ? null : c); close(); }),
  );
  const sync = () => {
    toneBtns.forEach((b, i) => { b.className = i === v.timbre ? 'on' : ''; });
    pitch.r.value = String(v.pitch); speed.r.value = String(v.speed);
  };
  card.append(h2, p, label(t('talk.voice.tone', 'Tone')), tones, label(t('talk.voice.pitch', 'Pitch')), pitch.r, pitch.ends,
    label(t('talk.voice.speed', 'Speed')), speed.r, speed.ends, said, row);
  root.append(style, card);
  for (const type of ['keydown', 'keyup', 'keypress']) root.addEventListener(type, (e) => { e.stopPropagation(); if (type === 'keydown' && /** @type {KeyboardEvent} */ (e).key === 'Escape') close(); });
  root.addEventListener('pointerdown', (e) => { if (e.target === root) close(); });
  doc.body.append(root);
  sync();
  return true;
}
