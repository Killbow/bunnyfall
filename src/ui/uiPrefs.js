const STORAGE_KEY = 'dagger.ui.v1';
const SHELF_STAMP = '_rev';
const SHELF_REV = 3;
const PREF1_ADOPT_NEW_DEFAULT = Object.freeze(['lootRarity', 'enhancedAI']);

import { appStorage } from '../platform/appStorage.js';
import { THEME_PREF, DEFAULT_THEME, LEGACY_LOOK_KEYS, cleanThemeId, themeFromLegacyLook } from './theme/themeIds.js';
import { onlineForcedPref } from '../platform/onlineLane.js';
import { FEATURE_PREF_DEFAULTS } from '../mods/features.js';
import { isStoredTier } from '../systems/survival/difficulty.js';
import { isStoredHorseCare, HORSE_CARE_OLD_ON, HORSE_CARE_OLD_ON_TIER, isStoredWagonUpkeep, WAGON_UPKEEP_OLD_ON, WAGON_UPKEEP_OLD_ON_TIER } from '../systems/upkeep/upkeepTiers.js';

export const PREF_DEFAULTS = Object.freeze({
  hudScale: 1,
  windowScale: 'auto',
  language: 'en',
  languageOffered: false,
  mapScale: 'auto',
  standingAll: true,
  hudLocked: true,
  hudLayout: null,
  hudBarsSplit: false,
  hudSnap: true,
  foeBarStyle: 'bar',
  hitText: 'above',
  foeIcons: 'centered',
  // The one look pref (ui/theme/themeManager.js). The old skin, uiPack and plusDress are moved to it once, below.
  [THEME_PREF]: DEFAULT_THEME,
  plusTheme: 'slate',  plusCursor: true,
  plusItemHover: true,
  grimoirePages: 'cream', grimoireBackdrop: 'desk', grimoireVitals: 'upright', grimoireSpellbook: 'book',
  grimoireText: 'plus', grimoireCompass: 'pack',
  grimoireDial: 'classic',
  textFont: 'theme', textFontSystem: '',
  chatLang: '', chatChannelColours: true, chatPingSound: true, chatChimeSound: true,
  chatTrade: false, chatLfg: false,
  chatAs: 'me',
  packPhoneDoll: false,
  // The inventory's arrangement, the same in every theme (ui/packLayout.js).
  packLayout: 'centered',
  packSort: 'own',
  plusCrossbar: 'auto', plusToggleRun: true, plusPadLayout: 0,
  plusDpad: null, plusStickLeft: 1, plusStickRight: 1,
  padCursorAssist: true,
  // Double-tap a direction to dodge (player/motor.js _captureDodge).
  dodgeTap: true,
  // Phase 2: hold the attack button after a swing to charge a heavy one (combat/heavySwing.js); off, mode 2 repeats.
  heavySwings: true,
  // Phase 2: a fight's own music, HUD and camera while a fight lasts (combat/combatState.js).
  combatMusic: true,
  techniqueMotion: 1,
  peerSpellShake: 0.5,
  spellVisualsFirstPerson: 1,
  spellVisualsThirdPerson: 1,
  aurasFirstPerson: 1,
  aurasThirdPerson: 1,
  dangerPalette: 'standard', telegraphFill: 1, reducedMotion: false, screenFlashes: 'full',
  peerMenuKey: null, peerMenuPad: null,
  onlineServer: '',
  chatHidden: false,
  chatWidth: null,
  chatListHeight: null,
  chatLeft: null, chatTop: null,
  chatFont: '', chatTextSize: 100,
  chatDrawer: false, chatDrawerTab: 'online', chatDrawerW: null,
  // The chat tabs the player closed (ui/chatTabs.js).
  chatTabsClosed: [],
  // The chat tab the player picked last (ui/chatTabs.js); the chat opens on it.
  chatTabLast: 'local',
  // Who may ask the player for what (net/reachLaw.js): kind -> 'friends' or 'none'; a kind left out is everyone.
  reachPrefs: {},
  // The chat box's DM tab (rp/storyteller/dmPanel.js): the tool Enter sends with, and the names and sounds used last.
  dmMode: 'narrate', dmNames: [], dmSounds: [],
  touchLookSensitivity: 1,
  touchAnalogStick: true,
  touchStickAnchor: 'float',
  touchGyroLook: false,
  touchGyroSensitivity: 1,
  touchHaptics: true,
  touchFullscreen: true,
  touchButton1: 'Jump',
  touchButton2: 'ReadyWeapon',
  touchButton3: 'Interact',
  acceptStrangerSpells: true,
  restWithParty: true,
  gentleActs: false,
  // BUNNYFALL (2026-12-09): Vaskarra's parts mined with one timed press (systems/mine/widowMining.js)
  bossTimingPress: false,
  showToTravellers: true,
  peerClassSprites: true,
  'graphics.paperdollback': true,
  'graphics.customskins': true,
  peerAttackSounds: true,
  monsterVolume: 1,
  companionVolume: 1,
  horseVolume: 1,
  animalVolume: 1,
  peerFootsteps: true,
  gateCrowd: 0,
  peerRange: 300,
  yardRange: 300,
  nightCrickets: true,
  distantHowl: true,
  showFps: false,
  tutorialPopups: true,
  tutorialsSeen: null,
  skipStartVideo: false,
  shotDownload: true,
  midiOut: '',
  featuresRestore: null,
  proceduralSky: true,
  ...FEATURE_PREF_DEFAULTS,
  pdeFillGaps: true, weeberfallDibellan: false,
  category: 'game',
  open: {},
});

let _prefs = null;
const storage = () => appStorage();

export function loadPrefs() {
  _prefs = { ...PREF_DEFAULTS, open: {} };
  try {
    const raw = storage()?.getItem(STORAGE_KEY);
    if (raw) {
      const p = JSON.parse(raw);
      if (p && typeof p === 'object') {
        _prefs = { ...PREF_DEFAULTS, ...p, open: { ...(p.open ?? {}) } };
        if (p[SHELF_STAMP] === undefined) {
          for (const k of PREF1_ADOPT_NEW_DEFAULT) {
            if (p[k] !== undefined && p[k] !== PREF_DEFAULTS[k]) _prefs[k] = PREF_DEFAULTS[k];
          }
        }
        if ((p[SHELF_STAMP] ?? 0) < 2 && p.quickbarStyle === undefined && p.quickslots === false) _prefs.quickbarStyle = 'quickbar';
        if (_prefs.quickbarStyle === 'quickbar' && _prefs.quickslots !== false) _prefs.quickbarStyle = 'diamond';
        if (p.featuresRestore && typeof p.featuresRestore === 'object' && p.enhancedAI === undefined) _prefs.enhancedAI = false;
        if (p.enhancedEnvironments === undefined && p.proceduralSky !== undefined) {
          _prefs.enhancedEnvironments = !!p.proceduralSky;
        }
        // Rev 3: one interface, four themes. The three old look prefs name the theme once and are then dropped.
        if ((p[SHELF_STAMP] ?? 0) < 3 && cleanThemeId(p[THEME_PREF]) === null) _prefs[THEME_PREF] = themeFromLegacyLook(p);
        for (const k of LEGACY_LOOK_KEYS) delete _prefs[k];
        if (cleanThemeId(_prefs[THEME_PREF]) === null) _prefs[THEME_PREF] = DEFAULT_THEME;
        if (p.survival !== undefined && !isStoredTier(p.survival)) _prefs.survival = PREF_DEFAULTS.survival;
        if (p.horseCare !== undefined && !isStoredHorseCare(p.horseCare)) _prefs.horseCare = p.horseCare === HORSE_CARE_OLD_ON ? HORSE_CARE_OLD_ON_TIER : PREF_DEFAULTS.horseCare;
        if (p.wagonUpkeep !== undefined && !isStoredWagonUpkeep(p.wagonUpkeep)) _prefs.wagonUpkeep = p.wagonUpkeep === WAGON_UPKEEP_OLD_ON ? WAGON_UPKEEP_OLD_ON_TIER : PREF_DEFAULTS.wagonUpkeep;
      }
    }
  } catch (e) {
    console.warn('[uiPrefs] stored screen preferences unreadable; using defaults', e);
  }
  return _prefs;
}
export function savePrefs() {
  try { storage()?.setItem(STORAGE_KEY, JSON.stringify(overridesOf(_prefs ?? PREF_DEFAULTS))); return true; }
  catch (e) { console.warn('[uiPrefs] screen preferences could not be saved', e); return false; }
}
export function overridesOf(prefs) {
  const out = {};
  for (const [k, v] of Object.entries(prefs ?? {})) {
    if (k === 'open') continue;
    if (Object.hasOwn(PREF_DEFAULTS, k) && v === PREF_DEFAULTS[k]) continue;
    out[k] = v;
  }
  out.open = { ...(prefs?.open ?? {}) };
  out[SHELF_STAMP] = SHELF_REV;
  return out;
}
export function getPref(k) {
  const forced = onlineForcedPref(k);
  if (forced !== undefined) return forced;
  if (_prefs === null) loadPrefs();
  return _prefs[k] ?? PREF_DEFAULTS[k];
}
// Followers of a pref (the motion state, the theme's own followers) hear of a change here, after it is stored.
const _prefListeners = new Set();
export function onPrefChange(fn) { _prefListeners.add(fn); return () => _prefListeners.delete(fn); }
export function setPref(k, v) {
  if (_prefs === null) loadPrefs();
  const was = _prefs[k];
  _prefs[k] = v;
  const saved = savePrefs();
  if (was !== v) for (const fn of [..._prefListeners]) { try { fn(k, v, was); } catch (e) { console.warn('[prefs] a listener threw', e); } }
  return saved;
}
export function isOpen(catId, group) { return !!getPref('open')[`${catId}:${group}`]; }
export function setOpen(catId, group, open) {
  if (_prefs === null) loadPrefs();
  _prefs.open = { ..._prefs.open, [`${catId}:${group}`]: !!open };
  savePrefs();
}
export function resetPrefs() { _prefs = { ...PREF_DEFAULTS, open: {} }; savePrefs(); }
export function _resetForTests() { _prefs = null; }
