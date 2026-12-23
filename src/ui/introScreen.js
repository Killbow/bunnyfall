import { IntroTheme, MENU_THEME_GAIN } from '../audio/introTheme.js';
import { brandMark } from './brandMark.js';
import { introFrameAt, INTRO_CREDITS, INTRO_NARRATION, RED_STARS, FILM_HOLD_TIME, TITLE_READY_TIME, MENU_FADE_SECONDS } from './introCue.js';
import { holdTitle } from './titleHeld.js';
import { PIXELIFY_FIVE_FACE, PIXEL_FONT_CSS } from './pixelifyFive.js';
import { injectEnhancedFonts } from './enhancedStyle.js';
import { t } from './textManager.js';
import { wearKit } from './kit/page.js';

export const FILM_WAIT_MS = 20000;
// The film: the real game, recorded by tools/cinema.mjs from tools/introFilm.json (see tools/introFilm.mjs).
export const INTRO_FILM_URL = new URL('../assets/intro/film.webm', import.meta.url).href;
// Ahead or behind the music by more than this, the film seeks; less, it is left to run.
export const FILM_DRIFT_SECONDS = 0.12;
export const TITLE_HELD_TIME = TITLE_READY_TIME + 1;
export const DOORS_FADE_MS = 650;

export const INTRO_CREDIT_URLS = Object.freeze({
  interkarma: new URL('../assets/intro/interkarma.webp', import.meta.url).href,
  nexus: new URL('../assets/intro/nexus.webp', import.meta.url).href,
});

const STYLE = `${PIXELIFY_FIVE_FACE}
#intro{position:fixed;inset:0;z-index:30;overflow:hidden;background:#06090b;color:#e5d5ab;
 ${PIXEL_FONT_CSS}isolation:isolate;touch-action:manipulation;}
#intro *{box-sizing:border-box} #intro [hidden]{display:none!important}
.intro-film{position:absolute;inset:0;overflow:hidden;opacity:0;background:radial-gradient(ellipse at 65% 42%,#6d6250 0,#233541 36%,#080e17 76%)}
.intro-video{position:absolute;inset:0;display:block;width:100%;height:100%;object-fit:cover;background:#06090b;will-change:transform}
.intro-shade,.intro-vignette{position:absolute;inset:0;pointer-events:none}
.intro-shade{background:#030609;opacity:.2}
/* The eyes over Cromwark: two slits of red light high in the sky, opened by scaleY. */
.intro-eyes{position:absolute;left:50%;top:21%;width:min(46vw,620px);height:12vw;max-height:160px;transform:translate(-50%,-50%);pointer-events:none;opacity:0;mix-blend-mode:screen}
.intro-eye{position:absolute;top:50%;width:30%;height:100%;transform-origin:50% 50%;
 background:radial-gradient(ellipse at 50% 50%,#fff2d8 0,#ff5a3a 10%,#d4102a 28%,#7a0018 52%,transparent 72%);filter:blur(1.5px)}
.intro-eye::after{content:'';position:absolute;left:44%;top:30%;width:12%;height:40%;background:radial-gradient(closest-side,#1a0004 96%,transparent);opacity:.85}
.intro-eye[data-side=l]{left:6%}.intro-eye[data-side=r]{right:6%}
.intro-eyes-glow{position:absolute;inset:-60% -20%;background:radial-gradient(ellipse at 50% 50%,#c0102a55,transparent 62%);filter:blur(18px)}
.intro-star{position:absolute;left:0;top:0;height:2px;pointer-events:none;opacity:0;transform-origin:100% 50%;
 background:linear-gradient(90deg,transparent,#ff6a4a 70%,#fff0d0);box-shadow:0 0 8px #ff3a2a}
.intro-vignette{background:radial-gradient(ellipse at 50% 48%,transparent 28%,rgba(1,3,5,.35) 70%,rgba(1,3,5,.88) 100%)}
.intro-letterbox{position:absolute;inset:0;pointer-events:none;border-top:5.5dvh solid #040608;border-bottom:5.5dvh solid #040608}
.intro-credit{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:22px;opacity:0;pointer-events:none;text-align:center}
.intro-credit p{margin:0;font-size:clamp(11px,1.15vw,15px);text-transform:uppercase;letter-spacing:.26em;text-shadow:0 2px 12px #000}
.intro-credit img{display:block;max-width:62vw;max-height:29dvh;width:auto;height:auto;object-fit:contain;filter:drop-shadow(0 3px 14px #0008)}
.intro-credit[data-credit=nexus] img{max-width:45vw;max-height:17dvh}
/* BR5: the box keeps BR4's height - 86vw and 1240px x 850/2112 x 526/322 for the DFO mark's 1.63:1; BR6: x 1232/1034 for the dragon mark's 1.19:1 */
.intro-title{position:absolute;left:50%;top:48%;width:min(59vw,820px);opacity:0;pointer-events:none;transform-origin:50% 50%;will-change:transform,opacity,filter}
.intro-title .brand-logo{display:block;width:100%;height:auto;transform:translateX(-2%)}
.intro-title-fallback{font-size:clamp(28px,7vw,100px);text-align:center;margin:0;letter-spacing:.05em}
.intro-light{position:absolute;inset:0;opacity:0;pointer-events:none;background:radial-gradient(ellipse at 50% 50%,#ebd3a025,transparent 58%)}
/* INTRO4: the narrator's line, low in the frame over a soft dark of its own */
.intro-narration{position:absolute;left:50%;bottom:max(11.5dvh,58px);transform:translateX(-50%);width:min(880px,88vw);padding:14px 28px;text-align:center;opacity:0;pointer-events:none;background:radial-gradient(ellipse at 50% 50%,#02050799,transparent 72%)}
.intro-narration p{margin:0;font-size:clamp(13px,1.4vw,19px);line-height:1.6;letter-spacing:.05em;color:#efe3c4;text-shadow:0 2px 10px #000,0 0 3px #000}
.intro-gate{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;flex-direction:column;gap:22px;text-align:center;background:radial-gradient(ellipse at 50% 42%,var(--ui-surface-raised),var(--ui-rail) 75%),var(--ui-rail);color:var(--ui-text);padding:28px;cursor:pointer}
#intro button{cursor:pointer;touch-action:manipulation}
/* The gate's two buttons are kit buttons, so the theme the player wears paints the first thing they see. */
.intro-begin{min-height:48px;min-width:168px;padding:13px 26px}
#intro button:focus-visible{outline:2px solid var(--ui-focus);outline-offset:6px}
.intro-begin:disabled{cursor:wait}
.intro-status{position:absolute;width:1px;height:1px;margin:-1px;padding:0;overflow:hidden;clip-path:inset(50%);white-space:nowrap;border:0}
.intro-skip{position:absolute;right:max(20px,env(safe-area-inset-right));top:max(16px,env(safe-area-inset-top));z-index:3;min-height:44px;padding:10px 16px}
.intro-footer{position:absolute;bottom:max(18px,env(safe-area-inset-bottom));left:20px;right:20px;text-align:center;font-size:11px;line-height:1.5;letter-spacing:.18em;text-transform:uppercase;color:var(--ui-text-mute);pointer-events:none}
@media(max-width:600px){.intro-narration{bottom:18dvh;padding:10px 12px}.intro-narration p{font-size:var(--ui-fs-xs, 12px);letter-spacing:.03em}.intro-credit img{max-width:80vw;max-height:24dvh}.intro-credit[data-credit=nexus] img{max-width:72vw}.intro-credit p{font-size:11px;letter-spacing:.18em}.intro-title{width:68.6vw}.intro-letterbox{border-width:4dvh 0}.intro-footer{font-size:11px}}
@media(max-height:450px){.intro-title{width:min(51vw,672px)}.intro-footer{bottom:6px}.intro-gate{gap:12px}}
/* TITLE-DOOR: the landed title steps under the menu (#enhanced-menu stands at 12) and rises a little to make room for
   the doors under it. The doors' band starts at --intro-doors-top (ui/uiCalmStyle.js TITLE_DOOR_CSS reads it): the
   mark's centre plus half its height - .42 of its width, the 1034 / 1232 file's half, rounded up */
:root{--intro-title-y:36dvh;--intro-title-w:min(52vw,740px,156dvh);--intro-doors-top:calc(var(--intro-title-y) + var(--intro-title-w) * .17)}   /* The Campfire: Embertales wordmark (1600 x 534): its half height .167 of its width, rounded up */
#intro.intro-landed{z-index:11}
#intro.intro-landed .intro-title{top:var(--intro-title-y);width:var(--intro-title-w);transition:top .6s ease-out,width .6s ease-out}
#intro.intro-landed .intro-footer{top:max(74px,calc(env(safe-area-inset-top) + 62px));bottom:auto}
@media(max-height:620px){:root{--intro-title-y:37dvh;--intro-title-w:min(25vw,345px,43dvh)}}
@media(max-width:600px){:root{--intro-title-y:33dvh;--intro-title-w:48vw}}
@media(max-height:450px){:root{--intro-title-y:35dvh;--intro-title-w:min(20vw,230px)}}
@media(prefers-reduced-motion:reduce){#intro.intro-landed .intro-title{transition:none}}
`;

const make = (doc, tag, cls, text) => {
  const node = doc.createElement(tag);
  if (cls) node.className = cls;
  if (text) node.textContent = text;
  return node;
};

async function decodedImage(image) {
  let timer;
  try {
    await Promise.race([image.decode(), new Promise((_, reject) => { timer = setTimeout(() => reject(new Error('Image timed out')), 10000); })]);
    return image.naturalWidth > 0;
  } catch { image.hidden = true; return false; }
  finally { clearTimeout(timer); }
}

export async function runIntro({ theme, onReveal, doc = document, freezeAt = null, debug = false, landed = false } = {}) {
  const win = doc.defaultView;
  const reduced = win.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
  const host = make(doc, 'section'); host.id = 'intro';
  host.setAttribute('aria-label', t('menu.intro.aria', 'Campfire: Embertales introduction'));
  const style = make(doc, 'style'); style.textContent = STYLE; host.append(style);
  injectEnhancedFonts(doc);
  wearKit(doc);
  const film = make(doc, 'div', 'intro-film');
  const video = /** @type {HTMLVideoElement} */ (make(doc, 'video', 'intro-video'));
  video.muted = true; video.playsInline = true; video.preload = 'auto'; video.disablePictureInPicture = true;
  video.setAttribute('aria-hidden', 'true'); video.src = INTRO_FILM_URL;
  const shade = make(doc, 'div', 'intro-shade');
  const eyes = make(doc, 'div', 'intro-eyes'); eyes.setAttribute('aria-hidden', 'true');
  const eyeL = make(doc, 'div', 'intro-eye'); eyeL.dataset.side = 'l';
  const eyeR = make(doc, 'div', 'intro-eye'); eyeR.dataset.side = 'r';
  eyes.append(make(doc, 'div', 'intro-eyes-glow'), eyeL, eyeR);
  const stars = RED_STARS.map(() => make(doc, 'div', 'intro-star'));
  film.append(video, eyes, ...stars, shade, make(doc, 'div', 'intro-vignette'), make(doc, 'div', 'intro-letterbox'));
  const images = [];
  const credits = new Map();
  for (const entry of INTRO_CREDITS) {
    const credit = make(doc, 'div', 'intro-credit'); credit.dataset.credit = entry.key;
    credit.setAttribute('aria-hidden', 'true');
    const image = make(doc, 'img'); image.src = INTRO_CREDIT_URLS[entry.key];
    image.alt = entry.key === 'interkarma' ? 'Interkarma — Daggerfall Unity' : 'Nexus Mods';   // L10N4: names, as their own logos say them
    credit.append(make(doc, 'p', null, entry.caption), image);
    credits.set(entry.key, credit); images.push(decodedImage(image)); film.append(credit);
  }
  const title = make(doc, 'div', 'intro-title');
  const logo = brandMark(doc); title.append(logo);
  images.push(decodedImage(logo).then((ok) => { if (!ok) title.append(make(doc, 'h1', 'intro-title-fallback', 'Campfire: Embertales')); }));
  const light = make(doc, 'div', 'intro-light');
  const narration = make(doc, 'div', 'intro-narration'); narration.setAttribute('aria-hidden', 'true');
  const narrationLine = make(doc, 'p'); narration.append(narrationLine);
  film.append(narration, title, light);
  let narrationKey = null;
  const gate = make(doc, 'div', 'intro-gate');
  const begin = make(doc, 'button', 'intro-begin ui-btn ui-btn--primary', t('menu.intro.begin', 'Begin')); begin.type = 'button'; begin.disabled = true;
  const status = make(doc, 'p', 'intro-status', t('menu.intro.preparing', 'Preparing…')); status.setAttribute('role', 'status');
  gate.append(begin, status);
  const skip = make(doc, 'button', 'intro-skip ui-btn', t('menu.intro.skip', 'Skip intro')); skip.type = 'button';
  const footer = make(doc, 'div', 'intro-footer');
  host.append(film, gate, skip, footer); doc.body.append(host);
  const decoded = Promise.all(images).catch(() => {});

  let filmReady = false, phase = 'preparing', over = false, broken = false, frameId = null;
  const GATE_PHASES = ['preparing', 'ready', 'paused'];
  let menuHost = null, fadeTimer = null;
  let previousFrame = 0, frameInterval = 1000 / 60, frameCount = 0;
  let resolveDone;
  const done = new Promise((resolve) => { resolveDone = resolve; });
  const debugState = { phase, time: 0, frames: 0, impactTime: null, readyTime: null, landedTime: null };
  if (debug) win.__intro = { theme, state: debugState, snapshot: () => ({ ...debugState, sourceRunning: !!theme.source, level: theme.level, audioState: theme.context?.state, time: theme.time() }) };
  if (debug && freezeAt !== null) win.__intro.seek = (time) => {
    if (Number.isFinite(time) && time >= 0) freezeAt = time;
    return frameCount;
  };

  const stopInput = () => {
    win.removeEventListener('keydown', onKey, true);
    host.removeEventListener('click', onClick);
  };
  function duck() { stopDuck(); theme.setLevel(MENU_THEME_GAIN, MENU_FADE_SECONDS); }
  const stopDuck = () => { win.removeEventListener('pointerdown', duck, true); win.removeEventListener('keydown', duck, true); };

  const finish = () => {
    if (over) return;
    over = true;
    win.cancelAnimationFrame(frameId); frameId = null;
    win.clearTimeout(fadeTimer);
    stopInput(); stopDuck();
    win.removeEventListener('resize', requestDraw);
    releaseFilm();
    holdTitle(false, doc);
    host.remove();
    if (menuHost) menuHost.inert = false;
    debugState.phase = 'released';
    resolveDone(null);
  };

  const land = (how) => {
    if (over || phase === 'landed') return;
    if (how === 'skipped') {
      const unlocked = theme.unlock();
      void Promise.all([unlocked, theme.prepare()]).then(([ok, loaded]) => {
        if (ok && loaded && !theme.disposed) { theme.setLevel(MENU_THEME_GAIN, MENU_FADE_SECONDS); theme.start(); }
      });
      theme.setLevel(MENU_THEME_GAIN, MENU_FADE_SECONDS);
    }
    phase = 'landed'; debugState.phase = phase; debugState.landedTime = freezeAt ?? theme.time?.() ?? null;
    gate.hidden = true; skip.hidden = true;
    stopInput();
    if (how === 'carried') { win.addEventListener('pointerdown', duck, true); win.addEventListener('keydown', duck, true); }
    host.classList.add('intro-landed');
    host.setAttribute('aria-hidden', 'true');
    holdTitle(true, doc);
    win.addEventListener('resize', requestDraw);
    requestDraw();
    try { onReveal(); menuHost = doc.getElementById('enhanced-menu'); }
    catch (error) { console.warn('[intro] menu handoff failed:', error.message); finish(); return; }
    if (menuHost) {
      menuHost.inert = true;
      if (!reduced) menuHost.animate?.([{ opacity: 0 }, { opacity: 1 }], { duration: DOORS_FADE_MS, easing: 'ease-out' });
      fadeTimer = win.setTimeout(() => {
        fadeTimer = null;
        menuHost.inert = false;
        menuHost.querySelector('button:not(:disabled)')?.focus({ preventScroll: true });
      }, reduced ? 0 : DOORS_FADE_MS);
    }
    resolveDone(finish);
  };

  const beginPlayback = async () => {
    if (over || phase === 'landed' || phase === 'starting') return;
    const resuming = phase === 'paused';
    phase = 'starting'; begin.disabled = true;
    status.textContent = t('menu.intro.opening', 'Opening…');
    const unlocked = await theme.unlock();
    await decoded;
    const loaded = await theme.prepare();
    if (over || phase === 'landed') return;
    if (!loaded) {
      gate.hidden = true;
      footer.textContent = t('menu.intro.musicFailed', 'Music couldn’t load. You can still continue.');
      land('opened');
      return;
    }
    if (!unlocked || !theme.start()) {
      phase = resuming ? 'paused' : 'ready'; begin.disabled = false;
      begin.textContent = resuming ? t('menu.intro.resume', 'Resume') : t('menu.intro.begin', 'Begin'); status.textContent = t('menu.intro.enableSound', 'Tap anywhere to enable sound.');
      return;
    }
    phase = 'playing'; gate.hidden = true; status.textContent = '';
  };

  const gateIsOpen = () => !gate.hidden && GATE_PHASES.includes(phase);
  function onClick(event) {
    event.stopPropagation();
    if (event.target.closest('.intro-skip')) { land('skipped'); return; }
    if (gateIsOpen()) void beginPlayback();
  }
  function onKey(event) {
    if (event.repeat) return;
    if (event.key === 'Escape') { event.preventDefault(); event.stopImmediatePropagation(); land('skipped'); }
    else if ((event.key === 'Enter' || event.key === ' ') && gateIsOpen()) {
      event.preventDefault(); event.stopImmediatePropagation();
      if (event.target === skip) land('skipped'); else void beginPlayback();
    }
  }
  function releaseFilm() { video.pause(); video.removeAttribute('src'); video.load(); }
  // The film follows the music's clock: playing while the music plays, seeking when it drifts, held on its last frame.
  function syncFilm(time, running) {
    if (!filmReady) return;
    const target = Math.min(time, FILM_HOLD_TIME, Math.max(0, (video.duration || FILM_HOLD_TIME) - 0.05));
    const holding = !running || time >= FILM_HOLD_TIME;
    if (holding) { if (!video.paused) video.pause(); if (Math.abs(video.currentTime - target) > 0.02) video.currentTime = target; return; }
    if (Math.abs(video.currentTime - target) > FILM_DRIFT_SECONDS) video.currentTime = target;
    if (video.paused) void video.play().catch(() => {});
  }
  host.addEventListener('click', onClick);
  win.addEventListener('keydown', onKey, true);

  const renderFrame = (stamp) => {
    if (over) return;
    const redraw = phase === 'landed';
    const delta = stamp - previousFrame; previousFrame = stamp;
    if (delta > 4 && delta < 45) frameInterval += (delta - frameInterval) * 0.12;
    const time = phase === 'landed' ? TITLE_HELD_TIME : freezeAt ?? theme.time(stamp + frameInterval);
    const st = introFrameAt(time, reduced);
    if (phase === 'playing' && freezeAt === null && theme.context?.state !== 'running' && !doc.hidden) {
      phase = 'paused'; gate.hidden = false;
      begin.disabled = false; begin.textContent = t('menu.intro.resume', 'Resume'); status.textContent = t('menu.intro.resumeHint', 'Tap anywhere to resume the music and film.');
    }
    if (phase === 'paused' && theme.context?.state === 'running') { phase = 'playing'; gate.hidden = true; }
    const showFilm = ['playing', 'paused', 'landed'].includes(phase) || freezeAt !== null;
    if (showFilm) {
      const held = phase === 'landed';
      film.style.opacity = String(held ? 1 : st.opening);
      syncFilm(st.filmTime, phase === 'playing' && freezeAt === null && !doc.hidden);
      video.style.transform = `translateY(${(st.title.impact * 6).toFixed(2)}px) scale(${(1 + st.title.impact * 0.012).toFixed(5)})`;
      shade.style.opacity = String(st.shade);
      eyes.style.opacity = String(st.eyes.glow);
      const lid = `scaleY(${Math.max(0.02, st.eyes.open).toFixed(3)}) translateX(${(st.eyes.look * 12).toFixed(2)}%)`;
      eyeL.style.transform = lid; eyeR.style.transform = lid;
      const w = host.clientWidth, h = host.clientHeight;
      st.stars.forEach((s, i) => {
        const [, x0, len, angle] = RED_STARS[i], node = stars[i];
        node.style.opacity = String(s.opacity);
        if (s.opacity <= 0) return;
        const x = (x0 + Math.cos(angle) * 0.32 * s.k) * w, y = (0.04 + Math.sin(angle) * 0.32 * s.k) * h;
        node.style.width = `${(len * w).toFixed(1)}px`;
        node.style.transform = `translate(${(x - len * w).toFixed(1)}px,${y.toFixed(1)}px) rotate(${angle.toFixed(3)}rad)`;
      });
      for (const credit of st.credits) credits.get(credit.key).style.opacity = String(credit.opacity);
      const line = st.narration.reduce((best, n) => (n.opacity > (best?.opacity ?? 0) ? n : best), null);
      if (line && line.key !== narrationKey) { narrationKey = line.key; narrationLine.textContent = INTRO_NARRATION.find((n) => n.key === line.key).text; }
      narration.style.opacity = String(line?.opacity ?? 0);
      title.style.opacity = String(st.title.opacity);
      title.style.transform = `translate(-50%,-50%) translateY(${(st.title.y * host.clientHeight).toFixed(3)}px) scale(${st.title.scale.toFixed(5)})`;
      title.style.filter = st.title.blur > 0.02 ? `blur(${st.title.blur.toFixed(2)}px)` : 'none';
      light.style.opacity = String(st.title.impact * 0.6);
      if (st.ready && phase === 'playing') land('carried');
    }
    frameCount++;
    if (debug) debugState.frames = frameCount;
    if (debug && !redraw) {
      debugState.phase = phase; debugState.time = time;
      debugState.frameMs = delta; debugState.presentationMs = stamp + frameInterval;
      debugState.titleY = st.title.y; debugState.titleOpacity = st.title.opacity;
      debugState.titleScale = st.title.scale; debugState.titleBlur = st.title.blur;
      if (st.title.impact > 0 && debugState.impactTime === null) debugState.impactTime = time;
      if (st.ready && debugState.readyTime === null) debugState.readyTime = time;
    }
    if (phase !== 'landed' && frameId === null) frameId = win.requestAnimationFrame(draw);
  };
  function draw(stamp) {
    frameId = null;
    try { renderFrame(stamp); }
    catch (error) {
      console.warn('[intro] stopping the film:', error.message);
      if (phase !== 'landed') { theme.setLevel(MENU_THEME_GAIN, MENU_FADE_SECONDS); finish(); }
      else { broken = true; win.removeEventListener('resize', requestDraw); }
    }
  }
  function requestDraw() { if (!over && !broken && frameId === null) frameId = win.requestAnimationFrame(draw); }
  frameId = win.requestAnimationFrame(draw);

  const prepare = async () => {
    await new Promise((resolve) => win.requestAnimationFrame(() => win.requestAnimationFrame(resolve)));
    if (over) return;
    const musicReady = phase === 'landed' ? true : theme.prepare();
    // The film is ready once it can play through; a film that never loads leaves the music, words and title on dark.
    const loaded = new Promise((resolve) => {
      if (video.readyState >= 4) return resolve(true);
      video.addEventListener('canplaythrough', () => resolve(true), { once: true });
      video.addEventListener('error', () => resolve(false), { once: true });
      win.setTimeout(() => resolve(video.readyState >= 2), FILM_WAIT_MS);
    });
    await Promise.all([musicReady, decoded, loaded]);
    filmReady = await loaded;
    debugState.filmReady = filmReady;
    if (over) return;
    if (phase === 'landed') { requestDraw(); return; }
    if (phase === 'preparing') {
      phase = 'ready'; begin.disabled = false;
      status.textContent = reduced ? t('menu.intro.readyReduced', 'Tap anywhere to begin. Reduced motion is on.') : t('menu.intro.ready', 'Tap anywhere to begin. Best with sound on.');
      if (freezeAt !== null) { phase = 'playing'; gate.hidden = true; }
      else begin.focus({ preventScroll: true });
    }
  };
  if (landed) land('opened');
  void prepare().catch(error => { console.warn('[intro] preparation failed:', error.message); land('opened'); });
  return done;
}

export async function runCinematicFrontDoor(openMenu, { skip = false, menuMusic = false, doc = document, debug = false, freezeAt = null, theme = new IntroTheme() } = {}) {
  let menu = null, release = null;
  const reveal = () => { menu ??= openMenu(); };
  const onVisibility = () => {
    if (doc.hidden) void theme.pause().catch(() => {});
    else if (theme.source) void theme.unlock();
  };
  let menuThemeAsked = false;
  const startMenuTheme = () => {
    if (menuThemeAsked || theme.disposed) return;
    menuThemeAsked = true;
    void Promise.all([theme.unlock(), theme.prepare()]).then(([ok, loaded]) => {
      if (ok && loaded && !theme.disposed) { theme.setLevel(MENU_THEME_GAIN, 0); theme.start(); }
    });
  };
  const onGesture = () => {
    if (theme.source && theme.context?.state !== 'running') void theme.unlock();
    else if (skip && menuMusic && !theme.source) startMenuTheme();
  };
  doc.addEventListener('visibilitychange', onVisibility);
  doc.addEventListener('pointerdown', onGesture);
  doc.addEventListener('keydown', onGesture);
  try {
    if (!skip || menuMusic) {
      try { release = await runIntro({ theme, onReveal: reveal, doc, freezeAt, debug, landed: skip }); }
      catch (error) { console.warn('[intro] opening the menu:', error.message); }
    }
    reveal();
    return await menu;
  } finally {
    release?.();
    doc.removeEventListener('visibilitychange', onVisibility);
    doc.removeEventListener('pointerdown', onGesture);
    doc.removeEventListener('keydown', onGesture);
    await theme.dispose();
    if (debug && doc.defaultView.__intro) doc.defaultView.__intro.state.phase = 'disposed';
  }
}
