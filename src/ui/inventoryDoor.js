import { isEnhanced } from './uiSkin.js';
import { mountEnhancedChunk } from './enhancedChunk.js';
import { registerOverlay } from './enhancedOverlays.js';
import { NativeInventoryWindow, inventoryArtLoaded } from './nativeInventory.js';
import { closeSession, holdChestSave } from '../items/inventorySession.js';
import { immersiveFootsteps } from '../audio/immersiveFootsteps.js';
import { racialSuppressInventory } from '../afflictions/lycanthropy.js';
import { messageBox } from './notify.js';
import { ChoiceWindow } from './talkWindow.js';
import { noteFirstUse } from './tutorials.js';
import { t } from './textManager.js';

export { inventoryArtLoaded };

export function inventoryDoorReady() {
  return isEnhanced() || inventoryArtLoaded();
}

export function createInventoryWindow(deps = {}) {
  if (deps.fate) { noteFirstUse('revenants'); noteFirstUse('companions'); }
  if (deps.fate) return isEnhanced() && typeof document !== 'undefined' ? enhancedInventoryOverlay(deps) : classicFateWindow(deps.fate);
  const sup = racialSuppressInventory(deps.entity);
  if (sup) { messageBox(sup.text); return null; }
  noteFirstUse(deps.loot && !deps.loot.playerOwned ? 'loot' : 'inventory');
  let built;
  if (isEnhanced() && typeof document !== 'undefined') {
    built = enhancedInventoryOverlay(deps);
  } else {
    built = new NativeInventoryWindow(deps);
  }
  deps.loot?.opened?.();
  return built;
}

function classicFateWindow(fate) {
  const lines = [fate.name, fate.sub ?? '', '', fate.plea?.speech ? `"${fate.plea.speech}"` : (fate.plea?.body ?? ''), '',
    ...fate.options.map((o) => `${o.label}: ${o.detail}`)].filter((l, i, a) => l !== '' || (i > 0 && a[i - 1] !== ''));
  const options = fate.options.filter((o) => !o.disabled).map((o) => ({ code: `Key${o.key}`, label: `${o.key} - ${o.label}`, action: () => fate.choose(o.id) }));
  options.push({ code: 'Escape', label: t('inventory.fate.leave', 'Esc: Leave it kneeling'), action: () => {} });
  return new ChoiceWindow({ lines, options });
}

function enhancedInventoryOverlay(deps) {
  let fired = false;
  let view = null;

  const host = document.createElement('div');
  host.id = 'enhanced-inventory';
  host.style.cssText = 'position:fixed;inset:0;z-index:13;background:transparent;overflow:hidden;overflow:clip';
  document.body.append(host);
  let unregister = () => {};
  const gate = { saving: false, saved: false };

  const close = () => {
    if (fired || holdChestSave(gate, deps.loot, close)) return;
    unregister();
    const dropped = view?.dropped?.() ?? [];
    view?.unmount();
    view = null;
    host.remove();
    fired = true;
    closeSession(deps, { dropped });
    immersiveFootsteps.onInventoryClose(deps.entity ?? null);
  };
  unregister = registerOverlay(close);

  const overlay = {
    isChoiceWindow: true,
    get done() { return fired; },
    input() { },
    click() { },
    wheel() { },
    hover() { },
    tick() { },
    draw() { },
    dispose() { close(); },
  };

  mountEnhancedChunk({
    load: () => Promise.all([import('./enhancedInventory.js'), import('../combat/fpArm.js').catch(() => null)]),
    mount: ([{ mountEnhancedInventory }, armMod]) => {
      view = mountEnhancedInventory(host, { ...deps, onExit: close, fpArm: armMod?.fpArm ?? null });
    },
    alive: () => !fired, host, onDismiss: () => { host.remove(); fired = true; }, label: 'inventory',
  });

  return overlay;
}
