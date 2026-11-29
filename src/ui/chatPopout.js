export const CHAT_POPOUT_NAME = 'bunnyfall-chat';
export const CHAT_POPOUT_WAIT_MS = 15000;

export function chatPopoutUrl(href) {
  try { return new URL('../chat-popout.html', new URL('.', href)).href; } catch { return 'chat-popout.html'; }
}

/**
 * @param {object} o
 * @param {any} o.win
 * @param {(pop: any, wrap: any) => void} o.onReady
 * @param {() => void} o.onGone
 * @param {() => number} [o.now]
 * @param {() => string} [o.features]
 */
export function createChatPopout({ win, onReady, onGone, now = () => Date.now(), features = () => 'popup=yes,width=560,height=640' }) {
  let pop = null;
  let state = null;
  let since = 0;
  let offHide = null;

  const gone = () => {
    if (!state) return;
    state = null;
    offHide?.(); offHide = null;
    onGone?.();
  };
  const onPageHide = () => { try { pop?.close?.(); } catch { } };
  win.addEventListener?.('pagehide', onPageHide);

  return {
    open() {
      if (state) { try { pop?.focus?.(); } catch { } return true; }
      if (typeof win.open !== 'function') return false;
      let w = null;
      try { w = win.open(chatPopoutUrl(win.location?.href ?? ''), CHAT_POPOUT_NAME, features()); } catch { w = null; }
      if (!w) return false;
      pop = w;
      state = 'opening';
      since = now();
      return true;
    },
    frame() {
      if (!state) return;
      let closed = true;
      try { closed = !pop || pop.closed; } catch { closed = true; }
      if (closed) { gone(); return; }
      if (state !== 'opening') return;
      let wrap = null;
      try { const d = pop.document; wrap = d && d.readyState !== 'loading' ? d.getElementById('dfchat-pop') : null; } catch { wrap = null; }
      if (wrap) {
        state = 'open';
        const w = pop;
        const hide = () => { gone(); try { w.close(); } catch { } };
        pop.addEventListener('pagehide', hide);
        offHide = () => { try { pop.removeEventListener('pagehide', hide); } catch { } };
        onReady?.(pop, wrap);
        return;
      }
      if (now() - since > CHAT_POPOUT_WAIT_MS) { try { pop.close(); } catch { } gone(); }
    },
    close() {
      const w = pop;
      gone();
      try { w?.close?.(); } catch { }
    },
    focus() { try { pop?.focus?.(); } catch { } },
    state: () => state,
    view: () => (state === 'open' ? pop : null),
    destroy() {
      win.removeEventListener?.('pagehide', onPageHide);
      const w = pop;
      gone();
      try { w?.close?.(); } catch { }
    },
  };
}
