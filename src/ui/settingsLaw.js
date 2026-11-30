import { DEFAULTS, tierOf, UNAVAILABLE } from '../platform/settings.js';
import { READOUT } from './settingsCopy.js';
import { FRAME_CAP_FLOOR, FRAME_CAP_STOPS } from '../platform/frameCap.js';
import { localizedText, localizedTextList, TextCollections, t } from './textManager.js';

export const ENUM_LAW = Object.freeze({
  'Video/RandomDungeonTextures': { values: ['Classic', 'Climate', 'Climate Only', 'Random', 'Random Only'], encode: 'index', cite: 'AdvancedSettings:244-252' },
  'Controls/CameraRecoilStrength': { values: ['Off', 'Low', 'Medium', 'High', 'Very High'], encode: 'index', cite: 'AdvancedSettings:244-252' },
  'Controls/WeaponSwingMode': { values: ['Gesture', 'Click', 'Click or Hold'], encode: 'index', cite: 'WeaponManager:306-323' },
  'Controls/Handedness': { values: ['Right Hand', 'Left Hand'], encode: 'index', cite: 'SetupGameWizard:461-470 (a checkbox: 1 = left; 2 and 3 are in GetInt\'s range and do nothing)' },
  'MeleeAttacks/MeleeAttackDetection': { values: ['Performance', 'Quality'], encode: 'index', cite: 'AdvancedSettings:277-282' },
  'Video/QualityLevel': { values: ['Fastest', 'Fast', 'Simple', 'Good', 'Beautiful', 'Fantastic'], encode: 'index', cite: 'AdvancedSettings:360-379' },
  // Sharp, the fourth, is not DFU's (render/sharpTexels.js); DFU offers the first three
  'Video/MainFilterMode': { values: ['Point', 'Bilinear', 'Trilinear', 'Sharp'], encode: 'index', cite: 'AdvancedSettings:360-379' },
  'GUI/GUIFilterMode': { values: ['Point', 'Bilinear', 'Trilinear'], encode: 'index', cite: 'AdvancedSettings:360-379' },
  'GUI/VideoFilterMode': { values: ['Point', 'Bilinear', 'Trilinear'], encode: 'index', cite: 'AdvancedSettings:360-379' },
  'GUI/HelmAndShieldMaterialDisplay': { values: ['Off', 'No Leather Chain', 'No Leather', 'On'], encode: 'index', cite: 'AdvancedSettings:309-321' },
  'Video/RetroRenderingMode': { values: ['Off', '320x200', '640x400'], encode: 'index', cite: 'RetroModeConfigPage:39-47' },
  'Video/PostProcessingInRetroMode': { values: ['Off', 'Posterization (full)', 'Posterization (-sky)', 'Palettization (full)', 'Palettization (-sky)'], encode: 'index', cite: 'RetroModeConfigPage:51-62' },
  'Video/RetroModeAspectCorrection': { values: ['Off', '4:3', '16:10'], encode: 'index', cite: 'RetroModeConfigPage:64-73 (RetroModeAspects)' },
});

export function enumWords(key) {
  switch (key) {
    case 'Video/RandomDungeonTextures':
      return localizedTextList('dungeonTextureModes', ['Classic', 'Climate', 'Climate Only', 'Random', 'Random Only'], TextCollections.TextSettings);
    case 'Video/QualityLevel':
      return localizedTextList('qualitySettings', ['Fastest', 'Fast', 'Simple', 'Good', 'Beautiful', 'Fantastic'], TextCollections.TextSettings);
    case 'Video/MainFilterMode':
      return [...enumWords('GUI/GUIFilterMode'), t('settings.filterSharp', 'Sharp')];
    case 'GUI/GUIFilterMode': case 'GUI/VideoFilterMode':
      return localizedTextList('filterModes', ['Point', 'Bilinear', 'Trilinear'], TextCollections.TextSettings);
    case 'GUI/HelmAndShieldMaterialDisplay':
      return localizedTextList('helmAndShieldMaterialDisplay', ['Off', 'No Leather Chain', 'No Leather', 'On'], TextCollections.TextSettings);
    case 'Video/RetroRenderingMode':
      return [localizedText('retroModeOff', 'Off'), localizedText('retroMode320x200', '320x200'), localizedText('retroMode640x400', '640x400')];
    case 'Video/PostProcessingInRetroMode':
      return [localizedText('off', 'Off'), localizedText('posterizationFull', 'Posterization (full)'),
        localizedText('posterizationMinusSky', 'Posterization (-sky)'), localizedText('palettizationFull', 'Palettization (full)'),
        localizedText('palettizationMinusSky', 'Palettization (-sky)')];
    case 'Video/RetroModeAspectCorrection':
      return [localizedText('off', 'Off'), localizedText('FourThree', '4:3'), localizedText('SixteenTen', '16:10')];
    default:
      return ENUM_LAW[key]?.values ?? [];
  }
}

export const NUMBER_LAW = Object.freeze({
  'GUI/QuestRumorWeight': { min: 1, max: 100, step: 1, coarse: 10, source: 'DFU GetInt(1,100) (SettingsManager:512)' },
  'GUI/ShopQualityHUDDelay': { min: 1, max: 10, step: 1, coarse: 2, format: 'sec', source: 'DFU GetInt(1,10) (SettingsManager:494)' },
  'Controls/WeaponAttackThreshold': { min: 0.001, max: 1, step: 0.001, coarse: 0.01, format: 'raw', source: 'DFU GetFloat(0.001,1) (SettingsManager:534)' },
  'Controls/SoundVolume': { min: 0, max: 1, step: 0.05, coarse: 0.2, format: 'pct', source: 'DFU DisplayUnits 100 (:268-271)' },
  'Controls/MusicVolume': { min: 0, max: 1, step: 0.05, coarse: 0.2, format: 'pct', source: 'DFU (:272-274)' },
  'Controls/MouseLookSensitivity': { min: 0.1, max: 16.0, step: 0.1, coarse: 1.0, format: 'mult', source: 'DFU GetFloat(0.1,16.0) (SettingsManager:524)' },
  'Controls/MouseLookSmoothingFactor': { min: 0, max: 0.9, step: 0.05, coarse: 0.2, format: 'pct', source: 'DFU GetFloat(0,0.9) + SmoothingMax 0.9 (SettingsManager:523, PlayerMouseLook:45)' },
  'Controls/JoystickLookSensitivity': { min: 0.1, max: 4, step: 0.1, coarse: 0.5, format: 'mult', source: 'DFU JoystickControlsWindow slider 0.1..4.0 (:161-167); clamp systems/gamepad.js controllerSettings' },
  'Controls/JoystickCursorSensitivity': { min: 0.1, max: 4, step: 0.1, coarse: 0.5, format: 'mult', source: 'clamp systems/gamepad.js controllerSettings (DFU\'s slider runs to 5.0, JoystickControlsWindow:161-167)' },
  'Controls/JoystickMovementThreshold': { min: 0.05, max: 1, step: 0.05, coarse: 0.2, format: 'pct', source: 'clamp systems/gamepad.js controllerSettings (DFU\'s slider 0.0..1.0, JoystickControlsWindow:161-167)' },
  'Controls/JoystickDeadzone': { min: 0, max: 0.9, step: 0.05, coarse: 0.2, format: 'pct', source: 'DFU JoystickControlsWindow slider 0.0..0.9 (:161-167) - AUDIT PAD-SETTINGS A3: at 1.0 both sticks were dead; clamp systems/gamepad.js controllerSettings' },
  'Enhancements/LoiterLimitInHours': { min: 3, max: 12, step: 1, coarse: 3, format: 'hours', source: 'DFU (:342-354)' },
  'Video/FieldOfView': { min: 60, max: 120, step: 5, coarse: 20, format: 'deg', source: 'DFU GetInt(60,120) (SettingsManager:418)' },
  'GUI/ToolTipDelayInSeconds': { min: 0, max: 10, step: 0.5, coarse: 2, format: 'sec', source: 'DFU (:291-297)' },
  'Enhancements/DungeonAmbientLightScale': { min: 0, max: 1, step: 0.05, coarse: 0.2, format: 'pct', source: 'DFU (:333-341)' },
  'Enhancements/NightAmbientLightScale': { min: 0, max: 1, step: 0.05, coarse: 0.2, format: 'pct', source: 'DFU (:333-341)' },
  'Enhancements/PlayerTorchLightScale': { min: 0, max: 1, step: 0.05, coarse: 0.2, format: 'pct', source: 'DFU (:333-341)' },
  'Video/PalettizationLUTShift': { min: 0, max: 7, step: 1, coarse: 1, source: 'DFU GetInt, no range (SettingsManager:412) - RETRO1 clamps it; AUDIT RETRO1 C7: 0..7, since 8 is a one-texel LUT (256 >> 8) that paints the world black' },
  'Video/TargetFrameRate': { min: 0, max: 300, step: 1, coarse: 3, stops: FRAME_CAP_STOPS, offBelow: FRAME_CAP_FLOOR, format: 'fps', source: 'DFU GetInt(0,300) (SettingsManager:414); under 30 is off (StartGameBehaviour:246-247)' },
});

export const COLOUR_KEYS = Object.freeze([
  'GUI/ToolTipTextColor', 'GUI/ToolTipBackgroundColor',
  'Map/AutomapTempleColor', 'Map/AutomapShopColor', 'Map/AutomapTavernColor', 'Map/AutomapHouseColor',
  'Map/DunMicMapInnerColor', 'Map/DunMicMapBorderColor',
]);

const isBoolDefault = (v) => v === 'True' || v === 'False';
const isHex8 = (v) => /^[0-9A-F]{8}$/i.test(String(v ?? ''));

export function widgetFor(key) {
  if (tierOf(key) === 'unavailable') return 'blocked';
  const [sec, k] = key.split('/');
  const def = DEFAULTS[sec]?.[k];
  if (ENUM_LAW[key]) return 'enum';
  if (NUMBER_LAW[key]) return 'number';
  if (COLOUR_KEYS.includes(key)) return 'colour';
  if (isBoolDefault(def)) return 'switch';
  if (isHex8(def)) return 'colour';
  return 'text';
}

export function blockedReason(key) {
  return UNAVAILABLE[key] ?? t('settings.law.notAvailable', 'not available here');
}

const fmtNumber = (n, law) => {
  if (law.offBelow !== undefined && n < law.offBelow) return t('settings.law.off', 'Off');
  if (law.format === 'raw') return String(+n.toFixed(4));
  if (law.format === 'pct') return `${Math.round(n * 100)}%`;
  if (law.format === 'mult') return `x${n.toFixed(1)}`;
  const unit = law.format;
  const shown = Number.isInteger(n) ? String(n) : n.toFixed(2).replace(/0+$/, '').replace(/\.$/, '');
  return unit ? `${shown} ${unit}` : shown;
};

export function formatValue(key, raw) {
  const w = widgetFor(key);
  if (w === 'switch') return raw === 'True' ? t('settings.law.on', 'On') : t('settings.law.off', 'Off');
  if (w === 'enum') {
    const law = ENUM_LAW[key];
    if (law.encode === 'index') {
      const i = parseInt(raw, 10);
      return Number.isInteger(i) && law.values[i] !== undefined ? (enumWords(key)[i] ?? law.values[i]) : String(raw ?? '');
    }
    return law.values.includes(raw) ? raw : String(raw ?? '');
  }
  if (w === 'number') {
    const law = NUMBER_LAW[key];
    const n = Number(raw);
    const eff = Math.min(law.max, Math.max(law.min, n));
    return Number.isFinite(n) ? fmtNumber(eff, law) : String(raw ?? '');
  }
  if (w === 'blocked') return READOUT[key] ?? t('settings.law.notHere', 'not here');
  if (w === 'colour') return String(raw ?? '').toUpperCase();
  const s = String(raw ?? '');
  return s === '' ? 'default' : s;
}

function stepStops(law, raw, dir, coarse) {
  const stops = law.stops;
  const cur = Number.isFinite(Number(raw)) ? Number(raw) : law.min;
  const extra = (coarse ? law.coarse : law.step) - 1;
  let i = dir > 0 ? stops.findIndex((v) => v > cur) : stops.findLastIndex((v) => v < cur);
  if (i < 0) i = dir > 0 ? stops.length - 1 : 0;
  else i += dir > 0 ? extra : -extra;
  return String(stops[Math.min(stops.length - 1, Math.max(0, i))]);
}

export function stepValue(key, raw, dir, coarse = false) {
  const w = widgetFor(key);
  if (w === 'switch') return raw === 'True' ? 'False' : 'True';
  if (w === 'enum') {
    const law = ENUM_LAW[key];
    const n = law.values.length;
    if (law.encode === 'index') {
      const i = parseInt(raw, 10);
      const cur = Number.isInteger(i) && i >= 0 && i < n ? i : 0;
      return String((cur + dir + n) % n);
    }
    const cur = Math.max(0, law.values.indexOf(raw));
    return law.values[(cur + dir + n) % n];
  }
  if (w === 'number') {
    const law = NUMBER_LAW[key];
    if (law.stops) return stepStops(law, raw, dir, coarse);
    const stepBy = coarse ? law.coarse : law.step;
    const cur = Number.isFinite(Number(raw)) ? Number(raw) : law.min;
    let next = cur + dir * stepBy;
    next = Math.min(law.max, Math.max(law.min, next));
    const dp = String(law.step).includes('.') ? String(law.step).split('.')[1].length : 0;
    return dp ? String(Number(next.toFixed(dp))) : String(Math.round(next));
  }
  return null;
}
