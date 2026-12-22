// Online forcing is a read for this page load; the player's stored choices are never written.
import { pageHas } from './pageQuery.js';
import { EDITOR_MODS } from '../mods/editorMods.js';

export const isOnlinePage = (search = globalThis.location?.search ?? '') => pageHas('online', search);

// The front door sets or deletes these per choice, so a stale URL must not carry them into the menu.
export const BOOT_DOOR_KEYS = Object.freeze(['load', 'online', 'loadkey', 'test', 'classic', 'classicload', 'realm', 'realmnew', 'legacyborn', 'region', 'loc', 'opening']);

// Writes the boot's params back to the URL so every location.search reader sees the online flag.
export function publishBootParams(params, { history = globalThis.history, location = globalThis.location } = {}) {
  const body = String(params).replace(/=(&|$)/g, '$1');
  const search = body ? `?${body}` : '';
  if (!history?.replaceState || !location) return search;
  if (location.search === search) return search;
  try { history.replaceState(history.state ?? null, '', `${location.pathname}${search}${location.hash ?? ''}`); }
  catch (e) { console.warn('[boot] the URL could not be written - the online lane reads it and will not see this session:', e?.message ?? e); }
  return search;
}

export const ONLINE_REFUSED_FLAGS = Object.freeze(['shot', 'fly', 'nofoes', 'tp', 'class', 'spell', 'weapon', 'spawn', 'region', 'loc', 'tod', 'timescale', 'weather', 'wseed', 'season', 'editor', 'live']);
// An online boot drops these flags in place before anything reads them.
export function refuseOnlinePowerFlags(params) {
  if (!params?.has?.('online')) return [];
  const dropped = ONLINE_REFUSED_FLAGS.filter((k) => params.has(k));
  for (const k of dropped) params.delete(k);
  return dropped;
}

// getPref (src/ui/uiPrefs.js) reads this table before the player's shelf; settings and mods read their own tables.
// Registry rows add their switches through declareOnlinePrefs, as forced or as the player's own.
export const ONLINE_FORCED_PREFS = {
};
export function declareOnlinePrefs(table) {
  for (const [key, answer] of Object.entries(table ?? {})) {
    if (answer === 'player') { if (!ONLINE_PLAYERS_OWN_PREFS.includes(key)) ONLINE_PLAYERS_OWN_PREFS.push(key); delete ONLINE_FORCED_PREFS[key]; }
    else if (typeof answer === 'boolean') { ONLINE_FORCED_PREFS[key] = answer; const i = ONLINE_PLAYERS_OWN_PREFS.indexOf(key); if (i >= 0) ONLINE_PLAYERS_OWN_PREFS.splice(i, 1); }
  }
}

export const ONLINE_PLAYERS_OWN_PREFS = [
  'tutorialPopups',
  'touchAnalogStick', 'touchGyroLook', 'touchHaptics', 'touchFullscreen',
  'showFps',
  'hudLocked',
  'hudBarsSplit',
  'hudSnap',
  'shotDownload',
  'skipStartVideo',
  'chatHidden',
  'peerClassSprites',
  'peerAttackSounds', 'peerFootsteps',
  'nightCrickets', 'distantHowl',
  'heldMap',
  'plusCursor', 'plusItemHover',
  'packPhoneDoll',
  'padCursorAssist',
  'plusToggleRun',
  'proceduralSky',
  'language', 'languageOffered',
  'restWithParty',
  'gentleActs',
  'bossTimingPress',
  'acceptStrangerSpells',
  'showToTravellers',
  'chatChannelColours', 'chatPingSound',
  'chatTrade', 'chatLfg',
  'standingAll',
  'reducedMotion',
];

export const ONLINE_FORCED_SETTINGS = Object.freeze({
  Controls: Object.freeze({ AllowMagicRepairs: 'True' }),
});
export function onlineForcedSetting(section, key, search) {
  return Object.hasOwn(ONLINE_FORCED_SETTINGS[section] ?? {}, key) && isOnlinePage(search) ? ONLINE_FORCED_SETTINGS[section][key] : undefined;
}

// The forced table is read before isOnlinePage, which reads location.search.
export function onlineForcedPref(key, search) {
  return Object.hasOwn(ONLINE_FORCED_PREFS, key) && isOnlinePage(search) ? ONLINE_FORCED_PREFS[key] : undefined;
}

export const ONLINE_LAND_TRAVEL_REFUSAL = 'Online, journeys over land cannot be skipped. Turn on Travel Options and try again.';

// The table is by key, not by mod: a mod may have one switch the room owns and the rest the player's.
export const ONLINE_ROOM_MOD_KEYS = Object.freeze({
  // Road network, road smoothing, and rivers decide terrain heights, so players must agree on each. Online the baked
  // rivers (feature `rivers`) carry the water, so Hazelnut's painted rivers stay off.
  'roads-hazelnut': Object.freeze({
    Enabled: true,
    SmoothRoads: true,
    RiversAndStreams: false,
  }),
  'world-of-daggerfall': Object.freeze({ Enabled: true, Mountains: false }),
  'detailed-ships': Object.freeze({ Enabled: true }),
  'beautiful-villages': Object.freeze({ Enabled: true }),
  'beautiful-cities': Object.freeze({ Enabled: true }),
  'bunnyfall-dungeons': Object.freeze({ Enabled: true }),
  // Forts of Daggerfall adds places to the shared map, and its traps and Dungeon Systems' records are shared in a fort's
  // dungeon, so these switches are the room's. TownSoldiers stays off while the cities are reworked.
  fortsofdaggerfall: Object.freeze({ Enabled: true, TownSoldiers: false, Traps: true, Gimmicks: true, SecondWays: true, Entrances: true, Ladders: true }),
  dungeonsystems: Object.freeze({ Enabled: true, Demo: false }),
  ...Object.fromEntries(EDITOR_MODS.map((mod) => [mod.vendor, Object.freeze({ Enabled: true })])),
  'world-events-raiding-parties': Object.freeze({ Enabled: true }),
  // Every client stands the same fishers at the same spots and hours, so the switch is the room's.
  'fishing-npcs': Object.freeze({ Enabled: true }),
  'travel-options': Object.freeze({
    Enabled: true,
    'CautiousTravel.PlayerControlledCautiousTravel': true,
    'StopAtInnsTravel.PlayerControlledInnsTravel': true,
    'ShipTravel.OnlyFromPorts': true,
  }),
  'immersive-travel': Object.freeze({
    Enabled: true,
    // Forced off so map trips stay walked journeys; on, the map would refuse every trip to a place.
    'General.DisableNormalTravel': false,
  }),
  'iliac-puddle-no-more': Object.freeze({
    Enabled: true, 'General.WaterDepth': 250.0,
    'General.SpawnUnderwaterEnemies': true, 'General.EnemyFrequency': 0.3, 'General.MaxLiveEnemies': 32,
    'General.SeafloorLootRate': 0.5, 'General.MaxLiveLootObjects': 192, 'General.TreasureClusterRate': 0.3,
    'General.MaxLiveTreasureClusters': 12, 'General.TreasureCove': false,
    'General.SwimSpeedMultiplier': 1.0, 'General.EnableSwimStroke': true, 'General.ArgonianInfiniteBreath': true,
  }),
  'ocean-holes': Object.freeze({ Enabled: true, 'General.PitSpawnRate': 0.5, 'General.SeafloorHoleSize': 0.5 }),
  // R5.4 (RNG-07): a thrown torch's fire lands on shared foes through the thrower's client, so its numbers are the room's;
  // the rest of Handheld Torches stays each player's own (ONLINE_PLAYERS_OWN_MODS).
  'handheld-torches': Object.freeze({ 'Throwing.Accuracy': 50, 'Throwing.Duration': 3, 'Throwing.Magnitude': Object.freeze([1, 2]) }),
  // The host streams the dungeon's monsters to everyone and loot changes hands, so these mods are the room's.
  // Every client lays the same traps on the same markers, so a shared dungeon's traps are the room's.
  'dungeon-traps': Object.freeze({ Enabled: true }),
  meanerMonsters: Object.freeze({ Enabled: true }),
  pcaao: Object.freeze({ Enabled: true }),
  'daggerfall-enemy-expansion': Object.freeze({ Enabled: true }),
  unleveledLoot: Object.freeze({ Enabled: true }),
  'roleplay-realism-items': Object.freeze({ Enabled: true, newWeapons: true, newArmor: true, lootRebalance: true, realisticEnemyEquipment: true }),
  'roleplay-realism': Object.freeze({
    Enabled: true, enemyAppearance: true,
    advancedArchery: true, weaponSpeed: true, weaponMaterials: true, classicStrengthDamageBonus: false, equipDamage: false, encumbranceEffects: true,
    // Intensive training is forced off: the shared clock refuses its days, so it would give points for nothing.
    'RefinedTraining.intensiveTraining': false,
  }),
});

// Hand-written on purpose, so a new mod must be classified here or in ONLINE_ROOM_MOD_KEYS.
export const ONLINE_PLAYERS_OWN_MODS = [
  'world-tooltips',
  'dynamic-skies',
  'seasons-iliac-bay',
  'weapon-widget',
  'eye-of-the-beholder',
  'readied-spellcasting-hands',
  'ambient-text',
  'immersive-footsteps',
  'better-ambience',
  'shield-widget',
  'handheld-torches',
  'oblivion-remaster-leveling',
  'diverse-weapons',
  'horse-cart-and-cargo',
  'warm-ashes-ships',
  'foraging',
  'aquatic-sprites',
  'low-poly-trees',
  'project-legacy',
  'physical-items',
  'come-sail-away',
  'heat-haze',
  'windfall',
  'snowfall',
];

// Online every key of these mods reads its shipped default, except keys listed here, which stay the player's.
export const ONLINE_WHOLE_MODS = Object.freeze({
  meanerMonsters: Object.freeze([]),
  'dungeon-traps': Object.freeze([]),
  pcaao: Object.freeze([]),
  'daggerfall-enemy-expansion': Object.freeze([]),
  unleveledLoot: Object.freeze([]),
  'roleplay-realism-items': Object.freeze([]),
  'roleplay-realism': Object.freeze(['variantNpcs', 'variantResidents']),
  'oblivion-remaster-leveling': Object.freeze(['Enabled']),
  'immersive-travel': Object.freeze(['General.ClearerMapDots', 'General.DrawRoads', 'General.DrawTracks', 'ShipTravel.ShowLargerDocks', 'ShipTravel.ShowOnlyDocks']),
});

export function onlineForcedModSetting(vendor, key, search) {
  const room = ONLINE_ROOM_MOD_KEYS[vendor];
  if (!room || !Object.hasOwn(room, key)) return undefined;
  return isOnlinePage(search) ? room[key] : undefined;
}
// Inside the synchronous roll every mod key reads its shipped default, so all clients roll the same base list.
let _roomRoll = 0;
export function asTheRoom(fn) {
  _roomRoll++;
  try { return fn(); } finally { _roomRoll--; }
}
export const rollingAsTheRoom = () => _roomRoll > 0;
// Whole-mod keys read their shipped default in modSettings.js onlineModSetting; importing it here would cycle.
export function onlineWholeModKey(vendor, key, search, { offline = false } = {}) {
  if (_roomRoll > 0) return true;
  const whole = Object.hasOwn(ONLINE_WHOLE_MODS, vendor) ? ONLINE_WHOLE_MODS[vendor] : null;
  return !!whole && !whole.includes(key) && (offline || isOnlinePage(search));
}
