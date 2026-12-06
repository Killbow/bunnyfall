// @ts-check
// The hidden bosses' Legendary reward pieces, as records the account service's item law must know: items/lawShopRows.js
// registers them with lootRarity.js (as it does the Sentinel's gear), and each boss's reward hook
// (bestiary/hooks/<name>.js) mints its piece from here. Pure data, so the headless law loads it.
// Card: tools/codex/cards/bestiary-boss-rewards.md.
import { WEAPONS_ENUM } from '../combat/enemyEquipment.js';
import { WEAPON_MATERIALS } from '../characters/weapons.js';
import { SKILLS } from '../characters/skills.js';
import { ENCHANTMENT_TYPES } from '../formats/magicDef.js';

const W = WEAPONS_ENUM;
const WATER_BREATHING = 42;   // the Cast When Held spell (magic/enchantmentCatalogue.js)

export const BOSS_GEAR = Object.freeze([
  Object.freeze({ id: 'aldrics-sword', name: "Aldric's Sword, Restored", group: 'Weapons', templates: [W.Longsword], shopOnly: true,
    make: { kind: 'weapon', templateIndex: W.Longsword, material: WEAPON_MATERIALS.Mithril },
    enchantment: { type: ENCHANTMENT_TYPES.CastWhenHeld, param: WATER_BREATHING },
    affixes: [{ id: 'damage', value: 30 }, { id: 'elemental', param: 'frost', value: 10 }, { id: 'skill', param: SKILLS.LongBlade, value: 25 }],
    power: Object.freeze({ name: 'Undertow', kind: 'flow', pct: 5, max: 5, seconds: 6, brief: '+5% per hit, up to 5 (6s)', text: 'Each hit gives you Flow for 6 s, up to 5 times: +5% weapon damage each time' }),
    lore: 'Found on the sand below the Eternal Beacon, a month after the sea took its knight. The rust has gone from it now.',
    hint: 'The first reward of Sir Aldric the Drowned' }),
]);
