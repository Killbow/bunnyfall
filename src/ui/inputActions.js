import { t } from './textManager.js';
import { appStorage } from '../platform/appStorage.js';
import { storedModSetting, modSetting, modLatchedOn } from '../mods/modSettings.js';
import { domCodeForKeyCode, KEYCODE_NONE } from './keyCodes.js';

import { AXIS_ACTIONS, JOYSTICK_UI_ACTIONS, DEFAULT_AXIS_BINDINGS, DEFAULT_JOYSTICK_UI, axisOfKey, parseAxisKeyName } from './gamepad.js';

// BUNNYFALL (2026-12-09): the left-hand skill bank's four keys (Numpad2-5) are retired: a left weapon's rank skills go
// in hotbar slots (items/quickslots.js hotbarEntryForWeaponRank, hand 'L') like any other. A saved binding to one of
// these names is dropped on load (loadActionKeybinds), so its key comes free.
export const RETIRED_ACTIONS = Object.freeze(['LeftWeapon25', 'LeftWeapon50', 'LeftWeapon75', 'LeftWeapon100']);
const RETIRED_SET = new Set(RETIRED_ACTIONS);

export const ACTIONS = Object.freeze([
  'Escape', 'ToggleConsole',
  'MoveForwards', 'MoveBackwards', 'TurnLeft', 'MoveLeft', 'TurnRight', 'MoveRight',
  'FloatUp', 'FloatDown', 'Jump', 'Crouch', 'Slide', 'Run',
  'Rest', 'Transport', 'StealMode', 'GrabMode', 'InfoMode', 'TalkMode',
  'CastSpell', 'RecastSpell', 'AbortSpell', 'UseMagicItem', 'Abilities',
  'ReadyWeapon', 'SwingWeapon', 'SwitchHand',
  'Status', 'CharacterSheet', 'Inventory',
  'ActivateCenterObject', 'ActivateCursor',
  'LookUp', 'LookDown', 'CenterView', 'Sneak',
  'LogBook', 'NoteBook', 'AutoMap', 'TravelMap',
  'QuickSave', 'QuickLoad',
  'PrintScreen',
  'AutoRun',
  'SocialInteract',
  'QuickUse1', 'QuickUse2', 'QuickSwap',
  'QuickOffHand',
  'QuickSpell',
  'QuickLootAll',
  'QuickLootOpen',
  'FreeMouse',
  'Interact', 'QuickDial',
  'Hotbar5', 'Hotbar6', 'Hotbar7', 'Hotbar8', 'Hotbar9', 'Hotbar10',
  'TorchToggleLight', 'TorchDrop', 'TorchThrow',
  'ShoulderSwitch', 'AutoPerspective',
  'FollowPaths',
  'HorseMount', 'HorseSummon',
  'DebugOverlay',
  'BoatDisembark', 'BoatToggleLight',
  'BoatToggleSail', 'BoatTrimRight', 'BoatTrimLeft', 'BoatTrimModifier',
  'BoatTimeScaleUp', 'BoatTimeScaleDown', 'BoatTimeScaleReset',
  'TravelView',
  'WalkMode',
  'TogglePerspective',
  'ActChoice',
  'BoatSailUp', 'BoatSailDown',
  'Professions',
  'LegacyFamily',
  'ModeWheel',
  'SkinRing',
  'WeaponTechnique',
  'Spyglass',
  'SaddlePanel',
  'ShipHold',
  'ShotCycle',
  'PartyPing',
  'Decorate',
  'HotbarPreset',
  'EventBoard',
  'Discipline',
  'GrapplingHook',
  'SwitchLoadout',
  'NoMercy',
  'Guard',
]);

// The classic controls windows pass these to checkDuplicates as `yield`: their art cannot draw the rows.
export const PORT_ACTIONS = Object.freeze(['SocialInteract', 'QuickUse1', 'QuickUse2', 'QuickSwap', 'QuickOffHand', 'QuickSpell', 'QuickLootAll', 'QuickLootOpen', 'FreeMouse',
  'Interact', 'QuickDial', 'Hotbar5', 'Hotbar6', 'Hotbar7', 'Hotbar8', 'Hotbar9', 'Hotbar10',
  'TorchToggleLight', 'TorchDrop', 'TorchThrow', 'ShoulderSwitch', 'AutoPerspective', 'FollowPaths', 'HorseMount', 'HorseSummon', 'DebugOverlay',
  'BoatDisembark', 'BoatToggleLight', 'BoatToggleSail', 'BoatTrimRight', 'BoatTrimLeft', 'BoatTrimModifier',
  'BoatTimeScaleUp', 'BoatTimeScaleDown', 'BoatTimeScaleReset', 'TravelView', 'WalkMode', 'TogglePerspective', 'ActChoice', 'BoatSailUp', 'BoatSailDown', 'Professions',
  'LegacyFamily', 'ModeWheel', 'SkinRing', 'WeaponTechnique', 'Spyglass', 'SaddlePanel', 'ShipHold', 'ShotCycle', 'PartyPing', 'Decorate', 'HotbarPreset', 'EventBoard', 'Discipline', 'GrapplingHook', 'SwitchLoadout', 'NoMercy', 'Guard']);

const ACTION_SET = new Set(ACTIONS);

export const parseActionName = (name) => (ACTION_SET.has(name) ? name : 'Unknown');

export const DEFAULT_BINDINGS = Object.freeze([
  ['Escape', 'Escape'],
  ['KeyW', 'MoveForwards'],
  ['KeyS', 'MoveBackwards'],
  ['KeyA', 'MoveLeft'],
  ['KeyD', 'MoveRight'],
  ['ArrowLeft', 'TurnLeft'],
  ['ArrowRight', 'TurnRight'],
  ['PageUp', 'FloatUp'],
  ['PageDown', 'FloatDown'],
  ['Space', 'Jump'],
  ['KeyC', 'Crouch'],
  ['ShiftLeft', 'Run'],
  ['KeyR', 'Rest'],
  ['KeyT', 'Transport'],
  ['Backspace', 'CastSpell'],
  ['KeyQ', 'RecastSpell'],
  ['Backquote', 'AbortSpell'],
  ['KeyU', 'UseMagicItem'],
  ['KeyZ', 'ReadyWeapon'],
  ['Mouse1', 'SwingWeapon'],
  ['KeyH', 'SwitchHand'],
  ['F1', 'SwitchLoadout'],
  ['KeyI', 'Status'],
  ['F5', 'CharacterSheet'],
  ['F6', 'Inventory'],
  ['Mouse0', 'ActivateCenterObject'],
  ['Enter', 'ActivateCursor'],
  ['Insert', 'LookUp'],
  ['Delete', 'LookDown'],
  ['Home', 'CenterView'],
  ['KeyL', 'LogBook'],
  ['KeyN', 'NoteBook'],
  ['KeyM', 'AutoMap'],
  ['KeyV', 'TravelMap'],
  ['F8', 'PrintScreen'],
  ['F9', 'QuickSave'],
  ['F11', 'QuickLoad'],
  ['KeyF', 'SocialInteract'],
  ['KeyP', 'QuickLootAll'],
  ['KeyJ', 'QuickLootOpen'],
  ['KeyY', 'FreeMouse'],
  ['Mouse4', 'TogglePerspective'],
  ['Digit1', 'QuickUse1'],
  ['Digit2', 'QuickUse2'],
  ['Digit3', 'QuickSpell'],
  ['Digit4', 'QuickOffHand'],
  ['KeyE', 'Interact'],
  ['Tab', 'QuickDial'],
  ['Digit5', 'Hotbar5'],
  ['Digit6', 'Hotbar6'],
  ['Digit7', 'Hotbar7'],
  ['Digit8', 'Hotbar8'],
  ['Digit9', 'Hotbar9'],
  ['Digit0', 'Hotbar10'],
  ['Equal', 'EventBoard'],
  ['Numpad1', 'GrapplingHook'],
  ['Numpad0', 'Discipline'],
  ['Numpad7', 'NoMercy'],
  // U3: every letter is taken; the number pad holds the ability keys (Discipline, the hook, No Mercy).
  ['Numpad2', 'Abilities'],
  // F3: the shield guard; every letter key is taken, and Ctrl with W, S or D belongs to the browser.
  ['Mouse3', 'Guard'],
  ['Minus', 'HotbarPreset'],
  ['KeyO', 'TorchToggleLight'],
  ['KeyG', 'TorchDrop'],
  ['KeyX', 'TorchThrow'],
  ['KeyB', 'ShoulderSwitch'],
  ['NumpadAdd', 'AutoPerspective'],
  ['KeyK', 'FollowPaths'],
  ['Comma', 'HorseMount'],
  ['Period', 'HorseSummon'],
  ['F2', 'SaddlePanel'],
  ['F4', 'ShipHold'],
  ['Quote', 'BoatDisembark'],
  ['Semicolon', 'BoatToggleLight'],
  ['End', 'BoatToggleSail'],
  ['BracketRight', 'BoatTrimRight'],
  ['BracketLeft', 'BoatTrimLeft'],
  ['Backslash', 'BoatTrimModifier'],
  ['NumpadMultiply', 'BoatTimeScaleUp'],
  ['NumpadSubtract', 'BoatTimeScaleDown'],
  ['NumpadEnter', 'BoatTimeScaleReset'],
  ['ArrowUp', 'ActChoice'],
  ['ArrowDown', 'BoatSailDown'],
  ['NumpadDivide', 'LegacyFamily'],
  ['AltLeft', 'ModeWheel'],
  // DFU binds AutoRun to the middle button; the port gives it to the ping and moves auto-run to F3.
  ['Mouse2', 'PartyPing'],
  ['F3', 'AutoRun'],
]);

// [code, action, partner]: shared only while the partner owns the code, never over a player's own rebind.
export const DEFAULT_SHARES = Object.freeze([
  Object.freeze(['ArrowUp', 'BoatSailUp', 'ActChoice']),
  Object.freeze(['ArrowDown', 'Professions', 'BoatSailDown']),
  Object.freeze(['KeyK', 'Spyglass', 'FollowPaths']),
]);

export const HELM_RUDDER_ACTIONS = Object.freeze({ MoveLeft: 'TurnLeft', MoveRight: 'TurnRight' });

// WeaponTechnique: the Weapon Technique key, retired with the martial paths (fix plan R6.2b, M15); v4 lets its key go.
export const HIDDEN_ACTIONS = Object.freeze(['ToggleConsole', 'Slide', 'WeaponTechnique']);

// Slots 1-4 reuse the quickslot actions: the diamond reads them unless hotbarInForce(), then the hotbar.
export const HOTBAR_SLOT_ACTIONS = Object.freeze(['QuickUse1', 'QuickUse2', 'QuickSpell', 'QuickOffHand',
  'Hotbar5', 'Hotbar6', 'Hotbar7', 'Hotbar8', 'Hotbar9', 'Hotbar10']);

export const MOD_ACTIONS = Object.freeze({
  'handheld-torches': Object.freeze([
    Object.freeze({ action: 'TorchToggleLight', legacy: 'Handling.ToggleLightInput', shipped: Object.freeze(['O', 'F']) }),
    Object.freeze({ action: 'TorchDrop', legacy: 'Handling.ManualDropInput', shipped: Object.freeze(['G', 'Tab']) }),
    Object.freeze({ action: 'TorchThrow', legacy: 'Throwing.ThrowTorchInput', shipped: Object.freeze(['X']) }),
  ]),
  'eye-of-the-beholder': Object.freeze([
    Object.freeze({ action: 'ShoulderSwitch', legacy: 'Camera.SwitchShoulder', shipped: Object.freeze(['B', 'Tab']) }),
    Object.freeze({ action: 'AutoPerspective', legacy: 'AutoTogglePerspective.ToggleInput', shipped: Object.freeze(['KeypadPlus']) }),
  ]),
  'travel-options': Object.freeze([
    Object.freeze({ action: 'FollowPaths', legacy: 'RoadsIntegration.FollowPathsKey', choice: 'RoadsIntegration.FollowPathsCustomKeyBind',
      options: Object.freeze(['None', 'F', 'G', 'K', 'O', 'X']), shipped: Object.freeze([3]) }),
  ]),
  'horse-cart-and-cargo': Object.freeze([
    Object.freeze({ action: 'HorseMount', legacy: 'Hotkeys.QuickMountDismount', shipped: Object.freeze(['Alpha5', 'F7', 'K']) }),
    Object.freeze({ action: 'HorseSummon', legacy: 'Hotkeys.SummonTransport', shipped: Object.freeze(['Alpha6', 'F10', 'G']) }),
  ]),
  'come-sail-away': Object.freeze([
    Object.freeze({ action: 'BoatSailUp', legacy: null, shipped: Object.freeze([]) }),
    Object.freeze({ action: 'BoatSailDown', legacy: null, shipped: Object.freeze([]) }),
    Object.freeze({ action: 'BoatDisembark', legacy: 'Controls.Disembark', shipped: Object.freeze(['C']) }),
    Object.freeze({ action: 'BoatToggleLight', legacy: 'Controls.ToggleLight', shipped: Object.freeze(['Period']) }),
    Object.freeze({ action: 'BoatToggleSail', legacy: 'Controls.ToggleSail', shipped: Object.freeze(['Space']) }),
    Object.freeze({ action: 'BoatTrimRight', legacy: 'Controls.TrimRight', shipped: Object.freeze(['RightBracket']) }),
    Object.freeze({ action: 'BoatTrimLeft', legacy: 'Controls.TrimLeft', shipped: Object.freeze(['LeftBracket']) }),
    Object.freeze({ action: 'BoatTrimModifier', legacy: 'Controls.TrimModifier', shipped: Object.freeze(['Backslash']) }),
    Object.freeze({ action: 'BoatTimeScaleUp', legacy: 'Controls.IncreaseTimeScale', shipped: Object.freeze(['KeypadPlus']) }),
    Object.freeze({ action: 'BoatTimeScaleDown', legacy: 'Controls.DecreaseTimeScale', shipped: Object.freeze(['KeypadMinus']) }),
    Object.freeze({ action: 'BoatTimeScaleReset', legacy: 'Controls.ResetTimeScale', shipped: Object.freeze(['KeypadEnter']) }),
    Object.freeze({ action: 'Spyglass', legacy: null, shipped: Object.freeze([]) }),
    Object.freeze({ action: 'ShipHold', legacy: null, shipped: Object.freeze([]) }),
  ]),
  'project-legacy': Object.freeze([
    Object.freeze({ action: 'LegacyFamily', legacy: null, shipped: Object.freeze([]) }),
  ]),
});
const _modOf = new Map(Object.entries(MOD_ACTIONS).flatMap(([vendor, rows]) => rows.map((r) => [r.action, vendor])));
export const actionMod = (action) => _modOf.get(action) ?? null;
export function actionLive(action) {
  const vendor = _modOf.get(action);
  return !vendor || (modLatchedOn(vendor) ?? !!modSetting(vendor, 'Enabled'));
}

const g = (title, rows, mod = null) => Object.freeze({ title, mod, rows: Object.freeze(rows.map(([action, label]) => Object.freeze({ action, label }))) });
const journalKeyLabel = (page, classic) => `Chronicle: ${page} (Enhanced Plus) / ${classic} (Classic)`;
export const ACTION_GROUPS = Object.freeze([
  g('Movement', [
    ['MoveForwards', 'Move forwards'], ['MoveBackwards', 'Move backwards'], ['MoveLeft', 'Move left'], ['MoveRight', 'Move right'],
    ['TurnLeft', 'Turn left'], ['TurnRight', 'Turn right'], ['LookUp', 'Look up'], ['LookDown', 'Look down'],
    ['CenterView', 'Center the view'], ['TogglePerspective', 'First / third person'], ['Jump', 'Jump'], ['Crouch', 'Crouch and sneak'], ['Run', 'Run'], ['AutoRun', 'Auto run'],
    ['Sneak', 'Sneak (held, no crouch)'], ['WalkMode', 'Walk mode on / off'], ['FloatUp', 'Float up (levitate, swim)'], ['FloatDown', 'Float down (levitate, swim)'],
  ]),
  g('Combat', [
    ['ReadyWeapon', 'Ready or sheathe weapon'], ['SwingWeapon', 'Swing weapon'], ['SwitchHand', 'Switch hand'], ['SwitchLoadout', 'Switch loadout'],
    ['GrapplingHook', t('input.action.grapplingHook', 'Throw grappling hook')],
    ['Guard', t('input.action.guard', 'Raise guard (hold; a shield, weapon or bare hands; raise it just before a blow to parry)')],
    ['NoMercy', t('input.action.noMercy', 'No Mercy on / off (language skills do not calm enemies)')],
    ['ShotCycle', 'Shot (aboard)'],
  ]),
  g('Magic', [
    ['CastSpell', 'Spellbook'], ['Abilities', t('input.action.abilities', 'Abilities (the Spellbook\u2019s Abilities page)')], ['RecastSpell', 'Ready the last spell'], ['AbortSpell', 'Drop the readied spell'],
    ['UseMagicItem', 'Use magic item'],
    ['Discipline', t('input.action.discipline', 'Vampire Discipline (tap: last, hold: wheel)')],
  ]),
  g('Interaction', [
    ['ActivateCenterObject', 'Activate (mouse)'], ['Interact', 'Interact'], ['Decorate', t('input.action.decorate', 'Decorate room')], ['ModeWheel', 'Mode wheel (hold, flick, release)'], ['SkinRing', t('input.action.skinRing', 'Paperdoll ring (held)')],
    ['StealMode', 'Steal mode'], ['GrabMode', 'Grab mode'], ['InfoMode', 'Info mode'], ['TalkMode', 'Talk mode'],
    ['QuickLootAll', 'Take everything'], ['QuickLootOpen', 'Open the container'],
    ['Transport', 'Transport'], ['Rest', 'Rest'],
    ['SaddlePanel', 'Saddle panel: show or hide (riding)'],
    ['PartyPing', 'Ping'],
  ]),
  g('Windows', [
    ['Escape', 'Pause menu'], ['CharacterSheet', 'Character sheet'], ['Inventory', 'Inventory'], ['Status', 'Status'],
    ['LogBook', journalKeyLabel('Quests', 'logbook')], ['NoteBook', journalKeyLabel('Notes', 'notebook')],
    ['AutoMap', 'Map'], ['TravelMap', 'Travel map'],
    ['QuickDial', 'Quick dial'], ['TravelView', 'Overworld (the travel view)'],
    ['EventBoard', t('input.action.eventBoard', 'Show or hide world event board')],
  ]),
  g('Quickslots and hotbar', [
    ['QuickUse1', 'Use quickslot 1 / hotbar slot 1'], ['QuickUse2', 'Use quickslot 2 / hotbar slot 2'],
    ['QuickSpell', 'Ready quickslot spell (hold to cycle the book) / hotbar slot 3'],
    ['QuickOffHand', 'Off hand: light, douse or swap / hotbar slot 4'], ['QuickSwap', 'Swap weapon'],
    ['Hotbar5', 'Hotbar slot 5'], ['Hotbar6', 'Hotbar slot 6'], ['Hotbar7', 'Hotbar slot 7'], ['Hotbar8', 'Hotbar slot 8'],
    ['Hotbar9', 'Hotbar slot 9'], ['Hotbar10', 'Hotbar slot 10'],
    ['HotbarPreset', 'Next hotbar set'],
  ]),
  g('Mouse', [
    ['ActivateCursor', 'Free the mouse (offline) / open chat (online)'], ['FreeMouse', 'Free the mouse (press again to look)'],
  ]),
  g('Online', [
    ['SocialInteract', 'Interact with player'],
  ]),
  g('Professions', [
    ['ActChoice', 'Next action at a profession node'],
    ['Professions', t('input.action.professions', 'Open your Professions page, or the Crafting page at a station (online)')],
  ]),
  g('Game', [
    ['QuickSave', 'Quick save'], ['QuickLoad', 'Quick load'], ['PrintScreen', 'Screenshot'], ['DebugOverlay', 'Diagnostics readout'],
  ]),
  g('Handheld Torches', [
    ['TorchToggleLight', 'Light or douse'], ['TorchDrop', 'Drop the light'], ['TorchThrow', 'Throw a torch (hold to charge)'],
  ], 'handheld-torches'),
  g('Eye of the Beholder', [
    ['ShoulderSwitch', 'Switch shoulder'], ['AutoPerspective', 'Auto perspective on/off'],
  ], 'eye-of-the-beholder'),
  g('Travel Options', [
    ['FollowPaths', 'Follow the road'],
  ], 'travel-options'),
  g('Horse Cart and Cargo', [
    ['HorseMount', 'Mount or dismount'], ['HorseSummon', 'Summon horse and wagon'],
  ], 'horse-cart-and-cargo'),
  g('Come Sail Away', [
    ['BoatSailUp', 'More sail'], ['BoatSailDown', 'Less sail'],
    ['BoatDisembark', 'Leave the helm'], ['BoatToggleLight', 'Light or douse the boat\u2019s lanterns'],
    ['BoatToggleSail', 'Raise or stow the sails'], ['BoatTrimRight', 'Trim the sails right'], ['BoatTrimLeft', 'Trim the sails left'],
    ['BoatTrimModifier', 'Trim the square sails (hold)'],
    ['BoatTimeScaleUp', 'Speed time up at the helm'], ['BoatTimeScaleDown', 'Slow time down at the helm'],
    ['BoatTimeScaleReset', 'Put time back to normal at the helm'],
    ['Spyglass', 'Raise or lower the spyglass (aboard)'],
    ['ShipHold', 'Cargo'],
  ], 'come-sail-away'),
  g('Project Legacy', [
    ['LegacyFamily', 'Family tree'],
  ], 'project-legacy'),
]);
const _groupOf = new Map(ACTION_GROUPS.flatMap((grp) => grp.rows.map((r) => [r.action, grp])));
export function actionLabel(action) {
  const grp = _groupOf.get(action);
  const row = grp?.rows.find((r) => r.action === action);
  if (!row) return String(action ?? '').replace(/([a-z])([A-Z])/g, '$1 $2');
  return grp.mod ? `${row.label} (${grp.title})` : row.label;
}

export const DEFAULT_SECONDARY_BINDINGS = Object.freeze([
  ['JoystickButton1', 'Interact'],
  ['JoystickButton4', 'Crouch'],
  ['JoystickButton5', 'Jump'],
  ['JoystickButton6', 'Inventory'],
  ['JoystickButton7', 'Escape'],
  ['JoystickButton8', 'Run'],
  ['JoystickButton9', 'ReadyWeapon'],
  ['JoystickAxis9Button0', 'CastSpell'],
  ['JoystickAxis10Button0', 'SwingWeapon'],
  ['JoystickAxis7Button0', 'QuickUse1'],
  ['JoystickAxis7Button1', 'QuickUse2'],
  ['JoystickAxis6Button1', 'QuickSpell'],
  ['JoystickAxis6Button0', 'QuickOffHand'],
]);

export function comboCode(mod, key) {
  if (mod == null || key == null) return null;
  // A combo never nests inside a combo, as in DFU.
  if (isCombo(mod) || isCombo(key)) return null;
  return `${mod}+${key}`;
}

export function isCombo(code) {
  return typeof code === 'string' && code.includes('+');
}

export function getCombo(code) {
  if (!isCombo(code)) return null;
  const i = code.indexOf('+');
  return [code.slice(0, i), code.slice(i + 1)];
}

export function comboString(code) {
  const c = getCombo(code);
  return c ? `${c[0]} + ${c[1]}` : String(code ?? 'None');
}

export function parseComboString(s) {
  if (typeof s !== 'string') return null;
  const parts = s.split('+');
  if (parts.length < 2) return null;
  return comboCode(parts[0].trimEnd(), parts[1].trimStart());
}

export function comboModifiers(store) {
  const rev = store.rev ?? 0;
  if (store._comboRev === rev && store._comboMods) return store._comboMods;
  const out = new Set();
  for (const dict of [store.primary, store.secondary]) {
    for (const code of dict.keys()) {
      const c = getCombo(code);
      if (c) out.add(c[0]);
    }
  }
  store._comboRev = rev;
  store._comboMods = out;
  return out;
}

// A latch, reseeded all false on every binding change; pollModifier in input.js sets it while the key is held.
export function modifierHeldFirstDict(store) {
  const rev = store.rev ?? 0;
  if (store._heldFirstRev === rev && store._heldFirst) return store._heldFirst;
  const dict = new Map();
  for (const m of comboModifiers(store)) dict.set(m, false);
  store._heldFirstRev = rev;
  store._heldFirst = dict;
  return dict;
}

export function pairedCodes(store) {
  const rev = store.rev ?? 0;
  if (store._pairRev === rev && store._paired) return store._paired;
  const map = new Map();
  for (const action of ACTIONS) {
    const primKey = getBinding(store, action, true);
    const secKey = getBinding(store, action, false);
    if (primKey != null && secKey != null) {
      map.set(primKey, secKey);
      map.set(secKey, primKey);
    } else {
      const existingKey = primKey ?? secKey;
      let detached = null;
      if (existingKey != null && map.has(existingKey)) {
        detached = map.get(existingKey);
        map.set(existingKey, null);
      }
      if (detached != null) map.delete(detached);
    }
  }
  store._pairRev = rev;
  store._paired = map;
  return map;
}

export function isPairedCode(store, code) {
  return code != null && pairedCodes(store).has(code);
}

const touched = (store) => { store.rev = (store.rev ?? 0) + 1; };

export function createBindings() {
  return {
    primary: new Map(),
    secondary: new Map(),
    rev: 0,
    removedPrimary: new Set(),
    removedSecondary: new Set(),
    unknown: new Map(),
    secondaryUnknown: new Map(),
    sharedPrimary: new Map(),
    sharedSecondary: new Map(),
    sharedUnknown: new Map(),
    secondarySharedUnknown: new Map(),
    axisActions: new Map(),
    axisInversions: new Map(),
    joystickUI: new Map(),
  };
}

const NO_SHARERS = Object.freeze([]);

export function* dictEntries(store, primary = true) {
  const dict = primary ? store.primary : store.secondary;
  const shared = primary ? store.sharedPrimary : store.sharedSecondary;
  for (const [code, action] of dict) {
    yield [code, action];
    for (const a of shared?.get(code) ?? NO_SHARERS) yield [code, a];
  }
}
export function actionsAt(store, code, primary = true) {
  const dict = primary ? store?.primary : store?.secondary;
  if (!dict?.has(code)) return [];
  return [dict.get(code), ...((primary ? store.sharedPrimary : store.sharedSecondary)?.get(code) ?? [])];
}
export function actionsForCode(store, code) {
  const out = [];
  for (const primary of [true, false]) for (const a of actionsAt(store, code, primary)) if (!out.includes(a)) out.push(a);
  return out;
}
export const codeMeans = (store, code, action) => code != null && actionsForCode(store, code).includes(action);

export function getAxisBinding(store, action) {
  for (const [axis, a] of store.axisActions) if (a === action) return axis;
  return '';
}
export function getJoystickUIBinding(store, action) {
  for (const [code, a] of store.joystickUI) if (a === action) return code;
  return null;
}
export function clearAxisBinding(store, action) {
  touched(store);
  for (const [axis, a] of [...store.axisActions]) if (a === action) store.axisActions.delete(axis);
}
export function clearJoystickUIBinding(store, action) {
  touched(store);
  for (const [code, a] of [...store.joystickUI]) if (a === action) store.joystickUI.delete(code);
}
export function setAxisBinding(store, axis, action) {
  clearAxisBinding(store, action);
  store.axisActions.delete(axis);
  store.axisActions.set(axis, action);
}
export function setJoystickUIBinding(store, code, action) {
  clearJoystickUIBinding(store, action);
  store.joystickUI.delete(code);
  store.joystickUI.set(code, action);
}
export const getAxisInversion = (store, action) => store.axisInversions.get(action) === true;
export function setAxisInversion(store, action, invert) { touched(store); store.axisInversions.set(action, !!invert); }
export function isUsedInAxisBinding(store, code) {
  const axis = axisOfKey(parseAxisKeyName(code) ?? -1);
  return !!axis && [...store.axisActions.keys()].includes(axis);
}
function testSetAxisBinding(store, axis, action) { if (!getAxisBinding(store, action)) setAxisBinding(store, axis, action); }
function testSetJoystickUIBinding(store, code, action) { if (getJoystickUIBinding(store, action) == null) setJoystickUIBinding(store, code, action); }

export function setBinding(store, code, action, primary = true) {
  touched(store);
  const dict = primary ? store.primary : store.secondary;
  const alt = primary ? store.secondary : store.primary;
  alt.delete(code);
  (primary ? store.sharedSecondary : store.sharedPrimary)?.delete(code);
  clearBinding(store, action, primary);
  if (code != null) {
    if (primary) store.removedPrimary.delete(action);
    else store.removedSecondary.delete(action);
    dict.delete(code);
    (primary ? store.sharedPrimary : store.sharedSecondary)?.delete(code);
    dict.set(code, action);
  }
}

export const MMO_BINDINGS = Object.freeze([
  ['KeyI', 'Inventory'], ['F7', 'Status'],
  ['KeyP', 'CastSpell'], ['Backspace', 'QuickLootAll'],
  ['KeyC', 'CharacterSheet'], ['ControlLeft', 'Crouch'],
]);
export function applyMmoBindings(store) {
  resetDefaults(store);
  for (const [code, action] of MMO_BINDINGS) setBinding(store, code, action, true);
}

export function shareBinding(store, code, action, primary = true) {
  touched(store);
  if (code == null) { clearBinding(store, action, primary); return; }
  for (const [c, a] of [...dictEntries(store, primary)]) if (a === action && c !== code) dropBinding(store, c, action, primary);
  if (primary) store.removedPrimary.delete(action);
  else store.removedSecondary.delete(action);
  seatOnKey(store, code, action, primary);
}
function seatOnKey(store, code, action, primary) {
  const dict = primary ? store.primary : store.secondary;
  const shared = primary ? store.sharedPrimary : store.sharedSecondary;
  if (!dict.has(code)) { dict.set(code, action); return; }
  const list = shared.get(code) ?? [];
  if (dict.get(code) !== action && !list.includes(action)) shared.set(code, [...list, action]);
}

export function dropBinding(store, code, action, primary = true) {
  touched(store);
  const dict = primary ? store.primary : store.secondary;
  const shared = primary ? store.sharedPrimary : store.sharedSecondary;
  const list = shared?.get(code) ?? [];
  if (dict.get(code) === action) {
    if (list.length) { dict.set(code, list[0]); setShared(shared, code, list.slice(1)); }
    else dict.delete(code);
  } else if (list.includes(action)) setShared(shared, code, list.filter((a) => a !== action));
}
const setShared = (shared, code, list) => { if (list.length) shared.set(code, list); else shared.delete(code); };

export function clearBinding(store, action, primary = true) {
  touched(store);
  for (const [code, a] of [...dictEntries(store, primary)]) if (a === action) dropBinding(store, code, action, primary);
}

export function clearBindingByCode(store, code, primary = true) {
  touched(store);
  (primary ? store.primary : store.secondary).delete(code);
  (primary ? store.sharedPrimary : store.sharedSecondary)?.delete(code);
}

export function addRemovedPrimaryAction(store, action) {
  store.removedPrimary.add(action);
}

export function addRemovedSecondaryAction(store, action) {
  store.removedSecondary.add(action);
}

export function getBinding(store, action, primary = true) {
  const dict = primary ? store.primary : store.secondary;
  const shared = primary ? store.sharedPrimary : store.sharedSecondary;
  for (const code of dict.keys()) {
    if (dict.get(code) === action) return code;
    const sharers = shared?.get(code);
    if (sharers) for (let i = 0; i < sharers.length; i++) if (sharers[i] === action) return code;
  }
  return null;
}

export function getBindings(store, action) {
  const out = [];
  for (const [code, a] of dictEntries(store, true)) if (a === action) out.push(code);
  return out;
}

export function actionForCode(store, code) {
  return store.primary.get(code) ?? store.secondary.get(code) ?? null;
}

export function codeForAction(store, action) {
  for (const primary of [true, false]) {
    if (!(primary ? store?.primary : store?.secondary)) continue;
    const code = getBinding(store, action, primary);
    if (code != null) return code;
  }
  return null;
}

function testSetBinding(store, code, action, primary = true) {
  const dict = primary ? store.primary : store.secondary;
  const alt = primary ? store.secondary : store.primary;
  if (dict.has(code) || alt.has(code)) return;
  for (const [, a] of dictEntries(store, primary)) if (a === action) return;
  if (primary && store.removedPrimary.has(action)) return;
  if (!primary && store.removedSecondary.has(action)) return;
  // A code serving as a combo's modifier is never autofilled, so a default cannot take plain Shift from Shift+K.
  if (comboModifiers(store).has(code)) return;
  setBinding(store, code, action, primary);
}

export function resetDefaults(store, autofill = false) {
  touched(store);
  if (!autofill) {
    store.primary.clear();
    store.sharedPrimary?.clear();
    store.sharedUnknown?.clear();
    store.removedPrimary.clear();
    store.removedSecondary.clear();
  }
  const set = autofill
    ? (code, action) => testSetBinding(store, code, action, true)
    : (code, action) => setBinding(store, code, action, true);
  for (const [code, action] of DEFAULT_BINDINGS) set(code, action);
  for (const [code, action, partner] of DEFAULT_SHARES) {
    if (autofill && (getBinding(store, action, true) != null || getBinding(store, action, false) != null || store.removedPrimary.has(action))) continue;
    const owner = store.primary.get(code);
    if (owner === partner) shareBinding(store, code, action, true);
    else if (autofill && owner == null) testSetBinding(store, code, action, true);
  }
  for (const [code, action] of DEFAULT_SECONDARY_BINDINGS) testSetBinding(store, code, action, false);
  const setAxis = autofill ? (a, x) => testSetAxisBinding(store, a, x) : (a, x) => setAxisBinding(store, a, x);
  const setUI = autofill ? (c, x) => testSetJoystickUIBinding(store, c, x) : (c, x) => setJoystickUIBinding(store, c, x);
  for (const [axis, action] of DEFAULT_AXIS_BINDINGS) setAxis(axis, action);
  for (const [code, action] of DEFAULT_JOYSTICK_UI) setUI(code, action);
  for (const action of AXIS_ACTIONS) if (!autofill || !store.axisInversions.has(action)) setAxisInversion(store, action, false);
}

export function adoptPartyPingKey(store) {
  if (getBinding(store, 'PartyPing', true) != null || store.removedPrimary.has('PartyPing')) return false;
  if (store.primary.get('Mouse2') !== 'AutoRun') return false;
  clearBinding(store, 'AutoRun', true);
  setBinding(store, 'Mouse2', 'PartyPing', true);
  if (!store.removedPrimary.has('AutoRun') && getBinding(store, 'AutoRun', true) == null) testSetBinding(store, 'F3', 'AutoRun', true);
  return true;
}

export function serializeKeyBinds(store) {
  const actionKeyBinds = {};
  const secondaryActionKeyBinds = {};
  for (const [code, action] of store.primary) actionKeyBinds[code] = action;
  for (const [code, action] of store.secondary) secondaryActionKeyBinds[code] = action;
  for (const [code, name] of store.unknown) {
    if (!(code in actionKeyBinds)) actionKeyBinds[code] = name;
  }
  for (const [code, name] of store.secondaryUnknown) {
    if (!(code in secondaryActionKeyBinds)) secondaryActionKeyBinds[code] = name;
  }
  const axisActionKeyBinds = {};
  for (const [axis, action] of store.axisActions) axisActionKeyBinds[axis] = action;
  const axisActionInversions = {};
  for (const [action, inv] of store.axisInversions) axisActionInversions[action] = inv ? 'True' : 'False';
  const joystickUIKeyBinds = {};
  for (const [code, action] of store.joystickUI) joystickUIKeyBinds[code] = action;
  const out = {
    version: KEYBINDS_VERSION,
    actionKeyBinds,
    secondaryActionKeyBinds,
    removedPrimaryActions: [...store.removedPrimary],
    removedSecondaryActions: [...store.removedSecondary],
    axisActionKeyBinds,
    axisActionInversions,
    joystickUIKeyBinds,
  };
  const shared = sharesOut(store.sharedPrimary, store.sharedUnknown, actionKeyBinds);
  if (shared) out.sharedActionKeyBinds = shared;
  const sharedSecondary = sharesOut(store.sharedSecondary, store.secondarySharedUnknown, secondaryActionKeyBinds);
  if (sharedSecondary) out.sharedSecondaryActionKeyBinds = sharedSecondary;
  return out;
}
function sharesOut(shared, carried, owners) {
  const lists = new Map([...(shared ?? [])].map(([c, l]) => [c, [...l]]));
  for (const [code, { owner, names }] of carried ?? []) {
    if (!Object.hasOwn(owners, code) || owners[code] !== owner) continue;
    const list = lists.get(code) ?? [];
    for (const n of names) if (!list.includes(n)) list.push(n);
    if (list.length) lists.set(code, list);
  }
  return lists.size ? Object.fromEntries(lists) : null;
}

function loadActionKeybinds(store, saved, primary) {
  if (!saved) return;
  touched(store);
  const dict = primary ? store.primary : store.secondary;
  const unknown = primary ? store.unknown : store.secondaryUnknown;
  for (const [code, name] of Object.entries(saved)) {
    if (RETIRED_SET.has(name)) continue;
    const action = parseActionName(name);
    if (!dict.has(code) && action !== 'Unknown') dict.set(code, action);
    else unknown.set(code, name);
  }
}

function loadSharedKeybinds(store, saved, primary) {
  if (!saved || typeof saved !== 'object') return;
  touched(store);
  const dict = primary ? store.primary : store.secondary;
  const unknown = primary ? store.unknown : store.secondaryUnknown;
  const carried = primary ? store.sharedUnknown : store.secondarySharedUnknown;
  for (const [code, names] of Object.entries(saved)) {
    const list = (Array.isArray(names) ? names : []).filter((n) => typeof n === 'string' && !RETIRED_SET.has(n));
    if (!dict.has(code) && unknown.has(code)) { if (list.length) carried.set(code, { owner: unknown.get(code), names: list }); continue; }
    const kept = [];
    for (const name of list) {
      const action = parseActionName(name);
      if (action === 'Unknown') kept.push(name);
      else seatOnKey(store, code, action, primary);
    }
    if (kept.length && dict.has(code)) carried.set(code, { owner: dict.get(code), names: kept });
  }
}

export function loadKeyBinds(store, data) {
  if (!data) return;
  loadActionKeybinds(store, data.actionKeyBinds, true);
  loadActionKeybinds(store, data.secondaryActionKeyBinds, false);
  loadSharedKeybinds(store, data.sharedActionKeyBinds, true);
  loadSharedKeybinds(store, data.sharedSecondaryActionKeyBinds, false);
  if (Array.isArray(data.removedPrimaryActions)) {
    for (const name of data.removedPrimaryActions) {
      const action = parseActionName(name);
      if (action === 'Unknown') continue;
      let bound = false;
      for (const [, a] of dictEntries(store, true)) if (a === action) bound = true;
      for (const [, a] of dictEntries(store, false)) if (a === action) bound = true;
      if (!bound) store.removedPrimary.add(action);
    }
  }
  if (Array.isArray(data.removedSecondaryActions)) {
    for (const name of data.removedSecondaryActions) {
      const action = parseActionName(name);
      if (action === 'Unknown') continue;
      let bound = false;
      for (const [, a] of dictEntries(store, false)) if (a === action) bound = true;
      if (!bound) store.removedSecondary.add(action);
    }
  }
  if (data.axisActionKeyBinds && typeof data.axisActionKeyBinds === 'object') {
    touched(store);
    for (const [axis, action] of Object.entries(data.axisActionKeyBinds)) {
      if (AXIS_ACTIONS.includes(action) && !store.axisActions.has(axis)) store.axisActions.set(axis, action);
    }
  }
  if (data.joystickUIKeyBinds && typeof data.joystickUIKeyBinds === 'object') {
    touched(store);
    for (const [code, action] of Object.entries(data.joystickUIKeyBinds)) {
      if (JOYSTICK_UI_ACTIONS.includes(action) && !store.joystickUI.has(code)) store.joystickUI.set(code, action);
    }
  }
  if (data.axisActionInversions && typeof data.axisActionInversions === 'object') {
    for (const [action, v] of Object.entries(data.axisActionInversions)) {
      if (AXIS_ACTIONS.includes(action)) setAxisInversion(store, action, v === 'True');
    }
  }
}

const STORAGE_KEY = 'dagger.keybinds';

function storage() {
  return appStorage();
}

export const UNLOSEABLE_ACTIONS = Object.freeze(['SwingWeapon', 'ActivateCenterObject', 'MoveForwards', 'MoveBackwards', 'MoveLeft', 'MoveRight']);

export function codesForAction(store, action) {
  const out = [];
  for (const primary of [true, false]) {
    for (const [code, a] of dictEntries(store, primary)) if (a === action) out.push(code);
  }
  return out;
}

export const isPadCode = (code) => typeof code === 'string' && code.startsWith('Joystick');
export const actionIsReachable = (store, action) => codesForAction(store, action).some((c) => !isPadCode(c));

export function repairUnloseableBindings(store) {
  const fixed = [];
  for (const action of UNLOSEABLE_ACTIONS) {
    if (actionIsReachable(store, action)) continue;
    const def = DEFAULT_BINDINGS.find(([, a]) => a === action);
    if (!def) continue;
    if (actionsForCode(store, def[0]).length) continue;
    setBinding(store, def[0], action, true);
    fixed.push(action);
  }
  return fixed;
}

export const KEYBINDS_VERSION = 4;

const LET_GO = Object.freeze([
  ['KeyE', 'AbortSpell', 2], ['Backquote', 'ToggleConsole', 2], ['ControlLeft', 'Slide', 2],
  ['AltLeft', 'Sneak', 3],
]);

export function migrateKeyBinds(store, fromVersion) {
  const report = { moved: [], kept: [], lost: [] };
  if (fromVersion >= KEYBINDS_VERSION) return report;
  const unkeyed = [];
  for (const [code, was, by] of LET_GO) {
    if (fromVersion < by && store.primary.get(code) === was) { store.primary.delete(code); touched(store); report.moved.push(`${was} off ${code}`); }
    if (by > 2 && report.moved.includes(`${was} off ${code}`)) unkeyed.push([code, was]);
  }
  for (const hidden of HIDDEN_ACTIONS) {
    for (const primary of [true, false]) {
      const had = getBinding(store, hidden, primary);
      if (had != null) { clearBinding(store, hidden, primary); report.moved.push(`${hidden} off ${had}`); }
    }
  }
  resetDefaults(store, true);
  const spoken = (code) => actionForCode(store, code) != null || comboModifiers(store).has(code);
  for (const [vendor, rows] of Object.entries(MOD_ACTIONS)) {
    // A v2 file already carried the mods' old keys.
    if (fromVersion >= 2) break;
    for (const row of rows) {
      if (row.legacy == null) continue;
      let saved;
      try { saved = storedModSetting(vendor, row.legacy); } catch { saved = undefined; }
      if (saved === undefined || row.shipped.includes(saved)) continue;
      let name = saved;
      if (row.choice) {
        const i = saved | 0;
        name = i < row.options.length ? row.options[i] : (String(storedModSetting(vendor, row.choice) ?? '').trim() || null);
        if (name == null) continue;
      }
      if (name === KEYCODE_NONE || name === 'None') { clearBinding(store, row.action, true); store.removedPrimary.add(row.action); report.moved.push(`${row.action} unbound`); continue; }
      const code = domCodeForKeyCode(String(name));
      if (!code || getBinding(store, row.action, true) === code) continue;
      if (spoken(code)) { report.kept.push({ action: row.action, code, holder: actionForCode(store, code) }); continue; }
      setBinding(store, code, row.action, true);
      report.moved.push(`${row.action} on ${code}`);
    }
  }
  for (const [code, action] of DEFAULT_BINDINGS) {
    if (fromVersion >= 2 && action !== 'ModeWheel') continue;
    if (getBinding(store, action, true) != null || store.removedPrimary.has(action)) continue;
    report.lost.push({ action, code, holder: actionForCode(store, code) });
  }
  for (const [code, action] of unkeyed) {
    if (getBinding(store, action, true) == null) report.lost.push({ action, code, holder: actionForCode(store, code) });
  }
  return report;
}

export function loadOrCreateBindings() {
  const store = createBindings();
  const ls = storage();
  const raw = ls?.getItem(STORAGE_KEY);
  if (raw) {
    try {
      const data = JSON.parse(raw);
      loadKeyBinds(store, data);
      const from = Number(data?.version) || 1;
      const report = migrateKeyBinds(store, from);
      resetDefaults(store, true);
      if (adoptPartyPingKey(store)) saveKeyBinds(store);
      if (from < KEYBINDS_VERSION) {
        const said = [...report.moved, ...report.kept.map((k) => `${k.action} kept its key (${k.code} is ${k.holder}'s)`),
          ...report.lost.map((l) => `${l.action} has no key (${l.code} is ${l.holder}'s)`)];
        if (said.length) console.info(`[keybinds] brought forward to v${KEYBINDS_VERSION}: ${said.join(', ')}`);
        if (report.kept.length || report.lost.length) store.carried = report;
        saveKeyBinds(store);
      }
      if (repairUnloseableBindings(store).length) saveKeyBinds(store);
      return store;
    } catch { }
  }
  resetDefaults(store);
  saveKeyBinds(store);
  return store;
}

export function saveKeyBinds(store) {
  try { storage()?.setItem(STORAGE_KEY, JSON.stringify(serializeKeyBinds(store))); }
  catch (err) { console.warn('[inputActions] keybind write failed:', err?.name ?? err); }
  _raiseSavedKeyBinds();
}

const _savedKeyBindListeners = new Set();
export function onSavedKeyBinds(fn) {
  _savedKeyBindListeners.add(fn);
  return () => _savedKeyBindListeners.delete(fn);
}
function _raiseSavedKeyBinds() {
  for (const fn of [..._savedKeyBindListeners]) {
    try { fn(); } catch (e) { console.warn('[inputActions] OnSavedKeyBinds listener failed:', e?.message ?? e); }
  }
}

export function createActionState() {
  return { current: new Set(), previous: new Set() };
}
export const addAction = (state, action) => { state.current.add(action); };
export const hasAction = (state, action) => state.current.has(action);
export const actionStarted = (state, action) =>
  !state.previous.has(action) && state.current.has(action);
export const actionComplete = (state, action) =>
  state.previous.has(action) && !state.current.has(action);
export function endFrame(state) {
  state.previous = state.current;
  state.current = new Set();
}
