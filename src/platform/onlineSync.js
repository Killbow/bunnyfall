// @ts-check
import { ONLINE_FORCED_PREFS, ONLINE_FORCED_SETTINGS, ONLINE_ROOM_MOD_KEYS, ONLINE_WHOLE_MODS, onlineWholeModKey, isOnlinePage } from './onlineLane.js';
import { featureForControl } from '../mods/features.js';
import { getPref, setPref } from '../ui/uiPrefs.js';
import { getString, setValue, saveSettings } from './settings.js';
import { modSetting, setModSetting, MOD_SETTINGS } from '../mods/modSettings.js';
import { appStorage } from './appStorage.js';
import { labelOf } from '../ui/settingsCopy.js';

export const ONLINE_SYNC_STORE_KEY = 'dagger.onlineSync.v1';

export const ONLINE_LAYOUT_SETTINGS = Object.freeze({
  Experimental: Object.freeze({ SmallerDungeons: 'False' }),
});

function modKeyLabel(vendor, key) {
  const title = MOD_SETTINGS[vendor]?.title ?? vendor;
  if (key === 'Enabled') return title;
  const words = key.slice(key.lastIndexOf('.') + 1).replace(/([a-z0-9])([A-Z])/g, '$1 $2').toLowerCase();
  return `${title} - ${words}`;
}
const sameSetting = (a, b) => String(a ?? '').trim().toLowerCase() === String(b ?? '').trim().toLowerCase();
// A tuple mod key (Handheld Torches' fire magnitude, R5.4) is the same when its values are.
const sameModValue = (a, b) => (Array.isArray(a) && Array.isArray(b) ? a.length === b.length && a.every((x, i) => x === b[i]) : a === b);

/** @typedef {{ id: string, store: 'prefs'|'settings'|'mods', key: string, section?: string, vendor?: string, label: string, online: unknown, offline: unknown, same: boolean }} SyncRow */

/** @returns {SyncRow[] | null} */
export function onlineSyncPlan({ search } = /** @type {{ search?: string }} */ ({})) {
  if (isOnlinePage(search)) return null;
  /** @type {SyncRow[]} */
  const rows = [];
  for (const [key, online] of Object.entries(ONLINE_FORCED_PREFS)) {
    const offline = getPref(key);
    rows.push({ id: `prefs:${key}`, store: 'prefs', key, label: featureForControl('prefs', key)?.title ?? key, online, offline, same: offline === online });
  }
  for (const table of [ONLINE_FORCED_SETTINGS, ONLINE_LAYOUT_SETTINGS]) {
    for (const [section, keys] of Object.entries(table)) {
      for (const [key, online] of Object.entries(keys)) {
        const offline = getString(section, key);
        const full = `${section}/${key}`;
        rows.push({ id: `settings:${full}`, store: 'settings', section, key, label: labelOf(full), online, offline, same: sameSetting(offline, online) });
      }
    }
  }
  for (const [vendor, keys] of Object.entries(ONLINE_ROOM_MOD_KEYS)) {
    for (const [key, online] of Object.entries(keys)) {
      const offline = modSetting(vendor, key);
      rows.push({ id: `mods:${vendor}/${key}`, store: 'mods', vendor, key, label: modKeyLabel(vendor, key), online, offline, same: sameModValue(offline, online) });
    }
  }
  for (const vendor of Object.keys(ONLINE_WHOLE_MODS)) {
    for (const [key, def] of Object.entries(MOD_SETTINGS[vendor]?.keys ?? {})) {
      if (Object.hasOwn(ONLINE_ROOM_MOD_KEYS[vendor] ?? {}, key) || !onlineWholeModKey(vendor, key, undefined, { offline: true })) continue;
      const offline = modSetting(vendor, key);
      rows.push({ id: `mods:${vendor}/${key}`, store: 'mods', vendor, key, label: modKeyLabel(vendor, key), online: def.default, offline, same: offline === def.default });
    }
  }
  return rows;
}

function write(row, value) {
  if (row.store === 'prefs') setPref(row.key, value);
  else if (row.store === 'settings') setValue(/** @type {string} */ (row.section), row.key, value);
  else setModSetting(/** @type {string} */ (row.vendor), row.key, value);
}

const rowId = (r) => `${r?.store}:${r?.section ?? ''}:${r?.vendor ?? ''}:${r?.key}`;

// A later sync adds to the undo record; a rule both wrote is one row, with the later `was`.
export function applyOnlineSync(plan = onlineSyncPlan(), { storage = appStorage(), now = Date.now() } = {}) {
  const changed = (plan ?? []).filter((r) => !r.same);
  if (!changed.length) return null;
  for (const r of changed) write(r, r.online);
  if (changed.some((r) => r.store === 'settings')) saveSettings();
  const rows = changed.map(({ store, section, vendor, key, offline }) => ({ store, section, vendor, key, was: offline }));
  const ids = new Set(rows.map(rowId));
  const kept = (lastOnlineSync({ storage })?.rows ?? []).filter((r) => !ids.has(rowId(r)));
  const record = { at: now, rows: [...kept, ...rows] };
  try { storage?.setItem(ONLINE_SYNC_STORE_KEY, JSON.stringify(record)); } catch { }
  return record;
}

export function lastOnlineSync({ storage = appStorage() } = {}) {
  try {
    const rec = JSON.parse(storage?.getItem(ONLINE_SYNC_STORE_KEY) ?? 'null');
    return rec && Array.isArray(rec.rows) ? rec : null;
  } catch { return null; }
}

export function undoOnlineSync({ storage = appStorage() } = {}) {
  const rec = lastOnlineSync({ storage });
  if (!rec) return 0;
  let n = 0;
  for (const r of rec.rows) {
    if (!['prefs', 'settings', 'mods'].includes(r?.store) || typeof r.key !== 'string') continue;
    try { write(r, r.was); n++; } catch { }
  }
  if (rec.rows.some((r) => r?.store === 'settings')) saveSettings();
  try { storage?.removeItem(ONLINE_SYNC_STORE_KEY); } catch { }
  return n;
}
