// The Where-is topics: the named-building pool, compass hints, the answer table, and the knowledge roll.

import { generateBuildingName, isNamedBuildingType, BUILDING_TYPES } from '../world/buildingNames.js';
import { worldDataDoor } from '../formats/worldDataDoor.js';
import { randomRangeInclusive, srand } from '../formats/dfRandom.js';
import { RMB_SIDE } from '../world/locationLayout.js';
import { directionHintString } from './talk.js';
import { staticNpcData, isChildNPCData } from '../characters/staticNpc.js';
import { collectInteriorPeople } from '../characters/interiorPeople.js';
import { hasInteriorModels } from '../world/interiorLayout.js';
import { buildingSummaries } from '../world/buildingSummaries.js';
import { localizedTable } from '../ui/textManager.js';
import { stampBunnyHalls } from '../guilds/bunnyGuilds.js';

export const KNOWLEDGE_MODIFIERS = Object.freeze([
  5, 7, 0, 0, 4, 1, 2, -2, 3, 7, -3, 0, 7, 2, 4, 4, 3, -2, -4, -3,
  0, 3, 5, 2, 0, -4, -3, -6, -3, 4, -7, -5, 7, 0, 1, -1, 1, 6, 4, 2,
]);

// Key 0 maps to the 1<<24 sentinel, so block 0,0 record 0 stays distinct from none.
export const BUILDING_KEY_0 = 1 << 24;
export function makeBuildingKey(layoutX, layoutY, recordIndex) {
  const key = (layoutX << 16) + (layoutY << 8) + recordIndex;
  return key === 0 ? BUILDING_KEY_0 : key;
}

// The roll is seeded by the NPC hash plus the building key, so the same NPC gives the same answer about the same
// building.
export function npcKnowsAboutItem(npcSeed, buildingKey, socialGroup = 0, questionIndex = 0) {
  srand((((npcSeed >>> 0) + (buildingKey >>> 0)) >>> 0));
  const rollToBeat = KNOWLEDGE_MODIFIERS[questionIndex * 5 + socialGroup] + 10;
  return randomRangeInclusive(1, 20) <= rollToBeat;
}

const SKIPPED_BUILDING_TYPES = new Set([
  BUILDING_TYPES.HouseForSale, BUILDING_TYPES.Town4, BUILDING_TYPES.FurnitureStore,
  BUILDING_TYPES.Palace, BUILDING_TYPES.House1, BUILDING_TYPES.House2,
  BUILDING_TYPES.House3, BUILDING_TYPES.House4, BUILDING_TYPES.House5,
  BUILDING_TYPES.House6, BUILDING_TYPES.Town23, BUILDING_TYPES.Ship,
]);
export const isBuildingTypeSkipped = (t) => SKIPPED_BUILDING_TYPES.has(t);

const CAPTION_BY_TYPE = localizedTable({
  [BUILDING_TYPES.Alchemist]: ['Alchemists', 'Alchemists'],
  [BUILDING_TYPES.Armorer]: ['Armorers', 'Armorers'],
  [BUILDING_TYPES.Bank]: ['Banks', 'Banks'],
  [BUILDING_TYPES.Bookseller]: ['Bookstores', 'Bookstores'],
  [BUILDING_TYPES.ClothingStore]: ['Clothingstores', 'Clothing stores'],
  [BUILDING_TYPES.GemStore]: ['Gemstores', 'Gem stores'],
  [BUILDING_TYPES.GeneralStore]: ['Generalstores', 'General stores'],
  [BUILDING_TYPES.Library]: ['Libraries', 'Libraries'],
  [BUILDING_TYPES.GuildHall]: ['Guilds', 'Guilds'],
  [BUILDING_TYPES.PawnShop]: ['Pawnshops', 'Pawn shops'],
  [BUILDING_TYPES.WeaponSmith]: ['Weaponsmiths', 'Weapon smiths'],
  [BUILDING_TYPES.Temple]: ['Localtemples', 'Local temples'],
  [BUILDING_TYPES.Tavern]: ['Taverns', 'Taverns'],
});
export const TOPIC_CATEGORIES = Object.freeze(
  Object.keys(CAPTION_BY_TYPE)
    .map(Number)
    .sort((a, b) => a - b)
    .filter((t) => !isBuildingTypeSkipped(t))
    .map((t) => Object.freeze({ type: t, get caption() { return CAPTION_BY_TYPE[t]; } })));

export const ANSWERS_TO_DIRECTIONS = Object.freeze([
  7251, 7266, 7281, 7250, 7265, 7280, 7252, 7267, 7282, 7253, 7268, 7283, 7304, 7269, 7284,
  7256, 7271, 7286, 7255, 7270, 7285, 7257, 7272, 7287, 7258, 7273, 7288, 7259, 7274, 7289,
]);
export const ANSWERS_TO_NON_DIRECTIONS = Object.freeze([
  7251, 7266, 7281, 7250, 7265, 7280, 7252, 7267, 7282, 7253, 7268, 7283, 7304, 7269, 7284,
  7261, 7276, 7291, 7260, 7275, 7290, 7262, 7277, 7292, 7263, 7278, 7293, 7264, 7279, 7294,
]);

export function blockBuildingCount(dfBlock) {
  const rmb = dfBlock?.rmbBlock;
  if (!rmb) return null;
  return rmb.fldHeader?.numBlockDataRecords ?? rmb.subRecords?.length ?? null;
}

/**
 * @param exteriorBuildings
 * @param blocks
 */
export const UNCARRIED_GUILD_FACTIONS = Object.freeze(new Set([1000]));
export function mergeNamedBuildings(exteriorBuildings, blocks, { locationIndex = 0 } = {}) {
  return drawNamedBuildings(exteriorBuildings, blocks, { locationIndex }).out;
}
export function drawNamedBuildings(exteriorBuildings, blocks, { locationIndex = 0 } = {}) {
  const drawnBy = new Map();
  const pool = exteriorBuildings
    .filter((b) => isNamedBuildingType(b.buildingType))
    .filter((b) => !(b.buildingType === BUILDING_TYPES.GuildHall && UNCARRIED_GUILD_FACTIONS.has(b.factionId)))
    .map((b) => ({ data: b, used: false }));
  const next = (type) => {
    for (const it of pool) {
      if (!it.used && it.data.buildingType === type) { it.used = true; return it; }
    }
    return null;
  };
  const out = new Map();
  for (const b of blocks) {
    const list = b.dfBlock.rmbBlock.fldHeader.buildingDataList.map((d) => ({ ...d }));
    // Entries are scanned up to SubRecords.length, not the 32-slot header, so garbage entries never steal pool
    // draws.
    const count = Math.min(list.length, blockBuildingCount(b.dfBlock) ?? list.length);
    for (let i = 0; i < count; i++) {
      if (!isNamedBuildingType(list[i].buildingType)) continue;
      const drawn = next(list[i].buildingType);
      const item = drawn?.data ?? null;
      if (item) {
        list[i].nameSeed = item.nameSeed;
        list[i].factionId = item.factionId;
        list[i].sector = item.sector;
        list[i].locationId = item.locationId;
        list[i].quality = item.quality;
      }
      // A building the world-data door replaces takes its values and hands back its pool draw when it names a
      // faction. The type is always the replacement's.
      const replacement = worldDataDoor()?.getBuildingReplacementData(b.dfBlock.name, b.dfBlock.index, i);
      if (replacement) {
        if (replacement.factionId !== 0) {
          if (drawn) drawn.used = false;
          list[i].factionId = replacement.factionId;
          list[i].quality = replacement.quality;
          list[i].nameSeed = (replacement.nameSeed + locationIndex) & 0xffff;
        }
        list[i].buildingType = replacement.buildingType;
      }
      // The Order of the Raven special case runs inside the named-building branch after the pool merge, so it
      // overrides the pool's type and faction, even when the draw failed.
      const otherNames = b.dfBlock.rmbBlock.fldHeader.otherNames;
      if (otherNames && otherNames[i] === 'KRAVE01.HS2') {
        list[i].buildingType = BUILDING_TYPES.GuildHall;
        list[i].factionId = 414;
      }
      if (drawn?.used) drawnBy.set(b, [...(drawnBy.get(b) ?? []), drawn.data]);
    }
    out.set(b, list);
  }
  stampBunnyHalls(out, blocks, {
    locationIndex,
    keyOf: (b, i) => makeBuildingKey(b.x ?? 0, b.y ?? 0, i),
    hasRoom: (b, i) => hasInteriorModels(b.dfBlock.rmbBlock.subRecords?.[i]),
    countOf: (b) => blockBuildingCount(b.dfBlock) ?? Infinity,
  });
  return { out, drawn: drawnBy };
}

/**
 * @param doors
 * @param nameOpts
 */
function blockInstanceOf(blocks, d) {
  const cands = blocks.filter((b) => b.dfBlock === d.dfBlock);
  if (cands.length === 1) return cands[0];
  return cands.find((b) =>
    d.position[0] >= b.originX - 1 && d.position[0] < b.originX + RMB_SIDE + 1 &&
    d.position[2] >= b.originZ - 1 && d.position[2] < b.originZ + RMB_SIDE + 1) ?? cands[0];
}

export function buildingDataForDoor(exteriorBuildings, blocks, door, { locationIndex = 0 } = {}) {
  const merged = mergeNamedBuildings(exteriorBuildings, blocks, { locationIndex });
  const inst = blockInstanceOf(blocks, door);
  const data = inst ? merged.get(inst)?.[door.recordIndex] : null;
  if (!data) return null;
  const sub = inst.dfBlock?.rmbBlock?.subRecords?.[door.recordIndex];
  const model = sub?.exterior?.block3dObjectRecords?.[0] ?? null;
  return { ...data, buildingKey: makeBuildingKey(inst.x ?? 0, inst.y ?? 0, door.recordIndex), modelIdNum: model?.modelIdNum ?? null, hasInterior: hasInteriorModels(sub) };
}

export function locationBuildings(exteriorBuildings, blocks, { locationIndex = 0 } = {}) {
  const merged = mergeNamedBuildings(exteriorBuildings, blocks, { locationIndex });
  const out = [];
  for (const b of blocks) {
    const list = merged.get(b) ?? [];
    const count = Math.min(list.length, blockBuildingCount(b.dfBlock) ?? list.length);
    for (let i = 0; i < count; i++) {
      if (!list[i]) continue;
      const sub = b.dfBlock.rmbBlock.subRecords?.[i];
      const model = sub?.exterior?.block3dObjectRecords?.[0] ?? null;
      out.push({
        ...list[i],
        buildingKey: makeBuildingKey(b.x ?? 0, b.y ?? 0, i),
        recordIndex: i,
        modelId: model?.modelId ?? null,
        modelIdNum: model?.modelIdNum ?? null,
        hasInterior: hasInteriorModels(sub),
      });
    }
  }
  return out;
}

export function questorCandidateBuildings(exteriorBuildings, blocks, {
  locationIndex = 0, mapId = 0, nameOpts = {}, getFaction = null, raceOfCurrentRegion = null,
} = {}) {
  const merged = mergeNamedBuildings(exteriorBuildings, blocks, { locationIndex });
  const out = [];
  for (const b of blocks) {
    const list = merged.get(b) ?? [];
    const count = Math.min(list.length, blockBuildingCount(b.dfBlock) ?? list.length);
    for (let i = 0; i < count; i++) {
      const data = list[i];
      if (!data) continue;
      const buildingKey = makeBuildingKey(b.x ?? 0, b.y ?? 0, i);
      const sub = b.dfBlock.rmbBlock.subRecords?.[i];
      const npcs = (sub?.interior?.blockPeopleRecords ? collectInteriorPeople(sub) : []).map((p) => {
        const d = staticNpcData(p, {
          mapId, locationIndex, buildingKey, getFaction, raceOfCurrentRegion,
        });
        return { ...d, isChild: isChildNPCData(d) };
      });
      out.push({
        buildingType: data.buildingType,
        buildingKey,
        isNamedBuilding: isNamedBuildingType(data.buildingType),
        buildingName: generateBuildingName(data.nameSeed, data.buildingType,
          { ...nameOpts, factionId: data.factionId }),
        factionId: data.factionId,
        npcs,
      });
    }
  }
  return out;
}

export function buildBuildingDirectory(exteriorBuildings, blocks, nameOpts) {
  const blockAt = new Map((blocks ?? []).map((b) => [`${b.x ?? 0},${b.y ?? 0}`, b]));
  return buildingSummaries(exteriorBuildings, blocks, nameOpts).map((s) => {
    const b = blockAt.get(`${s.blockX},${s.blockY}`);
    return {
      name: s.name,
      buildingType: s.buildingType,
      factionId: s.factionId,
      quality: s.quality,
      position: [(b?.originX ?? 0) + s.position[0], s.position[1], (b?.originZ ?? 0) + s.position[2]],
      buildingKey: s.buildingKey,
    };
  });
}

export { directionHintString as compassHint } from './talk.js';

export const QUESTION_TYPE_REACTION_MODS = Object.freeze([5, 0, 0, 0, 5, 0, 0, 0]);
export const ETIQUETTE_REACTION_MODS = Object.freeze([-10, 5, 10, 15, -15]);
export const STREETWISE_REACTION_MODS = Object.freeze([10, 5, -10, -15, 15]);

export function toneTaste(toneIndex, socialGroup = 0) {
  const group = socialGroup >= 5 ? 1 : socialGroup;
  const mod = toneIndex === 0 ? ETIQUETTE_REACTION_MODS[group] : toneIndex === 2 ? STREETWISE_REACTION_MODS[group] : 0;
  return Math.sign(mod ?? 0);
}

export function reactionTier012({ personality, npcSeed, socialGroup = 0, questionIndex = 0, toneIndex = 1, skillValue = 0, session = null, rolls = Math.random, onTally = null }) {
  const sg = socialGroup >= 5 ? 1 : socialGroup;
  let toneModifier = 0;
  if (toneIndex === 0) {
    toneModifier += ETIQUETTE_REACTION_MODS[sg];
    if (!session || session[0] === 0) onTally?.('Etiquette');
  } else if (toneIndex === 2) {
    toneModifier += STREETWISE_REACTION_MODS[sg];
    if (!session || session[2] === 0) onTally?.('Streetwise');
  }
  if (toneIndex !== 1) toneModifier += Math.floor(rolls() * 100) >= skillValue ? -10 : 5;
  let reaction = Math.trunc(personality / 5) + QUESTION_TYPE_REACTION_MODS[questionIndex] + toneModifier;
  srand(npcSeed >>> 0);
  const rollToBeat = randomRangeInclusive(0, 20);
  if (session && session[toneIndex] !== 0) reaction = session[toneIndex];
  else if (session) session[toneIndex] = reaction;
  if (reaction < rollToBeat) return 0;
  // The tier 1 band is +20, where classic used +30.
  if (reaction < rollToBeat + 20) return 1;
  return 2;
}

export function reactionTier(personality, npcSeed) {
  return reactionTier012({ personality, npcSeed });
}

export function whereIsAnswer(playerPos, building, personality, npcSeed, socialGroup = 0, opts = {}) {
  const tier = opts.tier ?? reactionTier(personality, npcSeed);
  const knows = npcKnowsAboutItem(npcSeed, building.buildingKey ?? 0, socialGroup, 0);
  const textId = ANSWERS_TO_DIRECTIONS[(knows ? 15 : 0) + 3 * socialGroup + tier];
  const direction = directionHintString(building.position[0] - playerPos[0], building.position[2] - playerPos[2]);
  return { textId, direction, tier, knows };
}

export const CHANCE_TO_REVEAL_LOCATION_ON_MAP = 0.35;
export const DIRECTION_TEXT_ID = 7333;
export const MAP_REVEAL_TEXT_ID = 7332;

// The map reveal needs the roll at or under the chance and never applies while the player is inside.
export function buildingHint(roll = Math.random, isInside = false) {
  if (roll() > CHANCE_TO_REVEAL_LOCATION_ON_MAP || isInside) {
    return { reveal: false, textId: DIRECTION_TEXT_ID };
  }
  return { reveal: true, textId: MAP_REVEAL_TEXT_ID };
}
