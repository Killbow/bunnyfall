// @ts-check
// Panels other features add to Notices of the Realm (ui/worldEventsBoard.js), drawn under the featured note on every
// redraw. `build` returns a node or null and must read cached state only: the board redraws every 1.5 s. `onOpen` runs
// each time the board opens, which is where a panel asks for fresh state.

/** @typedef {{ id: string, order?: number, build: () => (HTMLElement|null), onOpen?: () => unknown }} RealmPanel */

/** @type {RealmPanel[]} */
const panels = [];

/** Adds a panel, or replaces the one with the same id. Returns a function that takes it away. */
export function registerRealmPanel(/** @type {RealmPanel} */ p) {
  if (!p?.id || typeof p.build !== 'function') throw new Error('realm panel needs id and build');
  const at = panels.findIndex((x) => x.id === p.id);
  if (at >= 0) panels.splice(at, 1, p); else panels.push(p);
  return () => { const i = panels.indexOf(p); if (i >= 0) panels.splice(i, 1); };
}

/** Every panel's node, lowest order first; a panel that throws or builds nothing is left out. */
export function realmPanelNodes() {
  const out = [];
  for (const p of panels.slice().sort((a, b) => (a.order ?? 0) - (b.order ?? 0))) {
    try { const n = p.build(); if (n) out.push(n); } catch (e) { console.warn(`[realm panel ${p.id}]`, /** @type {any} */ (e)?.message ?? e); }
  }
  return out;
}

/** Tells every panel the board opened. */
export function realmPanelsOpened() {
  for (const p of panels) { try { p.onOpen?.(); } catch { } }
}
