// First, so the close stack's key listener is the window's first (ui/kit/layerStack.js installCloseStack).
import './ui/kit/layerStack.js';
import { crashText } from './ui/crashText.js';
import { Renderer } from './render/renderer.js';
import { installCapture } from './scenes/capture.js';
import { retroFrameConfig } from './render/retroMode.js';
import { renderScaleSetting } from './render/renderScale.js';
import { windowEmissionRGB } from './render/windowEmission.js';
// The game hosts load through dynamic imports so the entry's static import graph holds none of them.
const bootExterior = (...a) => import('./scenes/exterior.js').then((m) => m.bootExterior(...a));
const bootInterior = (...a) => import('./scenes/interior.js').then((m) => m.bootInterior(...a));
const bootDungeon = (...a) => import('./scenes/dungeon.js').then((m) => m.bootDungeon(...a));
const bootWorld = (...a) => import('./scenes/world.js').then((m) => m.bootWorld(...a));

import { ensureArena2, getBytes } from './scenes/dataSource.js';
import { applyCinemaFlags, hideCinemaPage, installCinemaCamera } from './scenes/cinema.js';
import { installCursor } from './ui/cursor.js';
import { mountFpsCounter } from './ui/fpsCounter.js';
import { installFramePacer } from './platform/frameCap.js';
import { setScreenshotCanvas } from './ui/screenshot.js';
import { getPref } from './ui/uiPrefs.js';
import { publishBootParams, BOOT_DOOR_KEYS } from './platform/onlineLane.js';
import { staleChunkAction, RELOAD_KEY, STALE_CHUNK_TEXT } from './platform/staleChunk.js';
import { loseGlContext, onPageGone, releaseGlContexts } from './render/glRelease.js';
import './ui/namePicker.js';
import { applyTheme } from './ui/theme/themeManager.js';
import { applyPackLayout } from './ui/packLayout.js';
import { followWindowScale } from './ui/windowScale.js';

// The interface theme is on the page before the first window is built (docs/UI.md).
applyTheme();
applyPackLayout();
followWindowScale();

async function boot() {
  // Install the pacer first, before any loop asks for a frame.
  installFramePacer();
  import('./ui/menuNav.js').then((m) => m.installMenuNav(), () => {});
  installCursor();
  const canvas = document.getElementById('c');
  const gpuTrail = typeof globalThis.daggerShell?.gpuTrail === 'function'
    ? await import('./render/gpuTrail.js').then((m) => m.gpuTrailOn(canvas, globalThis.daggerShell.gpuTrail)).catch(() => null) : null;
  installCapture(Renderer);   // ?capture only: keeps CPU copies for the intro's scene bake
  const renderer = new Renderer(canvas);
  onPageGone(() => { pageGoing = true; loseGlContext(renderer.gl); });
  import('./render/portraitRenderer.js').then(({ setPortraitRenderer }) => setPortraitRenderer(renderer)).catch(() => {});
  renderer.setRetroSource(retroFrameConfig);
  renderer.setRenderScaleSource(renderScaleSetting);
  // BUNNYFALL: ?cinema sets its flags in the address before anything reads it (src/scenes/cinema.js).
  if (applyCinemaFlags()) { hideCinemaPage(); installCinemaCamera(); }
  const params = new URLSearchParams(location.search);
  // The language tables load first, because every door below draws text; a failure leaves English.
  await import('./ui/localeData.js').then(({ initLocale }) => initLocale(params)).catch((err) => console.error('[text] the language module could not load; English stands:', err?.message ?? err));
  setScreenshotCanvas(canvas);
  Promise.all([import('./ui/input.js'), import('./ui/controlsConfig.js'), import('./ui/notify.js')])
    .then(([input, cfg, notify]) => input.setKeybindNoticeSink((report) => { for (const line of cfg.keybindCarryNotes(report)) notify.hudTextWhenShown(line, 12); }))
    .catch((err) => console.warn('[keybinds] the carry notice could not load:', err?.message ?? err));
  if (typeof globalThis.daggerShell?.onUpdateReady === 'function') {
    Promise.all([import('./platform/shellUpdates.js'), import('./ui/notify.js')])
      .then(([updates, notify]) => updates.listenForShellUpdates(globalThis.daggerShell, (text) => notify.hudTextWhenShown(text, 12)))
      .catch((err) => console.warn('[update] the update notice could not load:', err?.message ?? err));
  }
  const fps = mountFpsCounter({ enabled: () => params.has('fps') || !!getPref('showFps'), stats: () => renderer.stats, info: () => renderer.frameInfo });
  gpuTrail?.start(renderer, fps.last);
  const status = (msg) => {
    if (msg == null) { document.title = 'Campfire: Embertales'; return; }
    document.title = `Campfire: Embertales - ${msg}`;
  };
  let _data = null;
  // Idempotent, because the front door runs before the data gate and needs no game data.
  const ensureData = () => (_data ??= (async () => {
    await ensureArena2();
  })());
  if (params.has('music') || params.has('textures')) {
    await ensureData();
    const ds = await import('./scenes/dataSource.js');
    if (params.has('music')) await ds.pickMusicFolder();
    if (params.has('textures')) await ds.pickTextureFolder();
  }
  renderer.setWindowEmission(windowEmissionRGB(params.get('window') || 'day'));
  if (params.has('interior')) { await ensureData(); return bootInterior(canvas, renderer, params, status); }
  if (params.has('dungeon')) { await ensureData(); return bootDungeon(canvas, renderer, params, status); }
  if (params.has('world')) { await ensureData(); return bootWorld(canvas, renderer, params, status); }
  if (params.has('exterior') || params.has('region') || params.has('loc')) { await ensureData(); return bootExterior(canvas, renderer, params, status); }
  if (params.has('shot') || params.has('nomenu')) { await ensureData(); return bootDungeon(canvas, renderer, params, status); }

  let choice;
  if (params.has('begin')) choice = 'begin';
  else {
    import('./render/bootPrograms.js').then((m) => m.startBootPrograms(renderer, params)).catch(() => {});
    // Clear stale door keys, then publish, so a stale URL never reaches the online lane.
    for (const k of BOOT_DOOR_KEYS) params.delete(k);
    publishBootParams(params);
    const [{ runEnhancedMenu }, { runCinematicFrontDoor }, { attachMenuPad }, { padDoorCursorLaw }, { GAUNTLET_POINT }] = await Promise.all([
      import('./ui/enhancedMenu.js'), import('./ui/introScreen.js'), import('./ui/menuPad.js'), import('./ui/padCursor.js'), import('./ui/plusCursor.js'),
    ]);
    const detachMenuPad = attachMenuPad({ cursor: { law: padDoorCursorLaw, art: GAUNTLET_POINT } });
    import('./ui/uiClickSound.js').then((m) => m.wakeUiClickSound(getBytes)).catch(() => {});
    status('introduction');
    const freeze = import.meta.env.DEV && params.has('introat') ? Number(params.get('introat')) : null;
    // Warm the world chunks two frames after the door starts. A deploy can rename chunks, so catch.
    const warmWorld = () => requestAnimationFrame(() => requestAnimationFrame(() => { import('./scenes/world.js').catch(() => {}); }));
    const door = runCinematicFrontDoor(() => {
      status('main menu');
      return runEnhancedMenu();
    }, {
      skip: params.has('nointro') || !!getPref('skipStartVideo'),
      menuMusic: !params.has('nointro') && !!getPref('skipStartVideo'),
      debug: import.meta.env.DEV && params.has('introdebug'),
      freezeAt: freeze !== null && Number.isFinite(freeze) ? Math.max(0, freeze) : null,
    }).finally(detachMenuPad);
    warmWorld();
    choice = await door;
  }
  if (choice !== 'begin') {
    await ensureData();
    let bootPlate = await import('./ui/loadingScreen.js').then((m) => m.raiseBootPlate());
    // Each door param is set by its own choice and deleted on every other, so a stale key never carries over.
    if (choice === 'continue' || choice === 'load' || choice === 'online') params.set('load', '1');
    else params.delete('load');
    if (choice === 'online' || choice === 'online-new') params.set('online', '1');
    else params.delete('online');
    const { takePickedSaveKey, takePickedRealmId } = await import('./ui/enhancedMenu.js');
    const picked = takePickedSaveKey();
    if (choice === 'load' && picked != null) params.set('loadkey', String(picked));
    else params.delete('loadkey');
    const realmId = choice === 'online' ? takePickedRealmId() : null;
    const { takePickedRealmRestore } = await import('./ui/enhancedMenu.js');
    const realmRestore = !!realmId && takePickedRealmRestore();
    if (realmId) params.set('realm', realmId);
    else params.delete('realm');
    if (choice === 'online-new') params.set('realmnew', '1');
    else params.delete('realmnew');
    const { takePickedLegacyBirth } = await import('./ui/enhancedMenu.js');
    const legacyBirth = choice === 'online-new' ? takePickedLegacyBirth() : null;
    if (legacyBirth) {
      params.set('legacyborn', String(legacyBirth.personId));
      params.set('region', legacyBirth.region);
      params.set('loc', legacyBirth.loc);
    } else { params.delete('legacyborn'); params.delete('region'); params.delete('loc'); }
    const [, testId, testRace, testPower] = typeof choice === 'string' ? choice.split(':') : [];
    const enteringTest = typeof choice === 'string' && choice.startsWith('test:');
    for (const [key, value] of [['test', testId], ['testrace', testRace], ['testpower', testPower]]) {
      if (enteringTest && value) params.set(key, value);
      else params.delete(key);
    }
    const { testStartsOutdoors } = await import('./characters/testRoom.js');
    if (testStartsOutdoors(params.get('test'))) params.delete('classic');
    else params.set('classic', '1');
    if (legacyBirth) params.delete('classic');
    // A fresh character takes the opening in Daggerfall instead of the classic start (src/quests/openingLaw.js).
    await import('./quests/openingLaw.js').then((m) => m.applyOpeningParams(params, choice, legacyBirth));
    if (realmRestore) { params.set('restore', '1'); params.set('region', 'Daggerfall'); params.set('loc', 'Gothway Garden'); params.delete('classic'); }
    else params.delete('restore');
    // The URL carries the decided params, because the online lane reads location.search and not this copy.
    publishBootParams(params);
    if ((choice === 'new' || (choice === 'online-new' && !legacyBirth)) && !params.has('nohall')) {
      const { runChargenHall } = await import('./scenes/chargenHall.js');
      const born = await runChargenHall(canvas, renderer, (s) => { if (s) bootPlate.line?.(s); else bootPlate.end(); })
        .catch((e) => { console.warn('[chargen hall] the hall would not open - the world asks instead', e); return null; });
      bootPlate.end();
      if (born?.cancel) { location.reload(); return; }
      bootPlate = await import('./ui/loadingScreen.js').then((m) => m.raiseBootPlate());
    }
    return bootWorld(canvas, renderer, params, status).finally(() => bootPlate.end());
  }
  await ensureData();
  if (!params.has('novideo') && !getPref('skipStartVideo')) {
    try {
      const { playVideo } = await import('./ui/videoPlayer.js');
      const { ensureAudio } = await import('./scenes/shared.js');
      status('splash');
      // Not awaited: the context is created synchronously, and awaiting the archives holds the splash on black.
      ensureAudio(getBytes);
      await playVideo(canvas, renderer, await getBytes('ANIM0001.VID'));
    } catch (e) {
      console.warn('[boot] ANIM0001.VID unavailable - skipping the splash:', e?.message ?? e);
    }
  }
  const { runMenu } = await import('./scenes/menu.js');
  const action = await runMenu(canvas, renderer, status);
  if (action === 'load') params.set('load', '1');
  else params.delete('load');
  params.delete('online');
  const { takePickedLoadKey } = await import('./scenes/menu.js');
  const pickedKey = takePickedLoadKey();
  if (action === 'load' && pickedKey != null) params.set('loadkey', String(pickedKey));
  else params.delete('loadkey');
  if (action === 'classicload') params.set('classicload', '1');
  else params.delete('classicload');
  params.set('classic', '1');
  // The URL carries the decided params, because every location.search reader boots from it.
  publishBootParams(params);
  return bootWorld(canvas, renderer, params, status);
}

const reloadTried = () => {
  // sessionStorage can throw, and no memory must mean no free reload so a dead page cannot reload forever.
  try { return !!globalThis.sessionStorage?.getItem(RELOAD_KEY); } catch { return true; }
};
const rememberReload = () => {
  try { globalThis.sessionStorage.setItem(RELOAD_KEY, '1'); return true; } catch { return false; }
};

(typeof document === 'undefined' ? Promise.resolve() : boot()).then(() => {
  try { globalThis.sessionStorage?.removeItem(RELOAD_KEY); } catch { }
}).catch((e) => {
  const act = staleChunkAction(e, { reloaded: reloadTried() });
  if (act === 'reload' && rememberReload()) {
    console.warn('[boot] a chunk of this build is gone - reloading onto the current one', e);
    location.reload();
    return;
  }
  document.body.textContent = act === 'rethrow' ? `boot failed: ${e.message}` : STALE_CHUNK_TEXT;
  console.error(e);
  if (/re-pick|not in the stored/i.test(e.message)) {
    const b = document.createElement('button');
    b.textContent = 'clear stored data and pick again';
    b.style.cssText = 'display:block;margin:16px;padding:12px;font:14px monospace;-webkit-font-smoothing:antialiased;letter-spacing:normal;';
    b.onclick = async () => {
      const { clearStoredData } = await import('./scenes/dataSource.js');
      try { await clearStoredData(); } catch { }
      location.reload();
    };
    document.body.appendChild(b);
  }
});

function crashOverlay(msg) {
  const prior = document.getElementById('crash');
  if (prior) {
    prior._count = (prior._count ?? 1) + 1;
    prior.textContent = `CRASH (${prior._count})\n${msg}`;
    crashDismiss(prior);
    return prior;
  }
  const el = document.createElement('pre');
  el.id = 'crash';
  el.style.cssText = 'position:fixed;left:8px;right:8px;bottom:8px;max-height:45%;overflow:auto;background:#300;color:#f88;font:12px monospace;-webkit-font-smoothing:antialiased;letter-spacing:normal;padding:8px;border:1px solid #f66;z-index:20;white-space:pre-wrap;pointer-events:none';
  el.textContent = `CRASH\n${msg}`;
  crashDismiss(el);
  document.body.appendChild(el);
  return el;
}
function crashDismiss(el) {
  if (el._kept) return;
  const b = document.createElement('button');
  b.textContent = 'Dismiss';
  b.style.cssText = 'display:block;margin-top:6px;padding:2px 10px;font:12px monospace;pointer-events:auto;cursor:pointer';
  b.onclick = (e) => { e?.stopPropagation?.(); el.remove(); };
  el._dismiss = b;
  el.appendChild(b);
}

let pageGoing = false;
// A page in the back-forward cache (`persisted`) keeps its contexts; any other page releases them.
addEventListener('pagehide', (e) => { if (!e.persisted) releaseGlContexts(); });

addEventListener('error', (e) => crashOverlay(crashText(e.error, e) || e.message));
addEventListener('unhandledrejection', (e) => crashOverlay(`unhandled rejection\n${crashText(e.reason)}`));

document.getElementById('c')?.addEventListener('webglcontextlost', (e) => {
  e.preventDefault();
  // A context lost because the page is closing is intended, so no reload report is shown.
  if (pageGoing) return;
  const el = crashOverlay('the graphics stopped: the graphics card was reset, or ran short of memory\n\nclick or tap here to reload');
  el.style.pointerEvents = 'auto';
  el.onclick = () => location.reload();
  // The reload report is the way back from a lost context, so a later crash report never dismisses it.
  el._kept = true; el._dismiss?.remove?.();
});
