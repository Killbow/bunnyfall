import { EQUIP_SLOTS } from '../characters/paperdoll.js';
import { ITEM_GROUPS } from '../characters/equipRules.js';
import { FACTION_TYPES } from '../formats/factionFile.js';

export const DRESS_GROUP = Object.freeze({ Commoners: 0, Merchants: 1, Scholars: 2, Nobility: 3, Underworld: 4 });
export const DRESS_GROUP_COUNT = 5;

export const DRESS_SLOTS = Object.freeze([
  EQUIP_SLOTS.Cloak1, EQUIP_SLOTS.Cloak2, EQUIP_SLOTS.ChestClothes, EQUIP_SLOTS.LegsClothes, EQUIP_SLOTS.Feet,
]);

export const DRESS_CLASS = Object.freeze({ Common: 'common', Fine: 'fine', Religious: 'religious' });

const COMMON = [
  141,
  142,
  150, 189,
  151, 190,
  152,
  154, 191,
  162, 199,
  163, 200,
  165, 166, 169, 170, 178, 202, 203, 206, 207, 214,
  174, 211,
  180, 216,
  184,
  197,
  198,
];
const FINE = [
  143,
  144,
  155, 192,
  157,
  159,
  160,
  176,
  183,
  194,
  195,
  196,
];
const RELIGIOUS = [164, 201];

const CLASS_OF = new Map([
  ...COMMON.map((t) => [t, DRESS_CLASS.Common]),
  ...FINE.map((t) => [t, DRESS_CLASS.Fine]),
  ...RELIGIOUS.map((t) => [t, DRESS_CLASS.Religious]),
]);

export const DRESS_EFFECT = Object.freeze({
  [DRESS_CLASS.Common]: Object.freeze({ groups: Object.freeze([3, 0, 0, -3, 0]), temple: 0 }),
  [DRESS_CLASS.Fine]: Object.freeze({ groups: Object.freeze([-1, 1, 0, 3, 0]), temple: 0 }),
  [DRESS_CLASS.Religious]: Object.freeze({ groups: Object.freeze([0, 0, 1, 0, 0]), temple: 3 }),
});
export const DRESS_CAP = 10;
export const GEAR_STANDING_CAP = 10;

const CLOTHING_GROUPS = new Set([ITEM_GROUPS.MensClothing, ITEM_GROUPS.WomensClothing]);
const groupOf = (item) => (typeof item.group === 'string' ? ITEM_GROUPS[item.group] : item.group);

export function dressClassOf(item) {
  if (!item || !CLOTHING_GROUPS.has(groupOf(item))) return null;
  return CLASS_OF.get(item.templateIndex) ?? null;
}

export function wornClothing(entity) {
  const out = [];
  const slots = entity?.equip?.slots;
  if (slots) {
    for (const s of DRESS_SLOTS) if (slots[s]) out.push(slots[s]);
  } else {
    for (const it of entity?.items ?? []) if (it && DRESS_SLOTS.includes(it.equipSlot)) out.push(it);
  }
  return out;
}

const clamp = (v) => Math.max(-DRESS_CAP, Math.min(DRESS_CAP, v));

export function dressStanding(entity) {
  const groups = new Array(DRESS_GROUP_COUNT).fill(0);
  let temple = 0;
  for (const it of wornClothing(entity)) {
    const fx = DRESS_EFFECT[dressClassOf(it)];
    if (!fx) continue;
    for (let g = 0; g < DRESS_GROUP_COUNT; g++) groups[g] += fx.groups[g];
    temple += fx.temple;
  }
  const gear = entity?._mods?.standing;
  const capGear = (v) => Math.max(-GEAR_STANDING_CAP, Math.min(GEAR_STANDING_CAP, Number(v) || 0));
  return { groups: groups.map((v, g) => clamp(v) + capGear(gear?.[g])), temple: clamp(temple) };
}

export function applyDressStanding(entity) {
  if (!entity?.isPlayer) return null;
  // Called right after reactionMods is cleared and before the no-enchanted-items return, so plain clothing counts.
  const d = dressStanding(entity);
  const mods = entity.reactionMods;
  if (mods) for (let g = 0; g < DRESS_GROUP_COUNT && g < mods.length; g++) mods[g] += d.groups[g];
  entity._dressStanding = d;
  return d;
}

export function dressTempleBonus(faction, player) {
  if (!faction || faction.type !== FACTION_TYPES.Temple) return 0;
  return player?._dressStanding?.temple ?? 0;
}
