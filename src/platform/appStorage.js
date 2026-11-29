let _wrapped = null;
let _wrappedFrom = null;

function wrapShellStorage(bridge) {
  return {
    get length() { return bridge.length(); },
    key: (i) => bridge.key(i),
    getItem: (k) => bridge.getItem(k),
    // setItem throws on failure, as localStorage does; callers already catch it.
    setItem: (k, v) => { bridge.setItem(k, String(v)); },
    removeItem: (k) => { bridge.removeItem(k); },
  };
}

// Per tab, so the online id is one tab's: in shared browser storage a second tab's hello replaced the first's.
export function tabStorage() {
  try { return globalThis.sessionStorage ?? null; } catch { return null; }
}

export function rescanSaves() {
  try { globalThis.daggerShell?.storage?.rescan?.(); } catch { }
}

// Resolution order: the desktop shell's file store, then localStorage, then null.
export function appStorage() {
  try {
    const bridge = globalThis.daggerShell?.storage;
    if (bridge) {
      if (_wrappedFrom !== bridge) { _wrapped = wrapShellStorage(bridge); _wrappedFrom = bridge; }
      return _wrapped;
    }
    return globalThis.localStorage ?? null;
  } catch { return null; }
}
