// @ts-check
// R8 ABILITY LOOK: which visual family an ability belongs to, and whether the pixel look is on.
// Every ability falls in one group: its weapon family (by its skill), or combination, racial or utility; a rank-100
// weapon or combination ability is also a capstone (the gold crown over its family's look). The groups pick the
// pixel effects (render/abilityPixelFx.js), the icon style (ui/abilityPixelIcon.js) and the trail colour (abilityArt.js).
// The `abilityPixelFx` pref (Settings > Combat, mods/features.js) turns it all back to the old particle look.
import { abilityById } from './registry.js';
import { SKILLS } from '../../characters/skills.js';
import { getPref } from '../../ui/uiPrefs.js';

export const ABILITY_LOOK_KEY = 'abilityPixelFx';
export const LOOK_GROUPS = Object.freeze(['short-blade', 'long-blade', 'axe', 'blunt', 'hand-to-hand', 'archery', 'combination', 'racial', 'utility']);

const bySkill = new Map([
  [SKILLS.ShortBlade, 'short-blade'], [SKILLS.LongBlade, 'long-blade'], [SKILLS.Axe, 'axe'],
  [SKILLS.BluntWeapon, 'blunt'], [SKILLS.HandToHand, 'hand-to-hand'], [SKILLS.Archery, 'archery'],
]);

/** The pixel look is on unless the player turned it off (the old ribbons and SVG icons come back). */
export function abilityPixelOn() {
  try { return getPref(ABILITY_LOOK_KEY) !== false; } catch { return true; }
}

/** @param {string} id @returns {{ group: string, capstone: boolean } | null} */
export function abilityLookGroup(id) {
  const ability = abilityById(id);
  if (!ability) return null;
  const kind = ability.category;
  const group = kind === 'weapon' ? bySkill.get(ability.skills[0]) ?? null : kind;
  if (!group || !LOOK_GROUPS.includes(group)) return null;
  return { group, capstone: ability.rank === 100 && (kind === 'weapon' || kind === 'combination') };
}

/** The particle material the swing trail takes in the pixel look, so the ribbon wears the family's colour. */
export const GROUP_MATERIAL = Object.freeze({
  'short-blade': 'shadow', 'long-blade': 'steel', axe: 'ember', blunt: 'stone', 'hand-to-hand': 'wind', archery: 'leaf',
  combination: 'moon',
});
