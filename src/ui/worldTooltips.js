import { modSetting } from '../mods/modSettings.js';
import { foeTitle } from '../characters/foeTitle.js';
import { itemLongName } from '../items/itemInfo.js';
import { buildingClosedText, buildingLockValue } from '../world/buildingLocks.js';
import { BUILDING_TYPES } from '../world/buildingNames.js';
import { TRIGGER_FLAGS } from '../world/rdbLayout.js';
import { isActionDoorObject } from '../world/actionSystem.js';
import { DUNGEON_TIER_TEXT } from '../world/dungeonTier.js';

export const worldTooltipsOn = () => modSetting('world-tooltips', 'Enabled');
export const hideInteractTooltip = () => modSetting('world-tooltips', 'HideDefaultInteractTooltip');

export const INTERACT_TEXT = '<Interact>';

// Indexed by archive 175 record, not daedraSummoning.js order; this list spells Vaermina, that file Vaernima.
export const DAEDRA_BY_RECORD = Object.freeze([
  'Azura', 'Boethiah', 'Clavicus Vile', 'Hircine',
  'Hermaeus Mora', 'Malacath', 'Mehrunes Dagon', 'Mephala',
  'Meridia', 'Molag Bal', 'Namira', 'Nocturnal',
  'Peryite', 'Sanguine', 'Sheogorath', 'Vaermina',
]);
export const DAEDRA_ARCHIVE = 175;

export function npcHoverName(displayName, { archive = -1, record = -1 } = {}) {
  if (archive === DAEDRA_ARCHIVE) {
    const d = DAEDRA_BY_RECORD[record];
    if (d) return d;
  }
  return displayName || null;
}

export const ACTION_TRIGGERS_NAMED = Object.freeze([
  TRIGGER_FLAGS.Direct, TRIGGER_FLAGS.Direct6, TRIGGER_FLAGS.MultiTrigger,
]);

export const ACTION_MODEL_NAMES = Object.freeze({
  74037: 'Wheel',
  61027: 'Lever',
  61028: 'Lever',
  74143: 'The Mantella',
});

// The Mantella is named but absent here, so a MultiTrigger Mantella is silenced outright.
const MT_OK_BY_NAME = new Set([74037, 61027, 61028]);

export const MULTI_TRIGGER_NAMED_OK = Object.freeze([62323, 72019, 74215, 74225]);
const MT_OK = new Set(MULTI_TRIGGER_NAMED_OK);

export function actionName(triggerFlag, modelIdNum, { hideInteract = false } = {}) {
  if (!ACTION_TRIGGERS_NAMED.includes(triggerFlag)) return null;
  const named = ACTION_MODEL_NAMES[modelIdNum] ?? null;
  const multiOk = MT_OK_BY_NAME.has(modelIdNum) || MT_OK.has(modelIdNum);
  if (triggerFlag === TRIGGER_FLAGS.MultiTrigger && !multiOk) return null;
  if (named) return named;
  return hideInteract ? null : INTERACT_TEXT;
}

const CONTAINER_NAME_GROUPS = Object.freeze([
  ['Wardrobe', [41003, 41004, 41800, 41801]],
  ['Cabinets', [41007, 41008, 41033, 41038, 41805, 41810, 41802]],
  ['Shelf', [41027]],
  ['Dresser', [41034, 41050, 41803, 41806]],
  ['Cupboard', [41032, 41035, 41037, 41051, 41807, 41804, 41808, 41809, 41814]],
  ['Crate', [41815, 41816, 41817, 41818, 41819, 41820, 41821, 41822, 41823,
    41824, 41825, 41826, 41827, 41828, 41829, 41830, 41831, 41832, 41833, 41834]],
  ['Chest', [41811, 41812, 41813]],
]);
export const HOUSE_CONTAINER_NAMES = Object.freeze(Object.fromEntries(
  CONTAINER_NAME_GROUPS.flatMap(([name, ids]) => ids.map((id) => [id, name])),
));

export function houseContainerName(modelIdNum) {
  // An unlisted model says <Interact> even when the hide setting is on.
  return HOUSE_CONTAINER_NAMES[modelIdNum] ?? INTERACT_TEXT;
}

export const PRIVATE_PROPERTY_SUB = 'Private property';
export const SEARCHED_SUB = 'Searched';
export const PRIVATE_TONE = 'private';
export function houseContainerHover(title, { owned = false, searched = false } = {}) {
  if (!title) return null;
  if (owned) return { title };
  return { title, subs: searched ? [PRIVATE_PROPERTY_SUB, SEARCHED_SUB] : [PRIVATE_PROPERTY_SUB], tone: PRIVATE_TONE };
}

export const SHOP_SHELF_TEXT = 'Shop Shelf';
export const LOOT_PILE_TEXT = 'Loot Pile';
export const LADDER_TEXT = 'Ladder';
export const BOOKSHELF_TEXT = 'Bookshelf';
export const BULLETIN_BOARD_TEXT = 'Bulletin Board';

export function lootPileName(items) {
  const list = (items ?? []).filter(Boolean);
  if (list.length !== 1) return LOOT_PILE_TEXT;
  const it = list[0];
  const n = itemLongName(it) || LOOT_PILE_TEXT;
  const stack = it.stackCount ?? 1;
  return stack > 1 ? `${n} (${stack})` : n;
}

export const corpseName = (entityName) => `${entityName ?? ''} (dead)`;

export const mobilePersonName = (nameNPC) => (nameNPC || null);

export function mobileEntityName(entityName, { hostile = false } = {}) {
  if (hostile) return null;
  return entityName || null;
}

export const liveEntityName = (rec, enemyName = null) => foeTitle(rec?.entity, rec?.entity?.name ?? enemyName ?? null);

export const TOTEM_ARCHIVE = 211;
export const TOTEM_RECORD = 54;
export const TOTEM_TEXT = 'The Totem of Tiber Septim';

export const questStandItem = (resource) => resource?.daggerfallUnityItem ?? null;

export function questResourceName(item, { archive = -1, record = -1, getQuest = null } = {}) {
  if (archive === TOTEM_ARCHIVE && record === TOTEM_RECORD) return TOTEM_TEXT;
  if (!item) return null;
  // Plant ingredients are not told apart by region here.
  return itemLongName(item, { differentiatePlantIngredients: false, getQuest }) || null;
}

export function actionDoorName(locked, lockValue) {
  return locked ? { title: 'Door', subs: [`Lock Level: ${lockValue}`] } : { title: 'Door' };
}

export function actionObjectName(o, { hideInteract = false } = {}) {
  if (!o) return null;
  const t = actionName(o.triggerFlag, o.modelIdNum, { hideInteract });
  if (t) return { title: t };
  if (isActionDoorObject(o)) return actionDoorName((o.currentLockValue ?? 0) > 0, o.currentLockValue ?? 0);
  return null;
}

export function staticDoorName(kind, {
  displayName = '', locationName = '', regionName = '',
  buildingType = BUILDING_TYPES.None, unlocked = true, quality = 0,
  inTown = false, tier = null, size = null,
} = {}) {
  if (kind === 'dungeonEntrance' && Object.hasOwn(DUNGEON_TIER_TEXT, tier ?? '')) {
    const name = String(locationName ?? '').replace(/^Elite /, '');
    const subs = [];
    if (name) subs.push(`To ${tier === 'super' ? name.replace(/^The /, 'the ') : name}`);
    if (size) subs.push(String(size));
    return { title: DUNGEON_TIER_TEXT[tier], subs };
  }
  if (kind === 'buildingExit' || kind === 'dungeonEntrance') {
    return locationName ? { title: `To\n${locationName}` } : null;
  }
  if (kind === 'dungeonExit') {
    const to = inTown ? locationName : (regionName ? `${regionName} Region` : '');
    return to ? { title: `To\n${to}` } : null;
  }
  if (kind !== 'building') return null;
  const to = buildingType === BUILDING_TYPES.Town23
    ? (locationName ? `${locationName} City Walls` : '')
    : displayName;
  if (!to) return null;
  const subs = [];
  if (!unlocked) subs.push(`Lock Level: ${buildingLockValue(quality)}`);
  if (!unlocked && buildingType <= BUILDING_TYPES.Palace
    && buildingType !== BUILDING_TYPES.HouseForSale) {
    subs.push(buildingClosedText(buildingType,
      { subject: buildingType === BUILDING_TYPES.Palace ? 'Palace' : null }));
  }
  return { title: `To\n${to}`, subs };
}

export function indoorDecorHover(piece, { itemTitle = null, boardTitle = null, catalogueName = null, containerName = null, stationName = null } = {}) {
  if (!piece) return null;
  if (piece.item) return itemTitle ? { title: itemTitle } : null;
  if (boardTitle) return { title: boardTitle };
  if (!piece.storage && !piece.station) return null;
  const t = catalogueName ?? (piece.storage && piece.model != null ? containerName : null);
  const craft = piece.station ? stationName : null;
  return t ? { title: craft ? `${t} (${craft})` : t } : craft ? { title: craft } : null;
}
