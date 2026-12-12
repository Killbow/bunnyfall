import { t } from './textManager.js';

// The intro is a film of the real game (src/assets/intro/film.webm, recorded with tools/cinema.mjs from
// tools/introFilm.json) under "Across the Morning Tide" (src/assets/intro/theme.mp3). Film and music share one clock:
// the music's. The beats below are the track's onsets (tools/introAudioCheck.mjs measures them), and each is a cut.
export const BREAK_TIME = 154112 / 12000;      // the opening breaks: dawn over Wayrest's walls
export const MELODY_TIME = 225408 / 12000;     // the melody: morning in Daggerfall's streets
export const SWELL_TIME = 325248 / 12000;      // the Wrothgarian Mountains
export const TURN_TIME = 397056 / 12000;       // Cromwark under the barrier; the eyes open
export const DUSK_TIME = 495872 / 12000;       // a town at dusk, the tavern door
export const HEARTH_TIME = 540416 / 12000;     // inside the tavern
export const TITLE_IMPACT_TIME = 576768 / 12000;
// The older names: the song player's written scores and the probes count from these.
export const CLOUD_REVEAL_TIME = BREAK_TIME;
export const CREST_TIME = MELODY_TIME;
export const TITLE_ENTER_TIME = TITLE_IMPACT_TIME - 0.78;
export const TITLE_READY_TIME = TITLE_IMPACT_TIME + 1.35;
export const MENU_FADE_SECONDS = 1.1;
export const INTRO_HOLD_TIME = TITLE_IMPACT_TIME + 2.4;
// The film's last frame stands behind the menu: the tavern, the title over it.
export const FILM_HOLD_TIME = TITLE_READY_TIME + 0.6;

const unit = (x) => Math.max(0, Math.min(1, x));
export const introEase = (x) => { const k = unit(x); return k * k * k * (k * (k * 6 - 15) + 10); };
const between = (time, a, b) => introEase((time - a) / (b - a));

export const INTRO_CREDITS = Object.freeze([
  Object.freeze({ key: 'interkarma', get caption() { return t('menu.intro.creditInterkarma', 'Built on the work of'); }, start: 1.25, up: 2.25, out: 4.55, end: 5.3 }),
  Object.freeze({ key: 'nexus', get caption() { return t('menu.intro.creditNexus', 'With the modding community of'); }, start: 5.65, up: 6.6, out: 8.5, end: 9.3 }),
]);

export function introCreditOpacity(credit, time) {
  return between(time, credit.start, credit.up) * (1 - between(time, credit.out, credit.end));
}

// The extractor (tools/l10nExtract.mjs) reads each t() call, so every line spells its own key.
const line = (key, text, start, end) => Object.freeze({ key, get text() { return text(); }, start, up: start + 0.7, out: end - 0.75, end });
export const INTRO_NARRATION = Object.freeze([
  line('narration1', () => t('menu.intro.narration1', 'Morning comes to the Iliac Bay.'), BREAK_TIME + 0.5, MELODY_TIME - 0.4),
  line('narration2', () => t('menu.intro.narration2', 'Its towns wake, its roads fill, and its kingdoms trade and quarrel as they always have.'), MELODY_TIME + 0.6, SWELL_TIME - 0.5),
  line('narration3', () => t('menu.intro.narration3', 'But beyond the Wrothgarian passes, Cromwark has fallen, and its blight creeps a little further every day.'), SWELL_TIME + 0.5, TURN_TIME - 0.3),
  line('narration4', () => t('menu.intro.narration4', 'Red stars fall over the Bay now. Those who read them leave one warning: do not look up.'), TURN_TIME + 0.6, DUSK_TIME - 0.4),
  line('narration5', () => t('menu.intro.narration5', 'Nobody faces it alone. Pull up a chair. The fire is lit, and your story starts here.'), DUSK_TIME + 0.5, TITLE_ENTER_TIME - 0.1),
]);

export function introNarrationOpacity(entry, time) {
  return between(time, entry.start, entry.up) * (1 - between(time, entry.out, entry.end));
}

export const TITLE_DEPTH = 5.5;
export const TITLE_BLUR = 7;
export function introTitleAt(time, reducedMotion = false) {
  if (reducedMotion) return { opacity: time < TITLE_IMPACT_TIME ? 0 : 1, y: 0, scale: 1, blur: 0, impact: 0 };
  if (time < TITLE_ENTER_TIME) return { opacity: 0, y: 0, scale: 1 / TITLE_DEPTH, blur: TITLE_BLUR, impact: 0 };
  if (time < TITLE_IMPACT_TIME) {
    const k = unit((time - TITLE_ENTER_TIME) / (TITLE_IMPACT_TIME - TITLE_ENTER_TIME));
    const z = TITLE_DEPTH - (TITLE_DEPTH - 1) * k;
    return { opacity: between(k, 0, 0.16), y: 0, scale: 1 / z, blur: TITLE_BLUR * (z - 1) / (TITLE_DEPTH - 1), impact: 0 };
  }
  return { opacity: 1, y: 0, scale: 1, blur: 0, impact: Math.exp(-(time - TITLE_IMPACT_TIME) * 8) };
}

// The eyes in the sky over Cromwark: they open slowly, look down the valley, and close before the cut to dusk.
export const EYES = Object.freeze({ open: TURN_TIME + 1.9, wide: TURN_TIME + 3.1, shut: DUSK_TIME - 1.9, gone: DUSK_TIME - 0.55 });
export function introEyesAt(time, reducedMotion = false) {
  const open = between(time, EYES.open, EYES.wide) * (1 - between(time, EYES.shut, EYES.gone));
  if (open <= 0) return { open: 0, glow: 0, look: 0 };
  const glow = between(time, EYES.open - 0.6, EYES.wide + 0.4) * (1 - between(time, EYES.shut - 0.2, EYES.gone));
  const look = reducedMotion ? 0 : Math.sin(unit((time - EYES.wide) / (EYES.shut - EYES.wide)) * Math.PI) * 0.6;
  return { open, glow, look };
}

// Red stars falling while the eyes watch: [start, x0, length, angle] in screen fractions; each falls 1.1 s.
export const RED_STARS = Object.freeze([
  [TURN_TIME + 0.8, 0.18, 0.22, 0.42], [TURN_TIME + 2.3, 0.72, 0.18, 0.5], [TURN_TIME + 3.6, 0.4, 0.26, 0.38],
  [TURN_TIME + 5.0, 0.85, 0.16, 0.46], [TURN_TIME + 6.1, 0.08, 0.2, 0.4],
].map((s) => Object.freeze(s)));
export const STAR_FALL_SECONDS = 1.1;
export function introStarsAt(time, reducedMotion = false) {
  if (reducedMotion) return RED_STARS.map(() => ({ k: 0, opacity: 0 }));
  return RED_STARS.map(([start]) => {
    const k = (time - start) / STAR_FALL_SECONDS;
    return { k: unit(k), opacity: k <= 0 || k >= 1 ? 0 : Math.sin(k * Math.PI) };
  });
}

export function introFrameAt(time, reducedMotion = false) {
  const tt = Math.max(0, time);
  return {
    time: tt,
    filmTime: Math.min(tt, FILM_HOLD_TIME),
    opening: between(tt, 0, 1.5),
    shade: 0.08 + 0.3 * between(tt, TITLE_ENTER_TIME - 0.85, TITLE_IMPACT_TIME + 0.25),
    title: introTitleAt(tt, reducedMotion),
    credits: INTRO_CREDITS.map((credit) => ({ ...credit, opacity: introCreditOpacity(credit, tt) })),
    narration: INTRO_NARRATION.map((entry) => ({ key: entry.key, opacity: introNarrationOpacity(entry, tt) })),
    eyes: introEyesAt(tt, reducedMotion),
    stars: introStarsAt(tt, reducedMotion),
    ready: tt >= TITLE_READY_TIME,
    prompt: between(tt, TITLE_READY_TIME, TITLE_READY_TIME + 0.65),
  };
}
