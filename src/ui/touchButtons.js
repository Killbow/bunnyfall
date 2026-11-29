import { CLICK_ATTACK_DIRECTIONS } from '../characters/weaponStates.js';

export const TOUCH_BUTTON_ACTIONS = Object.freeze([
  { id: 'none', label: 'None', glyph: '', kind: 'none' },
  { id: 'Jump', label: 'Jump', glyph: '↑↑', kind: 'hold', w: 64 },
  { id: 'ReadyWeapon', label: 'Ready or sheathe weapon', glyph: 'Z', kind: 'hold', w: 52 },
  { id: 'Attack', label: 'Attack', glyph: '⚔', kind: 'attack', w: 64 },
  { id: 'Interact', label: 'Interact (the use key)', glyph: 'E', kind: 'hold', w: 52 },
  { id: 'CastSpell', label: 'Spellbook', glyph: 'Cast', kind: 'tap', w: 60 },
  { id: 'RecastSpell', label: 'Ready the last spell', glyph: 'Recast', kind: 'tap', w: 72 },
  { id: 'UseMagicItem', label: 'Use magic item', glyph: 'Item', kind: 'tap', w: 60 },
  { id: 'Crouch', label: 'Crouch and sneak', glyph: 'Crouch', kind: 'hold', w: 72 },
  { id: 'Run', label: 'Run', glyph: 'Run', kind: 'hold', w: 60 },
  { id: 'AutoRun', label: 'Auto run', glyph: 'Auto', kind: 'tap', w: 60 },
  { id: 'SwitchHand', label: 'Switch hand', glyph: 'Hand', kind: 'tap', w: 60 },
  { id: 'Rest', label: 'Rest', glyph: 'Rest', kind: 'tap', w: 60 },
  { id: 'Inventory', label: 'Inventory', glyph: 'Pack', kind: 'tap', w: 60 },
  { id: 'CharacterSheet', label: 'Character sheet', glyph: 'Char', kind: 'tap', w: 60 },
  { id: 'AutoMap', label: 'Map', glyph: 'Map', kind: 'tap', w: 60 },
  { id: 'TravelMap', label: 'Travel map', glyph: 'Travel', kind: 'tap', w: 68 },
  { id: 'LogBook', label: 'Journal', glyph: 'Log', kind: 'tap', w: 60 },
  { id: 'Transport', label: 'Transport', glyph: 'Ride', kind: 'tap', w: 60 },
  { id: 'WeaponTechnique', label: 'Weapon technique (hold to aim)', glyph: 'Tech', kind: 'hold', w: 60 },
  { id: 'Spyglass', label: 'Spyglass (aboard)', glyph: 'Glass', kind: 'tap', w: 64 },
  { id: 'GrapplingHook', label: 'Grappling hook', glyph: 'Hook', kind: 'hold', liftLate: true, w: 60 },
]);
const BY_ID = new Map(TOUCH_BUTTON_ACTIONS.map((a) => [a.id, a]));

export const TOUCH_BUTTON_SLOTS = Object.freeze(['touchButton1', 'touchButton2', 'touchButton3']);
export const TOUCH_BUTTON_DEFAULTS = Object.freeze({ touchButton1: 'Jump', touchButton2: 'ReadyWeapon', touchButton3: 'Interact' });

export const touchButtonAction = (id) => BY_ID.get(id) ?? null;

export function touchButtonSlots(getPref) {
  return TOUCH_BUTTON_SLOTS.map((slot) => touchButtonAction(getPref?.(slot)) ?? BY_ID.get(TOUCH_BUTTON_DEFAULTS[slot]));
}

export const touchButtonChoices = () => TOUCH_BUTTON_ACTIONS.map((x) => [x.id, x.label]);

export function nextTouchButton(id, step = 1) {
  const i = Math.max(0, TOUCH_BUTTON_ACTIONS.findIndex((a) => a.id === id));
  const n = TOUCH_BUTTON_ACTIONS.length;
  return TOUCH_BUTTON_ACTIONS[(((i + step) % n) + n) % n].id;
}

export const ATTACK_STROKE_PX = 40;
const STROKE_OF = Object.freeze({ UpRight: [1, -1], Left: [-1, 0], Right: [1, 0], DownLeft: [-1, 1], Down: [0, 1], DownRight: [1, 1] });
export function attackStroke(rolls = Math.random) {
  // The press draws from the same six strokes as DFU's click-to-attack swing.
  const way = CLICK_ATTACK_DIRECTIONS[Math.min(CLICK_ATTACK_DIRECTIONS.length - 1, Math.floor(rolls() * CLICK_ATTACK_DIRECTIONS.length))];
  const [x, y] = STROKE_OF[way];
  const n = Math.hypot(x, y);
  return { dx: Math.round((x / n) * ATTACK_STROKE_PX), dy: Math.round((y / n) * ATTACK_STROKE_PX) };
}

export const TOUCH_CORNER_GAP = 12;
export const MODE_BUTTON_W = 64;
export const SOCIAL_BUTTON_W = 48;
export function layoutTouchCorner(actions, { mode = false, social = false, start = 16, gap = TOUCH_CORNER_GAP } = {}) {
  const slots = [];
  let right = start;
  for (const a of actions) {
    if (!a || a.kind === 'none') continue;
    slots.push({ action: a, right });
    right += (a.w ?? 60) + gap;
  }
  const modeAt = mode ? right : null;
  if (mode) right += MODE_BUTTON_W + gap;
  const socialAt = social ? right : null;
  if (social) right += SOCIAL_BUTTON_W + gap;
  return { slots, mode: modeAt, social: socialAt, extent: right - gap };
}
export const TOUCH_CORNER_MAX = (() => {
  const widest = TOUCH_BUTTON_ACTIONS.reduce((a, b) => ((b.w ?? 0) > (a.w ?? 0) ? b : a));
  return layoutTouchCorner([widest, widest, widest], { mode: true, social: true }).extent;
})();
