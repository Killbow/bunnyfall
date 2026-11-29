// @ts-check
// SIFRIT'S SOUNDS: a start sound when her fight begins, three callouts she makes through it, and her fight theme (public/sfx/sifrit/).
// The theme replaces the game's music while it plays: the game's own is muted under it and comes back when it ends.
import { APP_ROOT } from '../platform/appRoot.js';
import { getFloat, onSettingChange } from '../platform/settings.js';
import { setMusicMuted } from './songPlayer.js';
import { music } from './music.js';

export const SIFRIT_SOUNDS = Object.freeze({ start: 'start', call: 'call', laugh: 'laugh', laugh2: 'laugh2' });
const CALLOUT_GAIN = 0.9, START_GAIN = 1, THEME_GAIN = 0.8, FADE_IN_S = 1.5, FADE_OUT_S = 2;
const url = (/** @type {string} */ name) => new URL(`sfx/sifrit/${name}.mp3`, APP_ROOT ?? globalThis.document?.baseURI ?? 'http://localhost/').href;

/** @type {AudioContext | null} */ let ctx = null;
/** @type {Map<string, Promise<AudioBuffer | null>>} */ const buffers = new Map();
/** @type {{ source: AudioBufferSourceNode, gain: GainNode } | null} */ let theme = null;
let wantTheme = false, unsubscribe = /** @type {(() => void) | null} */ (null);

function context() {
  if (ctx) return ctx;
  const Ctor = globalThis.AudioContext ?? /** @type {any} */ (globalThis).webkitAudioContext;
  if (!Ctor) return null;
  ctx = new Ctor({ latencyHint: 'interactive' });
  return ctx;
}

function load(/** @type {string} */ name) {
  let p = buffers.get(name);
  if (p) return p;
  p = (async () => {
    const c = context();
    if (!c) return null;
    try {
      const r = await fetch(url(name));
      if (!r.ok) throw new Error(`${r.status}`);
      return await c.decodeAudioData(await r.arrayBuffer());
    } catch (e) { console.warn(`[sifrit audio] ${name} would not load:`, /** @type {any} */ (e)?.message ?? e); return null; }
  })();
  buffers.set(name, p);
  return p;
}

const sfxLevel = () => getFloat('Controls', 'SoundVolume', 0, 1);
const musicLevel = () => getFloat('Controls', 'MusicVolume', 0, 1) * THEME_GAIN;

/** Warm the sounds (fetch and decode) so the first callout is not late. */
export function sifritAudioWarm() { for (const n of ['start', 'call', 'laugh', 'laugh2']) void load(n); void load('theme'); }

/** Play one of her one-shots. @param {keyof typeof SIFRIT_SOUNDS} kind */
export async function sifritSound(kind) {
  const c = context();
  if (!c) return false;
  try { if (c.state !== 'running') await c.resume(); } catch { /* the first gesture will */ }
  const buf = await load(SIFRIT_SOUNDS[kind]);
  if (!buf || c.state !== 'running') return false;
  const source = c.createBufferSource(), gain = c.createGain();
  source.buffer = buf;
  gain.gain.value = sfxLevel() * (kind === 'start' ? START_GAIN : CALLOUT_GAIN);
  source.connect(gain); gain.connect(c.destination);
  source.start();
  return true;
}

/** Her fight theme: the game's music is muted under it, and it fades in. */
export async function sifritThemeStart() {
  wantTheme = true;
  if (theme) return true;
  const c = context();
  if (!c) return false;
  try { if (c.state !== 'running') await c.resume(); } catch { /* the first gesture will */ }
  const buf = await load('theme');
  if (!wantTheme || theme || !buf || c.state !== 'running') return false;
  const source = c.createBufferSource(), gain = c.createGain();
  source.buffer = buf; source.loop = true;
  gain.gain.setValueAtTime(0, c.currentTime);
  gain.gain.linearRampToValueAtTime(musicLevel(), c.currentTime + FADE_IN_S);
  source.connect(gain); gain.connect(c.destination);
  source.start();
  theme = { source, gain };
  setMusicMuted(true, 'sifrit-theme'); music.resyncGain();
  unsubscribe ??= onSettingChange((section, key) => { if (theme && section === 'Controls' && key === 'MusicVolume') theme.gain.gain.setTargetAtTime(musicLevel(), c.currentTime, 0.1); });
  return true;
}

/** Fade her theme out and give the game's music back. */
export function sifritThemeStop() {
  wantTheme = false;
  const t = theme, c = ctx;
  if (!t || !c) return;
  theme = null;
  t.gain.gain.cancelScheduledValues(c.currentTime);
  t.gain.gain.setValueAtTime(t.gain.gain.value, c.currentTime);
  t.gain.gain.linearRampToValueAtTime(0, c.currentTime + FADE_OUT_S);
  setTimeout(() => { try { t.source.stop(); } catch { /* already stopped */ } if (!theme) { setMusicMuted(false, 'sifrit-theme'); music.resyncGain(); } }, FADE_OUT_S * 1000 + 100);
}

export const sifritThemePlaying = () => !!theme;
