import { isEnhanced } from './uiSkin.js';
import { mountEnhancedChunk } from './enhancedChunk.js';
import { registerOverlay } from './enhancedOverlays.js';
import { QuestJournalWindow, questJournalArtLoaded } from './questJournal.js';
import { PlayerHistoryWindow, playerHistoryArtLoaded } from './playerHistory.js';
import { noteFirstUse } from './tutorials.js';

export { questJournalArtLoaded, playerHistoryArtLoaded };

export const chronicleDoorReady = () => isEnhanced() || questJournalArtLoaded();
export const historyDoorReady = () => isEnhanced() || playerHistoryArtLoaded();

export function createChronicleWindow(deps = {}) {
  const section = deps.section ?? 'notes';
  noteFirstUse(section === 'notes' ? 'notebook' : 'quests');
  if (isEnhanced() && typeof document !== 'undefined') {
    if (!chronicleDoorReady()) return null;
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
  mountEnhancedChunk({
    load: () => import('./enhancedChronicle.js'),
    mount: ({ mountEnhancedChronicle }) => { view = mountEnhancedChronicle(host, { ...deps, section, onExit: close }); },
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
    close,
    dispose: close,
    destroy: close,
  };
}
