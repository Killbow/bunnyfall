// @ts-check
// BUNNYFALL (2026-12-03, cavern boss): VASKARRA'S THEME (public/sfx/caverns/boss-theme.mp3, Pixabay licence, see
// src/ui/credits.js), played as Sifrit's is (src/audio/sifritAudio.js): it fades in over the game's music, which is
// muted under it and given back when it fades out. Her host (src/systems/mine/widowHost.js) starts it while she is
// awake and the player is near her den.
import { APP_ROOT } from '../platform/appRoot.js';
import { getFloat, onSettingChange } from '../platform/settings.js';
import { setMusicMuted } from './songPlayer.js';
import { music } from './music.js';

const THEME_GAIN = 0.8, FADE_IN_S = 1.5, FADE_OUT_S = 2.5, MUTE_KEY = 'widow-theme';
const themeUrl = () => new URL('sfx/caverns/boss-theme.mp3', APP_ROOT ?? globalThis.document?.baseURI ?? 'http://localhost/').href;

/** @type {AudioContext | null} */ let ctx = null;
/** @type {Promise<AudioBuffer | null> | null} */ let buffer = null;
/** @type {{ source: AudioBufferSourceNode, gain: GainNode } | null} */ let theme = null;
let wantTheme = false, unsubscribe = /** @type {(() => void) | null} */ (null);

function context() {
  if (ctx) return ctx;
  const Ctor = globalThis.AudioContext ?? /** @type {any} */ (globalThis).webkitAudioContext;
  if (!Ctor) return null;
  ctx = new Ctor({ latencyHint: 'interactive' });
  return ctx;
}

function load() {
  buffer ??= (async () => {
    const c = context();
    if (!c) return null;
    try {
      const r = await fetch(themeUrl());
      if (!r.ok) throw new Error(`${r.status}`);
      return await c.decodeAudioData(await r.arrayBuffer());
    } catch (e) { console.warn('[widow audio] her theme would not load:', /** @type {any} */ (e)?.message ?? e); buffer = null; return null; }
  })();
  return buffer;
}

const musicLevel = () => getFloat('Controls', 'MusicVolume', 0, 1) * THEME_GAIN;

/** Her theme: the game's music is muted under it, and it fades in. */
export async function widowThemeStart() {
  wantTheme = true;
  if (theme) return true;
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

/** Fade her theme out and give the game's music back. */
export function widowThemeStop() {
  wantTheme = false;
  const th = theme, c = ctx;
  if (!th || !c) return;
  theme = null;
  th.gain.gain.cancelScheduledValues(c.currentTime);
  th.gain.gain.setValueAtTime(th.gain.gain.value, c.currentTime);
  th.gain.gain.linearRampToValueAtTime(0, c.currentTime + FADE_OUT_S);
  setTimeout(() => { try { th.source.stop(); } catch { /* already stopped */ } if (!theme) { setMusicMuted(false, MUTE_KEY); music.resyncGain(); } }, FADE_OUT_S * 1000 + 100);
}

/** Whether her theme is wanted or playing (a start still loading counts, so a host does not ask twice). */
export const widowThemePlaying = () => !!theme || wantTheme;

/** Her theme, as her host takes it. */
export const WIDOW_AUDIO = Object.freeze({ start: () => { void widowThemeStart(); }, stop: widowThemeStop, playing: widowThemePlaying });
