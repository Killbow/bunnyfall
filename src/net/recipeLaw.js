// @ts-check
// Recipe law shared by the client and the account service (server-account/src/professions.js); pure.
import { CROSSBOW_TEMPLATE } from '../characters/crossbowIds.js';
import {
  INGOTS, TIER_RANKS, topTierOf, actBand, minedMaterial, WOODS, PINE_PLANK, RESIN, HEARTWOOD, LINEN, WOOL, BEAR_HIDE, CLOTHS, HIDES,
  CURED_LEATHER, HARDENED_LEATHER, SKINNING_KNIFE, COUNTER_ONLY, CUT_STONE, MORTAR, PROF_RANK_MAX,
  GEMS, PEARL, SIEGE_GEM,
  GRADED_GEMS, gemGradeOfKey,
  WORK_RECIPES, trackOf, ingredientKeys,
} from './professionLaw.js';
import { GEM_GRADE_PRICE } from '../items/gemGrades.js';
import { POTION_RECIPES } from '../items/potionRecipes.js';
import { GROUP_TEMPLATE_INDICES } from '../items/itemTemplatesData.js';
import { CLOTHING_DYES } from '../characters/dyes.js';
import { GADGET } from '../systems/gadgets/gadgetIds.js';
import { textCaught } from './nameFilter.js';

export const INGOT_MATERIAL = Object.freeze({
  'ingot:iron': 0, 'ingot:steel': 1, 'ingot:silver': 2, 'ingot:moonstone': 3, 'ingot:dwarven': 4, 'ingot:mithril': 5,
  'ingot:adamantium': 6, 'ingot:ebony': 7, 'ingot:orichalcum': 8, 'ingot:daedric': 9, 'ingot:warforged': 7,
  'ingot:duskglass': 9,
});
const METAL_WORDS = Object.freeze(['Iron', 'Steel', 'Silver', 'Elven', 'Dwarven', 'Mithril', 'Adamantium', 'Ebony', 'Orcish', 'Daedric']);
export const WARFORGED = 'ingot:warforged';
// BUNNYFALL (Dusk Dungeons): Duskglass pieces stand on Daedric's material with one step more (items/duskglassGear.js).
export const DUSKGLASS = 'ingot:duskglass';
// Metals of our own, sitting on a classic material: never a repair kit's metal or a material upgrade's.
export const OWN_METALS = Object.freeze([WARFORGED, DUSKGLASS]);
const OWN_METAL_WORDS = Object.freeze({ [WARFORGED]: 'Warforged', [DUSKGLASS]: 'Duskglass' });
export const ARMOR_LEATHER = 0x0000;
export const ARMOR_CHAIN = 0x0100;
export const ARMOR_PLATE = 0x0200;

const TIN = 'metal:tin', COPPER = 'metal:copper', LEATHER = 'leather:cured', OAK = 'plank:oak', PINE = 'plank:pine';
/**
 * @typedef {{ id: string, name: string, kind: 'weapon'|'plate'|'shield'|'chain'|'tool'|'kit', templateIndex: number,
 *   ingots: number, also: readonly (readonly [string, number])[] }} Product
 */
/** @returns {Product} */
const product = (id, name, kind, templateIndex, ingots, also = []) => Object.freeze({ id, name, kind, templateIndex, ingots, also: Object.freeze(also.map((a) => Object.freeze(a))) });
export const WEAPON_PRODUCTS = Object.freeze([
  product('dagger', 'Dagger', 'weapon', 113, 1, [[TIN, 1]]), product('tanto', 'Tanto', 'weapon', 114, 1, [[TIN, 1]]),
  product('shortsword', 'Shortsword', 'weapon', 116, 2, [[TIN, 1]]), product('wakizashi', 'Wakizashi', 'weapon', 117, 2, [[TIN, 1]]),
  product('broadsword', 'Broadsword', 'weapon', 118, 3, [[COPPER, 1], [LEATHER, 1]]),
  product('saber', 'Saber', 'weapon', 119, 3, [[COPPER, 1], [LEATHER, 1]]),
  product('longsword', 'Longsword', 'weapon', 120, 3, [[COPPER, 1], [LEATHER, 1]]),
  product('katana', 'Katana', 'weapon', 121, 3, [[COPPER, 1], [LEATHER, 1]]),
  product('mace', 'Mace', 'weapon', 124, 3, [[COPPER, 1], [LEATHER, 1]]),
  product('flail', 'Flail', 'weapon', 125, 3, [[COPPER, 1], [LEATHER, 1]]),
  product('warhammer', 'Warhammer', 'weapon', 126, 4, [[COPPER, 1], [OAK, 1]]),
  product('battleaxe', 'Battle Axe', 'weapon', 127, 4, [[COPPER, 1], [OAK, 1]]),
  product('waraxe', 'War Axe', 'weapon', 128, 4, [[COPPER, 1], [OAK, 1]]),
  product('claymore', 'Claymore', 'weapon', 122, 5, [[COPPER, 1], [LEATHER, 1]]),
  product('daikatana', 'Dai-katana', 'weapon', 123, 5, [[COPPER, 1], [LEATHER, 1]]),
  product('archersaxe', "Archer's Axe", 'weapon', 513, 3, [[COPPER, 1], [OAK, 1]]),
  product('lightflail', 'Light Flail', 'weapon', 514, 2, [[COPPER, 1], [LEATHER, 1]]),
]);
export const PLATE = Object.freeze([
  product('cuirass', 'Cuirass', 'plate', 102, 6, [[LEATHER, 2]]), product('greaves', 'Greaves', 'plate', 104, 4, [[LEATHER, 1]]),
  product('helm', 'Helm', 'plate', 107, 2, [[LEATHER, 1]]), product('lpauldron', 'Left Pauldron', 'plate', 105, 2, [[LEATHER, 1]]),
  product('rpauldron', 'Right Pauldron', 'plate', 106, 2, [[LEATHER, 1]]), product('gauntlets', 'Gauntlets', 'plate', 103, 2, [[LEATHER, 1]]),
  product('boots', 'Boots', 'plate', 108, 2, [[LEATHER, 1]]),
]);
export const RRI_METAL = Object.freeze([
  product('mail-hauberk', 'Mail Hauberk', 'plate', 515, 5), product('mail-chausses', 'Mail Chausses', 'plate', 516, 3),
  product('mail-lspaulder', 'Mail Left Spaulder', 'plate', 517, 2), product('mail-rspaulder', 'Mail Right Spaulder', 'plate', 518, 2),
  product('mail-sollerets', 'Mail Sollerets', 'plate', 519, 2),
  product('brig-jerkin', 'Brigandine Jerkin', 'plate', 520, 4, [[LEATHER, 2]]), product('brig-cuisse', 'Brigandine Cuisse', 'plate', 521, 3, [[LEATHER, 1]]),
  product('brig-helmet', 'Brigandine Helmet', 'plate', 522, 2, [[LEATHER, 1]]), product('brig-boots', 'Brigandine Boots', 'plate', 523, 2, [[LEATHER, 1]]),
  product('brig-gloves', 'Brigandine Gloves', 'plate', 524, 1, [[LEATHER, 1]]), product('brig-lvambrace', 'Brigandine Left Vambrace', 'plate', 525, 1, [[LEATHER, 1]]),
  product('brig-rvambrace', 'Brigandine Right Vambrace', 'plate', 526, 1, [[LEATHER, 1]]),
]);
export const SHIELDS = Object.freeze([
  product('buckler', 'Buckler', 'shield', 109, 3, [[LEATHER, 1]]), product('roundshield', 'Round Shield', 'shield', 110, 3, [[OAK, 1]]),
  product('kiteshield', 'Kite Shield', 'shield', 111, 4, [[OAK, 1]]), product('towershield', 'Tower Shield', 'shield', 112, 5, [[OAK, 1]]),
]);
export const CHAIN = Object.freeze([
  ...PLATE.map((p) => product(`chain-${p.id}`, p.name, 'chain', p.templateIndex, Math.ceil(p.ingots * 0.75))),
  product('chain-hauberk', 'Hauberk', 'chain', 515, 5), product('chain-chausses', 'Chausses', 'chain', 516, 3),
  product('chain-lspaulder', 'Left Spaulder', 'chain', 517, 2), product('chain-rspaulder', 'Right Spaulder', 'chain', 518, 2),
  product('chain-sollerets', 'Sollerets', 'chain', 519, 2),
]);
export const TOOLS = Object.freeze([
  product('woodaxe', 'Wood-Axe', 'tool', 1600, 2, [[PINE, 1]]), product('pickaxe', 'Pick-Axe', 'tool', 1601, 2, [[PINE, 1]]),
  product('sickle', 'Sickle', 'tool', 1602, 1, [[PINE, 1]]), product('spade', 'Spade', 'tool', 1606, 2, [[OAK, 1]]),
  product('knife', 'Skinning Knife', 'tool', SKINNING_KNIFE.templateIndex, 1, [[PINE, 1]]),
]);
const TOOL_TIER = Object.freeze({ spade: 2 });
export const KIT_PRODUCT = product('kit', 'Repair Kit', 'kit', 692, 1, [[LEATHER, 1]]);
export const REPAIR_KIT_TEMPLATE = 692;
export const FIELD_KIT_REPAIR = 0.15;
export const KIT_REPAIR = 0.25;
export const KIT_CEILING = 0.75;
export const KIT_CEILING_HIGH = 0.9;
export const KIT_HIGH_QUALITY = 3;
/** @param {any} kit */
export const kitReach = (kit) => (Number.isInteger(kit?.quality) && kit.quality >= KIT_HIGH_QUALITY ? KIT_CEILING_HIGH : KIT_CEILING);

const SMITH_INGOTS = Object.freeze(INGOTS.map((i) => i.key));
const KIT_INGOTS = Object.freeze(SMITH_INGOTS.filter((k) => !OWN_METALS.includes(k)));

/**
 * @typedef {{ id: string, product: string, name: string, kind: string, family: string,
 *   profession: 'smithing'|'carpentry'|'outfitting'|'masonry'|'cooking'|'jewelcrafting', templateIndex: number, metal: string|null, wood?: string|null,
 *   material: number, tier: number, rank: number, stack?: number, later?: string, group?: string, cloth?: string,
 *   leather?: string, dyes?: boolean, spec?: string, gem?: string|null, pattern: string, madeOf: string,
 *   inputs: readonly { key: string, n: number }[] }} Recipe
 */
const FAMILY = Object.freeze({ weapon: 'weapons', plate: 'armour', shield: 'armour', chain: 'armour', tool: 'tools', kit: 'kits' });
/** @returns {Recipe} */
function recipeOf(p, metal) {
  const m = INGOT_MATERIAL[metal];
  const tier = p.kind === 'tool' ? (TOOL_TIER[p.id] ?? 1) : minedMaterial(metal).tier;
  const material = p.kind === 'plate' || p.kind === 'shield' ? ARMOR_PLATE + m : p.kind === 'chain' ? ARMOR_CHAIN : p.kind === 'weapon' ? m : 0;
  const word = OWN_METAL_WORDS[metal] ?? METAL_WORDS[m];
  const name = p.kind === 'chain' ? `Chain ${p.name}` : p.kind === 'tool' ? p.name : `${word} ${p.name}`;
  return Object.freeze({
    id: `${p.id}:${metal.slice('ingot:'.length)}`, product: p.id, name, kind: p.kind, family: FAMILY[p.kind], profession: 'smithing',
    templateIndex: p.templateIndex, metal, material, tier, rank: TIER_RANKS[tier - 1],
    pattern: p.kind === 'chain' ? `Chain ${p.name}` : p.name, madeOf: word,
    inputs: Object.freeze([Object.freeze({ key: metal, n: p.ingots }), ...p.also.map(([key, n]) => Object.freeze({ key, n }))]),
  });
}
export const SMITH_RECIPES = Object.freeze([
  ...[...WEAPON_PRODUCTS, ...PLATE, ...RRI_METAL, ...SHIELDS].flatMap((p) => SMITH_INGOTS.map((metal) => recipeOf(p, metal))),
  ...CHAIN.map((p) => recipeOf(p, 'ingot:steel')),
  ...TOOLS.map((p) => recipeOf(p, 'ingot:iron')),
  ...KIT_INGOTS.map((metal) => recipeOf(KIT_PRODUCT, metal)),
]);

export const WOOD_MATERIAL = Object.freeze({ pine: 0, oak: 1, cherry: 2, teak: 3, mahogany: 5, ironwood: 6, ghostwood: 7 });
export const STAFF_TEMPLATE = 115, SHORT_BOW_TEMPLATE = 129, LONG_BOW_TEMPLATE = 130, ARROWS_TEMPLATE = 131;
export const ARROWS_STACK = 20;
export const TWIGS_NORTH = 'p1:8', TWIGS_SOUTH = 'p2:8';
export const RAM_KIT_TEMPLATE = 690;
/** The expedition's pieces (Embertales Chapter III): the Cart Brace's own template, and the classic Lantern's. */
export const CART_BRACE_TEMPLATE = 691, HOODED_LANTERN_TEMPLATE = 248;
export const RAM_KIT_RANK = 60;
const woodName = (id) => WOODS.find((w) => w.id === id)?.name ?? id;
const woodTier = (id) => WOODS.find((w) => w.id === id)?.tier ?? 1;
/** @returns {Recipe} */
function carpentry({ id, name, kind, family, templateIndex, wood = null, tier = wood ? woodTier(wood) : 1, rank = TIER_RANKS[tier - 1], material = 0, inputs, stack = 0, later = null, pattern = name, madeOf = wood ? woodName(wood) : '' }) {
  return Object.freeze({
    id, product: id.slice(0, id.indexOf(':')), name, kind, family, profession: 'carpentry', templateIndex, metal: null,
    wood: wood ? `plank:${wood}` : null, material, tier, rank, ...(stack ? { stack } : {}), ...(later ? { later } : {}), pattern, madeOf,
    inputs: Object.freeze(inputs.map(([key, n]) => Object.freeze({ key, n }))),
  });
}
const plank = (w) => `plank:${w}`;
/** @type {ReadonlyArray<[string, number]>} */
const FURNITURE_WOODS = Object.freeze([['oak', 0], ['cherry', 1], ['mahogany', 2], ['teak', 3]]);
/** @type {ReadonlyArray<[string, string, number, string]>} */
const BEDS = Object.freeze([
  ['bed-plain-single', 'Plain Single Bed', 217, 'pine'], ['bed-plain-double', 'Plain Double Bed', 219, 'oak'],
  ['bed-fancy-single', 'Fancy Single Bed', 218, 'cherry'], ['bed-fancy-double', 'Fancy Double Bed', 220, 'teak'],
]);
export const CARPENTRY_RECIPES = Object.freeze([
  ...WOODS.map((w) => carpentry({ id: `staff:${w.id}`, name: `${w.name} Staff`, kind: 'staff', family: 'staves', templateIndex: STAFF_TEMPLATE, wood: w.id, material: WOOD_MATERIAL[w.id], inputs: [[plank(w.id), 3]], pattern: 'Staff' })),
  ...WOODS.map((w) => carpentry({ id: `shortbow:${w.id}`, name: `${w.name} Short Bow`, kind: 'bow', family: 'bows', templateIndex: SHORT_BOW_TEMPLATE, wood: w.id, material: WOOD_MATERIAL[w.id], inputs: [[plank(w.id), 3], [RESIN.key, 1]], pattern: 'Short Bow' })),
  ...WOODS.map((w) => carpentry({ id: `longbow:${w.id}`, name: `${w.name} Long Bow`, kind: 'bow', family: 'bows', templateIndex: LONG_BOW_TEMPLATE, wood: w.id, material: WOOD_MATERIAL[w.id], inputs: [[plank(w.id), 4], [RESIN.key, 1]], pattern: 'Long Bow' })),
  ...WOODS.map((w) => carpentry({ id: `crossbow:${w.id}`, name: `${w.name} Crossbow`, kind: 'bow', family: 'bows', templateIndex: CROSSBOW_TEMPLATE, wood: w.id, material: WOOD_MATERIAL[w.id], inputs: [[plank(w.id), 3], [RESIN.key, 1], ['ingot:iron', 1]], pattern: 'Crossbow' })),
  carpentry({ id: 'arrows:north', name: 'Arrows (northern Twigs)', kind: 'arrows', family: 'arrows', templateIndex: ARROWS_TEMPLATE, wood: 'pine', stack: ARROWS_STACK, inputs: [[PINE_PLANK.key, 1], ['ingot:iron', 1], [TWIGS_NORTH, 4]], pattern: 'Arrows', madeOf: 'northern Twigs' }),
  carpentry({ id: 'arrows:south', name: 'Arrows (southern Twigs)', kind: 'arrows', family: 'arrows', templateIndex: ARROWS_TEMPLATE, wood: 'pine', stack: ARROWS_STACK, inputs: [[PINE_PLANK.key, 1], ['ingot:iron', 1], [TWIGS_SOUTH, 4]], pattern: 'Arrows', madeOf: 'southern Twigs' }),
  ...FURNITURE_WOODS.map(([w, i]) => carpentry({ id: `table-large:${w}`, name: `Large ${woodName(w)} Table`, kind: 'furniture', family: 'furniture', templateIndex: 221 + i, wood: w, inputs: [[plank(w), 6]], pattern: 'Large Table' })),
  ...FURNITURE_WOODS.map(([w, i]) => carpentry({ id: `table-small:${w}`, name: `Small ${woodName(w)} Table`, kind: 'furniture', family: 'furniture', templateIndex: 225 + i, wood: w, inputs: [[plank(w), 3]], pattern: 'Small Table' })),
  ...FURNITURE_WOODS.map(([w, i]) => carpentry({ id: `chair:${w}`, name: `${woodName(w)} Chair`, kind: 'furniture', family: 'furniture', templateIndex: 229 + i, wood: w, inputs: [[plank(w), 2]], pattern: 'Chair' })),
  ...BEDS.map(([p, name, t, w]) => carpentry({ id: `${p}:${w}`, name, kind: 'furniture', family: 'furniture', templateIndex: t, wood: w, inputs: [[plank(w), 8], [LINEN.key, 2]] })),
  carpentry({ id: 'basket:pine', name: 'Basket', kind: 'tool', family: 'tools', templateIndex: 1607, wood: 'pine', inputs: [[PINE_PLANK.key, 2]] }),
  // BUNNYFALL (2026-12-22, Embertales Chapter III): the expedition's pieces (professions/expeditionItems.js). A Cart Brace
  // braces the broken supply cart in The Last Watch; the Hooded Lantern is the shadow hunts' lantern (items/hoodedLantern.js).
  carpentry({ id: 'cartbrace:pine', name: 'Cart Brace', kind: 'expedition', family: 'tools', templateIndex: CART_BRACE_TEMPLATE, wood: 'pine', inputs: [[PINE_PLANK.key, 2], [LINEN.key, 1]] }),
  carpentry({ id: 'hoodedlantern:pine', name: 'Hooded Lantern', kind: 'expedition', family: 'tools', templateIndex: HOODED_LANTERN_TEMPLATE, wood: 'pine', inputs: [[PINE_PLANK.key, 1], ['ingot:iron', 1], [LINEN.key, 1]], madeOf: 'Iron and Linen' }),
  // BUNNYFALL (2026-12-22): the traversal toys (systems/gadgets/), minted as batches by gadgetItems.js mintGadgetPiece.
  carpentry({ id: 'slopeboard:pine', name: 'Slope Board', kind: 'expedition', family: 'tools', templateIndex: GADGET.SlopeBoard, wood: 'pine', inputs: [[PINE_PLANK.key, 3], [RESIN.key, 1]] }),
  carpentry({ id: 'rollingbarrel:oak', name: 'Rolling Barrel', kind: 'expedition', family: 'tools', templateIndex: GADGET.RollingBarrel, wood: 'oak', inputs: [[plank('oak'), 4], ['ingot:iron', 1]] }),
  carpentry({ id: 'fireworks:pine', name: 'Fireworks', kind: 'expedition', family: 'tools', templateIndex: GADGET.Fireworks, wood: 'pine', inputs: [[PINE_PLANK.key, 1], [LINEN.key, 1], [COPPER, 1]], madeOf: 'Pine, Linen and Copper' }),
  carpentry({ id: 'blinkstone:jade', name: 'Blink Stone', kind: 'expedition', family: 'tools', templateIndex: GADGET.BlinkStone, tier: 2, inputs: [['gem:jade', 1], [RESIN.key, 1]], madeOf: 'Jade and Resin' }),
  carpentry({ id: 'ramkit:oak', name: 'Ram Kit', kind: 'siege', family: 'siege', templateIndex: RAM_KIT_TEMPLATE, wood: 'oak', tier: 5, rank: RAM_KIT_RANK, inputs: [[plank('oak'), 40], ['ingot:iron', 20], [BEAR_HIDE.key, 4]] }),
]);

export const LEATHER_PIECES = Object.freeze([
  ['cuirass', 'Cuirass', 102, 6], ['greaves', 'Greaves', 104, 4], ['helm', 'Helm', 107, 2], ['lpauldron', 'Left Pauldron', 105, 2],
  ['rpauldron', 'Right Pauldron', 106, 2], ['gauntlets', 'Gauntlets', 103, 2], ['boots', 'Boots', 108, 2],
  ['jerkin', 'Jerkin', 520, 6], ['cuisse', 'Cuisse', 521, 4], ['helmet', 'Helmet', 522, 2], ['lightboots', 'Boots (light)', 523, 2],
  ['gloves', 'Gloves', 524, 2], ['lvambrace', 'Left Vambrace', 525, 2], ['rvambrace', 'Right Vambrace', 526, 2],
].map((a) => Object.freeze(a)));
export const GARMENTS = Object.freeze([
  [141, 'Straps', 's'], [142, 'Armbands', 's'], [143, 'Kimono', 'l'], [144, 'Fancy Armbands', 's'], [145, 'Sash', 's'],
  [146, 'Eodoric', 'm'], [147, 'Shoes', 's'], [148, 'Tall Boots', 'b'], [149, 'Boots', 'b'], [150, 'Sandals', 's'],
  [151, 'Casual Pants', 'm'], [152, 'Breeches', 'm'], [153, 'Short Skirt', 'm'], [154, 'Casual Cloak', 'l'],
  [155, 'Formal Cloak', 'l'], [156, 'Khajiit Suit', 'l'], [157, 'Dwynnen Surcoat', 'l'], [158, 'Short Tunic', 'm'],
  [159, 'Formal Tunic', 'm'], [160, 'Toga', 'l'], [161, 'Reversible Tunic', 'm'], [162, 'Loincloth', 's'],
  [163, 'Plain Robes', 'l'], [164, 'Priest Robes', 'l'], [165, 'Short Shirt', 'm'], [166, 'Short Shirt, belted', 'm'],
  [167, 'Long Shirt', 'm'], [168, 'Long Shirt, belted', 'm'], [169, 'Short Shirt, closed', 'm'],
  [170, 'Short Shirt, closed (second cut)', 'm'], [171, 'Long Shirt, closed', 'm'], [172, 'Long Shirt, closed (second cut)', 'm'],
  [173, 'Open Tunic', 'm'], [174, 'Wrap', 'm'], [175, 'Long Skirt', 'm'], [176, 'Anticlere Surcoat', 'l'],
  [177, 'Challenger Straps', 's'], [178, 'Short Shirt, unchangeable', 'm'], [179, 'Long Shirt, unchangeable', 'm'],
  [180, 'Vest', 'm'], [181, 'Champion Straps', 's'],
  [182, 'Brassiere', 's'], [183, 'Formal Brassiere', 's'], [184, 'Peasant Blouse', 'm'], [185, 'Eodoric', 'm'],
  [186, 'Shoes', 's'], [187, 'Tall Boots', 'b'], [188, 'Boots', 'b'], [189, 'Sandals', 's'], [190, 'Casual Pants', 'm'],
  [191, 'Casual Cloak', 'l'], [192, 'Formal Cloak', 'l'], [193, 'Khajiit Suit', 'l'], [194, 'Formal Eodoric', 'm'],
  [195, 'Evening Gown', 'l'], [196, 'Day Gown', 'l'], [197, 'Casual Dress', 'l'], [198, 'Strapless Dress', 'l'],
  [199, 'Loincloth', 's'], [200, 'Plain Robes', 'l'], [201, 'Priestess Robes', 'l'], [202, 'Short Shirt', 'm'],
  [203, 'Short Shirt, belted', 'm'], [204, 'Long Shirt', 'm'], [205, 'Long Shirt, belted', 'm'], [206, 'Short Shirt, closed', 'm'],
  [207, 'Short Shirt, closed and belted', 'm'], [208, 'Long Shirt, closed', 'm'], [209, 'Long Shirt, closed and belted', 'm'],
  [210, 'Open Tunic', 'm'], [211, 'Wrap', 'm'], [212, 'Long Skirt', 'm'], [213, 'Tights', 's'],
  [214, 'Short Shirt, unchangeable', 'm'], [215, 'Long Shirt, unchangeable', 'm'], [216, 'Vest', 'm'],
].map((a) => Object.freeze(a)));
export const GARMENT_BOLTS = Object.freeze({ s: 1, m: 2, l: 3, b: 1 });
export const garmentGroup = (templateIndex) => (templateIndex <= 181 ? 'MensClothing' : 'WomensClothing');
export const RUGS = Object.freeze([[237, 'Small Plain Rug'], [238, 'Large Plain Rug'], [239, 'Small Fine Rug'], [240, 'Large Fine Rug']]);
export const TAPESTRIES = Object.freeze([[241, 'Large Tapestry'], [242, 'Medium Tapestry'], [243, 'Small Tapestry']]);
export const PELTS = Object.freeze(['hide:rat', 'hide:bat', 'hide:bear', 'hide:tiger', 'hide:wolf', 'hide:boar']);
export const FISHING_NET_TEMPLATE = 1603;
const tierOfKey = (key) => minedMaterial(key)?.tier ?? 1;
/** @returns {Recipe} */
function outfitting({ id, name, kind, family, templateIndex, tier, material = 0, inputs, pattern = name, madeOf = '', ...more }) {
  return Object.freeze({
    id, product: id.slice(0, id.indexOf(':')), name, kind, family, profession: 'outfitting', templateIndex, metal: null,
    material, tier, rank: TIER_RANKS[tier - 1], ...more, pattern, madeOf, inputs: Object.freeze(inputs.map(([key, n]) => Object.freeze({ key, n }))),
  });
}
export const OUTFITTING_RECIPES = Object.freeze([
  ...LEATHER_PIECES.flatMap(([id, name, t, n]) => [CURED_LEATHER, HARDENED_LEATHER].map((l) => outfitting({
    id: `leather-${id}:${l === CURED_LEATHER ? 'cured' : 'hardened'}`, name: `${l === CURED_LEATHER ? 'Leather' : 'Hardened Leather'} ${name}`,
    kind: 'leather', family: 'leather', templateIndex: /** @type {number} */ (t), tier: l.tier, material: ARMOR_LEATHER,
    leather: l.key, inputs: [[l.key, /** @type {number} */ (n)]], pattern: /** @type {string} */ (name), madeOf: l.name,
  }))),
  ...GARMENTS.flatMap(([t, name, size]) => CLOTHS.map((c) => outfitting({
    id: `garment-${t}:${c.key.slice('cloth:'.length)}`, name: `${c.name.replace(/ Bolt$/, '')} ${name}`, kind: 'garment', family: 'clothing',
    templateIndex: /** @type {number} */ (t), tier: c.tier, group: garmentGroup(t), cloth: c.key, dyes: true, pattern: /** @type {string} */ (name), madeOf: c.name.replace(/ Bolt$/, ''),
    inputs: [[c.key, GARMENT_BOLTS[/** @type {string} */ (size)]], ...(size === 'b' ? [[CURED_LEATHER.key, 1]] : [])],
  }))),
  ...RUGS.map(([t, name]) => outfitting({ id: `rug-${t}:wool`, name: /** @type {string} */ (name), kind: 'furniture', family: 'furnishings', templateIndex: /** @type {number} */ (t), tier: WOOL.tier, inputs: [[WOOL.key, 3]], madeOf: 'Wool' })),
  ...TAPESTRIES.map(([t, name]) => outfitting({ id: `tapestry-${t}:wool`, name: /** @type {string} */ (name), kind: 'furniture', family: 'furnishings', templateIndex: /** @type {number} */ (t), tier: WOOL.tier, inputs: [[WOOL.key, 4]], madeOf: 'Wool' })),
  ...PELTS.flatMap((p) => [[244, 'Large Skins', 2], [245, 'Small Skins', 1]].map(([t, name, n]) => outfitting({
    id: `skins-${t}:${p.slice('hide:'.length)}`, name: `${name} (${HIDES.find((h) => h.key === p)?.name ?? p})`, kind: 'furniture', family: 'furnishings',
    templateIndex: /** @type {number} */ (t), tier: tierOfKey(p), inputs: [[p, /** @type {number} */ (n)]],
    pattern: /** @type {string} */ (name), madeOf: HIDES.find((h) => h.key === p)?.name ?? p,
  }))),
  // BUNNYFALL (2026-12-22): the traversal toys (systems/gadgets/), minted as batches by gadgetItems.js mintGadgetPiece.
  outfitting({ id: 'glidercloak:linen', name: 'Glider Cloak', kind: 'expedition', family: 'tools', templateIndex: GADGET.GliderCloak, tier: CURED_LEATHER.tier, inputs: [[LINEN.key, 4], [CURED_LEATHER.key, 1], [PINE_PLANK.key, 1]], madeOf: 'Linen and Leather' }),
  outfitting({ id: 'springboots:leather', name: 'Spring Boots', kind: 'expedition', family: 'tools', templateIndex: GADGET.SpringBoots, tier: CURED_LEATHER.tier, inputs: [[CURED_LEATHER.key, 2], ['ingot:iron', 2]], madeOf: 'Leather and Iron' }),
  outfitting({ id: 'ziplinekit:linen', name: 'Zipline Kit', kind: 'expedition', family: 'tools', templateIndex: GADGET.ZiplineKit, tier: LINEN.tier, inputs: [[LINEN.key, 2], ['ingot:iron', 1]], madeOf: 'Linen and Iron' }),
  outfitting({ id: 'gustbomb:linen', name: 'Gust Bomb', kind: 'expedition', family: 'tools', templateIndex: GADGET.GustBomb, tier: LINEN.tier, inputs: [[LINEN.key, 1], [RESIN.key, 1], [TIN, 1]], madeOf: 'Linen, Resin and Tin' }),
  outfitting({ id: 'decoydoll:wool', name: 'Decoy Doll', kind: 'expedition', family: 'tools', templateIndex: GADGET.DecoyDoll, tier: WOOL.tier, inputs: [[WOOL.key, 1], [LINEN.key, 1]], madeOf: 'Wool and Linen' }),
  outfitting({ id: 'fishingnet:linen', name: 'Fishing-Net', kind: 'tool', family: 'tools', templateIndex: FISHING_NET_TEMPLATE, tier: LINEN.tier, inputs: [[LINEN.key, 2]], madeOf: 'Linen' }),
]);
export const GARMENT_DYES = CLOTHING_DYES;
export const dyeOk = (r, dye) => (dye == null ? true : !!r && r.kind === 'garment' && r.dyes === true && Number.isInteger(dye) && GARMENT_DYES.includes(dye));

export const SCULPTOR = 'sculptor';
export const STONE_DECOR = Object.freeze([
  Object.freeze({ id: 'column', name: 'Stone Column', templateIndex: 696, model: 62315, cut: 12, mortar: 3, price: 150, weight: 200 }),
  Object.freeze({ id: 'bench', name: 'Stone Bench', templateIndex: 697, model: 62322, cut: 8, mortar: 2, price: 90, weight: 120 }),
  Object.freeze({ id: 'font', name: 'Stone Font', templateIndex: 698, model: 41220, cut: 10, mortar: 3, price: 120, weight: 150 }),
  Object.freeze({ id: 'plinth', name: 'Statue Plinth', templateIndex: 699, model: 74091, cut: 6, mortar: 2, price: 60, weight: 80 }),
]);
export const STONE_DECOR_TEMPLATES = Object.freeze(STONE_DECOR.map((d) => d.templateIndex));
export const stoneDecorModel = (templateIndex) => STONE_DECOR.find((d) => d.templateIndex === templateIndex)?.model ?? null;
/** @type {readonly Recipe[]} */
export const MASONRY_RECIPES = Object.freeze(STONE_DECOR.map((d) => Object.freeze({
  id: `${d.id}:stone`, product: d.id, name: d.name, kind: 'furniture', family: 'stonework', profession: 'masonry',
  templateIndex: d.templateIndex, metal: null, material: 0, tier: CUT_STONE.tier, rank: TIER_RANKS[CUT_STONE.tier - 1], spec: SCULPTOR,
  pattern: d.name, madeOf: '',
  inputs: Object.freeze([Object.freeze({ key: CUT_STONE.key, n: d.cut }), Object.freeze({ key: MORTAR.key, n: d.mortar })]),
})));

/**
 * @typedef {{ id: string, name: string, templateIndex: number, tier: number, herb: number|null, herbName: string|null,
 *   south?: { herb: number, herbName: string },
 *   inputs: readonly (readonly (string|number)[])[],
 *   effect: { stats?: Readonly<Record<string, number>>, stamina?: number, minutes: number, party?: boolean } }} Dish
 */
/** @type {readonly Dish[]} */
export const DISHES = Object.freeze([
  Object.freeze({ id: 'stew', name: 'Hunter\'s Stew', templateIndex: 685, tier: 1, herb: 13, herbName: 'Root Bulb',
    inputs: Object.freeze([Object.freeze(['food:meat', 2]), Object.freeze(['food:mushroom', 1])]),
    effect: Object.freeze({ stats: Object.freeze({ endurance: 5 }), minutes: 120 }) }),
  Object.freeze({ id: 'supper', name: 'Fisherman\'s Supper', templateIndex: 686, tier: 1, herb: 9, herbName: 'Green Leaves',
    inputs: Object.freeze([Object.freeze(['food:fish', 2]), Object.freeze(['food:egg', 1])]),
    effect: Object.freeze({ stats: Object.freeze({ agility: 5 }), minutes: 120 }) }),
  Object.freeze({ id: 'tart', name: 'Orchard Tart', templateIndex: 687, tier: 2, herb: 17, herbName: 'Yellow Berries',
    // Yellow Berries grow only in Woodlands, which no southern region has, so the southern tart takes Fig (tier 2 there).
    south: Object.freeze({ herb: 31, herbName: 'Fig' }),
    inputs: Object.freeze([Object.freeze(['food:apple', 2]), Object.freeze(['food:egg', 1])]),
    effect: Object.freeze({ stamina: 20, minutes: 240 }) }),
  Object.freeze({ id: 'feast', name: 'Feast of the Hearth', templateIndex: 688, tier: 6, herb: null, herbName: null,
    inputs: Object.freeze([Object.freeze(['food:meat', 4]), Object.freeze(['food:fish', 4]), Object.freeze(['food:apple', 2]),
      Object.freeze(['food:orange', 2]), Object.freeze(['food:mushroom', 2]), Object.freeze(['food:egg', 2])]),
    effect: Object.freeze({ stats: Object.freeze({ strength: 5, endurance: 5, willpower: 5 }), minutes: 1440, party: true }) }),
  // BUNNYFALL (2026-12-22, Embertales Chapter III): the expedition's warming meal for the cold road at Sentinel's post
  // (systems/embertales/). Eating it drinks a plain Resist Frost potion's effect (cookItems.js dishUse) besides its stamina.
  Object.freeze({ id: 'watchstew', name: 'Watch Fire Stew', templateIndex: 689, tier: 1, herb: null, herbName: null,
    inputs: Object.freeze([Object.freeze(['food:meat', 1]), Object.freeze(['food:mushroom', 1]), Object.freeze(['food:egg', 1])]),
    effect: Object.freeze({ stamina: 10, resist: 'resistFrost', minutes: 120 }) }),
]);
export const DISH_TEMPLATES = Object.freeze(DISHES.map((d) => d.templateIndex));
export const dishOf = (what) => (typeof what === 'number' ? DISHES.find((d) => d.templateIndex === what)
  : typeof what === 'string' ? DISHES.find((d) => d.id === what || what.startsWith(`${d.id}:`)) : null) ?? null;
/** @returns {Recipe} */
function dishRecipe(d, suffix, herbKey, word, herbName = d.herbName) {
  return Object.freeze({
    id: `${d.id}:${suffix}`, product: d.id, name: word ? `${d.name} (${word} ${herbName})` : d.name, kind: 'dish', family: 'dishes',
    profession: 'cooking', templateIndex: d.templateIndex, metal: null, material: 0, tier: d.tier, rank: TIER_RANKS[d.tier - 1],
    pattern: d.name, madeOf: word ? `${word} ${herbName}` : '',
    inputs: Object.freeze([...d.inputs, ...(herbKey ? [[herbKey, 1]] : [])].map(([key, n]) => Object.freeze({ key: String(key), n: Number(n) }))),
  });
}
/** @type {readonly Recipe[]} */
export const COOKING_RECIPES = Object.freeze(DISHES.flatMap((d) => (d.herb == null ? [dishRecipe(d, 'hearth', null, null)]
  : [dishRecipe(d, 'north', `p1:${d.herb}`, 'northern'), dishRecipe(d, 'south', `p2:${d.south?.herb ?? d.herb}`, 'southern', d.south?.herbName ?? d.herbName)])));
export const COOK = 'cook', CHEF = 'chef', PROVISIONER = 'provisioner';
export const CHEF_FEAST = 1.5;
export const HAND_CHEF = 1, HAND_PROVISIONER = 2;
export function dishHand(r, spec100) {
  if (!r || r.kind !== 'dish') return null;
  if (spec100 === PROVISIONER) return HAND_PROVISIONER;
  if (spec100 === CHEF && dishOf(r.id)?.effect.party === true) return HAND_CHEF;
  return null;
}
export const dishMinutes = (d, hand = null) => (d?.effect.party === true && hand === HAND_CHEF ? Math.round(d.effect.minutes * CHEF_FEAST) : d?.effect.minutes ?? 0);
// Same order as STAT_KEYS_ORDER in src/characters/statMods.js.
const STAT_SUBTYPE = Object.freeze({ strength: 0, intelligence: 1, willpower: 2, agility: 3, endurance: 4, personality: 5, speed: 6, luck: 7 });
// Equal to CAST_LEVEL_MAX in net/wire.js, so a shared feast lasts as long for its eater as at the table.
export const DISH_LEVEL = 30;
export const DISH_ICON = 3;
export function dishSpell(d, hand = null) {
  const stats = Object.entries(d?.effect?.stats ?? {});
  if (!stats.length) return null;
  const minutes = dishMinutes(d, hand);
  return {
    name: d.name, element: 4, rangeType: 0, icon: DISH_ICON,
    effects: stats.map(([stat, n]) => ({
      type: 9, subType: STAT_SUBTYPE[stat], durationBase: 0, durationMod: Math.round(minutes / DISH_LEVEL), durationPerLevel: 1,
      chanceBase: 0, chanceMod: 0, chancePerLevel: 1, magnitudeBaseLow: n, magnitudeBaseHigh: n, magnitudeLevelBase: 0, magnitudeLevelHigh: 0, magnitudePerLevel: 1,
    })),
  };
}
export function dishEffectText(d, hand = null) {
  if (!d) return '';
  const m = dishMinutes(d, hand);
  const span = m === 1440 ? 'a day' : m === 2160 ? 'a day and a half' : `${m / 60} hours`;
  if (d.effect.stamina) return `Stamina lasts a fifth longer for ${span}${d.effect.resist === 'resistFrost' ? ', and it resists frost like a Resist Frost potion' : ''}`;
  const names = Object.keys(d.effect.stats).map((k) => k[0].toUpperCase() + k.slice(1));
  const list = names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names.at(-1)}` : names[0];
  return `${list} +${Object.values(d.effect.stats)[0]} for ${span}${d.effect.party ? ', for the whole party at your table' : ''}`;
}

export const JEWEL_METALS = Object.freeze([
  Object.freeze({ id: 'silver', key: 'metal:silver', word: 'Silver', tier: 1, points: 0 }),
  Object.freeze({ id: 'gold', key: 'metal:gold', word: 'Gold', tier: 3, points: 10 }),
  Object.freeze({ id: 'platinum', key: 'metal:platinum', word: 'Platinum', tier: 5, points: 20 }),
]);
const JEWEL_CLOTH = Object.freeze({ id: 'linen', key: LINEN.key, word: '', tier: LINEN.tier, points: 0 });
const JEWEL_WOODS = Object.freeze(['ironwood', 'ghostwood'].map((w) => Object.freeze({ id: w, key: `plank:${w}`, word: woodName(w), tier: woodTier(w), points: 0 })));
export const JEWEL_GEMS = Object.freeze([...GEMS.map((g) => g.key), PEARL.key, ...GRADED_GEMS.map((g) => g.key)]);
// A plain gem's word equals its template name in src/characters/itemTemplates.json; a graded one's equals
// GEM_NAMES in src/items/gemGrades.js.
export const gemWord = (key) => (typeof key === 'string' && key.startsWith('gem:') ? GRADED_GEMS.find((g) => g.key === key)?.name ?? key[4].toUpperCase() + key.slice(5) : '');
// Each word equals the template name in src/characters/itemTemplates.json; the service bundle has no item table.
const jewelPiece = (id, word, enumAt, n, gem = null, also = []) => Object.freeze({ id, word, templateIndex: GROUP_TEMPLATE_INDICES.Jewellery[enumAt], n, gem, also: Object.freeze(also.map((a) => Object.freeze(a))) });
export const JEWEL_PIECES = Object.freeze([
  jewelPiece('ring', 'Ring', 2, 1, 'may'),
  jewelPiece('mark', 'Mark', 4, 1, 'yes'),
  jewelPiece('bracelet', 'Bracelet', 3, 2),
  jewelPiece('bracer', 'Bracer', 1, 2, null, [[CURED_LEATHER.key, 1]]),
  jewelPiece('amulet', 'Amulet', 0, 2, 'yes'),
  jewelPiece('torc', 'Torc', 5, 3),
  jewelPiece('clothamulet', 'Cloth Amulet', 6, 1, 'yes'),
  jewelPiece('wand', 'Wand', 7, 2, 'yes'),
]);
export const jewelBases = (pieceId) => (pieceId === 'clothamulet' ? [JEWEL_CLOTH] : pieceId === 'wand' ? [...JEWEL_WOODS] : [...JEWEL_METALS]);
/** @returns {Recipe} */
function jewelRecipe(p, base, gem) {
  return Object.freeze({
    id: `${p.id}:${base.id}${gem ? `:${gem.slice('gem:'.length)}` : ''}`, product: p.id, name: [base.word, gemWord(gem), p.word].filter(Boolean).join(' '),
    kind: 'jewel', family: 'jewellery', profession: 'jewelcrafting', templateIndex: p.templateIndex,
    metal: base.key.startsWith('metal:') ? base.key : null, wood: base.key.startsWith('plank:') ? base.key : null,
    cloth: base.key.startsWith('cloth:') ? base.key : null, gem: gem ?? null, material: 0, tier: base.tier, rank: TIER_RANKS[base.tier - 1],
    pattern: p.word, madeOf: [base.word || 'Linen', gemWord(gem)].filter(Boolean).join(' '),
    inputs: Object.freeze([[base.key, p.n], ...p.also, ...(gem ? [[gem, 1]] : [])].map(([key, n]) => Object.freeze({ key: String(key), n: Number(n) }))),
  });
}
/** @type {readonly Recipe[]} */
export const JEWELCRAFTING_RECIPES = Object.freeze(JEWEL_PIECES.flatMap((p) => jewelBases(p.id).flatMap((base) => [
  ...(p.gem === 'yes' ? [] : [jewelRecipe(p, base, null)]),
  ...(p.gem ? JEWEL_GEMS.map((g) => jewelRecipe(p, base, g)) : []),
])));
export const GEMCUTTER = 'gemcutter', GOLDSMITH = 'goldsmith', MASTER_JEWELLER = 'master-jeweller', LAPIDARY = 'lapidary';
export const GEM_POINTS = 10;
export const GEMCUTTER_POINTS = 10;
export const gemPointsPct = (key) => { const g = gemGradeOfKey(key); return g ? GEM_POINTS * GEM_GRADE_PRICE[g] : 0; };
export const JEWEL_HAND_GOLDSMITH = 1, JEWEL_HAND_GEMCUTTER = 2;
export function jewelHand(r, spec50) {
  if (!r || r.kind !== 'jewel') return null;
  if (spec50 === GOLDSMITH && r.metal === JEWEL_METALS[0].key) return JEWEL_HAND_GOLDSMITH;
  if (spec50 === GEMCUTTER && r.gem) return JEWEL_HAND_GEMCUTTER;
  return null;
}
export const jewelHandOk = (r, f) => r?.kind === 'jewel' && ((f === JEWEL_HAND_GOLDSMITH && r.metal === JEWEL_METALS[0].key) || (f === JEWEL_HAND_GEMCUTTER && !!r.gem));
export function jewelPointsPct(r, hand = null) {
  if (!r || r.kind !== 'jewel') return 0;
  const metal = hand === JEWEL_HAND_GOLDSMITH && r.metal === JEWEL_METALS[0].key ? JEWEL_METALS[1].points : JEWEL_METALS.find((m) => m.key === r.metal)?.points ?? 0;
  return metal + (r.gem ? gemPointsPct(r.gem) + (hand === JEWEL_HAND_GEMCUTTER ? GEMCUTTER_POINTS : 0) : 0);
}
export const jewelPoints = (r, templatePoints, hand = null) => Math.floor((Math.max(0, Number(templatePoints) || 0) * (100 + jewelPointsPct(r, hand))) / 100);
export const takesCracked = (r) => !!r && r.kind === 'jewel' && !!r.gem && gemGradeOfKey(r.gem) === 'plain';
export const masterworkSpec = (spec100, r = null) => (r?.profession === 'jewelcrafting' ? spec100 === MASTER_JEWELLER : spec100 === 'masterwright');

export const FACET_ACT = Object.freeze({ facets: 3, gemFacets: 5, degPerS: 60, windowDeg: 10, masterWiden: 0.5, turns: 2, lightLo: 60, lightHi: 300, gapS: 0.3 });
export const facetBand = ({ willpower, luck }) => actBand(Math.trunc((willpower + luck) / 2));
export const facetCount = (r) => (r?.gem ? FACET_ACT.gemFacets : FACET_ACT.facets);
export const facetWindow = (rank, band = 1) => FACET_ACT.windowDeg * band * (1 + (FACET_ACT.masterWiden * Math.max(0, Math.min(PROF_RANK_MAX, rank))) / PROF_RANK_MAX);
export const bearingGap = (a, b) => { const d = Math.abs((((a - b) % 360) + 360) % 360); return Math.min(d, 360 - d); };

export const RECIPES = Object.freeze([...SMITH_RECIPES, ...CARPENTRY_RECIPES, ...OUTFITTING_RECIPES, ...MASONRY_RECIPES, ...COOKING_RECIPES, ...JEWELCRAFTING_RECIPES]);
const BY_ID = new Map(RECIPES.map((r) => [r.id, r]));
export const recipeById = (id) => (typeof id === 'string' ? BY_ID.get(id) ?? null : null);

/** @param {Recipe|null} r */
export const recipePattern = (r) => r?.product ?? null;
/** @typedef {{ id: string, name: string, recipes: readonly Recipe[] }} Pattern */
/**
 * @param {readonly Recipe[]} list
 * @returns {Pattern[]}
 */
export function patternsOf(list) {
  /** @type {Map<string, { id: string, name: string, recipes: Recipe[] }>} */
  const by = new Map();
  for (const r of list) {
    if (!by.has(r.product)) by.set(r.product, { id: r.product, name: r.pattern, recipes: [] });
    by.get(r.product)?.recipes.push(r);
  }
  return [...by.values()];
}
export const recipeOpen = (r, rank, specs = null) => !!r && !r.later && rank >= r.rank && (!r.spec || specs?.[100] === r.spec);
export const takesHeartwood = (r) => !!r && takesQuality(r) && r.inputs.some((i) => i.key.startsWith('plank:'));
/**
 * @param {Recipe} r
 * @param {{ heartwood?: boolean, joiner?: boolean, cracked?: boolean }} [opts]
 */
export function recipeInputs(r, { heartwood = false, joiner = false, cracked = false } = {}) {
  let inputs = r.inputs.map((i) => ({ key: i.key, n: joiner && r.family === 'furniture' && i.key.startsWith('plank:') ? Math.ceil(i.n / 2) : i.n }));
  if (heartwood && takesHeartwood(r)) {
    const p = /** @type {{ key: string, n: number }} */ (inputs.find((i) => i.key.startsWith('plank:')));
    p.n -= 1;
    inputs = [...inputs.filter((i) => i.n > 0), { key: HEARTWOOD.key, n: 1 }];
  }
  if (cracked && takesCracked(r)) inputs = inputs.map((i) => (i.key === r.gem ? { key: SIEGE_GEM.key, n: i.n } : i));
  return inputs;
}

export const QUALITIES = Object.freeze(['crude', 'standard', 'fine', 'superior', 'masterwork']);
export const QUALITY_NAMES = Object.freeze(['Crude', 'Standard', 'Fine', 'Superior', 'Masterwork']);
export const MASTERWORK = 4;
export const QUALITY_ROWS = Object.freeze([
  Object.freeze({ upTo: 9, odds: Object.freeze([20, 60, 20, 0, 0]) }),
  Object.freeze({ upTo: 24, odds: Object.freeze([0, 50, 40, 10, 0]) }),
  Object.freeze({ upTo: 44, odds: Object.freeze([0, 20, 50, 28, 2]) }),
  Object.freeze({ upTo: Infinity, odds: Object.freeze([0, 0, 40, 52, 8]) }),
]);
export const MASTERWRIGHT_POINTS = 15;
export function qualityOdds(margin, { masterwright = false } = {}) {
  const odds = [...QUALITY_ROWS.find((r) => Math.max(0, margin) <= r.upTo).odds];
  if (masterwright) {
    let left = MASTERWRIGHT_POINTS;
    for (let q = 0; q < MASTERWORK && left > 0; q++) { const take = Math.min(left, odds[q]); odds[q] -= take; left -= take; }
    odds[MASTERWORK] += MASTERWRIGHT_POINTS - left;
  }
  return odds;
}
export function rollQuality(u, odds) {
  let at = u * 100;
  for (let q = 0; q < odds.length; q++) { if (at < odds[q]) return q; at -= odds[q]; }
  return odds.length - 1;
}
export function qualitySteps(r, { clean = false, spec50 = null, heartwood = false } = {}) {
  let steps = clean ? 1 : 0;
  if ((spec50 === 'weaponsmith' && r.family === 'weapons') || (spec50 === 'armoursmith' && r.family === 'armour')
    || (spec50 === 'bowyer' && r.family === 'bows') || (spec50 === 'tailor' && r.family === 'clothing')
    || (spec50 === 'leatherworker' && r.family === 'leather')) steps++;
  if (r.metal === WARFORGED || r.leather === HARDENED_LEATHER.key || (heartwood && takesHeartwood(r))) steps++;
  return steps;
}
export const craftQuality = (rolled, steps) => Math.min(MASTERWORK, rolled + Math.max(0, steps));

export const QUALITY_EFFECTS = Object.freeze([
  Object.freeze({ condition: 0.75, weight: 1, rarity: null }),
  Object.freeze({ condition: 1, weight: 1, rarity: null }),
  Object.freeze({ condition: 1.15, weight: 0.95, rarity: null }),
  Object.freeze({ condition: 1.3, weight: 0.9, rarity: 'magic' }),
  Object.freeze({ condition: 1.3, weight: 0.9, rarity: 'rare' }),
]);
export const TOOL_LIFE = Object.freeze([37, 50, 57, 65, 65]);
export const takesQuality = (r) => r.kind !== 'kit' && r.kind !== 'arrows' && r.kind !== 'siege' && r.kind !== 'dish' && r.kind !== 'expedition';
export const rollsQuality = (r) => takesQuality(r) || r?.kind === 'kit';
export const carriesMark = (r, quality, spec100 = null) => quality === MASTERWORK || (r?.family === 'furniture' && spec100 === 'master-joiner');

export const CRAFT_XP_PER_TIER = 20;
export function craftXp(tier, rank) {
  const xp = CRAFT_XP_PER_TIER * tier;
  return tier < topTierOf(rank) - 2 ? Math.floor(xp / 4) : xp;
}
/** @param {Recipe|null} r */
export const counterMade = (r) => !!r && r.inputs.length > 0 && r.inputs.every((i) => COUNTER_ONLY.includes(i.key));
export const JUDGED_CLOTH = Object.freeze([...new Set(RECIPES.filter(counterMade).flatMap((r) => r.inputs.map((i) => i.key)))]);
/**
 * @param {Recipe|null} r
 * @param {boolean} [own]
 */
export const firstCraftPays = (r, own = false) => !!r && (!counterMade(r) || own === true);
/** @param {Recipe|null} r */
export const firstCraftKey = (r) => (!r ? null : `${r.product}@${r.tier}`);
const KIN = new Map();
for (const r of RECIPES) KIN.set(firstCraftKey(r), [...(KIN.get(firstCraftKey(r)) ?? []), r.id]);
export const firstCraftKin = (r) => (!r ? [] : Object.freeze([...(KIN.get(firstCraftKey(r)) ?? [r.id])]));

/** @param {{ ingredients: readonly number[] }|null|undefined} potion */
export const brewFirstPays = (potion) => !!potion && !potion.ingredients.every((t) => ingredientKeys(t).every((k) => COUNTER_ONLY.includes(k)));
export const FIRST_MAKE_FLOOR = 500;
export const FIRST_MAKE_SHARE = Object.freeze({ smithing: 0, outfitting: 0, building: 0, provisioning: 0 });
const FIRST_MAKES = new Map();
const firstMake = (/** @type {string} */ track, /** @type {string} */ key) => {
  const keys = FIRST_MAKES.get(track) ?? [];
  if (!keys.includes(key)) keys.push(key);
  FIRST_MAKES.set(track, keys);
};
for (const r of RECIPES) if (firstCraftPays(r, true)) firstMake(trackOf(r.profession), /** @type {string} */ (firstCraftKey(r)));
for (const w of /** @type {any[]} */ (WORK_RECIPES)) if (w.act && firstCraftPays(w)) firstMake(trackOf(w.xp), w.id);
for (const p of POTION_RECIPES) if (brewFirstPays(p)) firstMake(trackOf('alchemy'), p.name);
const FIRST_XP = new Map();
for (const [track, keys] of FIRST_MAKES) for (const k of keys) FIRST_XP.set(`${track} ${k}`, /** @type {Record<string, number>} */ (FIRST_MAKE_SHARE)[track] ?? 0);
export const firstMakesOf = (track) => Object.freeze([...(FIRST_MAKES.get(trackOf(track)) ?? [])]);
export const firstMakeXp = (track, key) => FIRST_XP.get(`${trackOf(track)} ${key}`) ?? 0;
export const firstCraftXp = (r, own = false) => (!r || !firstCraftPays(r, own) ? 0 : firstMakeXp(r.profession, firstCraftKey(r)));
export const workFirstXp = (w) => (!w?.xp ? 0 : firstMakeXp(w.xp, w.id));
export const brewFirstXp = (potion) => (!potion ? 0 : firstMakeXp('alchemy', potion.id));
/**
 * @param {{ crafts?: Iterable<string>, works?: Iterable<string>, brews?: Iterable<string> }|null|undefined} made
 * @param {string} track
 * @returns {Set<string>|null}
 */
export function firstMakesSpent(made, track) {
  if (!made) return null;
  const mine = new Set(firstMakesOf(track));
  const out = new Set();
  for (const id of made.crafts ?? []) { const k = firstCraftKey(recipeById(id)); if (k && mine.has(k)) out.add(k); }
  for (const k of [...(made.works ?? []), ...(made.brews ?? [])]) if (mine.has(k)) out.add(k);
  return out;
}
export const craftCount = (r, spec100, spec50 = null) => ((r.kind === 'kit' && spec100 === 'quartermaster') || (r.kind === 'dish' && spec50 === COOK) ? 2 : 1);

export const HEAT_ACT = Object.freeze({ strikes: 3, periodS: 2.0, bandLo: 0.62, bandW: 0.2, gapS: 0.35 });
export const heatBand = ({ strength, agility }) => actBand(Math.trunc((strength + agility) / 2));
export const glowAt = (t) => 0.5 - 0.5 * Math.cos((2 * Math.PI * t) / HEAT_ACT.periodS);
export function heatWindow(band = 1) {
  const w = HEAT_ACT.bandW * band;
  const hi = Math.min(1, HEAT_ACT.bandLo + w);
  return [hi - w, hi];
}

export const PROVENANCE_RE = /^[0-9a-f]{16}$/;

export const PLANE_ACT = Object.freeze({ tol: 0.18, masterWiden: 0.5, minS: 1.2, maxS: 4, headX: 0.08, footX: 0.98, waveA: 0.35, waves: 1.5, step: 0.025 });
export const planeBand = ({ agility, willpower }) => actBand(Math.trunc((agility + willpower) / 2));
export const planeTolerance = (rank, band = 1) => PLANE_ACT.tol * band * (1 + PLANE_ACT.masterWiden * Math.max(0, Math.min(100, rank)) / 100);
export const grainAt = (x, phase) => PLANE_ACT.waveA * Math.sin(2 * Math.PI * (PLANE_ACT.waves * x + phase));

export const STITCH_ACT = Object.freeze({ stitches: 8, beatS: 0.75, bandW: 0.2, gapS: 0.25 });
export const stitchBand = ({ agility, speed }) => actBand(Math.trunc((agility + speed) / 2));
export const beatAt = (t) => ((t / STITCH_ACT.beatS) % 1 + 1) % 1;
export const onBeat = (u, w) => u <= w / 2 || u >= 1 - w / 2;

export const CHISEL_ACT = Object.freeze({ lines: 5, strikes: 4, carveStrikes: 7, markS: 1.2, masterMarkS: 2.0, gapS: 0.45 });
export const chiselBand = ({ strength, endurance }) => actBand(Math.trunc((strength + endurance) / 2));
export const chiselStrikes = (r) => (r?.family === 'stonework' ? CHISEL_ACT.carveStrikes : CHISEL_ACT.strikes);
export const chiselMarkS = (rank, band = 1) => (rank >= PROF_RANK_MAX ? CHISEL_ACT.masterMarkS : CHISEL_ACT.markS) * band;

export const masonTier = (rank) => topTierOf(rank);
export function masonXp(units, rank, { clean = false } = {}) {
  let xp = CRAFT_XP_PER_TIER * masonTier(rank) * (Number.isSafeInteger(units) && units > 0 ? units : 0);
  if (clean) xp = Math.floor((xp * 3) / 2);
  return xp;
}

export const PAN_ACT = Object.freeze({ pans: 3, feastPans: 5, burnS: 3.0, lo: 0.6, w: 0.12, masterWiden: 0.5, skillet: 1.5, paceLo: 0.85, paceHi: 1.2, gapS: 0.3 });
export const panBand = ({ intelligence, personality }) => actBand(Math.trunc((intelligence + personality) / 2));
export const panCount = (r) => (dishOf(r?.id ?? '')?.effect.party === true ? PAN_ACT.feastPans : PAN_ACT.pans);
export function panWindow(rank, band = 1, skillet = false) {
  const w = PAN_ACT.w * band * (1 + (PAN_ACT.masterWiden * Math.max(0, Math.min(PROF_RANK_MAX, rank))) / PROF_RANK_MAX) * (skillet ? PAN_ACT.skillet : 1);
  return [PAN_ACT.lo, Math.min(0.95, PAN_ACT.lo + w)];
}

export function cookXp(rank, { clean = false, steps = 0 } = {}) {
  const xp = CRAFT_XP_PER_TIER * topTierOf(rank);
  const n = (clean ? 1 : 0) + (Number.isSafeInteger(steps) && steps > 0 ? steps : 0);
  return Math.floor((xp * (2 + n)) / 2);
}

export const MAKER_MAX = 32;
export function makerName(name) {
  if (typeof name !== 'string') return null;
  // Cut by code point, with no lookbehind, so a lone or split surrogate never reaches the signed name.
  const whole = Array.from(name.replace(/[\u0000-\u001f\u007f]/g, '')).filter((ch) => !/^[\ud800-\udfff]$/.test(ch)).join('').trim();
  let n = whole.slice(0, MAKER_MAX);
  if (/[\ud800-\udbff]$/.test(n)) n = n.slice(0, -1);
  n = n.trim();
  return n.length ? n : null;
}
export function makerMark(name) {
  const n = makerName(name);
  return n && !textCaught(n) ? n : null;
}
export const markedName = (maker, name) => `${maker}'s ${name}`;
export function pieceLines(item, points = null) {
  if (item?.fieldKit === true) return [`Mends ${Math.round(FIELD_KIT_REPAIR * 100)}% of a weapon's or armor's condition, up to ${Math.round(KIT_CEILING * 100)}%, once`];
  if (!item || typeof item.provenance !== 'string' || !PROVENANCE_RE.test(item.provenance)) return Number.isInteger(item?.quality) && item.quality > 1 && item.quality < MASTERWORK ? [QUALITY_NAMES[item.quality]] : [];
  if (Number.isInteger(item.kitMetal)) {
    const reach = `Mends a quarter of a ${METAL_WORDS[item.kitMetal] ?? ''} piece's condition, up to ${Math.round(kitReach(item) * 100)}%, once`;
    return Number.isInteger(item.quality) && item.quality >= 0 && item.quality <= MASTERWORK ? [QUALITY_NAMES[item.quality], reach] : [reach];
  }
  if (recipeById(item.recipe)?.kind === 'dish') {
    const out = [dishEffectText(dishOf(item.recipe), item.chef === true ? HAND_CHEF : null)];
    if (item.noRot === true) out.push('Never spoils');
    if (typeof item.maker === 'string' && item.maker) out.push(`Cooked by ${item.maker}`);
    return out;
  }
  const out = [];
  if (Number.isInteger(item.quality) && item.quality >= 0 && item.quality <= MASTERWORK) out.push(QUALITY_NAMES[item.quality]);
  if (typeof item.maker === 'string' && item.maker) out.push(`Made by ${item.maker}`);
  const pts = Number.isSafeInteger(points) ? points : item.enchantmentPoints;
  if (recipeById(item.recipe)?.kind === 'jewel' && Number.isSafeInteger(pts)) out.push(`${pts.toLocaleString('en-US')} enchantment points`);
  return out;
}
