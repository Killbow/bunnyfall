// @ts-check
// BUNNYFALL: Forts of Daggerfall phase 4, the main quest's unique reward as a Legendary record the account service's
// item law must know: items/lawShopRows.js registers it with lootRarity.js (as it does the bosses' gear) and
// fortRewards.js mints it. Pure data, so the headless law loads it. The numbers and why: fortQuestLaw.js's header.
import { WEAPONS_ENUM } from '../../../combat/enemyEquipment.js';
import { WEAPON_MATERIALS } from '../../../characters/weapons.js';
import { SKILLS } from '../../../characters/skills.js';
import { ENCHANTMENT_TYPES } from '../../../formats/magicDef.js';

export const VOCCO_SWORD_ID = 'sword-of-vocco';
const WIZARDS_FIRE = 7;   // Cast When Strikes: the cheapest fire strike (magic/enchantmentCatalogue.js)

export const FORT_GEAR = Object.freeze([
  Object.freeze({ id: VOCCO_SWORD_ID, name: 'Sword of Vocco', group: 'Weapons', templates: [WEAPONS_ENUM.Shortsword], shopOnly: true,
    make: { kind: 'weapon', templateIndex: WEAPONS_ENUM.Shortsword, material: WEAPON_MATERIALS.Ebony },
    enchantment: { type: ENCHANTMENT_TYPES.CastWhenStrikes, param: WIZARDS_FIRE },
    affixes: [{ id: 'damage', value: 26 }, { id: 'elemental', param: 'fire', value: 10 }, { id: 'skill', param: SKILLS.ShortBlade, value: 25 }],
    power: Object.freeze({ name: "Vocco's Line", kind: 'regen', pct: 1, low: 2,
      brief: 'Regenerate 1% health a round', text: 'Each round you regain 1% of your health, or 2% while below half' }),
    lore: 'The blade of the Voccos of Kambria, handed from duke to heir. The Duke gave it away rather than see his daughter rule.',
    hint: 'The reward of The Duke\'s Daughter, given by Duke Vocco' }),
]);
