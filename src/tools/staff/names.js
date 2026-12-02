// Names for the numbers a save holds: skills, stats, worn slots, item places. Spelled out here instead of imported,
// because src/characters/skills.js and paperdoll.js pull the text manager and the item templates into the panel.
// Order and numbers follow SKILLS in src/characters/skills.js and EQUIP_SLOTS in src/characters/paperdoll.js.

export const SKILL_LIST = Object.freeze(['Medical', 'Etiquette', 'Streetwise', 'Jumping', 'Orcish', 'Harpy', 'Giantish', 'Dragonish', 'Nymph', 'Daedric',
  'Spriggan', 'Centaurian', 'Impish', 'Lockpicking', 'Mercantile', 'Pickpocket', 'Stealth', 'Swimming', 'Climbing', 'Backstabbing', 'Dodging', 'Running',
  'Destruction', 'Restoration', 'Illusion', 'Alteration', 'Thaumaturgy', 'Mysticism', 'Short Blade', 'Long Blade', 'Hand-to-Hand', 'Axe', 'Blunt Weapon',
  'Archery', 'Critical Strike']);
export const SKILL_GROUPS = Object.freeze([
  ['Combat', [28, 29, 30, 31, 32, 33, 34, 19, 20]], ['Magic', [22, 23, 24, 25, 26, 27]],
  ['Stealth and movement', [13, 15, 16, 17, 18, 21, 3]], ['Social', [0, 1, 2, 14]], ['Languages', [4, 5, 6, 7, 8, 9, 10, 11, 12]],
]);
export const STAT_NAMES = Object.freeze({ strength: 'Strength', intelligence: 'Intelligence', willpower: 'Willpower', agility: 'Agility', endurance: 'Endurance', personality: 'Personality', speed: 'Speed', luck: 'Luck' });

export const SLOT_NAMES = Object.freeze({
  0: 'Amulet', 1: 'Amulet', 2: 'Bracelet', 3: 'Bracelet', 4: 'Ring', 5: 'Ring', 6: 'Bracer', 7: 'Bracer', 8: 'Mark', 9: 'Mark', 10: 'Crystal', 11: 'Crystal',
  12: 'Head', 13: 'Right arm', 14: 'Cloak', 15: 'Left arm', 16: 'Cloak', 17: 'Chest (clothes)', 18: 'Chest (armour)', 19: 'Right hand', 20: 'Gloves',
  21: 'Left hand', 22: 'Other', 23: 'Legs (armour)', 24: 'Legs (clothes)', 25: 'Other', 26: 'Feet',
});
/** Worn slots in the order a body reads, head to feet. */
export const SLOT_ORDER = Object.freeze([12, 14, 16, 0, 1, 18, 17, 13, 15, 6, 7, 20, 19, 21, 2, 3, 4, 5, 23, 24, 26, 8, 9, 10, 11, 22, 25]);

export const PLACE_NAMES = Object.freeze({
  carried: 'Carried', bag: 'Bag', wagon: 'Wagon', furnisher: 'Furnisher', repairer: 'At the repairer', home: 'At home', other: 'Elsewhere in the save',
  stores: 'Guild stores', vault: 'Guild vault', escrow: 'Held by the market', deliveries: 'Waiting for delivery', 'market-gold': 'Market gold', letters: 'Letters of credit',
});

/** Item groups as the save spells them, in words. @param {string|null} g */
export const groupName = (g) => (g ? g.replace(/\d+$/, '').replace(/([a-z])([A-Z])/g, '$1 $2').replace(/^Mens /, "Men's ").replace(/^Womens /, "Women's ") : '');
