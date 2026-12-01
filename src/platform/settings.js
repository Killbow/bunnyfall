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
  'Controls/EnableController': 'src/systems/gamepad.js',
  'Controls/JoystickLookSensitivity': 'src/systems/gamepad.js',
  'Controls/JoystickCursorSensitivity': 'src/systems/gamepad.js',
  'Controls/JoystickMovementThreshold': 'src/systems/gamepad.js',
  'Controls/JoystickDeadzone': 'src/systems/gamepad.js',
  'Enhancements/CombatVoices': 'src/combat/combatVoices.js',
  'Enhancements/EnemyInfighting': 'src/characters/enemy/enemyTargets.js',
  'Enhancements/PlayerTorchFromItems': 'src/systems/playerTorch.js',
  'Enhancements/LoiterLimitInHours': 'src/systems/rest/restSession.js',
  'GUI/IllegalRestWarning': 'src/systems/rest/restSession.js',
  // ShopQualityPresentation: 0 is the classic popup that defers the door, 1 is HUD lines, 2 says nothing.
  'GUI/ShopQualityPresentation': 'src/systems/buildingGreeting.js',
  'GUI/QuestRumorWeight': 'src/systems/rumorMill.js',
  'GUI/DisableEnemyDeathAlert': 'src/scenes/corpseMarker.js',
  'Enhancements/DungeonAmbientLightScale': 'src/world/dungeon/dungeonLights.js',
  'Enhancements/NightAmbientLightScale': 'src/scenes/world.js',
  'GUI/EnableArrowCounter': 'src/ui/hud/hud.js',
  'Enhancements/BowLeftHandWithSwitching': 'src/ui/hud/hud.js',
  'MeleeAttacks/MeleeAttackFriendlyProtection': 'src/combat/playerWeapon.js',
  'GUI/DungeonExitWagonPrompt': 'src/scenes/worldModes.js',
  'Enhancements/NearDeathWarning': 'src/ui/hud/hud.js',
  'GUI/HelmAndShieldMaterialDisplay': 'src/systems/item/itemInfo.js',
  'Enhancements/AlternateRandomEnemySelection': 'src/characters/dungeonEnemies.js',
  'Video/RandomDungeonTextures': 'src/world/dungeon/dungeonTextures.js',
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
  'GUI/EnableInventoryInfoPanel': 'src/ui/native/nativeInventory.js',
  'GUI/EnableModernConversationStyleInTalkWindow': 'src/ui/native/nativeTalk.js',
  'Controls/SoundVolume': 'src/systems/audio.js',
  'Controls/InstantRepairs': 'src/scenes/worldModes.js',
  'Controls/AllowMagicRepairs': 'src/scenes/worldModes.js',
  'Controls/MusicVolume': 'src/systems/song/songPlayer.js',
  'Controls/MouseLookSensitivity': 'src/ui/lookSettings.js',
  'Controls/InvertMouseVertical': 'src/ui/lookSettings.js',
  'Startup/StartCellX': 'src/scenes/world.js',
  'Startup/StartCellY': 'src/scenes/world.js',
  'Startup/StartInDungeon': 'src/scenes/world.js',
  'Video/FieldOfView': 'src/ui/viewSettings.js',
  'ChildGuard/PlayerNudity': 'src/scenes/quest/questBridge.js',
  'Enhancements/GuildQuestListBox': 'src/scenes/quest/questBridge.js',
  'GUI/ShowQuestJournalClocksAsCountdown': 'src/scenes/world.js',
  'Map/AutomapNumberOfDungeons': 'src/systems/automap/automap.js',
  'Map/AutomapAlwaysMaxOutSliceLevel': 'src/ui/automap/automapWindow.js',
  'Map/AutomapRememberSliceLevel': 'src/ui/automap/automapWindow.js',
  'Map/AutomapDisableMicroMap': 'src/ui/automap/automapWindow.js',
  'Map/DungeonMicMapQoL': 'src/ui/automap/automapWindow.js',
  'Map/DunMicMapInnerColor': 'src/ui/automap/automapWindow.js',
  'Map/DunMicMapBorderColor': 'src/ui/automap/automapWindow.js',
  'Experimental/TerrainDistance': 'src/scenes/world.js',
  'Map/AutomapTempleColor': 'src/ui/exteriorAutomapWindow.js',
  'Map/AutomapShopColor': 'src/ui/exteriorAutomapWindow.js',
  'Map/AutomapTavernColor': 'src/ui/exteriorAutomapWindow.js',
  'Map/AutomapHouseColor': 'src/ui/exteriorAutomapWindow.js',
  'Map/ExteriorMapDefaultZoomLevel': 'src/ui/exteriorAutomapWindow.js',
  'Map/ExteriorMapResetZoomLevelOnNewLocation': 'src/ui/exteriorAutomapWindow.js',
  'GUI/EnableToolTips': 'src/ui/toolTip.js',
  'GUI/ToolTipDelayInSeconds': 'src/ui/toolTip.js',
  'GUI/ToolTipTextColor': 'src/ui/toolTip.js',
  'GUI/ToolTipBackgroundColor': 'src/ui/toolTip.js',
  'GUI/LargeHUD': 'src/ui/hud/hudLarge.js',
  'GUI/LargeHUDDocked': 'src/ui/hud/hudLarge.js',
  'GUI/LargeHUDUndockedScale': 'src/ui/hud/hudLarge.js',
  'GUI/LargeHUDUndockedAlignment': 'src/ui/hud/hudLarge.js',
  'GUI/LargeHUDOffsetHorse': 'src/ui/hud/hudLarge.js',
  'GUI/LargeHUDUndockedOffsetWeapon': 'src/ui/hud/hudLarge.js',
  'GUI/IconsPositioningScheme': 'src/ui/hud/hudActiveSpells.js',
  'GUI/Crosshair': 'src/ui/hud/hudCrosshair.js',
  'Enhancements/AssetInjection': 'src/systems/musicReplacement.js',
  'Audio/AlternateMusic': 'src/scenes/shared.js',
  'GUI/InteractionModeIcon': 'src/ui/hud/hudCrosshair.js',
  'GUI/EnableVitalsIndicators': 'src/ui/hud/hudVitals.js',
  'GUI/SwapHealthAndFatigueColors': 'src/ui/hud/hudVitals.js',
  'GUI/SDFFontRendering': 'src/ui/text.js',
  'GUI/TravelMapLocationsOutline': 'src/ui/travel/travelMapWindow.js',
  'GUI/CanDropQuestItems': 'src/systems/item/itemTransfer.js',
  'Enhancements/LypyL_GameConsole': 'src/systems/consoleCommands.js',
  'Video/RetroRenderingMode': 'src/systems/retroMode.js',
  'Video/PostProcessingInRetroMode': 'src/systems/retroMode.js',
  'Video/UseMipMapsInRetroMode': 'src/systems/retroMode.js',
  'Video/RetroModeAspectCorrection': 'src/systems/retroMode.js',
  'Video/PalettizationLUTShift': 'src/systems/retroMode.js',
  'Video/MainFilterMode': 'src/render/worldTextureFilter.js',
  'Video/QualityLevel': 'src/render/worldTextureFilter.js',
  'GUI/VideoFilterMode': 'src/ui/videoPlayer.js',
  'GUI/GUIFilterMode': 'src/ui/hud.js',
  'Video/TargetFrameRate': 'src/systems/frameCap.js',
});
const NO_MOD_LOADER = 'there is no mod loader to set up';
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
  Controls: Object.freeze({ WeaponSwingMode: '2', AllowMagicRepairs: 'True', InstantRepairs: 'True', BowDrawback: 'True' }),
  // Videos have always drawn Point here; DFU ships Bilinear (1).
  GUI: Object.freeze({ VideoFilterMode: '0' }),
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
