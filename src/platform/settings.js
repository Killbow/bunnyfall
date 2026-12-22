import { SETTINGS_DEFAULTS } from './settingsDefaults.js';
import { appStorage } from './appStorage.js';
import { onlineForcedSetting, ONLINE_FORCED_SETTINGS } from './onlineLane.js';

const STORAGE_KEY = 'dagger.settings.v1';

// DEFAULTS is baked from the vendored defaults.ini by scripts/bakeSettings.mjs; do not edit it by hand.
export const DEFAULTS = SETTINGS_DEFAULTS;

export const ALL_KEYS = Object.freeze(
  Object.entries(DEFAULTS).flatMap(([s, keys]) => Object.keys(keys).map((k) => `${s}/${k}`)));

// Tiers: live has a consumer; stored only round-trips; unavailable is meaningless here; restart is read at launch.
export const LIVE = Object.freeze({
  'Controls/EnableController': 'src/ui/gamepad.js',
  'Controls/JoystickLookSensitivity': 'src/ui/gamepad.js',
  'Controls/JoystickCursorSensitivity': 'src/ui/gamepad.js',
  'Controls/JoystickMovementThreshold': 'src/ui/gamepad.js',
  'Controls/JoystickDeadzone': 'src/ui/gamepad.js',
  'Enhancements/CombatVoices': 'src/combat/combatVoices.js',
  'Enhancements/EnemyInfighting': 'src/characters/enemyTargets.js',
  'Enhancements/PlayerTorchFromItems': 'src/player/playerTorch.js',
  'Enhancements/LoiterLimitInHours': 'src/player/restSession.js',
  'GUI/IllegalRestWarning': 'src/player/restSession.js',
  // ShopQualityPresentation: 0 is the classic popup that defers the door, 1 is HUD lines, 2 says nothing.
  'GUI/ShopQualityPresentation': 'src/talk/buildingGreeting.js',
  'GUI/QuestRumorWeight': 'src/talk/rumorMill.js',
  'GUI/DisableEnemyDeathAlert': 'src/characters/corpseMarker.js',
  'Enhancements/DungeonAmbientLightScale': 'src/world/dungeonLights.js',
  'Enhancements/NightAmbientLightScale': 'src/render/outdoorLight.js',
  'GUI/EnableArrowCounter': 'src/ui/hudArrows.js',
  'Enhancements/BowLeftHandWithSwitching': 'src/combat/playerWeapon.js',
  'MeleeAttacks/MeleeAttackFriendlyProtection': 'src/combat/playerWeapon.js',
  'MeleeAttacks/MeleeAttackDetection': 'src/combat/meleeSight.js',
  'GUI/DungeonExitWagonPrompt': 'src/scenes/worldModes.js',
  'Enhancements/NearDeathWarning': 'src/ui/hud.js',
  'GUI/HelmAndShieldMaterialDisplay': 'src/items/itemInfo.js',
  'Enhancements/AlternateRandomEnemySelection': 'src/characters/dungeonEnemies.js',
  'Video/RandomDungeonTextures': 'src/world/dungeonTextures.js',
  'Experimental/SmallerDungeons': 'src/world/smallerDungeons.js',
  'Controls/ToggleSneak': 'src/player/motor.js',
  'GUI/ShopQualityHUDDelay': 'src/scenes/worldModes.js',
  'Controls/MouseLookSmoothingFactor': 'src/player/lookFilter.js',
  'Controls/MovementAcceleration': 'src/player/moveAxes.js',
  'Controls/CameraRecoilStrength': 'src/player/cameraRecoiler.js',
  'Controls/HeadBobbing': 'src/player/headBobber.js',
  'Controls/WeaponAttackThreshold': 'src/combat/playerWeapon.js',
  // WeaponSwingMode: 0 is gesture, 1 is click, 2 is click or hold.
  'Controls/WeaponSwingMode': 'src/combat/playerWeapon.js',
  'Controls/BowDrawback': 'src/combat/playerWeapon.js',
  'Controls/Handedness': 'src/combat/fpsWeapon.js',
  'GUI/EnableGeographicBackgrounds': 'src/ui/paperDoll.js',
  'GUI/EnableInventoryInfoPanel': 'src/ui/nativeInventory.js',
  'GUI/EnableModernConversationStyleInTalkWindow': 'src/ui/nativeTalk.js',
  'Controls/SoundVolume': 'src/audio/audio.js',
  'Controls/InstantRepairs': 'src/scenes/worldModes.js',
  'Controls/AllowMagicRepairs': 'src/scenes/worldModes.js',
  'Controls/MusicVolume': 'src/audio/music.js',
  'Controls/MouseLookSensitivity': 'src/ui/lookSettings.js',
  'Controls/InvertMouseVertical': 'src/ui/lookSettings.js',
  'Startup/StartCellX': 'src/scenes/world.js',
  'Startup/StartCellY': 'src/scenes/world.js',
  'Startup/StartInDungeon': 'src/quests/openingLaw.js',
  'Video/FieldOfView': 'src/ui/viewSettings.js',
  'ChildGuard/PlayerNudity': 'src/systems/quest/questBridge.js',
  'Enhancements/GuildQuestListBox': 'src/systems/quest/questBridge.js',
  'GUI/ShowQuestJournalClocksAsCountdown': 'src/systems/quest/questSessionWorld.js',
  'Map/AutomapNumberOfDungeons': 'src/maps/automap.js',
  'Map/AutomapAlwaysMaxOutSliceLevel': 'src/ui/automapWindow.js',
  'Map/AutomapRememberSliceLevel': 'src/ui/automapWindow.js',
  'Map/AutomapDisableMicroMap': 'src/ui/automapWindow.js',
  'Map/DungeonMicMapQoL': 'src/ui/automapWindow.js',
  'Map/DunMicMapInnerColor': 'src/ui/automapWindow.js',
  'Map/DunMicMapBorderColor': 'src/ui/automapWindow.js',
  'Experimental/TerrainDistance': 'src/world/landView.js',
  'Map/AutomapTempleColor': 'src/ui/townQuarters.js',
  'Map/AutomapShopColor': 'src/ui/townQuarters.js',
  'Map/AutomapTavernColor': 'src/ui/townQuarters.js',
  'Map/AutomapHouseColor': 'src/ui/townQuarters.js',
  'Map/ExteriorMapDefaultZoomLevel': 'src/ui/exteriorAutomapWindow.js',
  'Map/ExteriorMapResetZoomLevelOnNewLocation': 'src/ui/exteriorAutomapWindow.js',
  'GUI/EnableToolTips': 'src/ui/toolTip.js',
  'GUI/ToolTipDelayInSeconds': 'src/ui/toolTip.js',
  'GUI/ToolTipTextColor': 'src/ui/toolTip.js',
  'GUI/ToolTipBackgroundColor': 'src/ui/toolTip.js',
  'GUI/Crosshair': 'src/ui/hudCrosshair.js',
  'Enhancements/AssetInjection': 'src/audio/musicReplacement.js',
  'Audio/AlternateMusic': 'src/scenes/shared.js',
  'GUI/InteractionModeIcon': 'src/ui/hudCrosshair.js',
  'GUI/SDFFontRendering': 'src/ui/text.js',
  'GUI/TravelMapLocationsOutline': 'src/ui/travelMapWindow.js',
  'GUI/CanDropQuestItems': 'src/items/itemTransfer.js',
  'Enhancements/LypyL_GameConsole': 'src/ui/consoleCommands.js',
  'Video/RetroRenderingMode': 'src/render/retroMode.js',
  'Video/PostProcessingInRetroMode': 'src/render/retroMode.js',
  'Video/UseMipMapsInRetroMode': 'src/render/retroMode.js',
  'Video/RetroModeAspectCorrection': 'src/render/retroMode.js',
  'Video/PalettizationLUTShift': 'src/render/retroMode.js',
  'Video/MainFilterMode': 'src/render/worldTextureFilter.js',
  'Video/QualityLevel': 'src/render/worldTextureFilter.js',
  'GUI/VideoFilterMode': 'src/ui/videoPlayer.js',
  'GUI/GUIFilterMode': 'src/ui/hud.js',
  'Video/TargetFrameRate': 'src/platform/frameCap.js',
});
const NO_MOD_LOADER = 'there is no mod loader to set up';
const DOM_HUD = 'the game\u2019s own HUD replaced the classic status bar';
export const UNAVAILABLE = Object.freeze({
  'Enhancements/EnhancedCombatAI': 'this game uses the classic enemy AI',
  'Enhancements/AdvancedClimbing': 'this game uses the classic climbing',
  'Enhancements/LypyL_ModSystem': NO_MOD_LOADER,
  'Enhancements/CompressModdedTextures': NO_MOD_LOADER,
  'Experimental/CustomBooksImport': NO_MOD_LOADER,
  'Daggerfall/MyDaggerfallPath': 'you choose a folder or zip in your browser instead of a path',
  'Daggerfall/MyDaggerfallUnitySavePath': 'saves are kept in your browser',
  'Daggerfall/MyDaggerfallUnityScreenshotsPath': 'your browser decides where downloads go',
  'Video/ResolutionWidth': 'the game fills your browser window',
  'Video/ResolutionHeight': 'the game fills your browser window',
  'Video/Fullscreen': 'your browser controls fullscreen',
  'Video/ExclusiveFullscreen': 'your browser controls fullscreen',
  'Video/VSync': 'the browser always waits for the screen refresh',
  'GUI/LargeHUD': DOM_HUD,
  'GUI/LargeHUDDocked': DOM_HUD,
  'GUI/LargeHUDUndockedScale': DOM_HUD,
  'GUI/LargeHUDUndockedAlignment': DOM_HUD,
  'GUI/LargeHUDOffsetHorse': DOM_HUD,
  'GUI/LargeHUDUndockedOffsetWeapon': DOM_HUD,
  'GUI/IconsPositioningScheme': 'status icons sit beside the quick slots; drag them in HUD layout',
  'GUI/EnableVitalsIndicators': 'the HUD bars always show their numbers',
  'GUI/SwapHealthAndFatigueColors': 'each HUD bar is named and coloured by the theme',
});
export const SHELL_AT_LAUNCH = Object.freeze({
  'Video/VSync': 'app/lib/frameRate.cjs',
});
const inDesktopShell = () => !!globalThis.daggerShell;
export function tierOf(key) {
  if (key in LIVE) return 'live';
  if (key in SHELL_AT_LAUNCH && inDesktopShell()) return 'restart';
  if (key in UNAVAILABLE) return 'unavailable';
  return 'stored';
}

// DEFAULTS is generated from the vendored ini, so the port's departures are layered over it in PORT_DEFAULTS.
export const PORT_DEFAULTS = Object.freeze({
  Enhancements: Object.freeze({ PlayerTorchFromItems: 'True' }),
  // BowDrawback: DFU ships it off; R5.4 (D22) draws and releases bows by default (Roleplay & Realism prices the draw).
  // BUNNYFALL: MovementAcceleration (Gradual start and stop) is on, so walking ramps up and down over about 0.1 s.
  Controls: Object.freeze({ WeaponSwingMode: '2', AllowMagicRepairs: 'True', InstantRepairs: 'True', BowDrawback: 'True', MovementAcceleration: 'True' }),
  // Videos have always drawn Point here; DFU ships Bilinear (1).
  GUI: Object.freeze({ VideoFilterMode: '0' }),
  // BUNNYFALL: a new character starts at Daggerfall's Nowhere Tavern with the opening quest; True is the classic Hold.
  Startup: Object.freeze({ StartInDungeon: 'False' }),
});

export const defaultOf = (section, key) => PORT_DEFAULTS[section]?.[key] ?? DEFAULTS[section]?.[key];

let _values = null;

const storage = () => appStorage();

export function loadSettings() {
  _values = {};
  try {
    const raw = storage()?.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') _values = parsed;
    }
  } catch (e) {
    console.warn('[settings] stored settings unreadable; falling back to defaults', e);
    _values = {};
  }
  return _values;
}

export function saveSettings() {
  try {
    storage()?.setItem(STORAGE_KEY, JSON.stringify(_values ?? {}));
    return true;
  } catch (e) {
    console.warn('[settings] settings could not be saved (storage full or disabled)', e);
    return false;
  }
}

function getData(section, key) {
  const forced = onlineForcedSetting(section, key);
  if (forced !== undefined) return forced;
  if (_values === null) loadSettings();
  return _values?.[section]?.[key] ?? defaultOf(section, key);
}

const clamp = (v, min, max) => Math.min(max, Math.max(min, v));

// The getters run every frame, so an unparseable value warns once per key and value.
const _warned = new Set();
function warnOnce(fn, section, key, raw, fallback) {
  const k = `${fn}|${section}|${key}|${raw}`;
  if (_warned.has(k)) return;
  _warned.add(k);
  console.warn(`[settings] ${fn}() could not read value [${section}]${key}. Returning ${fallback}.`);
}

// Daggerfall Unity parity: a value that will not parse reads false, not the default.
export function getBool(section, key) {
  const raw = getData(section, key);
  const s = String(raw ?? '').trim().toLowerCase();
  if (s === 'true') return true;
  if (s === 'false') return false;
  warnOnce('GetBool', section, key, raw, 'False');
  return false;
}

// Daggerfall Unity parity: a parse failure reads the minimum (0 without a range); a parsed value is clamped.
export function getInt(section, key, min = null, max = null) {
  const raw = getData(section, key);
  const n = /^[+-]?\d+$/.test(String(raw ?? '').trim()) ? parseInt(raw, 10) : NaN;
  if (Number.isNaN(n)) {
    const fallback = min === null ? 0 : min;
    warnOnce('GetInt', section, key, raw, fallback);
    return fallback;
  }
  return min === null ? n : clamp(n, min, max);
}

export function getFloat(section, key, min = null, max = null) {
  const raw = getData(section, key);
  const n = Number(String(raw ?? '').trim());
  if (!Number.isFinite(n) || String(raw ?? '').trim() === '') {
    const fallback = min === null ? 0 : min;
    warnOnce('GetFloat', section, key, raw, fallback);
    return fallback;
  }
  return min === null ? n : clamp(n, min, max);
}

export function getString(section, key) {
  return String(getData(section, key) ?? '');
}

export function setValue(section, key, value) {
  if (_values === null) loadSettings();
  const str = typeof value === 'boolean' ? (value ? 'True' : 'False') : String(value);
  const def = defaultOf(section, key);
  if (def !== undefined && str === String(def)) {
    // A value equal to the default drops its override, so stored settings hold only differences.
    if (_values[section]) { delete _values[section][key]; if (!Object.keys(_values[section]).length) delete _values[section]; }
    _publish(section, key, str);
    return;
  }
  _values[section] ??= {};
  _values[section][key] = str;
  _publish(section, key, str);
}

const _listeners = new Set();
export function onSettingChange(fn) { _listeners.add(fn); return () => _listeners.delete(fn); }
function _publish(section, key, str) {
  for (const fn of _listeners) {
    try { fn(section, key, str); } catch (e) { console.warn('[settings] listener failed:', e?.message ?? e); }
  }
}

export function effectiveSettings() {
  if (_values === null) loadSettings();
  const out = {};
  for (const [s, keys] of Object.entries(DEFAULTS)) {
    out[s] = { ...keys, ...(PORT_DEFAULTS[s] ?? {}), ...(_values[s] ?? {}) };
    for (const k of Object.keys(ONLINE_FORCED_SETTINGS[s] ?? {})) {
      const forced = onlineForcedSetting(s, k);
      if (forced !== undefined) out[s][k] = forced;
    }
  }
  return out;
}

export function resetToDefaults() {
  const dropped = _values ?? {};
  _values = {};
  saveSettings();
  for (const [section, keys] of Object.entries(dropped)) {
    for (const key of Object.keys(keys)) _publish(section, key, String(defaultOf(section, key) ?? ''));
  }
}

export function _resetForTests() { _values = null; _warned.clear(); }
