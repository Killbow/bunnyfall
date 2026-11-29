import { isEnhanced } from './uiSkin.js';
import { mountEnhancedChunk } from './enhancedChunk.js';
import { registerOverlay } from './enhancedOverlays.js';
import { SpellbookWindow, spellbookArtLoaded } from './spellbookWindow.js';
import { setSpellQuickslot } from '../items/quickslots.js';
import { noteFirstUse } from './tutorials.js';
import { abilitiesEnabled } from '../combat/abilities/progress.js';

export { spellbookArtLoaded };

export function spellbookDoorReady() {
  return isEnhanced() || (typeof document !== 'undefined' && abilitiesEnabled()) || spellbookArtLoaded();
}

export function createSpellbookWindow(deps = {}) {
  noteFirstUse('spellbook');
  if (!spellbookDoorReady()) return null;
  const { entity, magic, castCost, rows, onClose } = deps;
  const shared = {
    // Always the same array, because the window edits the book in place.
    spells: () => (entity.spells ??= []),
    entity,
    castCost,
    onReady: (sp, { noSpellPointCost } = {}) => {
      // Readying from the book fills the spell slot; the free lycanthropy cast is not a choice and skips it.
      if (!noSpellPointCost) setSpellQuickslot(sp);
      return magic?.readySpell?.(sp, { free: !!noSpellPointCost });
    },
    rows: rows ?? (() => []),
  };
  if ((isEnhanced() || abilitiesEnabled()) && typeof document !== 'undefined') {
    return enhancedSpellbookOverlay(shared, onClose);
  }
  const win = new SpellbookWindow({ ...shared, onClose });
  return win;
}

function enhancedSpellbookOverlay(shared, onClose) {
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
    onClose?.();
  };
  const mount = () => {
    if (host || done) return;
    host = document.createElement('div');
    host.id = 'enhanced-spellbook';
    host.style.cssText = 'position:fixed;inset:0;z-index:11';
    document.body.append(host);
  unregister = registerOverlay(close);
    mountEnhancedChunk({
      load: () => import('./enhancedSpellbook.js'),
      mount: ({ mountEnhancedSpellbook }) => { view = mountEnhancedSpellbook(host, { ...shared, onExit: close }); },
      alive: () => !done, host, onDismiss: close, label: 'spellbook',
    });
  };
  mount();
  return {
    isChoiceWindow: true,
    get done() { return done; },
    // Hosts call these arms unguarded, so a missing one throws inside their keydown handler.
    input() { },
    click() { },
    wheel() { },
    hover() { },
    tick() { },
    draw() { },
    // Hosts use close, dispose, and destroy for one act; dispose frees the div when a host drops the window.
    close,
    dispose: close,
    destroy: close,
  };
}
