// @ts-check
// ENGINE FALL'S THEME: the Orrery Heart's fight song (public/sfx/engine-fall/theme.mp3, "Phunky Boss Fight" by bielbeats,
// Pixabay), looped from the arrival slam until the Heart falls or the fall is lost, near the circle
// (systems/engineFall/engineFallHost.js decides when). It replaces the game's music while it plays: the game's own is
// muted under it and comes back when it ends. Modelled on sifritAudio.js.
import { APP_ROOT } from '../platform/appRoot.js';
import { getFloat, onSettingChange } from '../platform/settings.js';
import { setMusicMuted } from './songPlayer.js';
import { music } from './music.js';

const THEME_GAIN = 0.8, FADE_IN_S = 1.2, FADE_OUT_S = 2.5, MUTE_KEY = 'engine-theme';
const url = () => new URL('sfx/engine-fall/theme.mp3', APP_ROOT ?? globalThis.document?.baseURI ?? 'http://localhost/').href;

/** @type {AudioContext | null} */ let ctx = null;
/** @type {Promise<AudioBuffer | null> | null} */ let buffer = null;
/** @type {{ source: AudioBufferSourceNode, gain: GainNode } | null} */ let theme = null;
let wantTheme = false, unsubscribe = /** @type {(() => void) | null} */ (null);
/** @type {Promise<boolean> | null} */ let starting = null; // the host asks every frame: one start at a time

function context() {
  if (ctx) return ctx;
  const Ctor = globalThis.AudioContext ?? /** @type {any} */ (globalThis).webkitAudioContext;
  if (!Ctor) return null;
  ctx = new Ctor({ latencyHint: 'interactive' });
  return ctx;
}

function load() {
  if (buffer) return buffer;
  buffer = (async () => {
    const c = context();
    if (!c) return null;
    try {
      const r = await fetch(url());
      if (!r.ok) throw new Error(`${r.status}`);
      return await c.decodeAudioData(await r.arrayBuffer());
    } catch (e) { console.warn('[engine audio] the theme would not load:', /** @type {any} */ (e)?.message ?? e); buffer = null; return null; }
  })();
  return buffer;
}

const musicLevel = () => getFloat('Controls', 'MusicVolume', 0, 1) * THEME_GAIN;

/** Fetch and decode the theme before the slam, so it starts on the beat. */
export function engineAudioWarm() { void load(); }

/** The theme: the game's music is muted under it, and it fades in. */
export function engineThemeStart() {
  wantTheme = true;
  if (theme) return Promise.resolve(true);
  starting ??= begin().finally(() => { starting = null; });
  return starting;
}
async function begin() {
  const c = context();
  if (!c) return false;
  try { if (c.state !== 'running') await c.resume(); } catch { /* the first gesture will */ }
  const buf = await load();
  if (!wantTheme || theme || !buf || c.state !== 'running') return false;
  const source = c.createBufferSource(), gain = c.createGain();
  source.buffer = buf; source.loop = true;
  gain.gain.setValueAtTime(0, c.currentTime);
  gain.gain.linearRampToValueAtTime(musicLevel(), c.currentTime + FADE_IN_S);
  source.connect(gain); gain.connect(c.destination);
  source.start();
  theme = { source, gain };
  setMusicMuted(true, MUTE_KEY); music.resyncGain();
  unsubscribe ??= onSettingChange((section, key) => { if (theme && section === 'Controls' && key === 'MusicVolume') theme.gain.gain.setTargetAtTime(musicLevel(), c.currentTime, 0.1); });
  return true;
}

/** Fade the theme out and give the game's music back. */
export function engineThemeStop() {
  wantTheme = false;
  const th = theme, c = ctx;
  if (!th || !c) return;
  theme = null;
  th.gain.gain.cancelScheduledValues(c.currentTime);
  th.gain.gain.setValueAtTime(th.gain.gain.value, c.currentTime);
  th.gain.gain.linearRampToValueAtTime(0, c.currentTime + FADE_OUT_S);
  setTimeout(() => { try { th.source.stop(); } catch { /* already stopped */ } if (!theme) { setMusicMuted(false, MUTE_KEY); music.resyncGain(); } }, FADE_OUT_S * 1000 + 100);
}

export const engineThemePlaying = () => !!theme;
