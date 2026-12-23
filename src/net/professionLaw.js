// @ts-check
// Professions law shared by the client and server-account/src/professions.js; pure, with no clock, DOM, or network.

import { REGION_RACES } from '../formats/mapsTables.js';
import { attributeBand } from '../professions/foragingCore.js';
import { renownRate } from './renown.js';
import { GEM_IDS, GEM_ROW_GRADES, GEM_NAMES, gemId, gemGrade, gemTemplateOf, gradedGemPrice } from '../items/gemGrades.js';

export const PROFESSIONS = Object.freeze([
  Object.freeze({ id: 'mining', name: 'Mining', kind: 'gathering' }),
  Object.freeze({ id: 'logging', name: 'Logging', kind: 'gathering' }),
  Object.freeze({ id: 'herbalism', name: 'Herbalism', kind: 'gathering' }),
  Object.freeze({ id: 'hunting', name: 'Hunting', kind: 'gathering' }),
  Object.freeze({ id: 'fishing', name: 'Fishing', kind: 'gathering' }),
  Object.freeze({ id: 'smithing', name: 'Smithing', kind: 'crafting' }),
  Object.freeze({ id: 'building', name: 'Building', kind: 'crafting' }),
  Object.freeze({ id: 'outfitting', name: 'Outfitting', kind: 'crafting' }),
  Object.freeze({ id: 'provisioning', name: 'Provisioning', kind: 'crafting' }),
  Object.freeze({ id: 'enchanting', name: 'Enchanting', kind: 'crafting' }),
]);
export const DISCIPLINES = Object.freeze([
  Object.freeze({ id: 'smithing', name: 'Smithing', craft: 'smithing' }),
  Object.freeze({ id: 'jewelcrafting', name: 'Jewelcrafting', craft: 'smithing' }),
  Object.freeze({ id: 'carpentry', name: 'Carpentry', craft: 'building' }),
  Object.freeze({ id: 'masonry', name: 'Masonry', craft: 'building' }),
  Object.freeze({ id: 'outfitting', name: 'Outfitting', craft: 'outfitting' }),
  Object.freeze({ id: 'alchemy', name: 'Alchemy', craft: 'provisioning' }),
  Object.freeze({ id: 'cooking', name: 'Cooking', craft: 'provisioning' }),
  Object.freeze({ id: 'enchanting', name: 'Enchanting', craft: 'enchanting' }),
]);
/** @type {Map<string, { id: string, name: string, kind: string }>} */
const BY_ID = new Map(PROFESSIONS.map((p) => [p.id, p]));
/** @type {Map<string, { id: string, name: string, craft: string }>} */
const DISCIPLINE_BY_ID = new Map(DISCIPLINES.map((d) => [d.id, d]));
export const trackOf = (id) => DISCIPLINE_BY_ID.get(id)?.craft ?? id;
export const disciplinesOf = (craft) => DISCIPLINES.filter((d) => d.craft === craft).map((d) => d.id);
export const disciplineName = (id) => DISCIPLINE_BY_ID.get(id)?.name ?? BY_ID.get(id)?.name ?? '';
export const isProfession = (id) => typeof id === 'string' && BY_ID.has(id);
export const professionName = (id) => BY_ID.get(trackOf(id))?.name ?? '';
export const isGathering = (id) => BY_ID.get(trackOf(id))?.kind === 'gathering';

export const CRAFT_PACE = Object.freeze({ smithing: 5.74, outfitting: 8.25, building: 5.6, provisioning: 4.33 });

export const PROF_RANK_MAX = 100;
export const RANK_NAMES = Object.freeze([
  Object.freeze(['Novice', 0]), Object.freeze(['Apprentice', 25]), Object.freeze(['Journeyman', 50]),
  Object.freeze(['Expert', 75]), Object.freeze(['Master', 100]),
]);
export const xpForRank = (n) => 10 * n * n;
export const PROF_XP_MAX = xpForRank(PROF_RANK_MAX);
export function rankOfXp(xp) {
  const x = Number.isFinite(xp) ? Math.max(0, Math.min(PROF_XP_MAX, Math.floor(xp))) : 0;
  return Math.floor(Math.sqrt(x / 10));
}
export const rankName = (rank) => RANK_NAMES.reduce((name, [n, at]) => (rank >= at ? n : name), RANK_NAMES[0][0]);
export const TIER_RANKS = Object.freeze([0, 10, 25, 40, 55, 70, 90]);
export const TIER_MAX = TIER_RANKS.length;
export const tierOpen = (rank, tier) => Number.isSafeInteger(tier) && tier >= 1 && tier <= TIER_MAX && rank >= TIER_RANKS[tier - 1];
export const topTierOf = (rank) => TIER_RANKS.filter((r) => rank >= r).length;

export const HARVEST_XP_PER_TIER = 15;
export function harvestXp(tier, rank, clean) {
  let xp = HARVEST_XP_PER_TIER * tier;
  if (clean) xp = Math.floor((xp * 3) / 2);
  if (tier < topTierOf(rank) - 2) xp = Math.floor(xp / 4);
  return xp;
}
export const herbXpTier = (rank) => topTierOf(rank);
export const writXp = (pay) => 2 * pay;
export const JOURNEYMAN_RANK = 50;

export const SPEC_RANKS = Object.freeze([50, 100]);
export const RESPEC = Object.freeze({ marks: 1000, days: 7 });
export const SPEC_TRIAL_S = 86_400;
export function specTrialUntil(row, rank, nowS) {
  const at = Number(row?.[rank === 50 ? 'spec50_at' : rank === 100 ? 'spec100_at' : ''] ?? NaN);
  return Number.isSafeInteger(at) && nowS < at + SPEC_TRIAL_S ? at + SPEC_TRIAL_S : null;
}
export const specTrialShown = (track, rank, nowS) => { const at = Number(track?.trial?.[rank]); return Number.isFinite(at) && nowS < at; };
export function respecLockUntil(row, nowS) {
  const at = Number(row?.respec_at ?? NaN);
  return Number.isSafeInteger(at) && at > nowS ? at : null;
}
export const SURVEYOR = 'stonebreaker';
export const RUNECASTER = 'runecaster';
export const SOULBINDER = 'soulbinder';
// Soulbinder's share is kept beside its stamp (net/soulStamp.js), which the item law reads.
export { SOULBINDER_PCT } from './soulStamp.js';
const spec = (id, name, text, later = null) => Object.freeze(later ? { id, name, text, later } : { id, name, text });
const pair = (a, b) => Object.freeze([a, b]);
const OWN_CHOICES = Object.freeze({
  mining: Object.freeze({
    50: pair(spec('prospector', 'Prospector', "Surface veins within 500 m are marked on the compass (a dungeon’s within 200 m), and each vein on the Overworld by its ore. Gems come half again as often."),
      spec('deep-delver', 'Deep Delver', 'Dungeon veins yield double, and every vein in the dungeon is marked on the compass.')),
    100: pair(spec('motherlode-sense', 'Motherlode Sense', "The day’s Motherlodes are marked on your map from the day’s start, and warnings come 30 minutes ahead instead of 10."),
      spec(SURVEYOR, 'Surveyor', "You witness the ground yourself: unwitnessed veins can hold any ore of their land for you (a region's own ore still needs the other players). Quarrying yields Cut Stone directly.")),
  }),
  logging: Object.freeze({
    50: pair(spec('lumberjack', 'Lumberjack', 'Two chops fewer a tree (three at least).'),
      spec('forester', 'Forester', 'Heartwood chance x2.')),
    100: pair(spec('charcoal-burner', 'Charcoal Burner', 'A log burns to 3 Charcoal, not 1, and trees give Resin twice as often.'),
      spec('timberwright', 'Timberwright', 'A log saws to 3 planks, not 2.')),
  }),
  herbalism: Object.freeze({
    50: pair(spec('gardener', 'Gardener', 'Common herbs yield +1.'),
      spec('botanist', 'Botanist', 'The steady window +50%.')),
    100: pair(spec('seasonal-eye', 'Seasonal Eye', 'Off-season herbs, at half the yield.'),
      spec('apothecarys-friend', "Apothecary's Friend", 'Every herb you pick counts as unbruised.')),
  }),
  hunting: Object.freeze({
    50: pair(spec('tracker', 'Tracker', 'Animals within 100 m are marked, and the skinning trace is 50% wider.'),
      spec('tanner', 'Tanner', 'Hides cure 1:1, not 2:1.')),
    100: pair(spec('trophy-hunter', 'Trophy Hunter', 'A clean pelt of a grade 5 or 6 body gives a mounted trophy of the beast.'),
      spec('butcher', 'Butcher', 'Meat x2, and it spoils half as fast.')),
  }),
  fishing: Object.freeze({
    50: pair(spec('angler', 'Angler', 'The tug window +40%.'),
      spec('netter', 'Netter', "A school's haul +2 fish, not +1.")),
    100: pair(spec('deep-sea', 'Deep-Sea', "The sea's Pearl and Slaughterfish chances x2."),
      spec('pearl-diver', 'Pearl Diver', 'Pearl chance x3.')),
  }),
  smithing: Object.freeze({
    50: pair(spec('weaponsmith', 'Weaponsmith', 'Weapons +1 quality step.'),
      spec('armoursmith', 'Armoursmith', 'Armor +1 quality step.')),
    100: pair(spec('masterwright', 'Masterwright', 'Masterwork chance +15%.'),
      spec('quartermaster', 'Quartermaster', 'Ingots and repair kits x2.')),
  }),
  outfitting: Object.freeze({
    50: pair(spec('tailor', 'Tailor', 'Clothing +1 quality step.'),
      spec('leatherworker', 'Leatherworker', 'Leather armor +1 quality step.')),
    100: pair(spec('couturier', 'Couturier', 'Two-colour dyes.', 'two-colour'),
      spec('saddler', 'Saddler', 'A wagon upgrade (Horse Cart and Cargo) of +100 kg.', 'wagon')),
  }),
  carpentry: Object.freeze({
    50: pair(spec('bowyer', 'Bowyer', 'Bows +1 quality step (arrows take none).'),
      spec('joiner', 'Joiner', 'Furniture at half the planks.')),
    100: pair(spec('siegewright', 'Siegewright', 'Rams +50% vitality, and siege works a day sooner.'),
      spec('master-joiner', 'Master Joiner', "Furniture carries the maker's mark.")),
  }),
  masonry: Object.freeze({
    50: pair(spec('quarryman', 'Quarryman', 'Rough Stone cuts 1:1, not 2:1.'),
      spec('builder', 'Builder', 'Fortification projects need 25% less stone.')),
    100: pair(spec('fortifier', 'Fortifier', "Once a Season a seat's Walls skip their drop on capture."),
      spec('sculptor', 'Sculptor', 'Stone decor pieces.')),
  }),
  alchemy: Object.freeze({
    50: pair(spec('brewer', 'Brewer', '3 potions a brew at Journeyman.'),
      spec('distiller', 'Distiller', 'Potent chance +25%.')),
    100: pair(spec('master-alchemist', 'Master Alchemist', 'Potent is +40%, not +25%.'),
      spec('transmuter', 'Transmuter', 'Two of a metal and a Mercury make one of the next metal up.')),
  }),
  enchanting: Object.freeze({
    50: pair(spec('efficient', 'Efficient', 'A further -15% cost.'),
      spec('disenchanter', 'Disenchanter', 'Arcane Essence x2.')),
    100: pair(spec(SOULBINDER, 'Soulbinder', 'A soul you bind at the item maker gives 10% more points.'),
      spec(RUNECASTER, 'Runecaster', "A Masterwork's property chosen from three.")),
  }),
  cooking: Object.freeze({
    50: pair(spec('cook', 'Cook', '+1 serving a dish.'),
      spec('field-cook', 'Field Cook', 'A night at your own Campfire spends no fuel.')),
    100: pair(spec('chef', 'Chef', 'Feasts last +50%.'),
      spec('provisioner', 'Provisioner', 'Rations and dishes never spoil.')),
  }),
  jewelcrafting: Object.freeze({
    50: pair(spec('gemcutter', 'Gemcutter', 'A set gem adds +10% enchantment points.'),
      spec('goldsmith', 'Goldsmith', 'Silver jewelry you make has the enchantment points and worth of Gold.')),
    100: pair(spec('master-jeweller', 'Master Jeweler', 'Jewelry Masterwork chance +15%.'),
      spec('lapidary', 'Lapidary', 'Siege-cracked Gems set as any gem.')),
  }),
});
export const SPECIALISATIONS = Object.freeze(Object.fromEntries(PROFESSIONS.map((p) => {
  const of = disciplinesOf(p.id).length ? disciplinesOf(p.id) : [p.id];
  return [p.id, Object.freeze(Object.fromEntries(SPEC_RANKS.map((r) => [r, Object.freeze(of.flatMap((d) => OWN_CHOICES[d][r]))])))];
})));
export const specDiscipline = (specId) => Object.keys(OWN_CHOICES).find((d) => SPEC_RANKS.some((r) => OWN_CHOICES[d][r].some((s) => s.id === specId))) ?? null;
export const specOk = (profession, rank, specId) => !!SPECIALISATIONS[trackOf(profession)]?.[rank]?.some((s) => s.id === specId && !s.later);
export const specOf = (profession, rank, specId) => SPECIALISATIONS[trackOf(profession)]?.[rank]?.find((s) => s.id === specId) ?? null;
/** @returns {{ 50: string|null, 100: string|null }} */
export function specsAt(row, nowS) {
  const out = { 50: row?.spec50 ?? null, 100: row?.spec100 ?? null };
  if (row?.respec_to && (row.respec_rank === 50 || row.respec_rank === 100)) {
    out[row.respec_rank] = row.respec_to;
  }
  return out;
}

export const DEEP_UNCONFIRMED_PER_DAY = 4;
export const STORES_MAX = 5000;
export const goneIn = (book, key, kind) => (typeof book?.gone === 'function' ? book.gone(key, kind) : book.taken(key, kind));
export function storesFullIn(book, material) {
  if (book.carrying?.() === true) return book.carryFull(material);
  const s = book.store?.(material) ?? { own: book.held(material) };
  return (s.own | 0) + (s.bought | 0) + (s.gold | 0) >= (book.state?.caps?.stores ?? STORES_MAX);
}
export const fullWordsIn = (book) => (book?.carrying?.() === true ? 'No room in your bag or pack' : 'Stores full');
export const WITHDRAW_MAX = 200;
export const PROF_OPS_MAX = 3600;
export const PROF_OPS_WINDOW_S = 3600;
export const HARVEST_LATE_S = 600;
export const HARVEST_EARLY_S = 60;
export const PROF_SWITCH = Object.freeze(['off', 'dev', 'on']);
export const profSwitchOf = (v) => (PROF_SWITCH.includes(v) ? v : 'off');
// A request id: an answer lost and asked again with the same id is answered again, never credited twice.
export const PROF_RID_RE = /^[A-Za-z0-9_-]{8,40}$/;

export const HERB_ACT = Object.freeze({ commonS: 0.8, steadyS: 2.5, steadyDeg: 3, moveM: 0.25, botanist: 1.5, wet: 0.8 });
export const BASKET_ACT = Object.freeze({ finds: 3, glintS: 1.0, masterGlintS: 1.4, gapS: 0.4 });
export const ACT_BANDS = Object.freeze([0.85, 1.0, 1.15, 1.3]);
export const actBand = (attribute) => ACT_BANDS[attributeBand(attribute)];
export const basketStep = (finds) => (finds >= 3 ? 1.5 : finds === 2 ? 1.25 : 1);

export const MATERIAL_FAMILIES = Object.freeze([
  Object.freeze(['metals', 'Ores and Metals']), Object.freeze(['wood', 'Wood']), Object.freeze(['herbs', 'Herbs']),
  Object.freeze(['hides', 'Hides and Cloth']), Object.freeze(['food', 'Food']), Object.freeze(['stone', 'Stone']),
  Object.freeze(['gems', 'Gems']), Object.freeze(['essences', 'Essences']), Object.freeze(['spoils', 'Spoils of War']),
  Object.freeze(['siege', 'Siege Works']),
]);
export const PLANT_GROUPS = Object.freeze({ p1: 'PlantIngredients1', p2: 'PlantIngredients2' });
// Equal to GROUP_TEMPLATE_INDICES in src/items/itemTemplatesData.js.
export const PLANT_GROUP_TEMPLATES = Object.freeze({
  p1: Object.freeze([8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 23, 25]),
  p2: Object.freeze([8, 9, 10, 11, 12, 13, 15, 16, 17, 21, 22, 24, 26, 27, 28, 29, 30, 31, 32]),
});
export const regionPlantGroup = (region) => (REGION_RACES[region] === 1 ? 'p2' : 'p1');
export function plantGroupFor(templateIndex, region) {
  const g = regionPlantGroup(region);
  if (PLANT_GROUP_TEMPLATES[g].includes(templateIndex)) return g;
  const other = g === 'p1' ? 'p2' : 'p1';
  return PLANT_GROUP_TEMPLATES[other].includes(templateIndex) ? other : null;
}
export const herbKey = (templateIndex, region) => {
  const g = plantGroupFor(templateIndex, region);
  return g ? `${g}:${templateIndex}` : null;
};
export const FOOD_KEYS = Object.freeze(['food:apple', 'food:orange', 'food:mushroom', 'food:egg', 'food:meat', 'food:fish']);

/** @type {ReadonlyArray<{ key: string, name: string, templateIndex: number, value: number, icon?: number, art?: readonly number[] }>} */
export const PANTRY = Object.freeze([
  Object.freeze({ key: 'food:grain', name: 'Grain', templateIndex: 705, value: 2, icon: 534 }),
  Object.freeze({ key: 'food:flour', name: 'Flour', templateIndex: 706, value: 3, icon: 534 }),
  Object.freeze({ key: 'food:milk', name: 'Milk', templateIndex: 707, value: 2, icon: 539 }),
  Object.freeze({ key: 'food:cheese', name: 'Cheese', templateIndex: 708, value: 5, icon: 534 }),
  Object.freeze({ key: 'food:honey', name: 'Honey', templateIndex: 709, value: 4, icon: 63 }),
  Object.freeze({ key: 'food:salt', name: 'Salt', templateIndex: 710, value: 2, icon: 531 }),
  Object.freeze({ key: 'food:boar', name: 'Boar Meat', templateIndex: 711, value: 4, icon: 538 }),
  Object.freeze({ key: 'food:bear', name: 'Bear Meat', templateIndex: 712, value: 5, icon: 538 }),
  Object.freeze({ key: 'food:crab', name: 'Crab Meat', templateIndex: 713, value: 3, icon: 535 }),
  Object.freeze({ key: 'food:corn', name: 'Corn', templateIndex: 714, value: 2, art: [301, 2] }),
  Object.freeze({ key: 'food:cabbage', name: 'Cabbage', templateIndex: 715, value: 2, art: [254, 24] }),
  Object.freeze({ key: 'food:tomato', name: 'Tomato', templateIndex: 716, value: 2, art: [213, 1] }),
  Object.freeze({ key: 'food:sunseed', name: 'Sunflower Seeds', templateIndex: 717, value: 3, art: [254, 12] }),
  Object.freeze({ key: 'food:berries', name: 'Berries', templateIndex: 718, value: 3, art: [254, 17] }),
  Object.freeze({ key: 'food:root', name: 'Desert Root', templateIndex: 719, value: 3, art: [254, 57] }),
  Object.freeze({ key: 'food:flax', name: 'Flax', templateIndex: 720, value: 3, art: [254, 15] }),
  Object.freeze({ key: 'food:gourd', name: 'Gourd', templateIndex: 721, value: 4, art: [213, 0] }),
  Object.freeze({ key: 'food:grapes', name: 'Grapes', templateIndex: 722, value: 4, art: [254, 16] }),
  Object.freeze({ key: 'food:cornmeal', name: 'Cornmeal', templateIndex: 723, value: 3, art: [205, 18] }),
  Object.freeze({ key: 'food:butter', name: 'Butter', templateIndex: 724, value: 4, art: [205, 29] }),
  Object.freeze({ key: 'food:cheesewheel', name: 'Aged Cheese', templateIndex: 725, value: 7, art: [205, 10] }),
  Object.freeze({ key: 'food:wine', name: 'Wine', templateIndex: 726, value: 8, art: [205, 13] }),
  Object.freeze({ key: 'food:oil', name: 'Pressed Oil', templateIndex: 727, value: 6, art: [205, 1] }),
  Object.freeze({ key: 'food:berrywine', name: 'Berry Wine', templateIndex: 728, value: 7, art: [205, 7] }),
  Object.freeze({ key: 'food:ale', name: 'Ale', templateIndex: 729, value: 5, art: [205, 0] }),
  Object.freeze({ key: 'food:mead', name: 'Mead', templateIndex: 730, value: 7, art: [205, 5] }),
  Object.freeze({ key: 'food:smokedmeat', name: 'Smoked Meat', templateIndex: 731, value: 6, art: [211, 40] }),
  Object.freeze({ key: 'food:smokedfish', name: 'Smoked Fish', templateIndex: 732, value: 6, art: [211, 9] }),
  Object.freeze({ key: 'food:truffle', name: 'Truffle', templateIndex: 740, value: 8, icon: 538 }),
]);
export const PANTRY_KEYS = Object.freeze(PANTRY.map((p) => p.key));
export const pantryOf = (/** @type {string} */ key) => PANTRY.find((p) => p.key === key) ?? null;
export const GROCER_STOCK = Object.freeze(['food:grain', 'food:milk', 'food:honey', 'food:salt'].map((key) => Object.freeze({ key, marks: pantryOf(key)?.value ?? 2, counter: 'grocers' })));

export const foodKey = (code, fruit) => (code === 2 ? (fruit === 'Apple' ? 'food:apple' : 'food:orange') : code === 3 ? 'food:mushroom' : code === 4 ? 'food:egg' : null);
export const TIER_VALUES = Object.freeze([1, 2, 4, 6, 9, 14, 40]);
export const HERB_VALUES = Object.freeze([1, 2, 5]);

/**
 * @typedef {{ key: string, family: string, tier: number, templateIndex: number, group?: string, name?: string,
 *   icon?: readonly number[]|null, dye?: string|null, value?: number }} MinedRow
 */
/** @returns {MinedRow} */
const dfu = (key, family, tier, group, templateIndex) => Object.freeze({ key, family, tier, group, templateIndex });
/** @returns {MinedRow} */
const made = (key, family, tier, templateIndex, name, icon, dye) => Object.freeze({ key, family, tier, templateIndex, name, icon, dye });

export const METALS = Object.freeze([
  dfu('metal:iron', 'metals', 1, 'MetalIngredients', 71), dfu('metal:tin', 'metals', 1, 'MetalIngredients', 66),
  dfu('metal:copper', 'metals', 1, 'MetalIngredients', 72), dfu('metal:lead', 'metals', 1, 'MetalIngredients', 70),
  dfu('metal:sulphur', 'metals', 1, 'MetalIngredients', 69), dfu('metal:lodestone', 'metals', 2, 'MetalIngredients', 68),
  dfu('metal:mercury', 'metals', 2, 'MetalIngredients', 65), dfu('metal:silver', 'metals', 3, 'MetalIngredients', 73),
  dfu('metal:gold', 'metals', 4, 'MetalIngredients', 74), dfu('metal:platinum', 'metals', 5, 'MetalIngredients', 75),
  dfu('metal:brass', 'metals', 2, 'MetalIngredients', 67),
]);
export const ICON_LODESTONE = Object.freeze([254, 66]);
export const ICON_IRON = Object.freeze([254, 63]);
export const ORES = Object.freeze([
  made('ore:moonstone', 'metals', 4, 610, 'Moonstone Ore', ICON_LODESTONE, 'Elven'),
  made('ore:dwarven', 'metals', 4, 611, 'Dwarven Scrap', ICON_LODESTONE, 'Dwarven'),
  made('ore:mithril', 'metals', 5, 612, 'Mithril Ore', ICON_LODESTONE, 'Mithril'),
  made('ore:adamantium', 'metals', 6, 613, 'Adamantium Ore', ICON_LODESTONE, 'Adamantium'),
  made('ore:ebony', 'metals', 6, 614, 'Ebony Ore', ICON_LODESTONE, 'Ebony'),
  made('ore:orichalcum', 'metals', 6, 615, 'Orichalcum Ore', ICON_LODESTONE, 'Orcish'),
  // BUNNYFALL (Dusk Dungeons): mined only in a Dusk Dungeon (net/dusk/duskLaw.js), at the top mining tier.
  made('ore:duskglass', 'metals', 7, 616, 'Duskglass Ore', ICON_LODESTONE, 'Duskglass'),
]);
export const INGOTS = Object.freeze([
  made('ingot:iron', 'metals', 1, 620, 'Iron Ingot', ICON_IRON, 'Iron'),
  made('ingot:steel', 'metals', 2, 621, 'Steel Ingot', ICON_IRON, 'Steel'),
  made('ingot:silver', 'metals', 3, 622, 'Silver Ingot', ICON_IRON, 'Silver'),
  made('ingot:moonstone', 'metals', 4, 623, 'Moonstone Ingot', ICON_IRON, 'Elven'),
  made('ingot:dwarven', 'metals', 4, 624, 'Dwarven Ingot', ICON_IRON, 'Dwarven'),
  made('ingot:mithril', 'metals', 5, 625, 'Mithril Ingot', ICON_IRON, 'Mithril'),
  made('ingot:adamantium', 'metals', 6, 626, 'Adamantium Ingot', ICON_IRON, 'Adamantium'),
  made('ingot:ebony', 'metals', 6, 627, 'Ebony Ingot', ICON_IRON, 'Ebony'),
  made('ingot:orichalcum', 'metals', 6, 628, 'Orichalcum Ingot', ICON_IRON, 'Orcish'),
  made('ingot:daedric', 'metals', 7, 629, 'Daedric Ingot', ICON_IRON, 'Daedric'),
  made('ingot:warforged', 'metals', 6, 630, 'Warforged Steel Ingot', ICON_IRON, 'Steel'),
  made('ingot:duskglass', 'metals', 7, 631, 'Duskglass Ingot', ICON_IRON, 'Duskglass'),
]);
export const STONES = Object.freeze([
  made('stone:rough', 'stone', 1, 673, 'Rough Stone', ICON_LODESTONE, null),
  made('stone:cut', 'stone', 2, 674, 'Cut Stone', ICON_LODESTONE, null),
]);
export const MORTAR = made('stone:mortar', 'stone', 2, 675, 'Mortar', ICON_LODESTONE, null);
export const ROUGH_STONE = STONES[0];
export const CUT_STONE = STONES[1];
export const MASONRY_TEMPLATES = Object.freeze([MORTAR]);
export const gemTierOfPrice = (price) => (price <= 10 ? 2 : price <= 50 ? 3 : price <= 100 ? 4 : price <= 250 ? 5 : 6);
// Equal to the gem rows' basePrice in src/characters/itemTemplates.json.
export const GEM_DFU_PRICES = Object.freeze({ ruby: 250, emerald: 425, sapphire: 375, diamond: 500, jade: 10, turquoise: 50, malachite: 25, amber: 100 });
export const GEMS = Object.freeze(GEM_IDS.map((kind, k) => dfu(`gem:${kind}`, 'gems', gemTierOfPrice(GEM_DFU_PRICES[kind]), 'Gems', k)));
export const GRADED_GEMS = Object.freeze(GEM_ROW_GRADES.flatMap((grade) => GEM_IDS.map((kind) => Object.freeze({
  ...dfu(`gem:${gemId(kind, grade)}`, 'gems', gemTierOfPrice(gradedGemPrice(GEM_DFU_PRICES[kind], grade)), 'Gems', /** @type {number} */ (gemTemplateOf(gemId(kind, grade)))),
  name: GEM_NAMES[gemId(kind, grade)],
}))));
export const DAEDRA_HEART = dfu('part:daedra-heart', 'hides', gemTierOfPrice(500), 'CreatureIngredients1', 53);
// BUNNYFALL (Dusk Dungeons): the Dusk Core, dropped in a Dusk Dungeon, the catalyst of a Duskglass ingot. Its
// template registers in professions/profTemplates.js.
export const DUSK_CORE = made('part:dusk-core', 'metals', 7, 632, 'Dusk Core', ICON_LODESTONE, 'Duskglass');
export const LOOSE_ONLY_KEYS = Object.freeze([...GRADED_GEMS, DAEDRA_HEART, DUSK_CORE].map((g) => g.key));
export const looseOnly = (key) => LOOSE_ONLY_KEYS.includes(key);
export const gemGradeOfKey = (key) => (typeof key !== 'string' || !key.startsWith('gem:') ? null : gemGrade(key.slice('gem:'.length)) ?? 'plain');
export const ICON_DIAMOND = Object.freeze([254, 3]);
export const SIEGE_GEM = made('gem:siege', 'gems', gemTierOfPrice(500), 678, 'Siege-cracked Gem', ICON_DIAMOND, null);
export const MINING_TEMPLATES = Object.freeze([...ORES, ...INGOTS, ...STONES]);

export const ICON_TWIGS = Object.freeze([254, 9]);
export const ICON_STAFF = Object.freeze([207, 7]);
export const ICON_ALOE = Object.freeze([254, 23]);
export const WOODS = Object.freeze([
  Object.freeze({ id: 'pine', name: 'Pine', tier: 1 }), Object.freeze({ id: 'oak', name: 'Oak', tier: 2 }),
  Object.freeze({ id: 'cherry', name: 'Cherry', tier: 3 }), Object.freeze({ id: 'teak', name: 'Teak', tier: 4 }),
  Object.freeze({ id: 'mahogany', name: 'Mahogany', tier: 5 }), Object.freeze({ id: 'ironwood', name: 'Ironwood', tier: 6 }),
  Object.freeze({ id: 'ghostwood', name: 'Ghostwood', tier: 6 }),
]);
export const LOGS = Object.freeze(WOODS.map((w, i) => made(`log:${w.id}`, 'wood', w.tier, 635 + i, `${w.name} Log`, ICON_TWIGS, null)));
export const PLANKS = Object.freeze(WOODS.map((w, i) => made(`plank:${w.id}`, 'wood', w.tier, 645 + i, `${w.name} Plank`, ICON_STAFF, 'Iron')));
export const woodOf = (key) => (typeof key === 'string' && /^(log|plank):[a-z]+$/.test(key) && WOODS.some((w) => w.id === key.slice(key.indexOf(':') + 1)) ? key.slice(key.indexOf(':') + 1) : null);
export const CHARCOAL = made('wood:charcoal', 'wood', 1, 652, 'Charcoal', ICON_LODESTONE, null);
export const RESIN = made('wood:resin', 'wood', 1, 653, 'Resin', ICON_ALOE, null);
export const HEARTWOOD = made('wood:heartwood', 'wood', 4, 654, 'Heartwood', ICON_TWIGS, null);
export const WOOD_TEMPLATES = Object.freeze([...LOGS, ...PLANKS, CHARCOAL, RESIN, HEARTWOOD]);
export const RAM_KIT = Object.freeze({ ...made('work:ram', 'siege', 5, 690, 'Ram Kit', ICON_IRON, null), value: 108 });

export const ICON_HAIR = Object.freeze([254, 55]);
export const ICON_WRAPPINGS = Object.freeze([254, 41]);
export const ICON_SCALES = Object.freeze([254, 37]);
export const ICON_FEATHER = Object.freeze([254, 53]);
export const ICON_GARMENT = Object.freeze([204, 0]);
const MOB = Object.freeze({
  Rat: 0, GiantBat: 3, GrizzlyBear: 4, SabertoothTiger: 5, Spider: 6, Slaughterfish: 11, Harpy: 13, GiantScorpion: 20,
  Dragonling: 34, DragonlingAlternate: 40, Dreugh: 41,
});
const DEX = Object.freeze({
  Bat: 260, Wolf: 262, SnowWolf: 263, Dog: 267, BloodSpider: 271, Boar: 278, LandDreugh: 279, MountainLion: 280, Mudcrab: 281,
});
export const PARTS = Object.freeze([
  dfu('part:tooth', 'hides', gemTierOfPrice(8), 'MiscellaneousIngredients1', 56),
  dfu('part:venom', 'hides', gemTierOfPrice(22), 'CreatureIngredients1', 41),
  dfu('part:stinger', 'hides', gemTierOfPrice(25), 'CreatureIngredients2', 47),
  dfu('part:dragonscale', 'hides', gemTierOfPrice(375), 'CreatureIngredients2', 46),
]);
/** @typedef {MinedRow & { foes: readonly number[], part: string|null, meat: string|null, cures: string|null }} HideRow */
/** @returns {HideRow} */
const hide = (key, templateIndex, name, tier, icon, foes, part, meat, cures) =>
  Object.freeze({ ...made(key, 'hides', tier, templateIndex, name, icon, null), foes: Object.freeze(foes), part, meat, cures });
export const HIDES = Object.freeze([
  hide('hide:rat', 655, 'Rat Pelt', 1, ICON_HAIR, [MOB.Rat], null, 'food:meat', 'leather:cured'),
  hide('hide:bat', 656, 'Bat Leather', 2, ICON_HAIR, [MOB.GiantBat, DEX.Bat], null, 'food:meat', 'leather:cured'),
  hide('hide:bear', 657, 'Bear Hide', 2, ICON_HAIR, [MOB.GrizzlyBear], 'part:tooth', 'food:bear', 'leather:cured'),
  hide('hide:tiger', 658, 'Tiger Pelt', 3, ICON_HAIR, [MOB.SabertoothTiger, DEX.MountainLion], 'part:tooth', 'food:meat', 'leather:cured'),
  hide('hide:spider', 659, 'Spider Silk', 3, ICON_WRAPPINGS, [MOB.Spider, DEX.BloodSpider], 'part:venom', 'food:meat', null),
  hide('hide:scorpion', 660, 'Scorpion Chitin', 4, ICON_SCALES, [MOB.GiantScorpion], 'part:stinger', 'food:meat', 'leather:hardened'),
  hide('hide:slaughterfish', 661, 'Slaughterfish Scales', 4, ICON_SCALES, [MOB.Slaughterfish], null, 'food:fish', 'leather:hardened'),
  hide('hide:harpy', 662, 'Harpy Feathers', 5, ICON_FEATHER, [MOB.Harpy], null, null, null),
  hide('hide:dreugh', 663, 'Dreugh Shell', 5, ICON_SCALES, [MOB.Dreugh, DEX.LandDreugh], null, null, 'leather:hardened'),
  hide('hide:dragonling', 664, 'Dragonling Scale', 6, ICON_SCALES, [MOB.Dragonling, MOB.DragonlingAlternate], 'part:dragonscale', null, 'leather:hardened'),
  hide('hide:wolf', 681, 'Wolf Pelt', 2, ICON_HAIR, [DEX.Wolf, DEX.SnowWolf, DEX.Dog], 'part:tooth', 'food:meat', 'leather:cured'),
  hide('hide:boar', 682, 'Boar Hide', 2, ICON_HAIR, [DEX.Boar], 'part:tooth', 'food:boar', 'leather:cured'),
  hide('hide:mudcrab', 683, 'Mudcrab Chitin', 1, ICON_SCALES, [DEX.Mudcrab], null, 'food:crab', 'leather:cured'),
]);
export const hideOfFoe = (mobileType) => (Number.isSafeInteger(mobileType) ? HIDES.find((h) => h.foes.includes(mobileType)) ?? null : null);
export const BEAR_HIDE = HIDES[2];
export const CURED_LEATHER = made('leather:cured', 'hides', 2, 665, 'Cured Leather', ICON_GARMENT, null);
export const HARDENED_LEATHER = made('leather:hardened', 'hides', 5, 666, 'Hardened Leather', ICON_GARMENT, null);
export const LINEN = made('cloth:linen', 'hides', 1, 668, 'Linen Bolt', ICON_GARMENT, null);
export const WOOL = made('cloth:wool', 'hides', 2, 669, 'Wool Bolt', ICON_GARMENT, null);
export const SILK = made('cloth:silk', 'hides', 4, 670, 'Silk Bolt', ICON_GARMENT, null);
export const STANDARD_SILK = made('cloth:standard', 'hides', 5, 671, "Standard-bearer's Silk", ICON_GARMENT, null);
export const CLOTHS = Object.freeze([LINEN, WOOL, SILK, STANDARD_SILK]);
export const HIDE_TEMPLATES = Object.freeze([...HIDES, CURED_LEATHER, HARDENED_LEATHER, ...CLOTHS]);

export const HIGH_HIDES_PER_DAY = 3;
export const HIGH_HIDE_TIER = 5;
export const PART_CHANCE = 0.25;
export const TROPHY_HUNTER = 'trophy-hunter';
export const trophyHunted = ({ spec100, tier, clean }) => spec100 === TROPHY_HUNTER && clean === true && tier >= HIGH_HIDE_TIER;
export const BUTCHERY = Object.freeze({ meat: 1, butcher: 2 });
export const HIDE_YIELD = 1;
export const ACT_YIELD_MAX = 1.5;
export const TRACKER_M = 100;
export const SKINNING_KNIFE = Object.freeze({ templateIndex: 603, name: 'Skinning Knife', weight: 0.5, hitPoints: 50, price: 100, rarity: 10, icon: Object.freeze([207, 5]) });
export const KNIFE_CHECKS = Object.freeze(['town', 'sea', 'enemies', 'encumbered']);
export const KNIFE_REFUSALS = Object.freeze({
  town: 'You cannot skin in a settlement!', sea: 'You cannot skin out here!',
  enemies: 'You cannot skin with enemies nearby!', encumbered: 'You cannot skin when fully encumbered!',
});
export const KNIFE_WHERE = Object.freeze(['town', 'sea']);
export const KNIFE_WHERE_WORDS = Object.freeze({ town: 'not in a settlement', sea: 'not out here' });
export const GROUND_WHERE = Object.freeze(['town']);
export const GROUND_WHERE_WORDS = Object.freeze({ town: 'not in a settlement' });

export const FISH_KEY = 'food:fish';
export const PEARL = dfu('gem:pearl', 'gems', gemTierOfPrice(150), 'MiscellaneousIngredients2', 77);
export const SLAUGHTERFISH_SCALES = 'hide:slaughterfish';
export const HAUL_YIELD = Object.freeze([1, 2]);
export const SCHOOL_FISH = Object.freeze({ plain: 1, netter: 2 });
export const SCHOOL_HAULS_DAY = 40;
export const FISH_CHANCE = Object.freeze({ pearl: 1 / 50, slaughterfish: 1 / 100, trophy: 1 / 200, pearlDiver: 3, deepSea: 2 });
export const haulTier = (rank) => topTierOf(rank);
export const FISH_ACT = Object.freeze({
  windMinS: 0.3, windMaxS: 1.5, throwMinM: 3, throwMaxM: 12, waitMinS: 5, waitMaxS: 30, tugS: 0.6, angler: 1.4,
  bandLo: 0.2, bandHi: 0.3, haulS: 20, slipS: 2, fillS: 6, rise: 0.9, fall: 0.7, drift: 0.35,
});
export const fishBand = (rank) => FISH_ACT.bandLo + (FISH_ACT.bandHi - FISH_ACT.bandLo) * Math.max(0, Math.min(1, rank / PROF_RANK_MAX));
export const tugWindow = (angler = false) => FISH_ACT.tugS * (angler ? FISH_ACT.angler : 1);
export const waitMult = (hour, storm = false) => (hour === 7 || hour === 17 ? 0.5 : 1) * (storm ? 2 : 1);
export const throwM = (s) => {
  const t = Math.max(0, Math.min(1, (s - FISH_ACT.windMinS) / (FISH_ACT.windMaxS - FISH_ACT.windMinS)));
  return FISH_ACT.throwMinM + t * (FISH_ACT.throwMaxM - FISH_ACT.throwMinM);
};

export const ICON_ECTOPLASM = Object.freeze([254, 39]);
const reagent = (key, group, templateIndex, price, value) => Object.freeze({ ...dfu(key, 'essences', gemTierOfPrice(price), group, templateIndex), value });
export const REAGENTS = Object.freeze([
  reagent('reagent:werewolf-blood', 'CreatureIngredients1', 33, 25, 5),
  reagent('reagent:fairy-dragon-scales', 'CreatureIngredients1', 35, 90, 18),
  reagent('reagent:unicorn-horn', 'CreatureIngredients3', 37, 200, 40),
  reagent('reagent:ectoplasm', 'CreatureIngredients1', 39, 60, 12),
  reagent('reagent:troll-blood', 'CreatureIngredients1', 42, 20, 4),
  reagent('reagent:snake-venom', 'CreatureIngredients1', 43, 10, 2),
  reagent('reagent:mummy-wrappings', 'CreatureIngredients2', 49, 40, 8),
  reagent('reagent:saint-hair', 'CreatureIngredients1', 54, 200, 40),
  reagent('reagent:small-tooth', 'MiscellaneousIngredients1', 58, 2, 1),
  reagent('reagent:pure-water', 'MiscellaneousIngredients1', 59, 25, 5),
  reagent('reagent:rain-water', 'MiscellaneousIngredients1', 60, 10, 2),
  reagent('reagent:orc-blood', 'CreatureIngredients1', 61, 20, 4),
  reagent('reagent:elixir-vitae', 'MiscellaneousIngredients1', 62, 30, 6),
  reagent('reagent:nectar', 'MiscellaneousIngredients1', 63, 15, 3),
  reagent('reagent:ichor', 'MiscellaneousIngredients1', 64, 20, 4),
  reagent('reagent:ivory', 'MiscellaneousIngredients2', 76, 13, 3),
]);
export const ARCANE_ESSENCE = made('essence:arcane', 'essences', 3, 680, 'Arcane Essence', ICON_ECTOPLASM, null);
export const ESSENCE_TEMPLATES = Object.freeze([ARCANE_ESSENCE]);
export const ALCHEMY_FEE = 25;
export const ENCHANT_FEE = 50;

export const OAK_PLANK = PLANKS[1];
export const PINE_PLANK = PLANKS[0];
const stock = (counter) => (m) => Object.freeze({ key: m.key, marks: 2 * TIER_VALUES[m.tier - 1], counter });
export const SMITH_STOCK = Object.freeze([CURED_LEATHER, OAK_PLANK, PINE_PLANK, CHARCOAL].map(stock('smith')));
export const FURNISHER_STOCK = Object.freeze([LINEN].map(stock('furnisher')));
export const WEAVERS_STOCK = Object.freeze([
  Object.freeze({ key: LINEN.key, marks: 2, counter: 'weavers' }), Object.freeze({ key: WOOL.key, marks: 3, counter: 'weavers' }),
]);
export const APOTHECARY_STOCK = Object.freeze(REAGENTS.map((r) => Object.freeze({ key: r.key, marks: /** @type {number} */ (r.value), counter: 'apothecaries' })));
export const COUNTER_ONLY = Object.freeze([LINEN.key, WOOL.key, ...REAGENTS.map((r) => r.key)]);
const DFU_ROWS = new Map([...METALS, ...GEMS, PEARL, ...PARTS, ...REAGENTS].map((m) => [m.templateIndex, m]));
// Herb keys read `p1:<template>` or `p2:<template>` by plant group; other ingredients use their own row key.
export function ingredientKeys(templateIndex) {
  const herbs = ['p1', 'p2'].filter((g) => PLANT_GROUP_TEMPLATES[g].includes(templateIndex)).map((g) => `${g}:${templateIndex}`);
  if (herbs.length) return herbs;
  const row = DFU_ROWS.get(templateIndex);
  return row ? [row.key] : [];
}
export const INGREDIENT_KEYS = Object.freeze([
  ...['p1', 'p2'].flatMap((g) => PLANT_GROUP_TEMPLATES[/** @type {'p1'|'p2'} */ (g)].map((t) => `${g}:${t}`)), ...[...DFU_ROWS.values()].map((m) => m.key),
]);
export function keyTemplate(key) {
  if (typeof key !== 'string') return null;
  const m = /^(p1|p2):(0|[1-9]\d{0,2})$/.exec(key);
  if (m) return PLANT_GROUP_TEMPLATES[m[1]].includes(Number(m[2])) ? Number(m[2]) : null;
  for (const row of DFU_ROWS.values()) if (row.key === key) return row.templateIndex;
  return null;
}
export const STOCKS = Object.freeze([...SMITH_STOCK, ...FURNISHER_STOCK, ...WEAVERS_STOCK, ...APOTHECARY_STOCK, ...GROCER_STOCK]);
export const stockOf = (key) => STOCKS.find((s) => s.key === key) ?? null;
export const STOCK_MAX = 100;
export const NO_PACK_FORM = Object.freeze(['work:ram', 'essence:arcane']);
export const withdrawable = (key) => !NO_PACK_FORM.includes(key);
const MINED = new Map([...METALS, ...ORES, ...INGOTS, ...STONES, ...GEMS, SIEGE_GEM, PEARL, ...WOOD_TEMPLATES, ...HIDE_TEMPLATES, ...PARTS, ...MASONRY_TEMPLATES, RAM_KIT, ...REAGENTS, ARCANE_ESSENCE].map((m) => [m.key, m]));
const LOOSE = new Map([...GRADED_GEMS, DAEDRA_HEART, DUSK_CORE].map((m) => [m.key, m]));
export const minedMaterial = (key) => MINED.get(key) ?? LOOSE.get(key) ?? null;
export const MINED_KEYS = Object.freeze([...MINED.keys()]);

/**
 * @param {string} key
 * @param {(templateIndex: number) => number|null} herbTier
 * @returns {{ key: string, family: string, tier: number, value: number, group?: string, templateIndex?: number }|null}
 */
export function materialOf(key, herbTier) {
  if (typeof key !== 'string') return null;
  const m = /^(p1|p2):(0|[1-9]\d{0,2})$/.exec(key);
  if (m) {
    const templateIndex = Number(m[2]);
    if (!PLANT_GROUP_TEMPLATES[m[1]].includes(templateIndex)) return null;
    const tier = herbTier(templateIndex);
    if (!tier) return null;
    return { key, family: 'herbs', tier, value: HERB_VALUES[tier - 1], group: PLANT_GROUPS[m[1]], templateIndex };
  }
  if (FOOD_KEYS.includes(key)) return { key, family: 'food', tier: 1, value: TIER_VALUES[0] };
  if (PANTRY_KEYS.includes(key)) return { key, family: 'food', tier: 1, value: TIER_VALUES[0], templateIndex: /** @type {any} */ (pantryOf(key)).templateIndex };
  const r = MINED.get(key) ?? LOOSE.get(key);
  if (r) return { key, family: r.family, tier: r.tier, value: r.value ?? TIER_VALUES[r.tier - 1], ...(r.group ? { group: r.group } : {}), templateIndex: r.templateIndex };
  return null;
}
export const professionOfFamily = (family) => (family === 'herbs' || family === 'food' ? 'herbalism'
  : family === 'metals' || family === 'stone' || family === 'gems' ? 'mining' : family === 'wood' ? 'logging' : null);

export const strikesFor = (tier) => (tier <= 2 ? 4 : tier <= 4 ? 5 : 7);
export const MINE_ACT = Object.freeze({ points: 5, glintS: 1.2, masterGlintS: 2.0, radiusDeg: 2.5, swingS: 0.45, spreadYawDeg: 7, spreadPitchDeg: 4 });
export const glintsMax = (tier) => Math.ceil(strikesFor(tier) / 2);
export const GEM_CHANCE = 0.03;
export const PROSPECTOR_GEM = 1.5;
export const DEEP_DELVER_MULT = 2;
export const CUT_RATIO = 2;
export const pickAxeBand = ({ intelligence, agility }) => actBand(Math.trunc((intelligence + agility) / 2));

export const chopsFor = (tier, lumberjack = false) => Math.max(3, (tier <= 2 ? 5 : tier <= 4 ? 6 : 8) - (lumberjack ? 2 : 0));
export const CHOP_ACT = Object.freeze({ ringS: 0.9, ringFrom: 3, ringTo: 0.5, bandNovice: 0.12, bandMaster: 0.2, swingS: 0.45, creakAt: 0.5 });
export const ringBand = (rank, band = 1) => (CHOP_ACT.bandNovice + (CHOP_ACT.bandMaster - CHOP_ACT.bandNovice) * Math.max(0, Math.min(100, rank)) / 100) * band;
export const cutsMax = (tier, lumberjack = false) => Math.ceil(chopsFor(tier, lumberjack) / 2);
export const woodAxeBand = ({ intelligence, strength }) => actBand(Math.trunc((intelligence + strength) / 2));
export const HEARTWOOD_CHANCE = 0.02;
export const FORESTER_MULT = 2;
export const RESIN_CHANCE = 0.25;
export const CHARCOAL_BURNER_RESIN = 2;
export const CHARCOAL_BURNER_PER = 3;

export const TRACE_ACT = Object.freeze({
  minPoints: 5, maxPoints: 9, spanYawDeg: 14, spanPitchDeg: 3, startDeg: 2.5, tolDeg: 3, masterWiden: 0.5,
  stepDeg: 0.25, minS: 0.6, maxS: 6, clean: 0.8, torn: 0.4, gentleS: 1.2, tracker: 1.5,
});
export const tracePoints = (tier) => Math.max(TRACE_ACT.minPoints, Math.min(TRACE_ACT.maxPoints, 4 + (tier | 0)));
export const traceTolerance = (rank, band = 1, tracker = false) => TRACE_ACT.tolDeg * band * (tracker ? TRACE_ACT.tracker : 1)
  * (1 + TRACE_ACT.masterWiden * Math.max(0, Math.min(100, rank)) / 100);
export const knifeBand = ({ intelligence, agility }) => actBand(Math.trunc((intelligence + agility) / 2));

export const SMELT_MAX = 100;
export const FORGE_FEE = 50;
export const WORKBENCH_FEE = 50;
export const LOOM_FEE = 50;
export const MASON_FEE = 50;
export const COOK_FIRE = Object.freeze({ kind: 'fire', fee: 0 });
export const JEWEL_FEE = 50;
const recipe = (id, out, inputs, { station = 'forge', per = 1, more = null, xp = 'smithing', embers = 0 } = {}) =>
  Object.freeze({ id, out, inputs: Object.freeze(inputs.map(([key, n, catalyst]) => Object.freeze(catalyst === true ? { key, n, catalyst: true } : { key, n }))), station, per, more, xp, ...(embers > 0 ? { embers } : {}) });
const QUARTERMASTER = Object.freeze({ profession: 'smithing', spec: 'quartermaster', per: 2 });
const ingot = (id, inputs, opts = {}) => recipe(id, id, inputs, { more: QUARTERMASTER, ...opts });
export const DAEDRIC_EMBERS = 1;
export const workEmbers = (r, count) => (Number.isSafeInteger(r?.embers) && r.embers > 0 && Number.isSafeInteger(count) && count > 0 ? r.embers * count : 0);
export const SMELT_RECIPES = Object.freeze([
  ingot('ingot:iron', [['metal:iron', 2]]),
  ingot('ingot:steel', [['ingot:iron', 1], ['wood:charcoal', 1]]),
  ingot('ingot:silver', [['metal:silver', 2]]),
  recipe('metal:brass', 'metal:brass', [['metal:copper', 1], ['metal:tin', 1]]),
  ingot('ingot:moonstone', [['ore:moonstone', 2]]),
  ingot('ingot:dwarven', [['ore:dwarven', 2]]),
  ingot('ingot:mithril', [['ore:mithril', 2]]),
  ingot('ingot:adamantium', [['ore:adamantium', 2]]),
  ingot('ingot:ebony', [['ore:ebony', 2]]),
  ingot('ingot:orichalcum', [['ore:orichalcum', 2]]),
  ingot('ingot:daedric', [['ingot:ebony', 1], [DAEDRA_HEART.key, 1, true]]),
  ingot('ingot:duskglass', [['ore:duskglass', 2], [DUSK_CORE.key, 1, true]]),
]);
export const BURN_RECIPES = Object.freeze(LOGS.map((l) => recipe(`burn:${woodOf(l.key)}`, CHARCOAL.key, [[l.key, 1]],
  { more: Object.freeze({ profession: 'logging', spec: 'charcoal-burner', per: CHARCOAL_BURNER_PER }), xp: null })));
export const SAW_RECIPES = Object.freeze(LOGS.map((l) => recipe(`saw:${woodOf(l.key)}`, `plank:${woodOf(l.key)}`, [[l.key, 1]],
  { station: 'workbench', per: 2, more: Object.freeze({ profession: 'logging', spec: 'timberwright', per: 3 }), xp: null })));
export const CURE_RECIPES = Object.freeze(HIDES.filter((h) => h.cures).sort((a, b) => a.tier - b.tier || Number(a === BEAR_HIDE) - Number(b === BEAR_HIDE)).map((h) => recipe(`cure:${h.key.slice('hide:'.length)}`, /** @type {string} */ (h.cures), [[h.key, 2]],
  { station: 'loom', more: Object.freeze({ profession: 'hunting', spec: 'tanner', per: 2, rank: 50 }), xp: null })));
export const LINEN_FIBRE = 12;
export const LINEN_IN = 2;
export const WOOL_FURS = Object.freeze(['hide:rat', 'hide:wolf', 'hide:boar', 'hide:bear', 'hide:tiger']);
export const SPIN_IN = 2;
export const WEAVE_RECIPES = Object.freeze([
  recipe('weave:silk', SILK.key, [['hide:spider', 3]], { station: 'loom', xp: null }),
  ...Object.keys(PLANT_GROUPS).map((g) => recipe(`weave:linen-${g === 'p1' ? 'north' : 'south'}`, LINEN.key, [[`${g}:${LINEN_FIBRE}`, LINEN_IN]], { station: 'loom', xp: null })),
]);
export const SPIN_RECIPES = Object.freeze(WOOL_FURS.map((k) => recipe(`spin:${k.slice('hide:'.length)}`, WOOL.key, [[k, SPIN_IN]], { station: 'loom', xp: null })));
export const MORTAR_BATCH = 10;
const QUARRYMAN = Object.freeze({ profession: 'masonry', spec: 'quarryman', per: 2, rank: 50 });
const masonWork = (id, out, inputs, tier, opts = {}) => Object.freeze({
  ...recipe(id, out, inputs, { station: 'mason', xp: 'masonry', ...opts }), tier, rank: TIER_RANKS[tier - 1], act: 'chisel',
});
export const MASON_RECIPES = Object.freeze([
  masonWork('cut:stone', CUT_STONE.key, [[ROUGH_STONE.key, CUT_RATIO]], ROUGH_STONE.tier, { more: QUARRYMAN }),
  masonWork('mix:mortar', MORTAR.key, [['metal:sulphur', 1], ['metal:lead', 1], [ROUGH_STONE.key, 5]], MORTAR.tier, { per: MORTAR_BATCH }),
]);
export const TRANSMUTE_LADDER = Object.freeze(['metal:tin', 'metal:copper', 'metal:silver', 'metal:gold', 'metal:platinum']);
export const TRANSMUTER = Object.freeze({ profession: 'alchemy', rank: 100, id: 'transmuter' });
export const TRANSMUTE_IN = 2;
export const TRANSMUTE_MERCURY = 1;
export const TRANSMUTE_RECIPES = Object.freeze(TRANSMUTE_LADDER.slice(0, -1).map((from, i) => Object.freeze({
  ...recipe(`transmute:${from.slice('metal:'.length)}`, TRANSMUTE_LADDER[i + 1], [[from, TRANSMUTE_IN], ['metal:mercury', TRANSMUTE_MERCURY]], { station: 'alchemy', xp: null }),
  spec: TRANSMUTER,
})));
// BUNNYFALL (rain catching): rain water boiled and caught again at an alchemy station comes out as Pure Water.
export const DISTIL_IN = 2;
export const DISTIL_RECIPES = Object.freeze([
  recipe('distil:water', 'reagent:pure-water', [['reagent:rain-water', DISTIL_IN]], { station: 'alchemy', xp: null }),
]);
export const workSpecOk = (r, specs) => !r?.spec || specs?.[r.spec.rank] === r.spec.id;
export const WORK_RECIPES = Object.freeze([...SMELT_RECIPES, ...BURN_RECIPES, ...SAW_RECIPES, ...CURE_RECIPES, ...WEAVE_RECIPES, ...SPIN_RECIPES, ...MASON_RECIPES, ...TRANSMUTE_RECIPES, ...DISTIL_RECIPES]);
export const smeltRecipe = (id) => WORK_RECIPES.find((r) => r.id === id) ?? null;
export const EMBER_MADE = Object.freeze([...new Set(WORK_RECIPES.filter((r) => workEmbers(r, 1) > 0).map((r) => r.out))]);
export const workOpen = (r, rank) => !!r && rank >= (r.rank ?? 0);
export const workSpecRank = (r) => r.more?.rank ?? 100;
export const workPer = (r, specsAt = {}) => (r.more && specsAt?.[r.more.profession] === r.more.spec ? r.more.per : r.per);
export function smeltXp(tier, units, rank = 0) {
  const xp = 10 * tier * units;
  return tier < topTierOf(rank) - 2 ? Math.floor(xp / 4) : xp;
}
/** @returns {{ own: number, bought: number }} */
export function smeltOrigin(r, count, bought) {
  let b = 0;
  r.inputs.forEach((inp, i) => { if (!inp.catalyst) b = Math.max(b, Math.ceil(Math.min(Math.max(0, bought[i] ?? 0), inp.n * count) / inp.n)); });
  b = Math.min(count, b);
  return { own: count - b, bought: b };
}
export function craftLimitOf(tracks, profession) {
  const own = [...(tracks ?? [])].find((v) => v?.profession === trackOf(profession));
  return { cap: PROF_XP_MAX, room: Math.max(0, PROF_XP_MAX - (Number(own?.xp) || 0)) };
}
export const creditedXp = (earned, room) => Math.max(0, Math.min(Number(earned) || 0, room));

export const BUILDER_STONE_OFF_PCT = 25;
export const isBuilder = (specs) => specs?.[50] === 'builder';
export function fortificationStone(need, builder = false) {
  if (!Number.isSafeInteger(need) || need <= 0) return 0;
  return builder ? Math.ceil((need * (100 - BUILDER_STONE_OFF_PCT)) / 100) : need;
}
export function fortificationNeeds(needs, builder = false) {
  const out = {};
  for (const [key, n] of Object.entries(needs ?? {})) out[key] = minedMaterial(key)?.family === 'stone' ? fortificationStone(n, builder) : n;
  return out;
}
export const FORTIFIER_SAVES_A_SEASON = 1;
export const FORTIFIER_WORK = 'walls';
export const isFortifier = (specs) => specs?.[100] === 'fortifier';
export const isSiegewright = (specs) => specs?.[100] === 'siegewright';
export const fortifierReady = (saves = 0) => (Number.isSafeInteger(saves) ? saves : FORTIFIER_SAVES_A_SEASON) < FORTIFIER_SAVES_A_SEASON;
export function wallsOnCapture(tier, { fortifier = false, saves = 0 } = {}) {
  const t = Number.isSafeInteger(tier) && tier > 0 ? tier : 0;
  if (t === 0) return { tier: 0, saved: false };
  if (fortifier === true && fortifierReady(saves)) return { tier: t, saved: true };
  return { tier: t - 1, saved: false };
}

export const courtWritCount = (active) => 6 * Math.max(1, Math.ceil(Math.max(0, Number(active) || 0) / 100));
export const COURT_WRITS_PER_DAY = 3;
export const WRIT_UNITS = Object.freeze({
  1: Object.freeze([20, 50]), 2: Object.freeze([10, 40]), 3: Object.freeze([10, 30]), 4: Object.freeze([10, 30]),
  5: Object.freeze([10, 20]), 6: Object.freeze([10, 20]), 7: Object.freeze([10, 10]),
});
export const writPay = (units, value) => (units * value * 6) / 5;
export const writRenown = (tier, units) => renownRate((25 * tier * units) / 10);
export const WRIT_TIER_WEIGHTS = Object.freeze([40, 25, 15, 10]);
