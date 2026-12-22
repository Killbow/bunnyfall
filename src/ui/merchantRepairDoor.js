import { t } from './textManager.js';
import { mountEnhancedChunk } from './enhancedChunk.js';
import { registerOverlay } from './enhancedOverlays.js';
import { MerchantRepairWindow, preloadMerchantRepairArt, merchantRepairArtLoaded } from './merchantRepairWindow.js';
import { noteFirstUse } from './tutorials.js';

export { preloadMerchantRepairArt };

export function merchantRepairDoorReady() {
  return true;
}

export function createMerchantRepairWindow(hooks = {}) {
  noteFirstUse('shops');
  if (typeof document !== 'undefined') return enhancedMerchantRepairOverlay(hooks);
  return new MerchantRepairWindow(hooks);
}

function enhancedMerchantRepairOverlay(hooks) {
  let fired = false;
  let view = null;
  const host = document.createElement('div');
  host.id = 'enhanced-merchant-repair';
  host.style.cssText = 'position:fixed;inset:0;z-index:13;background:transparent;overflow:hidden';
  document.body.append(host);
  let unregister = () => {};

  const close = () => {
    if (fired) return;
    unregister();
    view?.unmount();
    view = null;
    host.remove();
    fired = true;
    hooks.onClose?.();
  };
  unregister = registerOverlay(close);

  const overlay = {
    isChoiceWindow: true,
    hooks,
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
    load: () => import('./enhancedMerchantPanel.js'),
    mount: ({ mountEnhancedMerchantPanel }) => {
      view = mountEnhancedMerchantPanel(host, {
        title: hooks.title || t('repair.door.title', 'Repair Shop'),
        buttons: [
          { label: t('repair.door.repairItem', 'Repair item'), onClick: () => { close(); hooks.onRepair?.(); } },
          { label: 'Talk', onClick: () => { close(); hooks.onTalk?.(); } },
          ...(hooks.buy ? [{ label: hooks.buy.label, onClick: () => { close(); hooks.buy.onOpen?.(); } }] : []),
          { label: 'Sell', onClick: () => { close(); hooks.onSell?.(); } },
          ...(hooks.wardrobe ? [{ label: hooks.wardrobe.label, icon: 'clothing', onClick: () => { close(); hooks.wardrobe.onOpen?.(); } }] : []),
          ...(hooks.portal ? [{ label: hooks.portal.label, onClick: () => { close(); hooks.portal.onBuy?.(); } }] : []),
          { label: 'Exit', onClick: close },
        ],
        onExit: close,
      });
    },
    alive: () => !fired, host, onDismiss: () => { host.remove(); fired = true; }, label: 'merchant-repair',
  });

  return overlay;
}
