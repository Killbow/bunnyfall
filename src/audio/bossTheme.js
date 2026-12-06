// @ts-check
// BUNNYFALL (2026-12-06, bestiary kit): A HIDDEN BOSS'S THEME (public/sfx/bestiary/<name>.mp3, its file's
// `boss.show.theme`, credited in src/ui/credits.js), played as Vaskarra's is (src/audio/widowAudio.js): it fades in over
// the game's music, which is muted under it and given back when it fades out. The boss show (bestiary/bossShow.js) asks
// for it while its boss is awake and the player is at the site. Card: tools/codex/cards/bestiary-boss-show.md.
import { APP_ROOT } from '../platform/appRoot.js';
import { getFloat, onSettingChange } from '../platform/settings.js';
import { setMusicMuted } from './songPlayer.js';
import { music } from './music.js';

export const BOSS_THEME_GAIN = 0.8, BOSS_THEME_FADE_IN_S = 1.5, BOSS_THEME_FADE_OUT_S = 2.5;
const MUTE_KEY = 'boss-theme';
/** A theme's address. @param {string} name */
export const bossThemeUrl = (name) => new URL(`sfx/bestiary/${name}.mp3`, APP_ROOT ?? globalThis.document?.baseURI ?? 'http://localhost/').href;

/** @type {AudioContext | null} */ let ctx = null;
/** @type {Map<string, Promise<AudioBuffer | null>>} */ const buffers = new Map();
/** @type {{ name: string, source: AudioBufferSourceNode, gain: GainNode } | null} */ let theme = null;
/** The theme wanted now (a start still loading counts). @type {string | null} */ let wanted = null;
let unsubscribe = /** @type {(() => void) | null} */ (null), fading = 0, starting = false;

function context() {
  if (ctx) return ctx;
  const Ctor = globalThis.AudioContext ?? /** @type {any} */ (globalThis).webkitAudioContext;
  if (!Ctor) return null;
  ctx = new Ctor({ latencyHint: 'interactive' });
  return ctx;
}

/** @param {string} name */
function load(name) {
  let b = buffers.get(name);
  if (b) return b;
  b = (async () => {
    const c = context();
    if (!c) return null;
    try {
      const r = await fetch(bossThemeUrl(name));
      if (!r.ok) throw new Error(`${r.status}`);
      return await c.decodeAudioData(await r.arrayBuffer());
    } catch (e) { console.warn('[boss theme] would not load:', name, /** @type {any} */ (e)?.message ?? e); buffers.delete(name); return null; }
  })();
  buffers.set(name, b);
  return b;
}

const musicLevel = () => getFloat('Controls', 'MusicVolume', 0, 1) * BOSS_THEME_GAIN;

/** Fade the playing theme out; the game's music comes back once no theme plays. */
function fadeOut() {
  const th = theme, c = ctx;
  if (!th || !c) return;
  theme = null;
  th.gain.gain.cancelScheduledValues(c.currentTime);
  th.gain.gain.setValueAtTime(th.gain.gain.value, c.currentTime);
  th.gain.gain.linearRampToValueAtTime(0, c.currentTime + BOSS_THEME_FADE_OUT_S);
  fading++;
  setTimeout(() => {
    fading--;
    try { th.source.stop(); } catch { /* already stopped */ }
    if (!theme && !wanted && !fading) { setMusicMuted(false, MUTE_KEY); music.resyncGain(); }
  }, BOSS_THEME_FADE_OUT_S * 1000 + 100);
}

/** Start a theme by name (another playing fades out). @param {string} name */
async function start(name) {
  const c = context();
  if (!c || starting) return;
  starting = true;
  let buf = null;
  try {
    try { if (c.state !== 'running') await c.resume(); } catch { /* the first gesture will */ }
    buf = await load(name);
  } finally { starting = false; }
  if (wanted !== name || theme?.name === name || !buf || c.state !== 'running') return;
  fadeOut();
  const source = c.createBufferSource(), gain = c.createGain();
  source.buffer = buf; source.loop = true;
  gain.gain.setValueAtTime(0, c.currentTime);
  gain.gain.linearRampToValueAtTime(musicLevel(), c.currentTime + BOSS_THEME_FADE_IN_S);
  source.connect(gain); gain.connect(c.destination);
  source.start();
  theme = { name, source, gain };
  setMusicMuted(true, MUTE_KEY); music.resyncGain();
  unsubscribe ??= onSettingChange((section, key) => { if (theme && section === 'Controls' && key === 'MusicVolume') theme.gain.gain.setTargetAtTime(musicLevel(), c.currentTime, 0.1); });
}

/**
 * The theme wanted now, or null for none: asked every tick, it starts, swaps or fades only on a change.
 * @param {string | null} name
 */
export function bossThemeWant(name) {
  if (name === wanted) { if (name && theme?.name !== name) void start(name); return; }   // a start the page's audio refused tries again
  wanted = name;
  if (!name) { fadeOut(); return; }
  void start(name);
}

/** The theme wanted or playing, for tests and the probe. */
export const bossThemeNow = () => wanted;
