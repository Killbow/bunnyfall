import { textDatabase, hasText, getText } from './textDatabases.js';

export const MOD = Object.freeze({
  None: 0,
  LeftCtrl: 1, RightCtrl: 2,
  LeftShift: 4, RightShift: 8,
  LeftAlt: 16, RightAlt: 32,
  Ctrl: 64, Shift: 128, Alt: 256,
});

export const VIRTUAL_KEYS = MOD.Ctrl | MOD.Shift | MOD.Alt;

export const HOTKEY_STATUS = Object.freeze({
  NotFound: 'NotFound', Handled: 'Handled', Disabled: 'Disabled',
});

export function hotkeySequence(code, modifiers = MOD.None) {
  let m = modifiers;
  if ((m & (MOD.LeftCtrl | MOD.RightCtrl)) !== 0) m |= MOD.Ctrl;
  if ((m & (MOD.LeftShift | MOD.RightShift)) !== 0) m |= MOD.Shift;
  if ((m & (MOD.LeftAlt | MOD.RightAlt)) !== 0) m |= MOD.Alt;
  return Object.freeze({ code: code ?? null, modifiers: m });
}

export const HOTKEY_NONE = hotkeySequence(null, MOD.None);

const KEYCODE_CODES = Object.freeze({
  Return: 'Enter', Space: 'Space', Backspace: 'Backspace', Tab: 'Tab', Escape: 'Escape',
  LeftArrow: 'ArrowLeft', RightArrow: 'ArrowRight', UpArrow: 'ArrowUp', DownArrow: 'ArrowDown',
  PageUp: 'PageUp', PageDown: 'PageDown', Home: 'Home', End: 'End',
  Insert: 'Insert', Delete: 'Delete',
  KeypadPlus: 'NumpadAdd', KeypadMinus: 'NumpadSubtract',
  KeypadMultiply: 'NumpadMultiply', KeypadDivide: 'NumpadDivide',
  KeypadEnter: 'NumpadEnter', KeypadPeriod: 'NumpadDecimal',
  LeftShift: 'ShiftLeft', RightShift: 'ShiftRight',
  LeftControl: 'ControlLeft', RightControl: 'ControlRight',
  LeftAlt: 'AltLeft', RightAlt: 'AltRight',
});

export function keyCode(name) {
  if (!name) return null;
  if (KEYCODE_CODES[name]) return KEYCODE_CODES[name];
  if (/^[A-Za-z]$/.test(name)) return `Key${name.toUpperCase()}`;
  if (/^F([1-9]|1[0-5])$/.test(name)) return name;
  const alpha = /^Alpha(\d)$/.exec(name);
  if (alpha) return `Digit${alpha[1]}`;
  const pad = /^Keypad(\d)$/.exec(name);
  if (pad) return `Numpad${pad[1]}`;
  return null;
}

const MOD_NAMES = Object.freeze({
  leftctrl: MOD.LeftCtrl, rightctrl: MOD.RightCtrl,
  leftshift: MOD.LeftShift, rightshift: MOD.RightShift,
  leftalt: MOD.LeftAlt, rightalt: MOD.RightAlt,
  ctrl: MOD.Ctrl, shift: MOD.Shift, alt: MOD.Alt,
  none: MOD.None,
});

export function fromString(text) {
  if (text == null) return HOTKEY_NONE;
  const name = String(text).trim();
  if (name === 'None' || name === '') return HOTKEY_NONE;
  const words = name.split('-');
  const code = keyCode(words[words.length - 1].trim());
  if (!code) return HOTKEY_NONE;
  let modifiers = MOD.None;
  for (let i = 0; i < words.length - 1; i++) {
    const bit = MOD_NAMES[words[i].trim().toLowerCase()];
    if (bit === undefined) return HOTKEY_NONE;
    modifiers |= bit;
  }
  return hotkeySequence(code, modifiers);
}

export function getKeyModifiers(leftCtrl, rightCtrl, leftShift, rightShift, leftAlt, rightAlt) {
  let m = MOD.None;
  if (leftCtrl) m = m | MOD.LeftCtrl | MOD.Ctrl;
  if (rightCtrl) m = m | MOD.RightCtrl | MOD.Ctrl;
  if (leftShift) m = m | MOD.LeftShift | MOD.Shift;
  if (rightShift) m = m | MOD.RightShift | MOD.Shift;
  if (leftAlt) m = m | MOD.LeftAlt | MOD.Alt;
  if (rightAlt) m = m | MOD.RightAlt | MOD.Alt;
  return m;
}

export function keyboardModifiers(e = null, keys = null) {
  const live = (flag) => typeof flag !== 'boolean' || flag;
  const ctrl = live(typeof e?.ctrlKey === 'boolean' ? e.ctrlKey || !!e.metaKey : undefined), shift = live(e?.shiftKey), alt = live(e?.altKey);
  const has = (c) => !!keys?.has?.(c);
  let m = getKeyModifiers(
    ctrl && has('ControlLeft'), ctrl && has('ControlRight'),
    shift && has('ShiftLeft'), shift && has('ShiftRight'),
    alt && has('AltLeft'), alt && has('AltRight'),
  );
  if (e?.ctrlKey || e?.metaKey) m |= MOD.Ctrl;
  if (e?.shiftKey) m |= MOD.Shift;
  if (e?.altKey) m |= MOD.Alt;
  return m;
}

export function checkSetModifiers(pressed, triggering) {
  return ((pressed & triggering) === triggering)
    && ((pressed & (VIRTUAL_KEYS & ~triggering)) === 0);
}

export function sequenceString(seq) {
  let out = '';
  const side = (virt, left, right, name) => {
    if ((seq.modifiers & virt) === 0) return;
    if ((seq.modifiers & left) !== 0 && (seq.modifiers & right) === 0) out += `Left${name}-`;
    else if ((seq.modifiers & right) !== 0 && (seq.modifiers & left) === 0) out += `Right${name}-`;
    else out += `${name}-`;
  };
  side(MOD.Ctrl, MOD.LeftCtrl, MOD.RightCtrl, 'Ctrl');
  side(MOD.Alt, MOD.LeftAlt, MOD.RightAlt, 'Alt');
  side(MOD.Shift, MOD.LeftShift, MOD.RightShift, 'Shift');
  return out + (seq.code ?? 'None');
}

export const BUTTONS = Object.freeze([
  'Accept', 'Reject', 'Cancel', 'Yes', 'No', 'OK', 'Male', 'Female',
  'Add', 'Delete', 'Edit', 'Copy', 'Guilty', 'NotGuilty', 'Debate', 'Lie',
  'Anchor', 'Teleport',
  'GameSetupPlay', 'GameSetupAdvancedSettings', 'GameSetupMods', 'GameSetupClose',
  'GameSetupBackToOptions', 'GameSetupRestart', 'GameSetupRefresh',
  'GameSetupSaveAndClose', 'GameSetupExit',
  'MainMenuLoad', 'MainMenuStart', 'MainMenuExit',
  'ResetBonusPool',
  'OptionsExit', 'OptionsContinue', 'OptionsSave', 'OptionsLoad',
  'OptionsControls', 'OptionsFullScreen', 'OptionsHeadBobbing', 'OptionsDropdown',
  'Pause', 'LargeHUDToggle', 'HUDToggle', 'ToggleRetroPP',
  'DebuggerToggle', 'DebuggerPrevQuest', 'DebuggerNextQuest',
  'DebuggerPrevMarker', 'DebuggerNextMarker',
  'RestForAWhile', 'RestUntilHealed', 'RestLoiter', 'RestStop',
  'TransportFoot', 'TransportHorse', 'TransportCart', 'TransportShip', 'TransportExit',
  'TravelMapFind', 'TravelMapList',
  'TalkTellMeAbout', 'TalkWhereIs', 'TalkCategoryLocation', 'TalkCategoryPeople',
  'TalkCategoryThings', 'TalkCategoryWork', 'TalkAsk', 'TalkExit', 'TalkCopy',
  'TalkTonePolite', 'TalkToneNormal', 'TalkToneBlunt',
  'SpellbookDelete', 'SpellbookUp', 'SpellbookSort', 'SpellbookDown',
  'SpellbookBuy', 'SpellbookExit',
  'TravelBegin', 'TravelExit', 'TravelSpeedToggle', 'TravelTransportModeToggle',
  'TravelInnCampOutToggle',
  'CharacterSheetName', 'CharacterSheetLevel', 'CharacterSheetGold', 'CharacterSheetHealth',
  'CharacterSheetAffiliations', 'CharacterSheetPrimarySkills', 'CharacterSheetMajorSkills',
  'CharacterSheetMinorSkills', 'CharacterSheetMiscSkills', 'CharacterSheetInventory',
  'CharacterSheetSpellbook', 'CharacterSheetLogbook', 'CharacterSheetHistory',
  'CharacterSheetExit',
  'HistoryNextPage', 'HistoryPreviousPage', 'HistoryExit',
  'JournalNextCategory', 'JournalNextPage', 'JournalPreviousPage', 'JournalExit',
  'InventoryWeapons', 'InventoryMagic', 'InventoryClothing', 'InventoryIngredients',
  'InventoryWagon', 'InventoryInfo', 'InventoryEquip', 'InventoryRemove',
  'InventoryUse', 'InventoryGold', 'InventoryExit',
  'MerchantRepair', 'MerchantTalk', 'MerchantSell', 'MerchantExit',
  'TradeWagon', 'TradeInfo', 'TradeSelect', 'TradeSteal', 'TradeBuy',
  'TradeIdentify', 'TradeRepair', 'TradeSell', 'TradeClear', 'TradeExit',
  'TavernRoom', 'TavernTalk', 'TavernFood', 'TavernExit',
  'GuildsJoin', 'GuildsTalk', 'GuildsExit', 'GuildsTraining', 'GuildsGetQuest',
  'GuildsRepair', 'GuildsIdentify', 'GuildsDonate', 'GuildsCure', 'GuildsBuyPotions',
  'GuildsMakePotions', 'GuildsBuySpells', 'GuildsMakeSpells', 'GuildsBuyMagicItems',
  'GuildsMakeMagicItems', 'GuildsSellMagicItems', 'GuildsTeleport', 'GuildsDaedraSummon',
  'GuildsSpymaster', 'GuildsBuySoulgems', 'GuildsReceiveArmor', 'GuildsReceiveHouse',
  'WitchesTalk', 'WitchesDaedraSummon', 'WitchesQuest', 'WitchesExit',
  'SpellMakerAddEffect', 'SpellMakerBuySpell', 'SpellMakerNewSpell', 'SpellMakerExit',
  'SpellMakerNameSpell', 'SpellMakerTargetCaster', 'SpellMakerTargetTouch',
  'SpellMakerTargetSingleAtRange', 'SpellMakerTargetAroundCaster',
  'SpellMakerTargetAreaAtRange', 'SpellMakerElementFire', 'SpellMakerElementCold',
  'SpellMakerElementPoison', 'SpellMakerElementShock', 'SpellMakerElementMagic',
  'SpellMakerNextIcon', 'SpellMakerPrevIcon', 'SpellMakerSelectIcon',
  'AutomapSwitchAutomapGridMode', 'AutomapResetView', 'AutomapResetRotationPivotAxisView',
  'AutomapSwitchFocusToNextBeaconObject', 'AutomapSwitchToNextAutomapRenderMode',
  'AutomapSwitchToAutomapRenderModeCutout', 'AutomapSwitchToAutomapRenderModeWireframe',
  'AutomapSwitchToAutomapRenderModeTransparent', 'AutomapSwitchToAutomapBackgroundOriginal',
  'AutomapSwitchToAutomapBackgroundAlternative1', 'AutomapSwitchToAutomapBackgroundAlternative2',
  'AutomapSwitchToAutomapBackgroundAlternative3', 'AutomapMoveLeft', 'AutomapMoveRight',
  'AutomapMoveForward', 'AutomapMoveBackward', 'AutomapMoveRotationPivotAxisLeft',
  'AutomapMoveRotationPivotAxisRight', 'AutomapMoveRotationPivotAxisForward',
  'AutomapMoveRotationPivotAxisBackward', 'AutomapRotateLeft', 'AutomapRotateRight',
  'AutomapRotateCameraLeft', 'AutomapRotateCameraRight',
  'AutomapRotateCameraOnCameraYZplaneAroundObjectUp',
  'AutomapRotateCameraOnCameraYZplaneAroundObjectDown',
  'AutomapUpstairs', 'AutomapDownstairs', 'AutomapIncreaseSliceLevel',
  'AutomapDecreaseSliceLevel', 'AutomapZoomIn', 'AutomapZoomOut',
  'AutomapIncreaseCameraFieldOfFiew', 'AutomapDecreaseCameraFieldOfFiew',
  'ExtAutomapFocusPlayerPosition', 'ExtAutomapResetView',
  'ExtAutomapSwitchToNextExteriorAutomapViewMode',
  'ExtAutomapSwitchToExteriorAutomapViewModeOriginal',
  'ExtAutomapSwitchToExteriorAutomapViewModeExtra',
  'ExtAutomapSwitchToExteriorAutomapViewModeAll',
  'ExtAutomapSwitchToExteriorAutomapBackgroundOriginal',
  'ExtAutomapSwitchToExteriorAutomapBackgroundAlternative1',
  'ExtAutomapSwitchToExteriorAutomapBackgroundAlternative2',
  'ExtAutomapSwitchToExteriorAutomapBackgroundAlternative3',
  'ExtAutomapMoveLeft', 'ExtAutomapMoveRight', 'ExtAutomapMoveForward',
  'ExtAutomapMoveBackward', 'ExtAutomapMoveToWestLocationBorder',
  'ExtAutomapMoveToEastLocationBorder', 'ExtAutomapMoveToNorthLocationBorder',
  'ExtAutomapMoveToSouthLocationBorder', 'ExtAutomapRotateLeft', 'ExtAutomapRotateRight',
  'ExtAutomapRotateAroundPlayerPosLeft', 'ExtAutomapRotateAroundPlayerPosRight',
  'ExtAutomapUpstairs', 'ExtAutomapDownstairs', 'ExtAutomapZoomIn', 'ExtAutomapZoomOut',
  'ExtAutomapMaxZoom1', 'ExtAutomapMinZoom1', 'ExtAutomapMinZoom2', 'ExtAutomapMaxZoom2',
]);

export const SHORTCUT_TEXT = Object.freeze({
  Accept: 'A', Reject: 'R', Cancel: 'C', Yes: 'Y', No: 'N',
  OK: 'O',
  Male: 'M', Female: 'F', Add: 'A', Delete: 'D', Edit: 'E', Copy: 'C',
  Guilty: 'G', NotGuilty: 'N', Debate: 'D', Lie: 'L', Anchor: 'A', Teleport: 'T',

  GameSetupPlay: 'P', GameSetupAdvancedSettings: 'A', GameSetupMods: 'M',
  GameSetupClose: 'C', GameSetupBackToOptions: 'O', GameSetupRestart: 'R',
  GameSetupRefresh: 'R', GameSetupSaveAndClose: 'S', GameSetupExit: 'E',

  MainMenuLoad: 'L', MainMenuStart: 'S', MainMenuExit: 'E',

  ResetBonusPool: 'Ctrl-U',

  OptionsExit: 'E', OptionsContinue: 'C', OptionsSave: 'S', OptionsLoad: 'L',
  OptionsControls: 'N', OptionsFullScreen: 'F', OptionsHeadBobbing: 'H',
  OptionsDropdown: 'D',

  Pause: 'Shift-Escape', LargeHUDToggle: 'F10', HUDToggle: 'Shift-F10',
  ToggleRetroPP: 'Shift-F11',

  DebuggerToggle: 'Ctrl-Shift-D',
  DebuggerPrevQuest: 'Ctrl-Shift-LeftArrow', DebuggerNextQuest: 'Ctrl-Shift-RightArrow',
  DebuggerPrevMarker: 'Ctrl-Shift-UpArrow', DebuggerNextMarker: 'Ctrl-Shift-DownArrow',

  RestForAWhile: 'F', RestUntilHealed: 'U', RestLoiter: 'L', RestStop: 'S',

  TransportFoot: 'F', TransportHorse: 'H', TransportCart: 'C',
  TransportShip: 'S', TransportExit: 'E',

  TravelMapFind: 'F', TravelMapList: 'L',

  TalkTellMeAbout: 'A', TalkWhereIs: 'W',
  TalkCategoryLocation: 'L', TalkCategoryPeople: 'P',
  TalkCategoryThings: 'T',
  TalkCategoryWork: 'J',
  TalkAsk: 'O', TalkExit: 'G', TalkCopy: 'C',
  TalkTonePolite: 'F1', TalkToneNormal: 'F2', TalkToneBlunt: 'F3',

  SpellbookDelete: 'L', SpellbookUp: 'U', SpellbookSort: 'S',
  SpellbookDown: 'D', SpellbookBuy: 'B', SpellbookExit: 'E',

  TravelBegin: 'B', TravelExit: 'E', TravelSpeedToggle: 'S',
  TravelTransportModeToggle: 'T',
  TravelInnCampOutToggle: 'N',

  CharacterSheetName: 'N',
  CharacterSheetLevel: 'V',
  CharacterSheetGold: 'G', CharacterSheetHealth: 'H',
  CharacterSheetAffiliations: 'A',
  CharacterSheetPrimarySkills: 'F1', CharacterSheetMajorSkills: 'F2',
  CharacterSheetMinorSkills: 'F3', CharacterSheetMiscSkills: 'F4',
  CharacterSheetInventory: 'I', CharacterSheetSpellbook: 'S',
  CharacterSheetLogbook: 'L',
  CharacterSheetHistory: 'T',
  CharacterSheetExit: 'E',

  JournalNextCategory: 'N', JournalNextPage: 'DownArrow',
  JournalPreviousPage: 'UpArrow', JournalExit: 'E',

  HistoryNextPage: 'DownArrow', HistoryPreviousPage: 'UpArrow', HistoryExit: 'E',

  InventoryWeapons: 'F1', InventoryMagic: 'F2', InventoryClothing: 'F3',
  InventoryIngredients: 'F4', InventoryWagon: 'W', InventoryInfo: 'I',
  InventoryEquip: 'E', InventoryRemove: 'R', InventoryUse: 'U',
  InventoryGold: 'G', InventoryExit: 'X',

  MerchantRepair: 'R', MerchantTalk: 'T', MerchantSell: 'S', MerchantExit: 'E',

  TradeWagon: 'W', TradeInfo: 'I', TradeSelect: 'S', TradeSteal: 'T',
  TradeBuy: 'B', TradeIdentify: 'D', TradeRepair: 'R', TradeSell: 'L',
  TradeClear: 'C', TradeExit: 'X',

  TavernRoom: 'R', TavernTalk: 'T', TavernFood: 'F', TavernExit: 'G',

  GuildsJoin: 'J', GuildsTalk: 'T', GuildsExit: 'E', GuildsTraining: 'R',
  GuildsGetQuest: 'G', GuildsRepair: 'R', GuildsIdentify: 'I', GuildsDonate: 'D',
  GuildsCure: 'C', GuildsBuyPotions: 'B', GuildsMakePotions: 'M',
  GuildsBuySpells: 'B', GuildsMakeSpells: 'M', GuildsBuyMagicItems: 'B',
  GuildsMakeMagicItems: 'M', GuildsSellMagicItems: 'S', GuildsTeleport: 'L',
  GuildsDaedraSummon: 'D', GuildsSpymaster: 'S', GuildsBuySoulgems: 'B',
  GuildsReceiveArmor: 'R', GuildsReceiveHouse: 'R',

  WitchesTalk: 'T', WitchesDaedraSummon: 'D', WitchesQuest: 'Q', WitchesExit: 'E',

  SpellMakerAddEffect: 'A', SpellMakerBuySpell: 'B', SpellMakerNewSpell: 'W',
  SpellMakerExit: 'E', SpellMakerNameSpell: 'N',
  SpellMakerTargetCaster: 'Shift-C', SpellMakerTargetTouch: 'Shift-T',
  SpellMakerTargetSingleAtRange: 'Shift-S', SpellMakerTargetAroundCaster: 'Shift-A',
  SpellMakerTargetAreaAtRange: 'Shift-R',
  SpellMakerElementFire: 'Ctrl-F', SpellMakerElementCold: 'Ctrl-C',
  SpellMakerElementPoison: 'Ctrl-P', SpellMakerElementShock: 'Ctrl-S',
  SpellMakerElementMagic: 'Ctrl-M',
  SpellMakerNextIcon: 'F1', SpellMakerPrevIcon: 'F2', SpellMakerSelectIcon: 'I',

  AutomapSwitchAutomapGridMode: 'Space',
  AutomapResetView: 'Backspace',
  AutomapResetRotationPivotAxisView: 'Ctrl-Backspace',
  AutomapSwitchFocusToNextBeaconObject: 'Tab',
  AutomapSwitchToNextAutomapRenderMode: 'Return',
  AutomapSwitchToAutomapRenderModeCutout: 'F2',
  AutomapSwitchToAutomapRenderModeWireframe: 'F3',
  AutomapSwitchToAutomapRenderModeTransparent: 'F4',
  AutomapSwitchToAutomapBackgroundOriginal: 'F5',
  AutomapSwitchToAutomapBackgroundAlternative1: 'F6',
  AutomapSwitchToAutomapBackgroundAlternative2: 'F7',
  AutomapSwitchToAutomapBackgroundAlternative3: 'F8',
  AutomapMoveLeft: 'LeftArrow', AutomapMoveRight: 'RightArrow',
  AutomapMoveForward: 'UpArrow', AutomapMoveBackward: 'DownArrow',
  AutomapMoveRotationPivotAxisLeft: 'Ctrl-LeftArrow',
  AutomapMoveRotationPivotAxisRight: 'Ctrl-RightArrow',
  AutomapMoveRotationPivotAxisForward: 'Ctrl-UpArrow',
  AutomapMoveRotationPivotAxisBackward: 'Ctrl-DownArrow',
  AutomapRotateLeft: 'Alt-LeftArrow', AutomapRotateRight: 'Alt-RightArrow',
  AutomapRotateCameraLeft: 'Shift-LeftArrow', AutomapRotateCameraRight: 'Shift-RightArrow',
  AutomapRotateCameraOnCameraYZplaneAroundObjectUp: 'Shift-UpArrow',
  AutomapRotateCameraOnCameraYZplaneAroundObjectDown: 'Shift-DownArrow',
  AutomapUpstairs: 'PageUp', AutomapDownstairs: 'PageDown',
  AutomapIncreaseSliceLevel: 'Ctrl-PageUp', AutomapDecreaseSliceLevel: 'Ctrl-PageDown',
  AutomapZoomIn: 'KeypadPlus', AutomapZoomOut: 'KeypadMinus',
  AutomapIncreaseCameraFieldOfFiew: 'KeypadMultiply',
  AutomapDecreaseCameraFieldOfFiew: 'KeypadDivide',

  ExtAutomapFocusPlayerPosition: 'Tab',
  ExtAutomapResetView: 'Backspace',
  ExtAutomapSwitchToNextExteriorAutomapViewMode: 'Return',
  ExtAutomapSwitchToExteriorAutomapViewModeOriginal: 'F2',
  ExtAutomapSwitchToExteriorAutomapViewModeExtra: 'F3',
  ExtAutomapSwitchToExteriorAutomapViewModeAll: 'F4',
  ExtAutomapSwitchToExteriorAutomapBackgroundOriginal: 'F5',
  ExtAutomapSwitchToExteriorAutomapBackgroundAlternative1: 'F6',
  ExtAutomapSwitchToExteriorAutomapBackgroundAlternative2: 'F7',
  ExtAutomapSwitchToExteriorAutomapBackgroundAlternative3: 'F8',
  ExtAutomapMoveLeft: 'LeftArrow', ExtAutomapMoveRight: 'RightArrow',
  ExtAutomapMoveForward: 'UpArrow', ExtAutomapMoveBackward: 'DownArrow',
  ExtAutomapMoveToWestLocationBorder: 'Shift-LeftArrow',
  ExtAutomapMoveToEastLocationBorder: 'Shift-RightArrow',
  ExtAutomapMoveToNorthLocationBorder: 'Shift-UpArrow',
  ExtAutomapMoveToSouthLocationBorder: 'Shift-DownArrow',
  ExtAutomapRotateLeft: 'Ctrl-LeftArrow', ExtAutomapRotateRight: 'Ctrl-RightArrow',
  ExtAutomapRotateAroundPlayerPosLeft: 'Alt-LeftArrow',
  ExtAutomapRotateAroundPlayerPosRight: 'Alt-RightArrow',
  ExtAutomapUpstairs: 'PageUp', ExtAutomapDownstairs: 'PageDown',
  ExtAutomapZoomIn: 'KeypadPlus', ExtAutomapZoomOut: 'KeypadMinus',
  ExtAutomapMaxZoom1: 'Ctrl-PageUp', ExtAutomapMinZoom1: 'Ctrl-PageDown',
  ExtAutomapMinZoom2: 'Ctrl-KeypadPlus', ExtAutomapMaxZoom2: 'Ctrl-KeypadMinus',
});

export const SHORTCUT_DATABASE = 'DialogShortcuts';

let _keys = null;
let _keysFrom;
function checkLoaded() {
  const table = textDatabase(SHORTCUT_DATABASE);
  if (_keys && _keysFrom === table) return _keys;
  _keys = new Map();
  _keysFrom = table;
  for (const button of BUTTONS) {
    const text = table ? (hasText(SHORTCUT_DATABASE, button) ? getText(SHORTCUT_DATABASE, button) : undefined) : SHORTCUT_TEXT[button];
    if (text === undefined) continue;
    _keys.set(button, fromString(text));
  }
  return _keys;
}

export function shortcutBinding(button) {
  return checkLoaded().get(button) ?? HOTKEY_NONE;
}

export function normalizeCode(code, e = null) {
  if (typeof code !== 'string') return null;
  if (code.startsWith('char:')) {
    const ch = code.slice(5);
    if (/^[A-Za-z]$/.test(ch)) return `Key${ch.toUpperCase()}`;
    if (/^[0-9]$/.test(ch)) return `Digit${ch}`;
    if (ch === ' ') return 'Space';
    return null;
  }
  if (code === 'confirm') return 'Enter';
  if (code === 'back') return 'Escape';
  if (code === 'up') return 'ArrowUp';
  if (code === 'down') return 'ArrowDown';
  if (code === 'backspace') return 'Backspace';
  if (e && code === 'char') return null;
  return code;
}

export function hotkeyHit(button, code, e = null, keys = null) {
  const seq = shortcutBinding(button);
  if (!seq.code) return false;
  if (normalizeCode(code, e) !== seq.code) return false;
  return checkSetModifiers(keyboardModifiers(e, keys), seq.modifiers);
}

export function firstHotkey(buttons, code, e = null, keys = null) {
  for (const b of buttons) if (hotkeyHit(b, code, e, keys)) return b;
  return null;
}
