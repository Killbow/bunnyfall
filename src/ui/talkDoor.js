import { isEnhanced } from './uiSkin.js';
import { mountEnhancedChunk } from './enhancedChunk.js';
import { registerOverlay } from './enhancedOverlays.js';
import { NativeTalkWindow, talkArtLoaded } from './nativeTalk.js';
import { noteFirstUse } from './tutorials.js';

export function talkDoorReady() {
  return isEnhanced() || talkArtLoaded();
}

export function createTalkWindow(greeting, hooks) {
  noteFirstUse('talk');
  const model = new NativeTalkWindow(greeting, hooks);
  if (isEnhanced() && typeof document !== 'undefined') return enhancedTalkOverlay(model, hooks);
  return model;
}

function enhancedTalkOverlay(model, hooks) {
  let host = null;
  let view = null;
  let torn = false;
  let unregister = () => {};
  const teardown = () => {
    if (torn) return;
    torn = true;
    unregister();
    try { view?.destroy?.(); } catch { }
    try { host?.remove(); } catch { }
    host = null; view = null;
  };
  const goodbye = () => {
    if (!model.done) model.press('goodbye');
    // Pointer lock needs a user gesture, so the relock runs inside the closing keydown or click.
    hooks.relock?.();
    teardown();
  };
  host = document.createElement('div');
  host.id = 'enhanced-talk';
  host.style.cssText = 'position:fixed;inset:0;z-index:11';
  document.body.append(host);
  unregister = registerOverlay(goodbye);
  mountEnhancedChunk({
    load: () => import('./enhancedTalk.js'),
    mount: ({ mountEnhancedTalk }) => { view = mountEnhancedTalk(host, { model, onExit: teardown, relock: () => hooks.relock?.() }); },
    alive: () => !torn, host, onDismiss: goodbye, label: 'talk',
  });
  return {
    isChoiceWindow: true,
    get done() { return torn; },
    input(code, e = null) {
      if (torn) return;
      if (view) view.key(code, e);
      else if (code !== 'Enter') { model.input(code, e); if (model.done) teardown(); }
    },
    click() { return true; },
    wheel() { },
    hover() { },
    tick() { },
    draw() {
      if (model.done && !torn) teardown();
      else view?.frame?.();
    },
    close: goodbye,
    dispose: teardown,
    destroy: teardown,
  };
}
