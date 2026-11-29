import { isResidence, BUILDING_TYPES } from '../world/buildingNames.js';
import { layoutStampOfTown, layoutsMatch, CLASSIC_LAYOUT } from '../world/layoutPins.js';

export function shownBuildingName(rec, live = null) {
  if (!rec) return '';
  if (rec.buildingType === BUILDING_TYPES.Bank && !rec.isOverrideName && typeof live === 'string' && live) return live;
  return rec.displayName ?? '';
}

let _discovered = new Map();
let _layouts = new Map();
function noteTownLayout(locationId) {
  const stamp = layoutStampOfTown(locationId);
  if (stamp == null) return;
  if (stamp !== CLASSIC_LAYOUT) _layouts.set(locationId, stamp);
  else _layouts.delete(locationId);
}

export function discoverBuilding(locationId, building, overrideName = null, questSource = null) {
  if (!building || building.buildingKey == null) return false;
  let loc = _discovered.get(locationId);
  if (!loc) { loc = new Map(); _discovered.set(locationId, loc); }
  // An override name bypasses the already-discovered return, so an entered house can be renamed.
  if (overrideName == null && loc.has(building.buildingKey)) return restampQuestName(loc.get(building.buildingKey), questSource);
  const rec = {
    buildingKey: building.buildingKey,
    displayName: building.name ?? '',
    factionId: building.factionId ?? 0,
    quality: building.quality ?? 0,
    buildingType: building.buildingType ?? 0,
    lastLockpickAttempt: 0,
    customUserDisplayName: '',
    isOverrideName: false,
    oldDisplayName: null,
  };
  if (overrideName == null) {
    const q = liveQuestName(building, questSource);
    if (q != null && q !== rec.displayName) overrideName = q;
  }
  if (overrideName != null) {
    // The displaced name starts null, not empty, so the collapse below never fires for a nameless building.
    if (!rec.isOverrideName) rec.oldDisplayName = rec.displayName;
    rec.displayName = overrideName;
    rec.isOverrideName = true;
  }
  if (rec.oldDisplayName === rec.displayName) rec.isOverrideName = false;
  loc.set(building.buildingKey, rec);
  noteTownLayout(locationId);
  return true;
}

function liveQuestName(building, questSource) {
  if (!questSource?.isBuildingQuestResource) return null;
  const r = questSource.isBuildingQuestResource(questSource.currentMapID?.() ?? 0, building.buildingKey);
  return r?.isQuestResource && r.pcLearnedAboutExistence ? (r.overrideBuildingName ?? null) : null;
}

// Only the three name fields move, so the player's rename and lockpick record survive.
function restampQuestName(rec, questSource) {
  if (rec.factionId === THIEVES_GUILD_FACTION || rec.factionId === DARK_BROTHERHOOD_FACTION) return false;
  const renamed = liveQuestName(rec, questSource);
  if (!renamed || renamed === rec.displayName) return false;
  if (questSource?.ownsHouse?.(rec.buildingKey)) return false;
  rec.oldDisplayName = rec.isOverrideName ? (rec.oldDisplayName ?? '') : rec.displayName;
  rec.displayName = renamed;
  rec.isOverrideName = rec.oldDisplayName !== rec.displayName;
  return true;
}

export function restampQuestNames(locationId, questSource) {
  let n = 0;
  for (const rec of _discovered.get(locationId)?.values() ?? []) if (restampQuestName(rec, questSource)) n++;
  return n;
}

// A no-op for an undiscovered building, and the name is trimmed before it lands.
export function setDiscoveredBuildingCustomName(locationId, buildingKey, name) {
  const rec = _discovered.get(locationId)?.get(buildingKey);
  if (!rec) return false;
  rec.customUserDisplayName = String(name ?? '').trim();
  return true;
}

export function getLastLockpickAttempt(locationId, buildingKey) {
  return _discovered.get(locationId)?.get(buildingKey)?.lastLockpickAttempt ?? 0;
}

export function setLastLockpickAttempt(locationId, buildingKey, skillValue) {
  const rec = _discovered.get(locationId)?.get(buildingKey);
  if (rec) rec.lastLockpickAttempt = skillValue;
}

export function hasDiscoveredBuilding(locationId, buildingKey) {
  return _discovered.get(locationId)?.has(buildingKey) ?? false;
}

export function getDiscoveredBuilding(locationId, buildingKey) {
  const rec = _discovered.get(locationId)?.get(buildingKey);
  return rec ? { ...rec } : null;
}

const THIEVES_GUILD_FACTION = 42;
const DARK_BROTHERHOOD_FACTION = 108;

export function undiscoverBuilding(locationId, buildingKey, onlyIfResidence = false, matchName = null) {
  const rec = _discovered.get(locationId)?.get(buildingKey);
  if (!rec) return;
  if (onlyIfResidence && !isResidence(rec.buildingType)) return;
  // Hideouts are never undiscovered, even by the bank's house-sale call.
  if (rec.factionId === THIEVES_GUILD_FACTION || rec.factionId === DARK_BROTHERHOOD_FACTION) return;
  if (matchName != null && matchName !== rec.displayName) return;
  _discovered.get(locationId)?.delete(buildingKey);
}

export function discoveredBuildings(locationId) {
  return [..._discovered.get(locationId)?.values() ?? []].map((r) => ({ ...r }));
}

let _locations = new Map();
let _locationsGen = 0;

export const discoveryGeneration = () => _locationsGen;

export function discoverLocation(mapId, info = {}) {
  // Locations are keyed by the map id masked to 20 bits, as the classic lookup does.
  const key = mapId & 0xfffff;
  if (_locations.has(key)) return false;
  _locations.set(key, { regionName: info.regionName ?? '', locationName: info.locationName ?? '' });
  _locationsGen += 1;
  return true;
}

export const discoveredLocationCount = () => _locations.size;

export function hasDiscoveredLocationId(mapId) {
  return _locations.has(mapId & 0xfffff);
}

export function discoverRandomLocation(regionLocations, rolls = Math.random) {
  const candidates = (regionLocations ?? []).filter(
    // A candidate needs the baked discovered flag false and no entry in the store.
    (l) => !l.discovered && !hasDiscoveredLocationId(l.mapId));
  if (!candidates.length) return null;
  const pick = candidates[Math.floor(rolls() * candidates.length)];
  discoverLocation(pick.mapId, { regionName: pick.regionName, locationName: pick.name });
  return pick;
}

export function snapshotDiscovery() {
  const buildings = {};
  for (const [locId, b] of _discovered) {
    buildings[locId] = Object.fromEntries([...b].map(([k, r]) => [k, { ...r }]));
  }
  const out = { buildings, locations: Object.fromEntries([..._locations].map(([k, r]) => [k, { ...r }])) };
  if (_layouts.size) out.layouts = Object.fromEntries(_layouts);
  return out;
}

export function restoreDiscovery(snap) {
  _discovered = new Map();
  _locations = new Map();
  _layouts = new Map(Object.entries(snap?.layouts ?? {}).filter(([, v]) => typeof v === 'string' && v));
  _locationsGen += 1;
  if (!snap) return;
  // A save from before locations existed is the flat building map.
  const legacy = !snap.buildings && !snap.locations;
  const buildings = legacy ? snap : (snap.buildings ?? {});
  for (const [locId, b] of Object.entries(buildings)) {
    _discovered.set(locId, new Map(
      Object.entries(b).map(([k, r]) => [Number(k), { customUserDisplayName: '', isOverrideName: false, oldDisplayName: null, ...r }])));
  }
  for (const [k, r] of Object.entries(snap.locations ?? {})) {
    _locations.set(Number(k), { ...r });
  }
}

// A town whose layout changed forgets its buildings, because a key names one only in its layout.
export function pruneDiscoveryLayouts() {
  let n = 0;
  for (const [locId, b] of [..._discovered]) {
    const now = layoutStampOfTown(locId);
    if (now == null || layoutsMatch(_layouts.get(locId), now)) continue;
    n += b.size;
    _discovered.delete(locId);
    _layouts.delete(locId);
  }
  return n;
}
