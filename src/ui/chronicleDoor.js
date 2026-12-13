import { mountEnhancedChunk } from './enhancedChunk.js';
import { registerOverlay } from './enhancedOverlays.js';
import { QuestJournalWindow, questJournalArtLoaded } from './questJournal.js';
import { PlayerHistoryWindow, playerHistoryArtLoaded } from './playerHistory.js';
import { noteFirstUse } from './tutorials.js';
import { eventMeans } from './input.js';

export { questJournalArtLoaded, playerHistoryArtLoaded };

export const chronicleDoorReady = () => true;
export const historyDoorReady = () => true;

export function createChronicleWindow(deps = {}) {
  const section = deps.section ?? 'notes';
  noteFirstUse(section === 'notes' ? 'notebook' : 'quests');
  if (typeof document !== 'undefined') {
    if (!chronicleDoorReady()) return null;
    if (section === 'quests') return questWindowOverlay(deps);
    return enhancedChronicleOverlay(deps, section);
  }
  if (section === 'history') {
    return playerHistoryArtLoaded() ? new PlayerHistoryWindow(deps.entity) : null;
  }
  if (!questJournalArtLoaded()) return null;
  return new QuestJournalWindow({
    questMessages: deps.questMessages ?? (() => []),
    notebook: deps.notebook ?? (() => null),
    mode: deps.mode,
    currentLocationName: deps.currentLocationName,
    canFindPlace: deps.canFindPlace,
    gotoPlace: deps.gotoPlace,
  });
}

// The Quests window (ui/quests/questBook.js), loaded with its first opening, standing where the Chronicle would.
function questWindowOverlay(deps) {
  let win = null;
  let done = false;
  let unregister = () => {};
  const close = () => {
    if (done) return;
    done = true;
    unregister();
    window.removeEventListener('keydown', onKey, true);
    try { win?.close('door'); } catch { }
    win = null;
    deps.onClose?.();
  };
  function onKey(e) {
    if (!eventMeans(e, 'LogBook') || e.metaKey || e.ctrlKey || e.altKey) return;
    const tag = /** @type {any} */ (e.target)?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;
    e.preventDefault(); e.stopPropagation();
    if (!e.repeat) close();
  }
  window.addEventListener('keydown', onKey, true);
  unregister = registerOverlay(close);
  import('./quests/questBook.js').then(({ openQuestWindow }) => {
    if (done) return;
    win = openQuestWindow({ ...deps, onClose: close });
  }, (err) => { console.warn('[quests] the Quests window did not load', err); close(); });
  return {
    isChoiceWindow: true,
    get done() { return done; },
    input() { }, click() { }, wheel() { }, hover() { }, tick() { }, draw() { },
    close, dispose: close, destroy: close,
  };
}

function enhancedChronicleOverlay(deps, section) {
  let host = null;
  let view = null;
  let done = false;
  let unregister = () => {};
  const close = () => {
    if (done) return;
    done = true;
    unregister();
    try { view?.destroy?.(); } catch { }
    try { host?.remove(); } catch { }
    host = null; view = null;
    deps.onClose?.();
  };
  host = document.createElement('div');
  host.id = 'enhanced-chronicle';
  host.style.cssText = 'position:fixed;inset:0;z-index:11';
  document.body.append(host);
  unregister = registerOverlay(close);
  // The Chronicle's Quests row puts the Quests window in its place. The host keeps this one handle, which is done when
  // the Quests window closes.
  let quests = null;
  const openQuests = () => {
    if (done || quests) return;
    try { view?.destroy?.(); } catch { }
    try { host?.remove(); } catch { }
    host = null; view = null;
    unregister();
    unregister = () => {};
    quests = questWindowOverlay({ ...deps, onClose: () => { quests = null; close(); } });
  };
  mountEnhancedChunk({
    load: () => import('./enhancedChronicle.js'),
    mount: ({ mountEnhancedChronicle }) => { view = mountEnhancedChronicle(host, { ...deps, section, onExit: close, openQuests }); },
    alive: () => !done, host, onDismiss: close, label: 'chronicle',
  });
  return {
    isChoiceWindow: true,
    get done() { return done; },
    input() { },
    click() { },
    wheel() { },
    hover() { },
    tick() { },
    draw() { },
    close: () => (quests ? quests.close() : close()),
    dispose: () => (quests ? quests.close() : close()),
    destroy: () => (quests ? quests.close() : close()),
  };
}
