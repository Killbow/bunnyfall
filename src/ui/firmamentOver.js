// @ts-check
import { mountEnhancedChunk } from './enhancedChunk.js';
import { registerOverlay } from './enhancedOverlays.js';

/** @param {{ alive: () => boolean, below: () => void, back: () => void, id: string, label: string, load: () => Promise<any>, mount: (mod: any, host: HTMLElement, arg: any, onExit: () => void) => { destroy?: () => void, back?: () => boolean } }} o */
function overPage({ alive, below, back, id, label, load, mount }) {
  let host = /** @type {HTMLElement|null} */ (null);
  let view = /** @type {{ destroy?: () => void, back?: () => boolean }|null} */ (null);
  function drop() {
    const v = view, h = host;
    view = null;
    host = null;
    try { v?.destroy?.(); } catch { }
    h?.remove();
  }
  function open(arg) {
    if (host || !alive()) return;
    const h = document.createElement('div');
    h.id = id;
    h.style.cssText = 'position:fixed;inset:0;z-index:14;background:transparent;overflow:hidden';
    document.body.append(h);
    host = h;
    const gone = () => { if (host === h) drop(); else h.remove(); };
    mountEnhancedChunk({
      load,
      alive: () => alive() && host === h,
      host: h, onDismiss: gone, label,
      mount: (mod) => {
        below();
        view = mount(mod, h, arg, () => {
          if (host !== h) return;
          host = null;
          view = null;
          h.remove();
          if (alive()) back();
        });
      },
    });
  }
  return { open, drop, up: () => !!host, view: () => view };
}

/** @param {{ alive: () => boolean, below: () => void, back: () => void }} o */
export function revenantStarsOver({ alive, below, back }) {
  let last = null;
  const o = overPage({
    alive, below, id: 'enhanced-revenant-stars-view', label: 'revenant-stars',
    back: () => { back(); refocus(last); },
    load: () => import('./revenantStarsWindow.js'),
    mount: ({ mountRevenantStarsWindow }, h, id, onExit) => {
      let unregister = () => {};
      const view = mountRevenantStarsWindow(h, { id, onExit: () => { unregister(); onExit(); } });
      const closer = () => { if (view.tryClose() === false) unregister = registerOverlay(closer); };
      unregister = registerOverlay(closer);
      return { ...view, destroy: () => { unregister(); view.destroy(); } };
    },
  });
  return {
    hook: (id) => { last = id; o.open(id); }, drop: o.drop, up: o.up,
    asks: () => { try { return !!o.view()?.back?.(); } catch { return false; } },
    view: o.view,
  };
}
function refocus(id) {
  if (!id || typeof document === 'undefined') return;
  const go = () => /** @type {any} */ (globalThis.document?.querySelector?.(`[data-focus="cmp-${id}-stars"]`))?.focus?.({ preventScroll: true });
  go();
  setTimeout(go, 60);
}
