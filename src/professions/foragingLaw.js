// @ts-check
import FORAGING_TEMPLATES_JSON from '../../vendor/foraging/ItemTemplates.json' with { type: 'json' };
import { CLIMATES, LOCATION_TYPES, DUNGEON_TYPES } from '../formats/mapsFile.js';
import { BUILDING_TYPES } from '../world/buildingNames.js';
import { LOOT_CONTAINER_TYPES } from '../world/sceneCache.js';
import { dice100 } from '../combat/formulas.js';
import { isPlayerInTown } from '../world/nearbyObjects.js';
import { ON_EXTERIOR_WATER } from '../player/exteriorSurface.js';
import { SEA_REGION } from '../net/nodeLaw.js';
import { applyTextPatches } from '../systems/quest/questPatches.js';
import { TEMPLATE as CC_TEMPLATE } from '../systems/survival/food.js';
import {
  pickOneOf, attributeAverage, attributeBand, isForagingDaylight, isDesertClimate, isWinterMonth, basketBlock, BASKET_BLOCKS,
} from './foragingCore.js';
export { pickOneOf, attributeAverage, attributeBand, isForagingDaylight, isDesertClimate, isWinterMonth, basketBlock, BASKET_BLOCKS };

export const FORAGING_VENDOR = 'foraging';
export const FORAGING_GROUP = 'UselessItems2';
export const FORAGING_QUEST_LIST = 'ForagingQuests';

export const FT = Object.freeze({
  WoodAxe: 1600, PickAxe: 1601, Sickle: 1602, FishingNet: 1603, WoodBundle: 1604, Fish: 1605,
  Spade: 1606, Basket: 1607, Apple: 1608, Orange: 1609, Mushroom: 1610, Egg: 1611,
});

export const FORAGING_TEMPLATES = Object.freeze(FORAGING_TEMPLATES_JSON.map((t) => Object.freeze({ ...t })));
export const isForagingTemplate = (templateIndex) => templateIndex >= FT.WoodAxe && templateIndex <= FT.Egg;

export const TOOL_TEMPLATES = Object.freeze([FT.WoodAxe, FT.PickAxe, FT.Sickle, FT.FishingNet, FT.Spade, FT.Basket]);
export const isForagingTool = (templateIndex) => TOOL_TEMPLATES.includes(templateIndex);

export const FORAGING_TEXTURE_ARCHIVES = Object.freeze([11600, 11601, 11602, 11603, 11604, 11605, 11606]);

export const FORAGING_REFUSALS = Object.freeze({
  [FT.WoodAxe]: Object.freeze({
    inside: 'You cannot find wood to chop in here!', town: 'You cannot chop wood in a settlement!',
    daylight: 'You need daylight to chop wood effectively!', sea: 'You cannot find wood to chop out here!',
    enemies: 'You cannot chop wood with enemies nearby!', encumbered: 'You cannot chop wood when fully encumbered!',
  }),
  [FT.PickAxe]: Object.freeze({
    inside: 'You cannot mine in here!', town: 'You cannot mine in a settlement!',
    daylight: 'You need daylight to mine effectively!', sea: 'You cannot mine out here!',
    enemies: 'You cannot mine with enemies nearby!', encumbered: 'You cannot mine when fully encumbered!',
  }),
  [FT.Sickle]: Object.freeze({
    inside: 'You cannot forage for plants in here!', town: 'You cannot forage for plants in a settlement!',
    daylight: 'You need daylight to forage for plants effectively!', sea: 'You cannot forage for plants out here!',
    enemies: 'You cannot forage for plants with enemies nearby!', encumbered: 'You cannot forage for plants when fully encumbered!',
  }),
  [FT.FishingNet]: Object.freeze({
    inside: 'You cannot fish in here!', town: 'You cannot fish in a settlement!',
    daylight: 'You need daylight to fish effectively!', enemies: 'You cannot fish with enemies nearby!',
    encumbered: 'You cannot fish when fully encumbered!', water: 'You need to be in water or on the ocean to fish!',
  }),
  [FT.Spade]: Object.freeze({
    inside: 'You cannot dig up a grave here!', town: 'You cannot dig up a grave in a settlement!',
    cemetery: 'You can only dig up a grave in a cemetery!', enemies: 'You cannot dig up a grave with enemies nearby!',
    encumbered: 'You cannot dig up a grave when fully encumbered!',
  }),
  [FT.Basket]: Object.freeze({
    inside: 'You cannot forage for food here!', town: 'You cannot forage for food in a settlement!',
    daylight: 'You need daylight to forage for food effectively!', sea: 'You cannot forage for food out here!',
    enemies: 'You cannot forage for food with enemies nearby!', encumbered: 'You cannot forage for food when fully encumbered!',
  }),
});

export const CHECK_ORDER = Object.freeze({
  [FT.WoodAxe]: Object.freeze(['inside', 'town', 'daylight', 'sea', 'enemies', 'encumbered']),
  [FT.PickAxe]: Object.freeze(['inside', 'town', 'daylight', 'sea', 'enemies', 'encumbered']),
  [FT.Sickle]: Object.freeze(['inside', 'town', 'daylight', 'sea', 'enemies', 'encumbered']),
  [FT.FishingNet]: Object.freeze(['inside', 'dungeon', 'town', 'daylight', 'enemies', 'encumbered', 'water']),
  [FT.Spade]: Object.freeze(['inside', 'town', 'cemetery', 'enemies', 'encumbered']),
  [FT.Basket]: Object.freeze(['inside', 'town', 'daylight', 'sea', 'enemies', 'encumbered']),
});

/**
 * @typedef {object} ForagingWorld
 * @property {boolean} inside
 * @property {boolean} insideDungeon
 * @property {boolean} insideCastle
 * @property {number} locationType
 * @property {boolean} inLocationRect
 * @property {number} hour
 * @property {number} climate
 * @property {number} region
 * @property {boolean} enemiesNear
 * @property {number} carriedWeight
 * @property {number} maxEncumbrance
 * @property {boolean} swimming
 * @property {string} exteriorWater
 */

export { SEA_REGION };

export function netHasWater(w) {
  return !!w.swimming
    || w.exteriorWater === ON_EXTERIOR_WATER.Swimming
    || w.exteriorWater === ON_EXTERIOR_WATER.WaterWalking
    || w.climate === CLIMATES.Ocean
    || w.region === SEA_REGION;
}

function checkFails(check, w) {
  switch (check) {
    case 'inside': return !!(w.inside || w.insideDungeon || w.insideCastle);
    // The net's dungeon arm is dead code, since inside is already set in a dungeon.
    case 'dungeon': return !!w.insideDungeon && !(w.swimming && w.climate === CLIMATES.Ocean);
    case 'town': return isPlayerInTown(w.locationType, { mustBeInLocationRect: true, mustBeOutside: true, inLocationRect: !!w.inLocationRect, inside: !!w.inside });
    case 'daylight': return !isForagingDaylight(w.hour);
    case 'sea': return w.climate === CLIMATES.Ocean;
    case 'enemies': return !!w.enemiesNear;
    // An unordered compare (NaN) passes the weight check; only an ordered not-less refuses.
    case 'encumbered': return w.carriedWeight >= w.maxEncumbrance;
    case 'cemetery': return !(w.inLocationRect && w.locationType === LOCATION_TYPES.Graveyard);
    case 'water': return !netHasWater(w);
    default: return false;
  }
}

export function foragingRefusal(templateIndex, w, skip = null) {
  const order = CHECK_ORDER[templateIndex];
  if (!order) return null;
  for (const check of order) {
    if (skip?.includes(check)) continue;
    const fails = check === 'inside' && templateIndex === FT.FishingNet
      ? !!(w.inside || w.insideCastle)
      : checkFails(check, w);
    if (fails) return FORAGING_REFUSALS[templateIndex][check === 'dungeon' ? 'inside' : check];
  }
  return null;
}
export function checksRefusal(order, lines, w) {
  for (const check of order) if (checkFails(check, w)) return lines[check] ?? null;
  return null;
}

export const WOOD_BUNDLE_TABLES = Object.freeze({
  desert: Object.freeze([[0, 0, 0, 0, 1], [0, 0, 0, 1, 1], [0, 0, 1, 1, 1], [0, 1, 1, 1, 2]].map((r) => Object.freeze(r))),
  other: Object.freeze([[0, 0, 0, 1, 2], [0, 0, 1, 2, 3], [0, 1, 2, 3, 4], [1, 2, 3, 4, 4]].map((r) => Object.freeze(r))),
});
export function woodAxeBundles({ intelligence, strength, climate }, rng) {
  const table = isDesertClimate(climate) ? WOOD_BUNDLE_TABLES.desert : WOOD_BUNDLE_TABLES.other;
  return pickOneOf(table[attributeBand(attributeAverage(intelligence, strength))], rng);
}
const COUNT_WORDS = Object.freeze(['', 'one', 'two', 'three', 'four']);
export function woodAxeMessage(n) {
  if (n <= 0) return 'You were unable to chop and gather any usable wood!';
  return `You were able to chop and gather ${COUNT_WORDS[n]} Wood Bundle${n === 1 ? '' : 's'}!`;
}

// The mod's code reads LiveAgility here, though its readme says Endurance.
export const MINING_QUESTS = Object.freeze(['MiningQuestWeakest', 'MiningQuestWeaker', 'MiningQuestWeak', 'MiningQuest']);
export const pickAxeQuest = ({ intelligence, agility }) => MINING_QUESTS[attributeBand(attributeAverage(intelligence, agility))];

export function sickleQuest(climate, monthValue) {
  if (isDesertClimate(climate)) return 'ForageAridPlantsQuest';
  if (climate === CLIMATES.Subtropical || climate === CLIMATES.Mountain) return 'ForageWinterPlantsQuest';
  if (climate === CLIMATES.Swamp || climate === CLIMATES.Rainforest) return 'ForageSummerPlantsQuest';
  return isWinterMonth(monthValue) ? 'ForageWinterPlantsQuest' : 'ForageSummerPlantsQuest';
}

export const FISH_TABLES = Object.freeze([[0, 0, 0, 1, 1, 2], [0, 0, 1, 1, 2, 2], [0, 1, 2, 2, 3, 3], [1, 2, 2, 3, 3, 4]].map((r) => Object.freeze(r)));
export const fishingCount = ({ intelligence, agility }, rng) => pickOneOf(FISH_TABLES[attributeBand(attributeAverage(intelligence, agility))], rng);
export function fishingMessage(n) {
  if (n <= 0) return "You cast your Fishing Net, but don't catch any Fish!";
  return `You cast your Fishing Net and catch ${COUNT_WORDS[n]} Fish!`;
}

export const GRAVE_QUESTS = Object.freeze(['GraveRobbingQuestWeakest', 'GraveRobbingQuestWeaker', 'GraveRobbingQuestWeak', 'GraveRobbingQuest']);
export const GRAVE_CN_QUESTS = Object.freeze(['GraveRobbingCNQuestWeakest', 'GraveRobbingCNQuestWeaker', 'GraveRobbingCNQuestWeak', 'GraveRobbingCNQuest']);
export const spadeQuest = ({ intelligence, endurance }, chebs = false) =>
  (chebs ? GRAVE_CN_QUESTS : GRAVE_QUESTS)[attributeBand(attributeAverage(intelligence, endurance))];

export function basketDraw({ intelligence, climate, monthValue }, rng) {
  const block = basketBlock(climate, monthValue);
  const b = BASKET_BLOCKS[block];
  const count = pickOneOf(b.counts[attributeBand(intelligence)], rng);
  const food = pickOneOf(b.foods, rng);
  return { block, count, food };
}

export const CC_FRUIT = Object.freeze({ Apple: CC_TEMPLATE.Apple, Orange: CC_TEMPLATE.Orange });
export const CC_RAW_FISH = CC_TEMPLATE.RawFish;
export const fishTemplate = (cc) => (cc ? CC_RAW_FISH : FT.Fish);
export const fruitTemplate = (fruit, cc) => (cc ? CC_FRUIT[fruit] : (fruit === 'Apple' ? FT.Apple : FT.Orange));

// The C&C branch answers with the other branch's cases, restoring (2, Egg) in block C and (4, Egg) in block E.
export function basketFind({ count, food, block }, cc) {
  if (!(count > 0) || count > 4) return { templateIndex: null, count: 0, message: 'You could not find any food to forage!' };
  if (food === 4) return { templateIndex: FT.Egg, count, message: `You manage to find ${COUNT_WORDS[count]} Egg${count === 1 ? '' : 's'}!` };
  const name = food === 3 ? 'Mushroom' : BASKET_BLOCKS[block].fruit;
  const templateIndex = food === 3 ? FT.Mushroom : fruitTemplate(name, cc);
  return { templateIndex, count, message: `You manage to pick ${COUNT_WORDS[count]} ${name}${count === 1 ? '' : 's'}!` };
}

export const TOOL_QUESTS = Object.freeze({ [FT.WoodAxe]: 'ChopWoodQuest', [FT.FishingNet]: 'FishingQuest', [FT.Basket]: 'ForageFoodQuest' });

export const brokeMessage = (templateIndex, name = null) => `Your ${FORAGING_TEMPLATES.find((t) => t.index === templateIndex)?.name ?? name ?? 'tool'} broke.`;

export const FOODS = Object.freeze({
  [FT.Fish]: Object.freeze({ text: 'You eat a fish and feel better for it!', fatigue: 15, health: 5, magicka: 0 }),
  [FT.Apple]: Object.freeze({ text: 'You eat an Apple and feel better for it!', fatigue: 10, health: 5, magicka: 0 }),
  [FT.Orange]: Object.freeze({ text: 'You eat an Orange and feel better for it!', fatigue: 10, health: 5, magicka: 0 }),
  [FT.Mushroom]: Object.freeze({ text: 'You eat a Mushroom and feel better for it!', fatigue: 5, health: 0, magicka: 10 }),
  [FT.Egg]: Object.freeze({ text: 'You eat an Egg and feel better for it!', fatigue: 15, health: 10, magicka: 0 }),
});

export const FORAGING_COMMAND = Object.freeze({
  name: 'Foraging_Tools',
  description: "Adds one of each Foraging Tool to player's inventory.",
  usage: 'Foraging_Tools 0/1 n',
  answer: 'Foraging Tools added',
  refusedOnline: 'Foraging Tools are not given online.',
});

export const FORAGING_LOOT_TABLES = Object.freeze({
  common: Object.freeze([FT.WoodAxe, FT.PickAxe, FT.Sickle, FT.FishingNet, FT.WoodBundle, FT.Spade, FT.Basket]),
  prisonMine: Object.freeze([1600, 1600, 1601, 1601, 1601, 1602, 1603, 1604, 1606, 1606, 1607]),
  stronghold: Object.freeze([1600, 1600, 1601, 1601, 1602, 1603, 1604, 1604, 1606, 1607]),
  templeCoven: Object.freeze([1600, 1601, 1602, 1602, 1603, 1606, 1607]),
  haunt: TOOL_TEMPLATES,
});
export const FORAGING_ITEM_CODES = Object.freeze([1, 2, 3, 4, 5, 6, 7]);
export const FORAGING_ITEM_RARITIES = Object.freeze([10, 10, 10, 10, 10, 10, 10]);

export const determineForagingItem = (code) => [FT.WoodAxe, FT.PickAxe, FT.Sickle, FT.FishingNet, FT.WoodBundle, FT.Spade, FT.Basket][code - 1] ?? 0;

// Weights use float arithmetic, as the mod's code does.
export function foragingItemCount(rarity, luck, quality) {
  const w = -(rarity * 5 - 101);
  const luckMod = Math.fround(Math.fround(luck - 50) / 5);
  const mod = quality === -1 ? luckMod : Math.fround(Math.fround(quality) + luckMod);
  const raw = w >= 60 ? Math.fround(Math.fround(w * 2.5) + Math.fround(mod * 2))
    : w >= 35 ? Math.fround(Math.fround(w * 1.5) + mod)
      : Math.fround(w - mod);
  return Math.trunc(Math.min(400, Math.max(1, Math.ceil(raw))));
}
export function rollForagingItemUsed(codes, luck, quality, rng) {
  const list = [];
  for (let i = 0; i < codes.length; i++) {
    const n = foragingItemCount(FORAGING_ITEM_RARITIES[i], luck, quality);
    for (let k = 0; k < n; k++) list.push(i);
  }
  if (list.length === 0) return -1;
  return codes[pickOneOf(list, rng)];
}
export function foragingLootItem(table, luck, quality, rng) {
  const picked = pickOneOf(table, rng);
  if (!((picked - FT.WoodAxe) >>> 0 <= 4 || (picked - FT.Spade) >>> 0 <= 1)) return null;
  return determineForagingItem(rollForagingItemUsed(FORAGING_ITEM_CODES, luck, quality, rng));
}

export function containerLootDraw({ containerType, buildingType }, rng) {
  const none = { table: FORAGING_LOOT_TABLES.common, count: 0 };
  if (containerType === LOOT_CONTAINER_TYPES.ShopShelves) {
    if (buildingType === BUILDING_TYPES.PawnShop) return { ...none, count: Math.floor(rng() * 1) };
    if (buildingType === BUILDING_TYPES.GeneralStore) return { ...none, count: Math.floor(rng() * 2) };
    return none;
  }
  if (containerType === LOOT_CONTAINER_TYPES.HouseContainers) {
    if (buildingType === BUILDING_TYPES.Palace) return dice100(30, rng()) ? { ...none, count: Math.floor(rng() * 1) } : none;
    return dice100(15, rng()) ? { ...none, count: Math.floor(rng() * 2) } : none;
  }
  return none;
}

export const DUNGEON_LOOT_ARMS = Object.freeze(Object.fromEntries(/** @type {Array<[number[], { chance: number, max: number, table: readonly number[] }]>} */ ([
  [[DUNGEON_TYPES.Prison, DUNGEON_TYPES.Mine], { chance: 25, max: 5, table: FORAGING_LOOT_TABLES.prisonMine }],
  [[DUNGEON_TYPES.OrcStronghold, DUNGEON_TYPES.HumanStronghold, DUNGEON_TYPES.BarbarianStronghold], { chance: 20, max: 4, table: FORAGING_LOOT_TABLES.stronghold }],
  [[DUNGEON_TYPES.Crypt, DUNGEON_TYPES.RuinedCastle, DUNGEON_TYPES.Cemetery], { chance: 15, max: 3, table: FORAGING_LOOT_TABLES.common }],
  [[DUNGEON_TYPES.DesecratedTemple, DUNGEON_TYPES.Coven], { chance: 10, max: 2, table: FORAGING_LOOT_TABLES.templeCoven }],
  // Range(0, 1) is always 0: the roll is made and nothing follows it.
  [[DUNGEON_TYPES.VampireHaunt, DUNGEON_TYPES.Laboratory], { chance: 5, max: 1, table: FORAGING_LOOT_TABLES.haunt }],
]).flatMap(([indices, arm]) => indices.map((i) => [i, Object.freeze(arm)]))));
export function dungeonLootDraw(locationIndex, rng) {
  const arm = DUNGEON_LOOT_ARMS[locationIndex];
  if (!arm) return { table: [], count: 0 };
  if (!dice100(arm.chance, rng())) return { table: arm.table, count: 0 };
  return { table: arm.table, count: Math.floor(rng() * arm.max) };
}

export const CORPSE_CLASS_CAREERS = Object.freeze([1, 8, 13, 14, 15, 16]);
export const CORPSE_MONSTER_CAREERS = Object.freeze([7, 12, 16]);
export const CORPSE_COUNTS = Object.freeze({ class: Object.freeze([1, 1, 1, 1, 2]), monster: Object.freeze([1, 1, 1, 2]) });
export function corpseLootDraw({ isClass, careerIndex }, rng) {
  const careers = isClass ? CORPSE_CLASS_CAREERS : CORPSE_MONSTER_CAREERS;
  if (!careers.includes(careerIndex)) return { table: FORAGING_LOOT_TABLES.common, count: 0 };
  const count = pickOneOf(isClass ? CORPSE_COUNTS.class : CORPSE_COUNTS.monster, rng);
  const chance = Math.floor(5 * (isClass ? 1.0 : 0.5));
  return { table: FORAGING_LOOT_TABLES.common, count: dice100(chance, rng()) ? count : 0 };
}

export const raiseTimeSeconds = (hours, minutes) => Math.max(0, hours) * 3600 + Math.max(0, minutes) * 60;
export const reduceFatigueBy = (current, max, percent) => Math.max(1, Math.trunc(current - max * percent / 100));

// A patch's old text must occur exactly the stated number of times, or it throws.

const RICH = '\n_rich_ task:\n\twhen _desert_ or _desert2_ or _mountain_ or _mountainwoods_ or _atmine_\n';
const miningPatches = () => Object.freeze([
  { old: '_mountainwoods_ task:\n\tclimate mountainwoods\n', new: `_mountainwoods_ task:\n\tclimate mountainwoods\n${RICH}`, count: 1 },
  { old: '\twhen _elements_ and _desert_ or _desert2_ or _mountain_ or _mountainwoods_ or _atmine_\n', new: '\twhen _elements_ and _rich_\n', count: 1 },
  { old: '\twhen _gems_ and _desert_ or _desert2_ or _mountain_ or _mountainwoods_ or _atmine_\n', new: '\twhen _gems_ and _rich_\n', count: 1 },
  { old: '\twhen _elements_ and not _desert_ or _desert2_ or _mountain_ or _mountainwoods_ or _atmine_\n', new: '\twhen _elements_ and not _rich_\n', count: 1 },
  { old: '\twhen _gems_ and not _desert_ or _desert2_ or _mountain_ or _mountainwoods_ or _atmine_\n', new: '\twhen _gems_ and not _rich_\n', count: 1 },
].map(Object.freeze));
const fetchPatches = (n) => Object.freeze([
  { old: `\tplayer possesses ${n} items class 20 subclass 1604`, new: `\tplayer possesses ${n} items class 9 subclass 1604`, count: 1 },
  { old: `\tplayer handsover ${n} items class 20 subclass 1604`, new: `\tplayer handsover ${n} items class 9 subclass 1604`, count: 1 },
].map(Object.freeze));
export const FORAGE_FIX_PATCHES = Object.freeze({
  // The quest list files these under names that are no social group, so the patch uses Commoners and Nobility.
  'QuestList-ForagingQuests': Object.freeze([
    { old: ', Commoner, ', new: ', Commoners, ', count: 2 },
    { old: ', Noble, ', new: ', Nobility, ', count: 2 },
  ].map(Object.freeze)),
  MiningQuest: miningPatches(), MiningQuestWeak: miningPatches(), MiningQuestWeaker: miningPatches(), MiningQuestWeakest: miningPatches(),
  FetchWood01: fetchPatches(2), FetchWood02: fetchPatches(4), FetchWood03: fetchPatches(6), FetchWood04: fetchPatches(8),
  ForageSummerPlantsQuest: Object.freeze([
    { old: '\tget item _plant5_\n\tmake _plant4_ permanent\n', new: '\tget item _plant5_\n\tmake _plant5_ permanent\n', count: 2 },
    { old: '\tget item _plant6_\n\tmake _plant4_ permanent\n', new: '\tget item _plant6_\n\tmake _plant6_ permanent\n', count: 1 },
  ].map(Object.freeze)),
});

// Line endings are read as LF first, so a CRLF checkout patches the same.
export function applyForageFix(questName, text) {
  const patches = FORAGE_FIX_PATCHES[questName];
  return patches ? applyTextPatches('FORAGE-FIX', questName, patches, text) : text;
}
