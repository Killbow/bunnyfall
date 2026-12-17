// The arrow count beside a held bow (DFU's GUI/EnableArrowCounter). Shown in the main-hand cell of the HUD's quick
// diamond; conjured arrows are counted first, as the bow shoots them first.
import { getBool } from '../platform/settings.js';
import { getItem, isSummoned, ARROW_TEMPLATE } from '../items/inventory.js';
import { EQUIP_SLOTS } from '../characters/equip.js';

export const BOW_TEMPLATES = Object.freeze([129, 130, 563, 564]);
export const REAL_ARROWS_COLOR = Object.freeze([0.6, 0.6, 0.6, 1]);
export const CONJURED_ARROWS_COLOR = Object.freeze([0.18, 0.32, 0.48, 0.5]);

export function arrowCountLabel(entity, weaponSheathed, {
  enabled = getBool('GUI', 'EnableArrowCounter'),
  leftHand = getBool('Enhancements', 'BowLeftHandWithSwitching'),
} = {}) {
  if (!enabled || weaponSheathed) return null;
  const slot = leftHand ? EQUIP_SLOTS.LeftHand : EQUIP_SLOTS.RightHand;
  const held = entity?.equip?.slots?.[slot] ?? null;
  if (!held || held.group !== 'Weapons' || !BOW_TEMPLATES.includes(held.templateIndex)) return null;
  const arrows = getItem(entity?.items ?? [], 'Weapons', ARROW_TEMPLATE, { allowQuestItem: false, priorityToConjured: true });
  return {
    text: arrows ? String(arrows.stackCount ?? 1) : '0',
    conjured: !!arrows && isSummoned(arrows),
    color: (arrows && isSummoned(arrows)) ? CONJURED_ARROWS_COLOR : REAL_ARROWS_COLOR,
  };
}
