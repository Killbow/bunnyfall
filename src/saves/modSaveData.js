const _mods = new Map();

export function registerModSaveData(vendor, { newSaveData, getSaveData, restoreSaveData, newGame = null }) {
  _mods.set(vendor, { newSaveData, getSaveData, restoreSaveData, newGame });
}

export function modSaveRecords() {
  const out = {};
  for (const [vendor, m] of _mods) out[vendor] = m.getSaveData();
  return out;
}

export function restoreModSaveRecords(modData, onError = null) {
  for (const [vendor, m] of _mods) {
    const rec = modData?.[vendor];
    try {
      m.restoreSaveData(rec != null ? rec : m.newSaveData());
    } catch (e) {
      console.error(`Failed to load mod data for \`${vendor}\`. Exception: ${e?.message ?? e}`);
      onError?.(vendor, e);
    }
  }
}

export function newGameModSaveRecords() {
  for (const m of _mods.values()) {
    if (m.newGame) m.newGame();
    else m.restoreSaveData(m.newSaveData());
  }
}

export const registeredModSaveVendors = () => [..._mods.keys()];
export function _resetModSaveData() { _mods.clear(); }
