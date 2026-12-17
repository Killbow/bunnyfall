// @ts-check
// Shop and reward rows the account service's item law must know. Their homes (nyxShop.js, sentinelShop.js,
// wild/hopersHold.js, necromancy.js, thralls.js) pull in the UI or the world, which the headless law never loads, so the
// rows live here and those modules import them. itemLaw.js imports this module: the templates join LAW_ONLY and the
// Legendary records register with lootRarity.js, so `legendaryById` and the imprint check know them on both sides.
// Adding a shop piece or a reward template: add it here, never only in its UI module.

import { ITEM_TEMPLATES } from './itemTemplates.js';
import { registerLegendary } from './lootRarity.js';
import { ARMOR_MATERIAL } from './armorMaterials.js';
import { WEAPONS_ENUM, ARMOR_ENUM } from '../combat/enemyEquipment.js';
import { WEAPON_MATERIALS } from '../characters/weapons.js';
import { CROSSBOW_TEMPLATE } from '../characters/crossbowIds.js';
import { SKILLS } from '../characters/skills.js';
import { REWARDS, HOLD_NAME } from '../net/hopersHold.js';
import { CORPSE_TEMPLATE, CORPSE_NAME, CORPSE_WEIGHT_KG } from '../systems/necromancy/necroLaw.js';
import { BOSS_GEAR } from '../bestiary/bossGear.js';
import { FORT_GEAR } from '../mods/forts/quests/fortGear.js';

const W = WEAPONS_ENUM, A = ARMOR_ENUM;

// Nyx's currency. nyxShop.js adds the picture.
export const NYX_COIN_TEMPLATE = 2100;
export const NYX_COIN = Object.freeze({ name: 'Dusk Token', value: 100 });
export const NYX_COIN_LAW_ROW = Object.freeze({
  index: NYX_COIN_TEMPLATE, name: NYX_COIN.name, baseWeight: 0.05, hitPoints: 1000, basePrice: NYX_COIN.value, rarity: 20,
  stackable: true, bound: true,
});

// Cheb's Necromancy corpse, a dead body's row under its own index.
const DEAD_BODY = 281;
export const CORPSE_ROW = Object.freeze({
  ...ITEM_TEMPLATES[DEAD_BODY], index: CORPSE_TEMPLATE, name: CORPSE_NAME, baseWeight: CORPSE_WEIGHT_KG, basePrice: 0, value: 0,
  stackable: true, rarity: 1,
});

// A vampire's bottled blood (thralls.js), a potion bottle's row under its own index.
export const VIAL_TEMPLATE = 6680;
export const VIAL_ROW = Object.freeze({ ...ITEM_TEMPLATES[83], index: VIAL_TEMPLATE, name: 'Vial of Vitae', basePrice: 0, value: 0, stackable: false, rarity: 3 });

export const SHOP_LAW_ROWS = Object.freeze([NYX_COIN_LAW_ROW, CORPSE_ROW, VIAL_ROW]);

const NYX_HINT = 'Sold by Nyx in the magical tavern, for Dusk Tokens';
export const NYX_GEAR = Object.freeze([
  Object.freeze({ id: 'nyxaratahs-splinter', name: 'Nyxaratah\'s Splinter', group: 'Weapons', templates: [W.Staff], shopOnly: true, price: 240,
    make: { kind: 'weapon', templateIndex: W.Staff, material: WEAPON_MATERIALS.Daedric },
    enchantment: { type: 2, param: 54 },
    affixes: [{ id: 'damage', value: 25 }, { id: 'stat', param: 'intelligence', value: 15 }, { id: 'skill', param: 22, value: 25 }, { id: 'elemental', param: 'shock', value: 10 }],
    power: Object.freeze({ name: 'Splintered Barrier', kind: 'conduit', less: 20, mana: 3, brief: '-20% spell cost; hits give 3 MP', text: 'While you wield it, your spells cost 20% less magicka and each hit restores 3 magicka' }),
    lore: 'A sliver of the staff that raised Cromwark\'s barrier. It still hums with the ward it was torn from.', hint: NYX_HINT }),
  Object.freeze({ id: 'rodneys-folly', name: 'Rodney\'s Folly', group: 'Weapons', templates: [W.Dagger], shopOnly: true, price: 210,
    make: { kind: 'weapon', templateIndex: W.Dagger, material: WEAPON_MATERIALS.Daedric },
    enchantment: { type: 2, param: 67 },
    affixes: [{ id: 'damage', value: 30 }, { id: 'stat', param: 'luck', value: 15 }, { id: 'skill', param: 28, value: 25 }],
    power: Object.freeze({ name: 'Wabbajack\'s Whim', kind: 'echo', chance: 15, brief: '15% chance to strike twice', text: 'Each hit has a 15% chance to strike again for the same damage. Nobody knows why' }),
    lore: 'Rodney used it to open letters, before the Wabbajack opened him.', hint: NYX_HINT }),
  Object.freeze({ id: 'cromwark-blade', name: 'Cromwark Blade', group: 'Weapons', templates: [W.Longsword], shopOnly: true, price: 180,
    make: { kind: 'weapon', templateIndex: W.Longsword, material: WEAPON_MATERIALS.Daedric },
    enchantment: { type: 4, param: 2 },
    affixes: [{ id: 'damage', value: 35 }, { id: 'stat', param: 'strength', value: 12 }, { id: 'skill', param: 29, value: 25 }],
    power: Object.freeze({ name: 'Reachbane', kind: 'cromwark', pct: 50, brief: '+50% vs Cromwark\'s monsters', text: 'This weapon deals 50% more damage to the monsters of the reach of Cromwark' }),
    lore: 'The Guild forges one for every contract that comes back from the Heart.', hint: NYX_HINT }),
  Object.freeze({ id: 'haze-walker-boots', name: 'Haze-Walker Boots', group: 'Armor', templates: [A.Boots], shopOnly: true, price: 150,
    make: { kind: 'armor', templateIndex: A.Boots, material: ARMOR_MATERIAL.Daedric },
    enchantment: { type: 13, param: 1 },
    affixes: [{ id: 'armor', value: 15 }, { id: 'stat', param: 'speed', value: 12 }, { id: 'resist', param: 'magic', value: 40 }],
    power: Object.freeze({ name: 'Haze-Walker', kind: 'hazewalk', step: 80, brief: 'Frozen slows last half as long', text: 'While you wear them, slowing blasts from Frozen last two seconds instead of four' }),
    lore: 'Stitched from the hide of something that lived in the haze, and liked it.', hint: NYX_HINT }),
  Object.freeze({ id: 'guild-wardens-shield', name: 'Guild Warden\'s Shield', group: 'Armor', templates: [A.Kite_Shield], shopOnly: true, price: 150,
    make: { kind: 'armor', templateIndex: A.Kite_Shield, material: ARMOR_MATERIAL.Daedric },
    enchantment: { type: 1, param: 39 },
    affixes: [{ id: 'armor', value: 18 }, { id: 'resist', param: 'magic', value: 45 }, { id: 'stat', param: 'endurance', value: 12 }],
    power: Object.freeze({ name: 'Bulwark', kind: 'bulwark', less: 5, brief: 'Blows on you: -5 damage', text: 'Each enemy hit on you deals 5 less damage, to a minimum of 1' }),
    lore: 'Selantha\'s wardens carry these at the barrier\'s edge, where the magic bites.', hint: NYX_HINT }),
  Object.freeze({ id: 'selanthas-ring', name: 'Selantha\'s Ring', group: 'Jewellery', templates: [135], shopOnly: true, price: 75,
    make: { kind: 'jewellery', templateIndex: 135 },
    enchantment: { type: 13, param: 1 },
    affixes: [{ id: 'stat', param: 'luck', value: 15 }, { id: 'stat', param: 'personality', value: 10 }, { id: 'resist', param: 'magic', value: 35 }],
    power: Object.freeze({ name: 'Guildmaster\'s Favour', kind: 'nyxluck', pct: 1, brief: '+1% Dusk Token chance', text: 'While you wear it, every kill in the reach of Cromwark is 1% more likely to drop a Dusk Token' }),
    lore: 'Selantha Virelith gives these to the adventurers she trusts. Nyx sells the rest.', hint: NYX_HINT }),
]);

const SENTINEL_HINT = "Sold by Sentinel's envoy, for Garrison Tokens";
/** The twelve (a ring, a shield, gauntlets for bare hands, and nine arms: swords, an axe, a hammer, a dagger, a staff, a bow and two crossbows), by their offer id (net/sentinelLaw.js SENTINEL_OFFERS holds the prices). */
export const SENTINEL_GEAR = Object.freeze([
  Object.freeze({ id: 'envoys-signet', name: "Envoy's Signet", group: 'Jewellery', templates: [135], shopOnly: true,
    make: { kind: 'jewellery', templateIndex: 135 },
    enchantment: { type: 13, param: 1 },
    affixes: [{ id: 'stat', param: 'luck', value: 12 }, { id: 'stat', param: 'personality', value: 12 }, { id: 'resist', param: 'magic', value: 30 }],
    power: Object.freeze({ name: 'Open Hand', kind: 'conduit', less: 10, mana: 2, brief: '-10% spell cost; hits give 2 MP', text: 'While you wear it, your spells cost 10% less magicka and each hit restores 2 magicka' }),
    lore: "Sentinel's envoys carry these to prove whose word they speak. It is warm, as if just taken off.", hint: SENTINEL_HINT }),
  Object.freeze({ id: 'garrison-wall', name: 'Garrison Wall', group: 'Armor', templates: [A.Kite_Shield], shopOnly: true,
    make: { kind: 'armor', templateIndex: A.Kite_Shield, material: ARMOR_MATERIAL.Daedric },
    enchantment: { type: 1, param: 39 },
    affixes: [{ id: 'armor', value: 16 }, { id: 'resist', param: 'magic', value: 40 }, { id: 'stat', param: 'endurance', value: 12 }],
    power: Object.freeze({ name: 'Hold the Line', kind: 'bulwark', less: 6, brief: 'Blows on you: -6 damage', text: 'Each enemy hit on you deals 6 less damage, to a minimum of 1' }),
    lore: 'The garrison stood behind these for two winters on half rations. Every dent is a name.', hint: SENTINEL_HINT }),
  Object.freeze({ id: 'banners-edge', name: "Banner's Edge", group: 'Weapons', templates: [W.Longsword], shopOnly: true,
    make: { kind: 'weapon', templateIndex: W.Longsword, material: WEAPON_MATERIALS.Daedric },
    enchantment: { type: 4, param: 2 },
    affixes: [{ id: 'damage', value: 30 }, { id: 'stat', param: 'strength', value: 12 }, { id: 'skill', param: 29, value: 25 }],
    power: Object.freeze({ name: 'Standard Raised', kind: 'echo', chance: 12, brief: '12% chance to strike twice', text: 'Each hit has a 12% chance to strike again for the same damage' }),
    lore: 'Struck for the warrior who carried the garrison\'s banner and would not set it down.', hint: SENTINEL_HINT }),
  Object.freeze({ id: 'garrison-ballista', name: 'Garrison Ballista', group: 'Weapons', templates: [CROSSBOW_TEMPLATE], shopOnly: true,
    make: { kind: 'crossbow', templateIndex: CROSSBOW_TEMPLATE, material: WEAPON_MATERIALS.Daedric },
    enchantment: { type: 4, param: 2 },
    affixes: [{ id: 'damage', value: 30 }, { id: 'stat', param: 'agility', value: 12 }, { id: 'skill', param: SKILLS.Archery, value: 25 }],
    power: Object.freeze({ name: 'Crossfire', kind: 'chain', metres: 6, share: 60, brief: 'Bolts jump 60% to a nearby foe', text: 'Each bolt that hits jumps to the nearest other enemy within 6 m, dealing 60% of its damage as shock' }),
    lore: 'Wound by the garrison\'s crossbowmen at the edge of the reach, where the air still smells of storm.', hint: SENTINEL_HINT }),
  Object.freeze({ id: 'sunderers-bolt', name: "Sunderer's Bolt", group: 'Weapons', templates: [CROSSBOW_TEMPLATE], shopOnly: true,
    make: { kind: 'crossbow', templateIndex: CROSSBOW_TEMPLATE, material: WEAPON_MATERIALS.Daedric },
    enchantment: { type: 4, param: 2 },
    affixes: [{ id: 'damage', value: 35 }, { id: 'stat', param: 'strength', value: 10 }, { id: 'skill', param: SKILLS.Archery, value: 25 }],
    power: Object.freeze({ name: 'Rampart Breaker', kind: 'quake', metres: 3, share: 30, brief: 'Hits splash 30% within 3 m', text: 'Each hit also deals 30% of its damage to every other enemy within 3 m' }),
    lore: 'Made to take a wall down. The garrison has one to spare, and no wall left to break.', hint: SENTINEL_HINT }),
  Object.freeze({ id: 'wardens-claymore', name: "Warden's Claymore", group: 'Weapons', templates: [W.Claymore], shopOnly: true,
    make: { kind: 'weapon', templateIndex: W.Claymore, material: WEAPON_MATERIALS.Daedric },
    enchantment: { type: 4, param: 2 },
    affixes: [{ id: 'damage', value: 35 }, { id: 'stat', param: 'strength', value: 14 }, { id: 'skill', param: SKILLS.LongBlade, value: 25 }],
    power: Object.freeze({ name: 'Last Rampart', kind: 'rage', heal: 10, below: 33, pct: 30, brief: 'Kills heal 10%; +30% when low', text: 'While you wield it, each kill heals you for 10% of your health, and below 33% health its hits deal 30% more damage' }),
    lore: 'Two hands to lift it, and the garrison\'s wardens never needed a third.', hint: SENTINEL_HINT }),
  Object.freeze({ id: 'oathkeepers-axe', name: "Oathkeeper's Axe", group: 'Weapons', templates: [W['War Axe']], shopOnly: true,
    make: { kind: 'weapon', templateIndex: W['War Axe'], material: WEAPON_MATERIALS.Daedric },
    enchantment: { type: 4, param: 2 },
    affixes: [{ id: 'damage', value: 32 }, { id: 'stat', param: 'strength', value: 12 }, { id: 'skill', param: SKILLS.Axe, value: 25 }],
    power: Object.freeze({ name: 'Cleave the Line', kind: 'quake', metres: 3, share: 25, brief: 'Hits splash 25% within 3 m', text: 'Each hit also deals 25% of its damage to every other enemy within 3 m' }),
    lore: 'Sworn on at the edge of the reach, and kept after the oath was forgotten.', hint: SENTINEL_HINT }),
  Object.freeze({ id: 'garrison-maul', name: 'Garrison Maul', group: 'Weapons', templates: [W.Warhammer], shopOnly: true,
    make: { kind: 'weapon', templateIndex: W.Warhammer, material: WEAPON_MATERIALS.Daedric },
    enchantment: { type: 4, param: 2 },
    affixes: [{ id: 'damage', value: 34 }, { id: 'stat', param: 'strength', value: 12 }, { id: 'skill', param: SKILLS.BluntWeapon, value: 25 }],
    power: Object.freeze({ name: 'Momentum', kind: 'flow', pct: 6, max: 5, seconds: 6, brief: '+6% per hit, up to 5 (6s)', text: 'Each hit gives you Flow for 6 s, up to 5 times: +6% weapon damage each time' }),
    lore: 'Slow to swing and slower to stop. The garrison used it to drive the stakes of their palisade.', hint: SENTINEL_HINT }),
  Object.freeze({ id: 'quiet-oath', name: 'Quiet Oath', group: 'Weapons', templates: [W.Dagger], shopOnly: true,
    make: { kind: 'weapon', templateIndex: W.Dagger, material: WEAPON_MATERIALS.Daedric },
    enchantment: { type: 2, param: 67 },
    affixes: [{ id: 'damage', value: 30 }, { id: 'stat', param: 'agility', value: 12 }, { id: 'skill', param: SKILLS.ShortBlade, value: 25 }],
    power: Object.freeze({ name: "Envoy's Kiss", kind: 'venom', flat: 8, brief: '+8 poison, x2 under half', text: 'Each hit adds 8 poison damage, doubled against enemies below half health. Enemies that resist poison take half, and immune ones take none' }),
    lore: 'What an envoy keeps in his sleeve for the conversation that goes badly.', hint: SENTINEL_HINT }),
  Object.freeze({ id: 'tallow-staff', name: 'Tallow Staff', group: 'Weapons', templates: [W.Staff], shopOnly: true,
    make: { kind: 'weapon', templateIndex: W.Staff, material: WEAPON_MATERIALS.Daedric },
    enchantment: { type: 2, param: 54 },
    affixes: [{ id: 'damage', value: 22 }, { id: 'stat', param: 'intelligence', value: 14 }, { id: 'skill', param: SKILLS.Destruction, value: 25 }],
    power: Object.freeze({ name: 'Banked Embers', kind: 'conduit', less: 15, mana: 3, brief: '-15% spell cost; hits give 3 MP', text: 'While you wield it, your spells cost 15% less magicka and each hit restores 3 magicka' }),
    lore: 'The garrison\'s hedge-mage burned tallow in its head through the long winter, for light and for luck.', hint: SENTINEL_HINT }),
  Object.freeze({ id: 'garrison-gauntlets', name: 'Garrison Gauntlets', group: 'Armor', templates: [A.Gauntlets], shopOnly: true,
    make: { kind: 'armor', templateIndex: A.Gauntlets, material: ARMOR_MATERIAL.Daedric },
    enchantment: { type: 1, param: 39 },
    affixes: [{ id: 'armor', value: 14 }, { id: 'stat', param: 'strength', value: 12 }, { id: 'skill', param: SKILLS.HandToHand, value: 25 }],
    power: Object.freeze({ name: 'Breach the Gate', kind: 'quake', fists: true, metres: 3, share: 25, brief: 'Fists: hits splash 25% within 3 m', text: 'Each bare-handed hit also deals 25% of its damage to every other enemy within 3 m' }),
    lore: 'The garrison\'s gate-wardens wore these to hold a door shut, and to open one that was not theirs.', hint: SENTINEL_HINT }),
  Object.freeze({ id: 'banners-bow', name: "Banner's Bow", group: 'Weapons', templates: [W['Long Bow']], shopOnly: true,
    make: { kind: 'weapon', templateIndex: W['Long Bow'], material: WEAPON_MATERIALS.Daedric },
    enchantment: { type: 4, param: 2 },
    affixes: [{ id: 'damage', value: 30 }, { id: 'stat', param: 'agility', value: 12 }, { id: 'skill', param: SKILLS.Archery, value: 25 }],
    power: Object.freeze({ name: "Hunter's Standard", kind: 'moon', pct: 35, beast: 35, brief: 'At night: +35%, +70% vs animals', text: 'At night this weapon deals 35% more damage, or 70% more to animals' }),
    lore: 'Strung with the cord that once held the garrison\'s banner to its pole.', hint: SENTINEL_HINT }),
]);

/** @param {any} g */
const shopRecord = (g) => ({ id: g.id, name: g.name, group: g.group, templates: g.templates, shopOnly: true, affixes: g.affixes, enchantment: g.enchantment, power: g.power, lore: g.lore, hint: g.hint });
for (const g of NYX_GEAR) registerLegendary(shopRecord(g));
for (const g of SENTINEL_GEAR) registerLegendary(shopRecord(g));
for (const g of BOSS_GEAR) registerLegendary(shopRecord(g));   // the bestiary kit's hidden bosses' first rewards
for (const g of FORT_GEAR) registerLegendary(shopRecord(g));   // Forts of Daggerfall's main quest reward (mods/forts/quests/fortGear.js)
// Hoper's Hold sells these as imprints on a Rare (`item.imprint`), never as Legendary pieces.
for (const r of REWARDS.filter((x) => x.kind === 'imprint')) registerLegendary({
  ...r, group: 'Weapons', shopOnly: true, affixes: [], lore: 'Taught by the Lungaris of Hoper\'s Hold.', hint: HOLD_NAME,
});
