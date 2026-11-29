const MAX_MESSAGE_COUNT = 10;

// A window with no field pauses; only an explicit false opts out.
export const pauseWhileOpen = (win) => !!win && win.pauseWhileOpen !== false;

// A window with no field takes the null arm and paints nothing beneath it.
export const paintsPreviousWindow = (win) => !!win && win.previousWindow === true;

export const hidesHud = (win) => !!win && win.hidesHud === true;

export const holdsTop = (win) => !!win && win.holdsTop === true;

const HELD_BY = new WeakMap();

export function windowCovered(win) {
  // A window no stack holds is nobody's to cover.
  const stack = win ? HELD_BY.get(win) : null;
  return !!stack && stack.topWindow() !== win;
}

/**
 * @param hud
 * @param onTop
 * @param onWindowChange
 * @param clearActions
 */
export function makeWindowStack({ hud = null, onTop = null, onWindowChange = null, clearActions = null } = {}) {
  const windows = hud ? [hud] : [];
  const messages = [];
  let gamePaused = false;

  const isHud = (w) => !!hud && w === hud;
  const top = () => (windows.length > 0 ? windows[windows.length - 1] : null);
  const hold = (w) => { if (w && typeof w === 'object') HELD_BY.set(w, api); };
  const unhold = (w) => { if (w && typeof w === 'object' && HELD_BY.get(w) === api) HELD_BY.delete(w); };

  let lastTop = top();
  const publishTop = () => {
    const t = top();
    if (t === lastTop) return;
    lastTop = t;
    onTop?.(t);
  };

  function addWindow(win, at = windows.length) {
    windows.splice(at, 0, win);
    hold(win);
    win.onPush?.();
    // The pause is a latch: a non-pausing window over a pausing one leaves the game paused until the stack drains.
    if (pauseWhileOpen(win)) gamePaused = true;
  }

  function removeWindow() {
    const oldWindow = top();
    if (oldWindow && !isHud(oldWindow)) {
      windows.pop();
      unhold(oldWindow);
      oldWindow.onPop?.();
      const t = top();
      if (t) t.onReturn?.();
    }
    if (hud ? windows.length <= 1 : windows.length < 1) gamePaused = false;
  }

  function drain() {
    while (windows.length > 0) {
      const before = windows.length;
      removeWindow();
      // The HUD is never popped, so stop when a pop stops moving instead of hanging the frame.
      if (windows.length === before) break;
    }
  }

  const api = {
    topWindow: top,
    windowCount: () => windows.length - (hud ? 1 : 0),
    messageCount: () => messages.length,
    depth: () => windows.length - (hud ? 1 : 0),

    pushWindow(win) {
      if (!win) return false;
      const t = top();
      // Over a window that holds the top the push goes beneath it, so the top and the host's slot do not move.
      if (holdsTop(t) && !isHud(t)) {
        addWindow(win, windows.length - 1);
        onWindowChange?.();
        return true;
      }
      addWindow(win);
      clearActions?.();
      publishTop();
      onWindowChange?.();
      return true;
    },

    popWindow() {
      removeWindow();
      publishTop();
      onWindowChange?.();
    },

    containsWindow(win) { return windows.indexOf(win) >= 0; },

    // Deepest first with the HUD skipped, since hosts draw the HUD outside the stack and the top after.
    eachCoveredWindow(fn) {
      for (let i = 0; i < windows.length - 1; i++) if (!isHud(windows[i])) fn(windows[i], i);
    },

    eachPaintedBeneath(fn) {
      // Nothing beneath a window that holds the top paints, or a waiting box floats over the death screen.
      if (holdsTop(top())) return;
      api.eachCoveredWindow(fn);
    },

    hudCovered(slot = null) {
      const open = windows.filter((w) => !isHud(w));
      // A slot a host filled by hand this frame is not pushed yet, so it counts here.
      if (slot && !open.includes(slot)) open.push(slot);
      return open.some((w) => !paintsPreviousWindow(w));
    },

    changeWindow(win) {
      drain();
      if (win) addWindow(win);
      publishTop();
      onWindowChange?.();
    },

    clear(onDrop = null) {
      // onDrop runs on every window, not only the top, since each owns textures a scene teardown must free.
      if (onDrop) for (let i = windows.length - 1; i >= 0; i--) if (!isHud(windows[i])) onDrop(windows[i]);
      drain();
      publishTop();
    },

    keepOnly(keep, onDrop = null) {
      for (let i = windows.length - 1; i >= 0; i--) {
        const w = windows[i];
        if (isHud(w) || w === keep) continue;
        windows.splice(i, 1);
        unhold(w);
        onDrop?.(w);
        w.onPop?.();
      }
      if (windows.length <= (hud ? 1 : 0)) gamePaused = false;
      publishTop();
      onWindowChange?.();
    },

    paused() {
      return gamePaused;
    },

    postMessage(message) {
      // An overflow clears the whole queue, as DFU does.
      if (messages.length >= MAX_MESSAGE_COUNT) messages.length = 0;
      messages.push(message);
    },
    getMessage() { return messages.length > 0 ? messages.shift() : ''; },
    peekMessage() { return messages.length > 0 ? messages[0] : ''; },

    // Hosts null their slot by hand, so the stack catches up from the live slot once a frame.
    reconcile(live) {
      const t = top();
      if (live === t) return false;
      if (!live) {
        if (windows.length === 0) return false;
        api.popWindow();
        return true;
      }
      if (windows.length === 0 || isHud(t)) {
        addWindow(live);
        publishTop();
        onWindowChange?.();
        return true;
      }
      windows[windows.length - 1] = live;
      unhold(t);
      hold(live);
      if (pauseWhileOpen(live)) gamePaused = true;
      lastTop = live;
      onWindowChange?.();
      return true;
    },
  };
  return api;
}

export function buildParamDict(message) {
  const dict = {};
  for (const part of String(message ?? '').split('?')) {
    if (part === '') continue;
    const parts = part.split('=');
    if (parts.length !== 2) continue;
    dict[parts[0].trim()] = parts[1].trim();
  }
  return dict;
}
